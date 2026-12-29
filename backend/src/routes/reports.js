
// Dashboards, analytics, downloadable CSV reports, notifications, audit log. Mounted at /api.

const r = require('express').Router();
const { q, one } = require('../db');
const { ok, h, E } = require('../utils/http');
const { authenticate, authorize } = require('../middleware/auth');
const { paged } = require('../utils/paging');
const { sendCsv } = require('../utils/csv');

r.use(authenticate);

const A = (sql, p = []) => q(sql, p).then(x => x.rows);
const V = (sql, p = []) => one(sql, p).then(x => Object.values(x)[0]);

const WON = "p.status IN('awarded','closed') AND p.deleted_at IS NULL";

// ----- role-specific dashboard: KPIs, pending actions and chart data -----

r.get('/reports/dashboard', h(async (req, res) => {
    const u = req.user,
        id = u.id,
        k = [],
        pend = [],
        charts = {};

    const add = (label, value, fmt) => k.push({ label, value, fmt });

    const today = new Date().toISOString().slice(0, 10);

    if (u.role === 'researcher') {
        const own = '(p.owner_id=$1 OR EXISTS(SELECT 1 FROM proposal_team t WHERE t.proposal_id=p.id AND t.user_id=$1)) AND p.deleted_at IS NULL';

        add('My proposals', await V(`SELECT count(*)::int FROM proposals p WHERE ${own}`, [id]));
        add('In review', await V(`SELECT count(*)::int FROM proposals p WHERE ${own} AND p.status IN('pending_approval','in_review')`, [id]));
        add('Active grants', await V(`SELECT count(*)::int FROM proposals p WHERE ${own} AND p.status='awarded'`, [id]));
        add('Funding awarded', await V(`SELECT COALESCE(sum(awarded_amount),0) FROM proposals p WHERE ${own} AND ${WON.split(' AND ')[0]}`, [id]), 'money');

        for (const x of await A(`SELECT id,title FROM proposals p WHERE ${own} AND status='revision_requested'`, [id])) {
            pend.push({
                text: 'Revision requested: ' + x.title,
                link: '/proposals/' + x.id
            });
        }

        for (const x of await A(`SELECT m.title,p.id FROM milestones m JOIN proposals p ON p.id=m.proposal_id WHERE ${own} AND m.status='open' AND m.due_date<$2`, [id, today])) {
            pend.push({
                text: 'Overdue milestone: ' + x.title,
                link: '/proposals/' + x.id
            });
        }

        for (const x of await A(`SELECT id,title FROM proposals p WHERE ${own} AND status='draft'`, [id])) {
            pend.push({
                text: 'Draft not submitted: ' + x.title,
                link: '/proposals/' + x.id
            });
        }

        charts.statusDistribution = await A(`SELECT status k,count(*)::int v FROM proposals p WHERE ${own} GROUP BY status`, [id]);

    } else if (u.role === 'supervisor') {
        add('Awaiting my approval', await V("SELECT count(*)::int FROM proposals WHERE supervisor_id=$1 AND status='pending_approval' AND deleted_at IS NULL", [id]));
        add('Proposals I supervise', await V('SELECT count(*)::int FROM proposals WHERE supervisor_id=$1 AND deleted_at IS NULL', [id]));

        add('Pending extension requests', await V("SELECT count(*)::int FROM extension_requests x JOIN proposals p ON p.id=x.proposal_id WHERE p.supervisor_id=$1 AND x.status='pending'", [id]));

        for (const x of await A("SELECT id,title FROM proposals WHERE supervisor_id=$1 AND status='pending_approval' AND deleted_at IS NULL", [id])) {
            pend.push({
                text: 'Approve: ' + x.title,
                link: '/proposals/' + x.id
            });
        }

        for (const x of await A("SELECT p.id,p.title FROM extension_requests x JOIN proposals p ON p.id=x.proposal_id WHERE p.supervisor_id=$1 AND x.status='pending'", [id])) {
            pend.push({
                text: 'Extension request: ' + x.title,
                link: '/proposals/' + x.id
            });
        }

        charts.statusDistribution = await A('SELECT status k,count(*)::int v FROM proposals WHERE supervisor_id=$1 AND deleted_at IS NULL GROUP BY status', [id]);

    } else if (u.role === 'reviewer') {
        add('Open reviews', await V("SELECT count(*)::int FROM review_assignments WHERE reviewer_id=$1 AND status='assigned'", [id]));
        add('Completed', await V("SELECT count(*)::int FROM review_assignments WHERE reviewer_id=$1 AND status<>'assigned'", [id]));

        add('Average score given', await V("SELECT COALESCE(round(avg(total_score),1),0) FROM review_assignments WHERE reviewer_id=$1 AND status='scored'", [id]));

        for (const x of await A("SELECT p.id FROM review_assignments a JOIN proposals p ON p.id=a.proposal_id WHERE a.reviewer_id=$1 AND a.status='assigned'", [id])) {
            pend.push({
                text: 'Review proposal #' + x.id,
                link: '/proposals/' + x.id
            });
        }

        charts.statusDistribution = await A('SELECT status k,count(*)::int v FROM review_assignments WHERE reviewer_id=$1 GROUP BY status', [id]);

    } else if (u.role === 'ethics') {
        add('Awaiting ethics review', await V("SELECT count(*)::int FROM ethics_applications WHERE status='submitted'"));
        add('Approved', await V("SELECT count(*)::int FROM ethics_applications WHERE status IN('approved','conditional')"));
        add('High-risk applications', await V("SELECT count(*)::int FROM ethics_applications WHERE risk_category='high'"));

        for (const x of await A("SELECT proposal_id,risk_category FROM ethics_applications WHERE status='submitted' ORDER BY created_at")) {
            pend.push({
                text: 'Ethics application (' + x.risk_category + ' risk), proposal #' + x.proposal_id,
                link: '/proposals/' + x.proposal_id
            });
        }

        charts.statusDistribution = await A('SELECT status k,count(*)::int v FROM ethics_applications GROUP BY status');

    } else if (u.role === 'finance') {
        add('Expenses to approve', await V("SELECT count(*)::int FROM expenses WHERE status='pending' AND deleted_at IS NULL"));
        add('Transfers to approve', await V("SELECT count(*)::int FROM budget_transfers WHERE status='pending'"));

        add('Total released', await V('SELECT COALESCE(sum(amount),0) FROM installments'), 'money');
        add('Total spent', await V("SELECT COALESCE(sum(amount),0) FROM expenses WHERE status='approved' AND deleted_at IS NULL"), 'money');

        for (const x of await A("SELECT e.id,e.amount,e.head,e.proposal_id FROM expenses e WHERE e.status='pending' AND e.deleted_at IS NULL ORDER BY e.created_at LIMIT 8")) {
            pend.push({
                text: 'Expense $' + x.amount + ' (' + x.head + '), proposal #' + x.proposal_id,
                link: '/finance'
            });
        }

        for (const x of await A("SELECT proposal_id,unused_funds FROM grant_closures WHERE unused_status='pending_return'")) {
            pend.push({
                text: 'Unused funds $' + x.unused_funds + ' to recover, proposal #' + x.proposal_id,
                link: '/proposals/' + x.proposal_id
            });
        }

        charts.spendByHead = await A("SELECT head k,sum(amount)::float v FROM expenses WHERE status='approved' AND deleted_at IS NULL GROUP BY head");

    } else {
        add('Active calls', await V("SELECT count(*)::int FROM funding_calls WHERE status='open' AND deleted_at IS NULL AND deadline>=CURRENT_DATE"));
        add('Submitted proposals', await V("SELECT count(*)::int FROM proposals WHERE status<>'draft' AND deleted_at IS NULL"));

        add('Pending reviews', await V("SELECT count(*)::int FROM review_assignments WHERE status='assigned'"));
        add('Funding awarded', await V(`SELECT COALESCE(sum(awarded_amount),0) FROM proposals p WHERE ${WON}`), 'money');

        for (const x of await A("SELECT p.id,p.title,count(a.id) FILTER(WHERE a.status='assigned')::int open,count(a.id)::int total FROM proposals p LEFT JOIN review_assignments a ON a.proposal_id=p.id WHERE p.status='in_review' AND p.deleted_at IS NULL GROUP BY p.id")) {
            pend.push({
                text: x.total === 0
                    ? 'Assign reviewers: ' + x.title
                    : x.open === 0
                        ? 'Ready for decision: ' + x.title
                        : x.open + ' review(s) pending: ' + x.title,
                link: '/proposals/' + x.id
            });
        }

        for (const x of await A("SELECT id,title FROM proposals WHERE status='pending_approval' AND supervisor_id IS NULL AND deleted_at IS NULL")) {
            pend.push({
                text: 'No supervisor assigned: ' + x.title,
                link: '/proposals/' + x.id
            });
        }

        charts.statusDistribution = await A('SELECT status k,count(*)::int v FROM proposals WHERE deleted_at IS NULL GROUP BY status');

        charts.fundingByDepartment = await A(`SELECT COALESCE(d.name,'Unassigned') k,sum(p.awarded_amount)::float v FROM proposals p JOIN users o ON o.id=p.owner_id LEFT JOIN departments d ON d.id=o.department_id WHERE ${WON} GROUP BY d.name ORDER BY v DESC`);

        charts.monthlySubmissions = await A("SELECT to_char(date_trunc('month',submitted_at),'YYYY-MM') k,count(*)::int v FROM proposals WHERE submitted_at IS NOT NULL AND deleted_at IS NULL GROUP BY 1 ORDER BY 1");
    }

    ok(res, {
        kpis: k,
        pending: pend,
        charts
    });
}));

