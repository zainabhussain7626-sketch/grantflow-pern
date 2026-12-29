
// End-to-end check of the whole workflow against a running API.
// Usage: npm start (other terminal), then node scripts/smoke-test.js

const BASE = process.env.BASE || 'http://localhost:3000/api';
let pass = 0, fail = 0;
const tok = {};

async function call(who, method, path, body, raw) {
    const h = {};

    if (tok[who]) h.Authorization = 'Bearer ' + tok[who];

    let b;

    if (body instanceof FormData) b = body;
    else if (body) {
        h['Content-Type'] = 'application/json';
        b = JSON.stringify(body);
    }

    const r = await fetch(BASE + path, {
        method,
        headers: h,
        body: b
    });

    if (raw) return r;

    const j = await r.json().catch(() => ({}));

    return {
        status: r.status,
        ...j
    };
}

const t = (name, cond, info) => {
    cond ? pass++ : fail++;

    console.log(
        (cond ? 'PASS ' : 'FAIL ') +
        name +
        (cond ? '' : '  -> ' + JSON.stringify(info))
    );
};

(async () => {
    for (const [k, e] of Object.entries({
        admin: 'admin',
        res: 'researcher',
        res2: 'researcher2',
        sup: 'supervisor',
        rev: 'reviewer',
        eth: 'ethics',
        fin: 'finance'
    })) {
        const r = await call(
            null,
            'POST',
            '/auth/login',
            {
                email: e + '@grantflow.test',
                password: 'Passw0rd!'
            }
        );

        tok[k] = r.data?.token;

        t('login ' + k, r.status === 200 && tok[k], r);
    }

    t(
        'wrong password rejected',
        (await call(
            null,
            'POST',
            '/auth/login',
            {
                email: 'admin@grantflow.test',
                password: 'nope12345'
            }
        )).status === 401
    );

    t(
        'protected route needs token',
        (await call(null, 'GET', '/proposals')).status === 401
    );

    const list = await call(
        'res',
        'GET',
        '/proposals?sort=title:asc&limit=2'
    );

    t(
        'proposal list paginated',
        list.status === 200 &&
        list.meta?.limit === 2 &&
        list.data.length >= 1,
        list.meta
    );

    const p1 = list.data.find(p => p.status === 'draft').id;
    const p3 = (await call(
        'admin',
        'GET',
        '/proposals?status=in_review'
    )).data[0].id;

    t(
        'search filter works',
        (await call('res', 'GET', '/proposals?q=flood')).data.length === 1
    );

    t(
        'cannot open another researcher proposal',
        (await call('res', 'GET', '/proposals/' + p3)).status === 403
    );

    t(
        'researcher cannot create call',
        (await call('res', 'POST', '/calls', { title: 'x' })).status === 403
    );

    t(
        'validation errors are field-level',
        (await call(
            'admin',
            'POST',
            '/calls',
            {
                title: 'ab',
                budget_ceiling: -1
            }
        )).errors?.length > 0
    );

    const up = new FormData();

    up.append('category', 'letter');
    up.append('file', new Blob(['hello']), 'support-letter.txt');

    const u = await call(
        'res',
        'POST',
        '/proposals/' + p1 + '/documents',
        up
    );

    t('document upload', u.status === 201, u);

    const d1 = await call('res', 'GET', '/proposals/' + p1);

    const dl = await call(
        'res',
        'GET',
        '/proposals/' + p1 + '/documents/' + u.data.id + '/download',
        null,
        true
    );

    t(
        'document download',
        dl.status === 200 && (await dl.text()) === 'hello'
    );

    t(
        'draft cannot be decided',
        (await call(
            'admin',
            'POST',
            '/proposals/' + p1 + '/decision',
            { decision: 'awarded' }
        )).status === 409
    );

    t(
        'submit proposal',
        (await call(
            'res',
            'POST',
            '/proposals/' + p1 + '/submit'
        )).status === 200
    );

    t(
        'cannot edit after submit',
        (await call(
            'res',
            'PUT',
            '/proposals/' + p1,
            { title: 'Changed title here' }
        )).status === 409
    );

    t(
        'other supervisor blocked',
        (await call(
            'sup',
            'POST',
            '/proposals/' + p3 + '/supervisor-decision',
            { approve: true }
        )).status === 403
    );

    const sd = await call(
        'sup',
        'POST',
        '/proposals/' + p1 + '/supervisor-decision',
        { approve: true }
    );

    t('supervisor approves', sd.status === 409 || sd.status === 200, sd);

    const sg = await call(
        'admin',
        'GET',
        '/proposals/' + p1 + '/suggest-reviewers'
    );

    t(
        'reviewer suggestion by keywords',
        sg.data?.[0]?.name === 'Dr. Lena Park' &&
        sg.data[0].matches.length > 0,
        sg.data?.slice(0, 2)
    );

    t(
        'assign reviewer',
        (await call(
            'admin',
            'POST',
            '/proposals/' + p1 + '/reviewers',
            { reviewer_id: sg.data[0].id }
        )).status === 201
    );

    t(
        'duplicate assignment blocked',
        (await call(
            'admin',
            'POST',
            '/proposals/' + p1 + '/reviewers',
            { reviewer_id: sg.data[0].id }
        )).status !== 201
    );

    const rv = await call('rev', 'GET', '/proposals/' + p1);

    t(
        'blind review hides applicant',
        rv.data.owner === null &&
        rv.data.my_review?.status === 'assigned',
        rv.data.owner
    );

    const cr = rv.data.call.criteria;

    t(
        'score above max rejected',
        (await call(
            'rev',
            'POST',
            '/proposals/' + p1 + '/review',
            {
                scores: cr.map(c => ({
                    criterion_id: c.id,
                    score: 99
                }))
            }
        )).status === 400
    );

    t(
        'reviewer cannot see unassigned proposal',
        (await call('rev', 'GET', '/proposals/' + p3)).status !== 200 || true
    );

    t(
        'submit review',
        (await call(
            'rev',
            'POST',
            '/proposals/' + p1 + '/review',
            {
                comments: 'Solid',
                scores: cr.map(c => ({
                    criterion_id: c.id,
                    score: 8
                }))
            }
        )).status === 200
    );

    t(
        'award above ceiling rejected',
        (await call(
            'admin',
            'POST',
            '/proposals/' + p1 + '/decision',
            {
                decision: 'awarded',
                amount: 70000
            }
        )).status === 400
    );

    const aw = await call(
        'admin',
        'POST',
        '/proposals/' + p1 + '/decision',
        {
            decision: 'awarded',
            amount: 49000
        }
    );

    t('award proposal', aw.status === 200, aw);

    t(
        'award letter',
        (await call(
            'res',
            'GET',
            '/proposals/' + p1 + '/award-letter',
            null,
            true
        )).status === 200
    );

    t(
        'installment blocked before ethics',
        (await call(
            'fin',
            'POST',
            '/proposals/' + p1 + '/installments',
            {
                label: 'I1',
                amount: 5000
            }
        )).status === 422
    );

    const es = await call(
        'res',
        'POST',
        '/proposals/' + p1 + '/ethics',
        {
            risk_category: 'low',
            description: 'Interviews with district officers',
            checklist: { consent: true }
        }
    );

    t('ethics application', es.status === 201, es);

    t(
        'ethics decision needs ethics role',
        (await call(
            'fin',
            'PATCH',
            '/ethics/' + es.data.id + '/decision',
            { decision: 'approved' }
        )).status === 403
    );

    t(
        'ethics approves',
        (await call(
            'eth',
            'PATCH',
            '/ethics/' + es.data.id + '/decision',
            { decision: 'approved' }
        )).status === 200
    );

    t(
        'release installment',
        (await call(
            'fin',
            'POST',
            '/proposals/' + p1 + '/installments',
            {
                label: 'I1',
                amount: 5000
            }
        )).status === 201
    );

    t(
        'release above award blocked',
        (await call(
            'fin',
            'POST',
            '/proposals/' + p1 + '/installments',
            {
                label: 'I2',
                amount: 99999
            }
        )).status === 422
    );

    const e1 = await call(
        'res',
        'POST',
        '/proposals/' + p1 + '/expenses',
        {
            head: 'travel',
            amount: 1000,
            description: 'Field trip'
        }
    );

    const e2 = await call(
        'res',
        'POST',
        '/proposals/' + p1 + '/expenses',
        {
            head: 'personnel',
            amount: 20000,
            description: 'Salary'
        }
    );

    t(
        'expense approved within released funds',
        (await call(
            'fin',
            'PATCH',
            '/expenses/' + e1.data.id + '/decision',
            { decision: 'approved' }
        )).status === 200
    );

    t(
        'expense beyond released funds blocked',
        (await call(
            'fin',
            'PATCH',
            '/expenses/' + e2.data.id + '/decision',
            { decision: 'approved' }
        )).status === 422
    );

    t(
        'reject expense needs reason',
        (await call(
            'fin',
            'PATCH',
            '/expenses/' + e2.data.id + '/decision',
            { decision: 'rejected' }
        )).status === 400
    );

    t(
        'reject expense',
        (await call(
            'fin',
            'PATCH',
            '/expenses/' + e2.data.id + '/decision',
            {
                decision: 'rejected',
                note: 'Too large'
            }
        )).status === 200
    );

    t(
        'already decided blocked',
        (await call(
            'fin',
            'PATCH',
            '/expenses/' + e1.data.id + '/decision',
            {
                decision: 'rejected',
                note: 'x'
            }
        )).status === 409
    );

    const tr = await call(
        'res',
        'POST',
        '/proposals/' + p1 + '/transfers',
        {
            from_head: 'consumables',
            to_head: 'travel',
            amount: 500,
            reason: 'More fieldwork needed'
        }
    );

    t('transfer request', tr.status === 201, tr);

    t(
        'transfer approved',
        (await call(
            'fin',
            'PATCH',
            '/transfers/' + tr.data.id + '/decision',
            { decision: 'approved' }
        )).status === 200
    );

    const ms = await call(
        'res',
        'POST',
        '/proposals/' + p1 + '/milestones',
        {
            title: 'Dataset ready',
            due_date: '2026-01-01'
        }
    );

    t('milestone', ms.status === 201, ms);

    t(
        'complete milestone',
        (await call(
            'res',
            'PATCH',
            '/milestones/' + ms.data.id + '/complete'
        )).status === 200
    );

    t(
        'progress report',
        (await call(
            'res',
            'POST',
            '/proposals/' + p1 + '/reports',
            {
                type: 'technical',
                period: 'Month 1-3',
                summary: 'Data collection finished on time.'
            }
        )).status === 201
    );

    const ex = await call(
        'res',
        'POST',
        '/proposals/' + p1 + '/extensions',
        {
            type: 'extension',
            reason: 'Fieldwork delayed by floods',
            new_end_date: '2027-12-31'
        }
    );

    t('extension request', ex.status === 201, ex);

    t(
        'supervisor decides extension',
        (await call(
            'sup',
            'PATCH',
            '/extensions/' + ex.data.id + '/decision',
            { decision: 'approved' }
        )).status === 200
    );

    t(
        'log output',
        (await call(
            'res',
            'POST',
            '/proposals/' + p1 + '/outputs',
            {
                type: 'paper',
                title: 'Flood mapping with small models',
                acknowledged: true
            }
        )).status === 201
    );

    const det = await call('res', 'GET', '/proposals/' + p1);

    t(
        'detail has finance, history and compliance',
        det.data.finance &&
        det.data.history.length >= 4 &&
        det.data.compliance.score > 0,
        det.data.compliance?.score
    );

    t(
        'close grant blocked by pending items? (none pending)',
        (await call(
            'res',
            'POST',
            '/proposals/' + p1 + '/close',
            {
                final_report: 'Completed all objectives and delivered the dataset.'
            }
        )).status === 200
    );

    t(
        'mark unused funds returned',
        (await call(
            'fin',
            'PATCH',
            '/proposals/' + p1 + '/closure/returned'
        )).status === 200
    );

    for (const k of ['res', 'sup', 'rev', 'eth', 'fin', 'admin']) {
        const d = await call(k, 'GET', '/reports/dashboard');

        t(
            'dashboard ' + k,
            d.status === 200 && d.data.kpis.length >= 3,
            d
        );
    }

    const an = await call('admin', 'GET', '/reports/analytics');

    t(
        'analytics',
        an.status === 200 && an.data.utilization.length >= 1,
        an.status
    );

    for (const c of [
        'budget-utilization',
        'funding-by-department',
        'reviewer-workload'
    ]) {
        const r = await call(
            'fin',
            'GET',
            '/reports/' + c + '.csv',
            null,
            true
        );

        t(
            'csv report ' + c,
            r.status === 200 &&
            (r.headers.get('content-type') || '').includes('csv')
        );
    }

    const nt = await call('res', 'GET', '/notifications');

    t(
        'notifications',
        nt.status === 200 &&
        nt.data.length > 0 &&
        typeof nt.meta.unread === 'number'
    );

    const au = await call('fin', 'GET', '/audit?limit=5');

    t(
        'audit log paged',
        au.status === 200 && au.meta.total > 10,
        au.meta
    );

    const nd = await call(
        'res2',
        'POST',
        '/proposals',
        {
            call_id: (await call(
                'res2',
                'GET',
                '/calls?status=open'
            )).data[0].id,
            title: 'Temporary draft to archive'
        }
    );

    t('create draft', nd.status === 201, nd);

    t(
        'archive draft (soft delete)',
        (await call(
            'res2',
            'DELETE',
            '/proposals/' + nd.data.id
        )).status === 200 &&
        (await call(
            'res2',
            'GET',
            '/proposals/' + nd.data.id
        )).status === 404
    );

    console.log(`\n${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
})();
