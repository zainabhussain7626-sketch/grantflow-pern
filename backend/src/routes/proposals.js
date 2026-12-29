
// Proposals: list, detail, edit, budget, team, documents, submission, review and decision.
// Mounted at /api.

const r = require('express').Router();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { z } = require('zod');

const { q, one, tx } = require('../db');
const { ok, h, E } = require('../utils/http');
const cfg = require('../config');

const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { audit, history, notify } = require('../utils/audit');
const { paged } = require('../utils/paging');

const S = require('../services/proposals');
const compliance = require('../services/compliance');

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;'
}[c]));

const editable = p => ['draft', 'revision_requested'].includes(p.status);

r.use(authenticate);

// ---------- list with search, filters, sorting, pagination ----------

r.get('/', h(async (req, res) => {
    const u = req.user;
    const w = ['p.deleted_at IS NULL'];
    const p = [];

    if (['researcher', 'supervisor', 'reviewer'].includes(u.role)) {
        p.push(u.id);
    }

    if (u.role === 'researcher') {
        w.push('(p.owner_id=$1 OR EXISTS(SELECT 1 FROM proposal_team t WHERE t.proposal_id=p.id AND t.user_id=$1))');
    } else if (u.role === 'supervisor') {
        w.push('p.supervisor_id=$1');
    } else if (u.role === 'reviewer') {
        w.push('EXISTS(SELECT 1 FROM review_assignments a WHERE a.proposal_id=p.id AND a.reviewer_id=$1)');
    } else if (u.role !== 'admin') {
        w.push("p.status IN('awarded','closed')");
    }

    if (req.query.archived === 'true' && u.role === 'admin') {
        w[0] = 'p.deleted_at IS NOT NULL';
    }

    for (const [k, col] of [
        ['status', 'p.status'],
        ['call_id', 'p.call_id']
    ]) {
        if (req.query[k]) {
            p.push(req.query[k]);
            w.push(`${col}=$${p.length}`);
        }
    }

    if (req.query.department_id) {
        p.push(req.query.department_id);
        w.push(`o.department_id=$${p.length}`);
    }

    if (req.query.q) {
        p.push('%' + req.query.q + '%');
        w.push(`(p.title ILIKE $${p.length} OR p.abstract ILIKE $${p.length})`);
    }

    const blind = u.role === 'reviewer'
        ? "AND c.review_mode='blind'"
        : 'AND false';

    const { rows, meta } = await paged(req, {
        select: `p.id,p.title,p.status,p.awarded_amount,p.created_at,p.submitted_at,c.title call_title,CASE WHEN true ${blind} THEN NULL ELSE o.name END owner_name,d.name department,(SELECT COALESCE(sum(amount),0) FROM budget_lines b WHERE b.proposal_id=p.id) total_budget`,
        from: 'proposals p JOIN funding_calls c ON c.id=p.call_id JOIN users o ON o.id=p.owner_id LEFT JOIN departments d ON d.id=o.department_id',
        where: w,
        params: p,
        sorts: {
            created: 'p.created_at',
            title: 'p.title',
            status: 'p.status',
            budget: 'total_budget',
            awarded: 'p.awarded_amount'
        },
        defaultSort: 'created:desc'
    });

    ok(res, rows, { meta });
}));

r.post('/', authorize('researcher'), validate(z.object({
    call_id: z.coerce.number().int().positive('Choose a funding call'),
    title: z.string().trim().min(5, 'Title must be at least 5 characters')
})), h(async (req, res) => {
    const c = await one(
        "SELECT * FROM funding_calls WHERE id=$1 AND deleted_at IS NULL",
        [req.body.call_id]
    );

    if (!c) throw E.notFound('Funding call not found.');

    if (c.status !== 'open' || c.deadline < new Date().toISOString().slice(0, 10)) {
        throw E.conflict('This funding call is closed.');
    }

    const d = await one(
        'SELECT approver_id FROM departments WHERE id=$1',
        [req.user.department_id]
    );

    const p = await tx(async db => {
        const p = await one(
            'INSERT INTO proposals(call_id,owner_id,supervisor_id,title) VALUES($1,$2,$3,$4) RETURNING *',
            [c.id, req.user.id, d?.approver_id || null, req.body.title],
            db
        );

        await history(db, 'proposal', p.id, null, 'draft', req.user.id, 'Created');
        await audit(db, req, 'create', 'proposal', p.id, { title: p.title });

        return p;
    });

    ok(res, p, { status: 201, message: 'Proposal created' });
}));