// ----- analytics (admin, supervisor, finance, ethics) -----

r.get('/reports/analytics', authorize('supervisor', 'finance', 'ethics'), h(async (req, res) => {
    const today = new Date().toISOString().slice(0, 10);

    const [byDept, byArea, util, sDept, sCall, rev, outs, portfolio, overdue, stale] = await Promise.all([
        A(`SELECT COALESCE(d.name,'Unassigned') k,sum(p.awarded_amount)::float v FROM proposals p JOIN users o ON o.id=p.owner_id LEFT JOIN departments d ON d.id=o.department_id WHERE ${WON} GROUP BY d.name ORDER BY v DESC`),

        A(`SELECT COALESCE(NULLIF(c.research_area,''),'Other') k,sum(p.awarded_amount)::float v FROM proposals p JOIN funding_calls c ON c.id=p.call_id WHERE ${WON} GROUP BY 1 ORDER BY v DESC`),

        A(`SELECT p.id,p.title,p.awarded_amount awarded,COALESCE((SELECT sum(amount) FROM installments i WHERE i.proposal_id=p.id),0) released,COALESCE((SELECT sum(amount) FROM expenses e WHERE e.proposal_id=p.id AND e.status='approved' AND e.deleted_at IS NULL),0) spent FROM proposals p WHERE ${WON} ORDER BY p.id`),

        A("SELECT COALESCE(d.name,'Unassigned') k,count(*)::int n,round(100.0*count(*) FILTER(WHERE p.status IN('awarded','closed'))/count(*))::int rate FROM proposals p JOIN users o ON o.id=p.owner_id LEFT JOIN departments d ON d.id=o.department_id WHERE p.status IN('awarded','closed','rejected') AND p.deleted_at IS NULL GROUP BY d.name"),

        A("SELECT c.title k,count(*)::int n,round(100.0*count(*) FILTER(WHERE p.status IN('awarded','closed'))/count(*))::int rate FROM proposals p JOIN funding_calls c ON c.id=p.call_id WHERE p.status IN('awarded','closed','rejected') AND p.deleted_at IS NULL GROUP BY c.title"),

        A("SELECT u.name,count(a.id)::int assigned,count(a.id) FILTER(WHERE a.status<>'assigned')::int done,COALESCE(round(avg(extract(epoch FROM a.completed_at-a.assigned_at)/86400) FILTER(WHERE a.completed_at IS NOT NULL)::numeric,1),0)::float avg_days FROM users u JOIN review_assignments a ON a.reviewer_id=u.id GROUP BY u.name ORDER BY assigned DESC"),

        A("SELECT type k,count(*)::int v FROM research_outputs WHERE deleted_at IS NULL GROUP BY type"),

        A(`SELECT p.id,p.title,COALESCE(json_agg(json_build_object('type',o.type,'title',o.title,'citations',o.citations) ORDER BY o.id) FILTER(WHERE o.id IS NOT NULL),'[]') outputs FROM proposals p LEFT JOIN research_outputs o ON o.proposal_id=p.id AND o.deleted_at IS NULL WHERE ${WON} GROUP BY p.id ORDER BY p.id`),

        A("SELECT m.title,m.due_date,p.id proposal_id,p.title proposal FROM milestones m JOIN proposals p ON p.id=m.proposal_id WHERE m.status='open' AND m.due_date<$1 AND p.deleted_at IS NULL ORDER BY m.due_date", [today]),

        A("SELECT p.id proposal_id,p.title FROM proposals p WHERE p.status='awarded' AND p.deleted_at IS NULL AND p.decided_at<now()-interval '90 days' AND NOT EXISTS(SELECT 1 FROM progress_reports r WHERE r.proposal_id=p.id AND r.created_at>now()-interval '90 days')")
    ]);

    ok(res, {
        fundingByDept: byDept,
        fundingByArea: byArea,
        utilization: util.map(x => ({
            ...x,
            remaining: +(x.awarded - x.spent).toFixed(2)
        })),
        successByDept: sDept,
        successByCall: sCall,
        reviewerWorkload: rev,
        outputsByType: outs,
        portfolio,

        alerts: [
            ...overdue.map(x => ({
                type: 'overdue_milestone',
                text: `Milestone overdue: ${x.title} (due ${x.due_date})`,
                proposal_id: x.proposal_id
            })),

            ...stale.map(x => ({
                type: 'overdue_report',
                text: `No progress report in 90 days: ${x.title}`,
                proposal_id: x.proposal_id
            }))
        ]
    });
}));