// ---------- detail ----------

r.get('/:id', h(async (req, res) => {
    const u = req.user;
    const p = await S.getProposal(req.params.id, u);
    const rev = u.role === 'reviewer';
    const hide = rev && p.review_mode === 'blind';
    const id = p.id;

    const L = (sql, params = [id]) => q(sql, params).then(x => x.rows);

    const [criteria, reqDocs, lines, docs, hist] = await Promise.all([
        L(
            'SELECT id,name,weight,max_score FROM call_criteria WHERE call_id=$1 ORDER BY id',
            [p.call_id]
        ),
        L(
            'SELECT name FROM call_required_documents WHERE call_id=$1',
            [p.call_id]
        ),
        L(
            'SELECT id,head,description,amount FROM budget_lines WHERE proposal_id=$1 ORDER BY id'
        ),
        L(
            'SELECT d.id,d.category,d.original_name,d.mime_type,d.size_bytes,d.version,d.created_at,u.name uploaded_by FROM documents d JOIN users u ON u.id=d.uploaded_by WHERE d.proposal_id=$1 AND d.deleted_at IS NULL ORDER BY d.id'
        ),
        L(
            "SELECT s.from_status,s.to_status,s.note,s.created_at,u.name changed_by FROM status_history s LEFT JOIN users u ON u.id=s.changed_by WHERE s.entity_type='proposal' AND s.entity_id=$1 ORDER BY s.id"
        )
    ]);

    const out = {
        proposal: {
            id: p.id,
            call_id: p.call_id,
            title: p.title,
            abstract: p.abstract,
            objectives: p.objectives,
            methodology: p.methodology,
            timeline: p.timeline,
            outcomes: p.outcomes,
            status: p.status,
            supervisor_note: p.supervisor_note,
            decision_note: p.decision_note,
            awarded_amount: p.awarded_amount,
            submitted_at: p.submitted_at,
            created_at: p.created_at,
            owner_id: hide ? null : p.owner_id,
            supervisor_id: p.supervisor_id
        },
        call: {
            id: p.call_id,
            title: p.call_title,
            budget_ceiling: p.budget_ceiling,
            deadline: p.deadline,
            review_mode: p.review_mode,
            criteria,
            required_documents: reqDocs.map(x => x.name)
        },
        budget_lines: lines,
        documents: docs,
        history: hist,
        owner: hide
            ? null
            : await one(
                'SELECT u.name,u.email,d.name department FROM users u LEFT JOIN departments d ON d.id=u.department_id WHERE u.id=$1',
                [p.owner_id]
            )
    };

    if (rev) {
        out.my_review = await one(
            'SELECT id,status,total_score,comments,coi_note FROM review_assignments WHERE proposal_id=$1 AND reviewer_id=$2',
            [id, u.id]
        );

        return ok(res, out);
    }

    out.team = await L(
        'SELECT id,user_id,name,email,role FROM proposal_team WHERE proposal_id=$1 ORDER BY id'
    );

    let reviews = await L(
        `SELECT a.id,a.status,a.total_score,a.comments,a.coi_note,a.assigned_at,a.completed_at,u.name reviewer_name,
  (SELECT COALESCE(json_agg(json_build_object('criterion',c.name,'score',s.score,'max',c.max_score) ORDER BY c.id),'[]') FROM review_scores s JOIN call_criteria c ON c.id=s.criterion_id WHERE s.assignment_id=a.id) scores
  FROM review_assignments a JOIN users u ON u.id=a.reviewer_id WHERE a.proposal_id=$1 ORDER BY a.id`
    );

    if (u.role === 'researcher') {
        reviews = ['draft', 'pending_approval', 'in_review'].includes(p.status)
            ? []
            : reviews
                .filter(x => x.status === 'scored')
                .map((x, i) => ({
                    ...x,
                    reviewer_name: 'Reviewer ' + (i + 1),
                    coi_note: null
                }));
    }

    out.reviews = reviews;

    out.ethics = await L(
        'SELECT e.*,u.name decided_by_name FROM ethics_applications e LEFT JOIN users u ON u.id=e.decided_by WHERE proposal_id=$1 ORDER BY e.id'
    );

    if (['awarded', 'closed'].includes(p.status)) {
        const [ins, ex, tr, ms, rp, ext, op, cl] = await Promise.all([
            L(
                'SELECT id,label,amount,released_at,milestone_id FROM installments WHERE proposal_id=$1 ORDER BY id'
            ),
            L(
                'SELECT e.id,e.head,e.amount,e.description,e.status,e.note,e.created_at,u.name requested_by FROM expenses e JOIN users u ON u.id=e.requested_by WHERE e.proposal_id=$1 AND e.deleted_at IS NULL ORDER BY e.id'
            ),
            L(
                'SELECT id,from_head,to_head,amount,reason,status,note,created_at FROM budget_transfers WHERE proposal_id=$1 ORDER BY id'
            ),
            L(
                'SELECT id,title,description,due_date,status,completed_at FROM milestones WHERE proposal_id=$1 ORDER BY due_date'
            ),
            L(
                'SELECT id,type,period,summary,created_at FROM progress_reports WHERE proposal_id=$1 ORDER BY id DESC'
            ),
            L(
                'SELECT id,type,reason,new_end_date,status,note,created_at FROM extension_requests WHERE proposal_id=$1 ORDER BY id DESC'
            ),
            L(
                'SELECT id,type,title,url,published_on,citations,acknowledged FROM research_outputs WHERE proposal_id=$1 AND deleted_at IS NULL ORDER BY id'
            ),
            L(
                'SELECT * FROM grant_closures WHERE proposal_id=$1'
            )
        ]);

        Object.assign(out, {
            finance: await S.finance(id),
            installments: ins,
            expenses: ex,
            transfers: tr,
            milestones: ms,
            reports: rp,
            extensions: ext,
            outputs: op,
            closure: cl[0] || null
        });
    }

    out.compliance = await compliance(p);

    ok(res, out);
}));

// ---------- edit, archive ----------

const fields = z.object({
    title: z.string().trim().min(5, 'Title must be at least 5 characters').optional(),
    abstract: z.string().optional(),
    objectives: z.string().optional(),
    methodology: z.string().optional(),
    timeline: z.string().optional(),
    outcomes: z.string().optional()
});

r.put('/:id', authorize('researcher'), validate(fields), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    S.requireOwner(req.user, p);

    if (!editable(p)) {
        throw E.conflict('This proposal is locked while it is in review.');
    }

    const b = req.body;

    await q(
        'UPDATE proposals SET title=COALESCE($1,title),abstract=COALESCE($2,abstract),objectives=COALESCE($3,objectives),methodology=COALESCE($4,methodology),timeline=COALESCE($5,timeline),outcomes=COALESCE($6,outcomes),updated_at=now() WHERE id=$7',
        [b.title, b.abstract, b.objectives, b.methodology, b.timeline, b.outcomes, p.id]
    );

    await audit(
        undefined,
        req,
        'update',
        'proposal',
        p.id,
        { fields: Object.keys(b) }
    );

    ok(res, null, { message: 'Draft saved' });
}));

r.delete('/:id', authorize('researcher'), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    S.requireOwner(req.user, p);

    if (p.status !== 'draft' && req.user.role !== 'admin') {
        throw E.conflict('Only drafts can be archived.');
    }

    await q(
        'UPDATE proposals SET deleted_at=now() WHERE id=$1',
        [p.id]
    );

    await audit(undefined, req, 'archive', 'proposal', p.id);

    ok(res, null, { message: 'Proposal archived' });
}));

r.post('/:id/restore', authorize(), h(async (req, res) => {
    const p = await one(
        'UPDATE proposals SET deleted_at=NULL WHERE id=$1 RETURNING id',
        [req.params.id]
    );

    if (!p) throw E.notFound('Proposal not found.');

    await audit(undefined, req, 'restore', 'proposal', p.id);

    ok(res, null, { message: 'Proposal restored' });
}));