// ----- downloadable reports (CSV) -----

const csv = (path, name, sql, cols) => r.get('/reports/' + path + '.csv', authorize('supervisor', 'finance'), h(async (req, res) => sendCsv(res, name, await A(sql), cols)));

csv(
    'budget-utilization',
    'budget-utilization',
    `SELECT p.id,p.title,u.name owner,p.awarded_amount awarded,COALESCE((SELECT sum(amount) FROM installments i WHERE i.proposal_id=p.id),0) released,COALESCE((SELECT sum(amount) FROM expenses e WHERE e.proposal_id=p.id AND e.status='approved' AND e.deleted_at IS NULL),0) spent,
 p.awarded_amount-COALESCE((SELECT sum(amount) FROM expenses e WHERE e.proposal_id=p.id AND e.status='approved' AND e.deleted_at IS NULL),0) remaining FROM proposals p JOIN users u ON u.id=p.owner_id WHERE ${WON} ORDER BY p.id`,
    [
        ['id', 'Proposal ID'],
        ['title', 'Title'],
        ['owner', 'Lead researcher'],
        ['awarded', 'Awarded'],
        ['released', 'Released'],
        ['spent', 'Spent'],
        ['remaining', 'Remaining']
    ]
);

csv(
    'funding-by-department',
    'funding-by-department',
    `SELECT COALESCE(d.name,'Unassigned') department,count(*)::int grants,sum(p.awarded_amount) awarded FROM proposals p JOIN users o ON o.id=p.owner_id LEFT JOIN departments d ON d.id=o.department_id WHERE ${WON} GROUP BY d.name ORDER BY awarded DESC`,
    [
        ['department', 'Department'],
        ['grants', 'Grants'],
        ['awarded', 'Funding awarded']
    ]
);