// ---------- budget builder (replaces all lines in one transaction) ----------

r.put('/:id/budget', authorize('researcher'), validate(z.object({
    lines: z.array(z.object({
        head: z.enum(['personnel', 'equipment', 'travel', 'consumables']),
        description: z.string().default(''),
        amount: z.coerce.number().min(0, 'Amount cannot be negative')
    })).max(100)
})), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    S.requireOwner(req.user, p);

    if (!editable(p)) {
        throw E.conflict('The budget is locked while the proposal is in review.');
    }

    const total = req.body.lines.reduce((a, l) => a + l.amount, 0);

    await tx(async db => {
        await q(
            'DELETE FROM budget_lines WHERE proposal_id=$1',
            [p.id],
            db
        );

        for (const l of req.body.lines.filter(l => l.amount > 0)) {
            await q(
                'INSERT INTO budget_lines(proposal_id,head,description,amount) VALUES($1,$2,$3,$4)',
                [p.id, l.head, l.description, l.amount],
                db
            );
        }

        await audit(
            db,
            req,
            'budget change',
            'proposal',
            p.id,
            { total, ceiling: p.budget_ceiling }
        );
    });

    ok(
        res,
        {
            total,
            ceiling: p.budget_ceiling,
            over_ceiling: total > p.budget_ceiling
        },
        {
            message: total > p.budget_ceiling
                ? 'Saved, but the total is above the call ceiling'
                : 'Budget saved'
        }
    );
}));

// ---------- team ----------

r.post('/:id/team', authorize('researcher'), validate(z.object({
    name: z.string().trim().min(2, 'Enter a name'),
    email: z.string().trim().toLowerCase().email('Enter a valid email'),
    role: z.enum([
        'co-investigator',
        'research assistant',
        'postdoc',
        'student'
    ]).default('co-investigator')
})), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    S.requireOwner(req.user, p);

    const b = req.body;
    const u = await one(
        'SELECT id FROM users WHERE email=$1',
        [b.email]
    );

    const t = await one(
        'INSERT INTO proposal_team(proposal_id,user_id,name,email,role) VALUES($1,$2,$3,$4,$5) RETURNING *',
        [p.id, u?.id || null, b.name, b.email, b.role]
    );

    if (u) {
        await notify(
            undefined,
            u.id,
            'Team invitation',
            'You were added to the research team for "' + p.title + '".',
            '/proposals/' + p.id
        );
    }

    await audit(
        undefined,
        req,
        'invite member',
        'proposal',
        p.id,
        { email: b.email, role: b.role }
    );

    ok(res, t, { status: 201, message: 'Team member invited' });
}));

r.delete('/:id/team/:tid', authorize('researcher'), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    S.requireOwner(req.user, p);

    await q(
        'DELETE FROM proposal_team WHERE id=$1 AND proposal_id=$2',
        [req.params.tid, p.id]
    );

    ok(res, null, { message: 'Member removed' });
}));

// ---------- documents (upload, versioning, protected download, soft delete) ----------

const up = multer({
    storage: multer.diskStorage({
        destination: (req, f, cb) => {
            const d = path.join(cfg.uploadDir, String(req.params.id));

            fs.mkdirSync(d, { recursive: true });

            cb(null, d);
        },
        filename: (req, f, cb) => cb(
            null,
            crypto.randomBytes(12).toString('hex') +
            path.extname(f.originalname).toLowerCase()
        )
    }),
    limits: {
        fileSize: 10 * 1024 * 1024
    },
    fileFilter: (req, f, cb) => (
        /\.(pdf|png|jpe?g|docx?|xlsx?|txt|csv)$/i.test(f.originalname)
            ? cb(null, true)
            : cb(E.bad('Allowed files: PDF, images, Word, Excel, text or CSV.'))
    )
});

r.post(
    '/:id/documents',
    authorize('researcher'),
    (req, res, next) => S.getProposal(req.params.id, req.user)
        .then(p => {
            S.requireOwner(req.user, p);

            if (['rejected', 'closed'].includes(p.status)) {
                throw E.conflict('Documents can no longer be added.');
            }

            req.p = p;
            next();
        })
        .catch(next),
    up.single('file'),
    h(async (req, res) => {
        if (!req.file) {
            throw E.bad('Choose a file to upload.');
        }

        const cat = String(req.body.category || 'other')
            .trim()
            .toLowerCase()
            .slice(0, 40) || 'other';

        const v = (
            await one(
                'SELECT COALESCE(max(version),0)+1 v FROM documents WHERE proposal_id=$1 AND category=$2 AND original_name=$3',
                [req.p.id, cat, req.file.originalname]
            )
        ).v;

        const d = await one(
            'INSERT INTO documents(proposal_id,category,original_name,stored_name,mime_type,size_bytes,version,uploaded_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,category,original_name,version',
            [
                req.p.id,
                cat,
                req.file.originalname,
                req.file.filename,
                req.file.mimetype,
                req.file.size,
                v,
                req.user.id
            ]
        );

        await audit(
            undefined,
            req,
            'upload document',
            'proposal',
            req.p.id,
            { name: d.original_name, version: v }
        );

        ok(res, d, { status: 201, message: 'Document uploaded' });
    })
);

r.get('/:id/documents/:docId/download', h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    const d = await one(
        'SELECT * FROM documents WHERE id=$1 AND proposal_id=$2 AND deleted_at IS NULL',
        [req.params.docId, p.id]
    );

    if (!d) throw E.notFound('Document not found.');

    const f = path.join(cfg.uploadDir, String(p.id), d.stored_name);

    if (!fs.existsSync(f)) {
        throw E.notFound('The file is missing on the server.');
    }

    await audit(
        undefined,
        req,
        'download document',
        'proposal',
        p.id,
        { name: d.original_name }
    );

    res.download(f, d.original_name);
}));

r.delete('/:id/documents/:docId', authorize('researcher'), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    S.requireOwner(req.user, p);

    await q(
        'UPDATE documents SET deleted_at=now() WHERE id=$1 AND proposal_id=$2',
        [req.params.docId, p.id]
    );

    await audit(
        undefined,
        req,
        'archive document',
        'proposal',
        p.id,
        { doc: req.params.docId }
    );

    ok(res, null, { message: 'Document removed' });
}));

// ---------- submit and supervisor approval ----------

r.post('/:id/submit', authorize('researcher'), h(async (req, res) => {
    await tx(async db => {
        const p = await S.getProposal(req.params.id, req.user, {
            lock: true,
            db
        });

        S.requireOwner(req.user, p);
        S.assertTransition(p.status, 'pending_approval');

        if (p.call_status !== 'open' || p.deadline < new Date().toISOString().slice(0, 10)) {
            throw E.unproc('The call deadline has passed.');
        }

        const c = await compliance(p);
        const bad = c.checks.filter(x => x.stage === 'submission' && !x.ok);

        if (bad.length) {
            throw E.unproc('Fix before submitting: ' + bad.map(x => x.t).join('; ') + '.');
        }

        await q(
            "UPDATE proposals SET status='pending_approval',submitted_at=now(),supervisor_note=NULL WHERE id=$1",
            [p.id],
            db
        );

        await history(
            db,
            'proposal',
            p.id,
            p.status,
            'pending_approval',
            req.user.id,
            'Submitted'
        );

        await audit(db, req, 'submit', 'proposal', p.id);

        await notify(
            db,
            p.supervisor_id
                ? [p.supervisor_id]
                : (await q("SELECT id FROM users WHERE role='admin'", [], db)).rows.map(x => x.id),
            'Proposal awaiting your approval',
            '"' + p.title + '" was submitted.',
            '/proposals/' + p.id
        );
    });

    ok(res, null, { message: 'Submitted for supervisor approval' });
}));