csv(
    'reviewer-workload',
    'reviewer-workload',
    "SELECT u.name,count(a.id)::int assigned,count(a.id) FILTER(WHERE a.status<>'assigned')::int completed,COALESCE(round(avg(extract(epoch FROM a.completed_at-a.assigned_at)/86400) FILTER(WHERE a.completed_at IS NOT NULL)::numeric,1),0) avg_days FROM users u JOIN review_assignments a ON a.reviewer_id=u.id GROUP BY u.name ORDER BY assigned DESC",
    [
        ['name', 'Reviewer'],
        ['assigned', 'Assigned'],
        ['completed', 'Completed'],
        ['avg_days', 'Average turnaround (days)']
    ]
);

csv(
    'proposals',
    'proposals',
    "SELECT p.id,p.title,c.title call,u.name owner,p.status,p.awarded_amount,p.submitted_at FROM proposals p JOIN funding_calls c ON c.id=p.call_id JOIN users u ON u.id=p.owner_id WHERE p.deleted_at IS NULL ORDER BY p.id",
    [
        ['id', 'ID'],
        ['title', 'Title'],
        ['call', 'Funding call'],
        ['owner', 'Lead researcher'],
        ['status', 'Status'],
        ['awarded_amount', 'Awarded'],
        ['submitted_at', 'Submitted at']
    ]
);