r.post('/:id/supervisor-decision', authorize('supervisor'), validate(z.object({
    approve: z.boolean(),
    note: z.string().optional()
})), h(async (req, res) => {
    await tx(async db => {
        const p = await S.getProposal(req.params.id, req.user, {
            lock: true,
            db
        });

        S.requireSupervisor(req.user, p);

        const to = req.body.approve ? 'in_review' : 'revision_requested';

        S.assertTransition(p.status, to);

        if (!req.body.approve && !(req.body.note || '').trim()) {
            throw E.bad('Explain what should change.');
        }

        await q(
            'UPDATE proposals SET status=$1,supervisor_note=$2 WHERE id=$3',
            [to, req.body.note || null, p.id],
            db
        );

        await history(
            db,
            'proposal',
            p.id,
            p.status,
            to,
            req.user.id,
            req.body.note
        );

        await audit(
            db,
            req,
            req.body.approve ? 'supervisor approve' : 'supervisor return',
            'proposal',
            p.id,
            { note: req.body.note }
        );

        await notify(
            db,
            p.owner_id,
            req.body.approve
                ? 'Proposal approved for review'
                : 'Proposal returned for revision',
            '"' + p.title + '"' + (req.body.note ? ': ' + req.body.note : ''),
            '/proposals/' + p.id
        );
    });

    ok(
        res,
        null,
        {
            message: req.body.approve
                ? 'Approved for review'
                : 'Returned for revision'
        }
    );
}));

// ---------- reviewers: suggestion, assignment, scoring ----------

r.get('/:id/suggest-reviewers', authorize(), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    const text = (
        p.title + ' ' + p.abstract + ' ' + p.objectives + ' ' + p.methodology
    ).toLowerCase();

    const rows = (
        await q(
            `SELECT u.id,u.name,u.expertise,d.name department,(SELECT count(*)::int FROM review_assignments a WHERE a.reviewer_id=u.id AND a.status='assigned') open_reviews,
  EXISTS(SELECT 1 FROM review_assignments a WHERE a.reviewer_id=u.id AND a.proposal_id=$1) assigned FROM users u LEFT JOIN departments d ON d.id=u.department_id
  WHERE u.role='reviewer' AND u.is_active AND u.id<>$2 AND NOT EXISTS(SELECT 1 FROM proposal_team t WHERE t.proposal_id=$1 AND t.user_id=u.id)`,
            [p.id, p.owner_id]
        )
    ).rows;

    ok(
        res,
        rows.map(u => {
            const m = u.expertise.filter(k => text.includes(k.toLowerCase()));

            return {
                ...u,
                matches: m,
                score: m.length
            };
        }).sort((a, b) => b.score - a.score || a.open_reviews - b.open_reviews)
    );
}));

r.post('/:id/reviewers', authorize(), validate(z.object({
    reviewer_id: z.coerce.number().int().positive('Choose a reviewer')
})), h(async (req, res) => {
    await tx(async db => {
        const p = await S.getProposal(req.params.id, req.user, {
            lock: true,
            db
        });

        if (p.status !== 'in_review') {
            throw E.conflict('Reviewers can only be assigned while the proposal is in review.');
        }

        const u = await one(
            "SELECT id,name FROM users WHERE id=$1 AND role='reviewer' AND is_active",
            [req.body.reviewer_id],
            db
        );

        if (!u) throw E.bad('Choose an active reviewer.');

        if (
            u.id === p.owner_id ||
            await one(
                'SELECT 1 x FROM proposal_team WHERE proposal_id=$1 AND user_id=$2',
                [p.id, u.id],
                db
            )
        ) {
            throw E.conflict('A reviewer cannot review a proposal they are part of.');
        }

        await q(
            'INSERT INTO review_assignments(proposal_id,reviewer_id,assigned_by) VALUES($1,$2,$3)',
            [p.id, u.id, req.user.id],
            db
        );

        await audit(
            db,
            req,
            'assign reviewer',
            'proposal',
            p.id,
            { reviewer: u.name }
        );

        await notify(
            db,
            u.id,
            'New review assignment',
            'Please review proposal #' + p.id + '. Declare any conflict of interest first.',
            '/proposals/' + p.id
        );
    });

    ok(res, null, { status: 201, message: 'Reviewer assigned' });
}));