// ----- notifications -----

r.get('/notifications', h(async (req, res) => {
    const w = ['user_id=$1'],
        p = [req.user.id];

    if (req.query.unread === 'true') {
        w.push('NOT is_read');
    }

    const { rows, meta } = await paged(req, {
        select: 'id,title,body,link,is_read,created_at',
        from: 'notifications',
        where: w,
        params: p,
        sorts: {
            created: 'created_at'
        },
        defaultSort: 'created:desc'
    });

    ok(res, rows, {
        meta: {
            ...meta,
            unread: await V('SELECT count(*)::int FROM notifications WHERE user_id=$1 AND NOT is_read', [req.user.id])
        }
    });
}));

r.patch('/notifications/:id/read', h(async (req, res) => {
    await q('UPDATE notifications SET is_read=true WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]);
    ok(res, null);
}));

r.post('/notifications/read-all', h(async (req, res) => {
    await q('UPDATE notifications SET is_read=true WHERE user_id=$1', [req.user.id]);
    ok(res, null, {
        message: 'All marked as read'
    });
}));

// ----- audit log (append-only) -----

r.get('/audit', authorize('finance'), h(async (req, res) => {
    const w = [],
        p = [];

    for (const [k, c] of [['entity_type', 'entity_type'], ['user_id', 'user_id']]) {
        if (req.query[k]) {
            p.push(req.query[k]);
            w.push(`${c}=$${p.length}`);
        }
    }

    if (req.query.q) {
        p.push('%' + req.query.q + '%');
        w.push(`(action ILIKE $${p.length} OR user_label ILIKE $${p.length} OR details::text ILIKE $${p.length})`);
    }

    if (req.query.from) {
        p.push(req.query.from);
        w.push(`created_at>=$${p.length}`);
    }

    if (req.query.to) {
        p.push(req.query.to + ' 23:59:59');
        w.push(`created_at<=$${p.length}`);
    }

    const { rows, meta } = await paged(req, {
        select: 'id,user_label,action,entity_type,entity_id,details,ip,created_at',
        from: 'audit_logs',
        where: w,
        params: p,
        sorts: {
            created: 'created_at',
            action: 'action',
            user: 'user_label'
        },
        defaultSort: 'created:desc'
    });

    ok(res, rows, { meta });
}));

module.exports = r;