r.post('/:id/review', authorize('reviewer'), validate(z.object({
    coi: z.boolean().default(false),
    coi_note: z.string().optional(),
    comments: z.string().default(''),
    scores: z.array(z.object({
        criterion_id: z.coerce.number().int(),
        score: z.coerce.number().int().min(0)
    })).default([])
})), h(async (req, res) => {
    if (req.user.role !== 'reviewer') {
        throw E.forbid('Only reviewers can score proposals.');
    }

    await tx(async db => {
        const p = await S.getProposal(req.params.id, req.user, {
            lock: true,
            db
        });

        const a = await one(
            'SELECT * FROM review_assignments WHERE proposal_id=$1 AND reviewer_id=$2 FOR UPDATE',
            [p.id, req.user.id],
            db
        );

        if (!a || a.status !== 'assigned') {
            throw E.conflict('This review is already complete.');
        }

        if (p.status !== 'in_review') {
            throw E.conflict('This proposal is no longer in review.');
        }

        const admins = (
            await q("SELECT id FROM users WHERE role='admin'", [], db)
        ).rows.map(x => x.id);

        if (req.body.coi) {
            await q(
                "UPDATE review_assignments SET status='coi_declared',coi_note=$1,completed_at=now() WHERE id=$2",
                [req.body.coi_note || 'Conflict of interest declared', a.id],
                db
            );

            await audit(db, req, 'declare COI', 'proposal', p.id);

            await notify(
                db,
                admins,
                'Conflict of interest declared',
                'A reviewer declared a conflict on proposal #' + p.id + '. Assign another reviewer.',
                '/proposals/' + p.id
            );

            return;
        }

        const crit = (
            await q(
                'SELECT id,weight,max_score FROM call_criteria WHERE call_id=$1',
                [p.call_id],
                db
            )
        ).rows;

        const sc = new Map(req.body.scores.map(s => [s.criterion_id, s.score]));

        for (const c of crit) {
            const s = sc.get(c.id);

            if (s === undefined) {
                throw E.bad('Score every criterion.');
            }

            if (s > c.max_score) {
                throw E.bad(`Scores cannot be above ${c.max_score}.`);
            }
        }

        for (const c of crit) {
            await q(
                'INSERT INTO review_scores(assignment_id,criterion_id,score) VALUES($1,$2,$3)',
                [a.id, c.id, sc.get(c.id)],
                db
            );
        }

        const total = +(
            crit.reduce((t, c) => t + c.weight * sc.get(c.id) / c.max_score * 10, 0) /
            crit.reduce((t, c) => t + c.weight, 0)
        ).toFixed(2);

        await q(
            "UPDATE review_assignments SET status='scored',total_score=$1,comments=$2,completed_at=now() WHERE id=$3",
            [total, req.body.comments, a.id],
            db
        );

        await audit(db, req, 'score', 'proposal', p.id, { total });

        if (!+(
            await one(
                "SELECT count(*)::int c FROM review_assignments WHERE proposal_id=$1 AND status='assigned'",
                [p.id],
                db
            )
        ).c) {
            await notify(
                db,
                admins,
                'All reviews complete',
                'Proposal #' + p.id + ' is ready for a decision.',
                '/proposals/' + p.id
            );
        }
    });

    ok(
        res,
        null,
        {
            message: req.body.coi
                ? 'Conflict of interest recorded'
                : 'Review submitted'
        }
    );
}));

// ---------- final decision: one transaction updates status, award budget, history, audit, notification ----------

r.post('/:id/decision', authorize(), validate(z.object({
    decision: z.enum(['awarded', 'rejected', 'revision_requested']),
    amount: z.coerce.number().positive().optional().nullable(),
    note: z.string().optional()
})), h(async (req, res) => {
    const out = await tx(async db => {
        const p = await S.getProposal(req.params.id, req.user, {
            lock: true,
            db
        });

        const b = req.body;

        S.assertTransition(p.status, b.decision);

        let amt = 0;

        if (b.decision !== 'awarded' && !(b.note || '').trim()) {
            throw E.bad('Add a note explaining the decision.');
        }

        if (b.decision === 'awarded') {
            if (!+(
                await one(
                    "SELECT count(*)::int c FROM review_assignments WHERE proposal_id=$1 AND status='scored'",
                    [p.id],
                    db
                )
            ).c) {
                throw E.unproc('At least one completed review is needed before awarding.');
            }

            const t = await S.budgetTotals(p.id, db);

            amt = b.amount || t.total;

            if (amt > t.total) {
                throw E.bad('The award cannot exceed the requested budget.');
            }

            if (amt > p.budget_ceiling) {
                throw E.bad('The award cannot exceed the call ceiling.');
            }

            let left = amt;

            const heads = Object.entries(t.byHead);

            heads.forEach(([hd, v], i) => {
                const a = i === heads.length - 1
                    ? left
                    : +(v * amt / t.total).toFixed(2);

                left = +(left - a).toFixed(2);

                heads[i] = [hd, a];
            });

            for (const [hd, a] of heads) {
                await q(
                    'INSERT INTO award_budget(proposal_id,head,allocated) VALUES($1,$2,$3)',
                    [p.id, hd, a],
                    db
                );
            }
        }

        await q(
            'UPDATE proposals SET status=$1,awarded_amount=$2,decision_note=$3,decided_at=now() WHERE id=$4',
            [b.decision, amt, b.note || null, p.id],
            db
        );

        await history(
            db,
            'proposal',
            p.id,
            p.status,
            b.decision,
            req.user.id,
            b.note
        );

        await audit(
            db,
            req,
            'decision ' + b.decision,
            'proposal',
            p.id,
            { amount: amt, note: b.note }
        );

        await notify(
            db,
            p.owner_id,
            'Decision on your proposal',
            '"' + p.title + '": ' + b.decision.replace('_', ' ') + (amt ? ' ($' + amt + ')' : ''),
            '/proposals/' + p.id
        );

        return amt;
    });

    ok(res, { amount: out }, { message: 'Decision recorded' });
}));

// ---------- award letter, compliance, similarity, history ----------

r.get('/:id/award-letter', h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    if (!['awarded', 'closed'].includes(p.status)) {
        throw E.conflict('No award for this proposal.');
    }

    const o = await one(
        'SELECT name FROM users WHERE id=$1',
        [p.owner_id]
    );

    const rows = (
        await q(
            'SELECT head,allocated FROM award_budget WHERE proposal_id=$1 ORDER BY head',
            [p.id]
        )
    ).rows;

    await audit(undefined, req, 'view award letter', 'proposal', p.id);

    res.type('html').send(`<!doctype html><meta charset=utf-8><title>Award letter</title><style>body{font:16px/1.7 Georgia,serif;max-width:680px;margin:48px auto;padding:0 20px}td{padding:4px 18px 4px 0}@media print{button{display:none}}</style>
 <h1>Award letter</h1><p>${new Date().toDateString()}</p><p>Dear ${esc(o.name)},</p><p>We are pleased to confirm that your proposal <b>${esc(p.title)}</b> (call: ${esc(p.call_title)}) has been awarded <b>$${p.awarded_amount.toLocaleString()}</b>.</p>
 <table>${rows.map(x => `<tr><td>${esc(x.head)}</td><td>$${x.allocated.toLocaleString()}</td></tr>`).join('')}</table><p>Funds are released by installment against milestones. Ethics approval is required before any human-participant work begins. Please acknowledge this funding in every publication.</p><p>Research Office</p><button onclick="print()">Print</button>`);
}));

r.get('/:id/compliance', h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    if (req.user.role === 'reviewer') {
        throw E.forbid();
    }

    ok(res, await compliance(p));
}));

r.get('/:id/similarity', authorize('supervisor', 'reviewer'), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    const tok = x => new Set(
        (x || '').toLowerCase().match(/[a-z]{4,}/g) || []
    );

    const a = tok(p.abstract + ' ' + p.methodology);

    const rows = (
        await q(
            'SELECT id,title,abstract,methodology FROM proposals WHERE id<>$1 AND deleted_at IS NULL',
            [p.id]
        )
    ).rows
        .map(o => {
            const b = tok(o.abstract + ' ' + o.methodology);
            const i = [...a].filter(x => b.has(x)).length;

            return {
                id: o.id,
                title: o.title,
                similarity: Math.round(100 * i / (a.size + b.size - i || 1))
            };
        })
        .sort((x, y) => y.similarity - x.similarity)
        .slice(0, 5);

    ok(res, {
        note: 'Placeholder word-overlap check. Replace services/similarity with a plagiarism API (for example iThenticate or Turnitin) in production.',
        matches: rows
    });
}));

module.exports = r;
