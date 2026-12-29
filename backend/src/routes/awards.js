
// Ethics review and award finance (installments, expenses, budget transfers). Mounted at /api.

const r = require('express').Router();
const { z } = require('zod');
const { q, one, tx } = require('../db');
const { ok, h, E } = require('../utils/http');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { audit, history, notify } = require('../utils/audit');
const { paged } = require('../utils/paging');
const S = require('../services/proposals');

const cents = n => Math.round(n * 100);
const HEAD = z.enum(['personnel', 'equipment', 'travel', 'consumables']);

const scope = (u, p, w, alias = 'p') => {
    if (u.role === 'researcher') {
        p.push(u.id);
        w.push(`(${alias}.owner_id=$${p.length} OR EXISTS(SELECT 1 FROM proposal_team t WHERE t.proposal_id=${alias}.id AND t.user_id=$${p.length}))`);
    } else if (!['admin', 'finance', 'ethics'].includes(u.role)) {
        w.push('false');
    }
};

r.use(authenticate);

// ----- ethics -----

r.get('/ethics', authorize('ethics', 'researcher'), h(async (req, res) => {
    const w = ['p.deleted_at IS NULL'];
    const p = [];

    scope(req.user, p, w);

    for (const k of ['status', 'risk_category']) {
        if (req.query[k]) {
            p.push(req.query[k]);
            w.push(`e.${k}=$${p.length}`);
        }
    }

    const { rows, meta } = await paged(req, {
        select: 'e.id,e.proposal_id,e.risk_category,e.status,e.created_at,e.decided_at,p.title proposal_title,u.name applicant',
        from: 'ethics_applications e JOIN proposals p ON p.id=e.proposal_id JOIN users u ON u.id=e.created_by',
        where: w,
        params: p,
        sorts: {
            created: 'e.created_at',
            risk: 'e.risk_category',
            status: 'e.status'
        },
        defaultSort: 'created:desc'
    });

    ok(res, rows, { meta });
}));

r.post('/proposals/:id/ethics', authorize('researcher'), validate(z.object({
    risk_category: z.enum(['minimal', 'low', 'moderate', 'high']),
    description: z.string().trim().min(10, 'Describe the research involving participants or data'),
    checklist: z.record(z.string(), z.boolean()).default({})
})), h(async (req, res) => {
    const e = await tx(async db => {
        const p = await S.getProposal(req.params.id, req.user, { lock: true, db });

        S.requireOwner(req.user, p);
        S.requireActiveGrant(p);

        if (await one(
            "SELECT 1 x FROM ethics_applications WHERE proposal_id=$1 AND status IN('submitted','approved','conditional')",
            [p.id],
            db
        )) {
            throw E.conflict('An ethics application is already pending or approved.');
        }

        const e = await one(
            'INSERT INTO ethics_applications(proposal_id,risk_category,description,checklist,created_by) VALUES($1,$2,$3,$4,$5) RETURNING *',
            [
                p.id,
                req.body.risk_category,
                req.body.description,
                JSON.stringify(req.body.checklist),
                req.user.id
            ],
            db
        );

        await history(db, 'ethics', e.id, null, 'submitted', req.user.id);
        await audit(db, req, 'submit ethics', 'proposal', p.id, { risk: e.risk_category });

        await notify(
            db,
            (await q("SELECT id FROM users WHERE role='ethics'", [], db)).rows.map(x => x.id),
            'New ethics application',
            'Proposal #' + p.id + ' (' + e.risk_category + ' risk) needs ethics review.',
            '/proposals/' + p.id
        );

        return e;
    });

    ok(res, e, { status: 201, message: 'Ethics application submitted' });
}));

r.patch('/ethics/:id/decision', authorize('ethics'), validate(z.object({
    decision: z.enum(['approved', 'conditional', 'revision_requested', 'rejected']),
    note: z.string().optional()
})), h(async (req, res) => {
    await tx(async db => {
        const e = await one(
            'SELECT * FROM ethics_applications WHERE id=$1 FOR UPDATE',
            [req.params.id],
            db
        );

        if (!e) throw E.notFound('Ethics application not found.');
        if (e.status !== 'submitted') throw E.conflict('This application was already decided.');

        if (req.body.decision !== 'approved' && !(req.body.note || '').trim()) {
            throw E.bad('Add a note explaining the decision.');
        }

        const p = await one(
            'SELECT id,owner_id,title FROM proposals WHERE id=$1',
            [e.proposal_id],
            db
        );

        await q(
            'UPDATE ethics_applications SET status=$1,reviewer_note=$2,decided_by=$3,decided_at=now() WHERE id=$4',
            [req.body.decision, req.body.note || null, req.user.id, e.id],
            db
        );

        await history(
            db,
            'ethics',
            e.id,
            'submitted',
            req.body.decision,
            req.user.id,
            req.body.note
        );

        await audit(
            db,
            req,
            'ethics ' + req.body.decision,
            'proposal',
            p.id,
            { note: req.body.note }
        );

        await notify(
            db,
            p.owner_id,
            'Ethics decision',
            '"' + p.title + '": ' + req.body.decision.replace('_', ' '),
            '/proposals/' + p.id
        );
    });

    ok(res, null, { message: 'Ethics decision recorded' });
}));

// ----- installments (release by milestone) -----

r.post('/proposals/:id/installments', authorize('finance'), validate(z.object({
    label: z.string().trim().min(2, 'Name the installment'),
    amount: z.coerce.number().positive('Amount must be above zero'),
    milestone_id: z.coerce.number().int().positive().nullable().optional().or(
        z.literal('').transform(() => null)
    )
})), h(async (req, res) => {
    await tx(async db => {
        const p = await S.getProposal(req.params.id, req.user, { lock: true, db });

        S.requireActiveGrant(p);

        if (!await one(
            "SELECT 1 x FROM ethics_applications WHERE proposal_id=$1 AND status IN('approved','conditional')",
            [p.id],
            db
        )) {
            throw E.unproc('Funds cannot be released until ethics approval is granted.');
        }

        const f = await S.finance(p.id, db);

        if (cents(f.released + req.body.amount) > cents(p.awarded_amount)) {
            throw E.unproc('Releases cannot exceed the awarded amount ($' + p.awarded_amount + ').');
        }

        if (req.body.milestone_id && !await one(
            'SELECT 1 x FROM milestones WHERE id=$1 AND proposal_id=$2',
            [req.body.milestone_id, p.id],
            db
        )) {
            throw E.bad('Milestone does not belong to this grant.');
        }

        await q(
            'INSERT INTO installments(proposal_id,milestone_id,label,amount,released_by) VALUES($1,$2,$3,$4,$5)',
            [p.id, req.body.milestone_id || null, req.body.label, req.body.amount, req.user.id],
            db
        );

        await audit(
            db,
            req,
            'release installment',
            'proposal',
            p.id,
            { amount: req.body.amount, label: req.body.label }
        );

        await notify(
            db,
            p.owner_id,
            'Funds released',
            '$' + req.body.amount + ' released: ' + req.body.label,
            '/proposals/' + p.id
        );
    });

    ok(res, null, { status: 201, message: 'Installment released' });
}));

// ----- expenses -----

const lists = (table, extra) => h(async (req, res) => {
    const w = [
        `${table[0]}.deleted_at IS NULL`.replace(/^.\./, '') === '' ? 'true' : 'true'
    ];
    const p = [];

    if (table === 'budget_transfers') {
        w.length = 0;
        w.push('true');
    }

    scope(req.user, p, w);

    w.push('pr.deleted_at IS NULL');

    if (req.query.status) {
        p.push(req.query.status);
        w.push(`x.status=$${p.length}`);
    }

    if (req.query.proposal_id) {
        p.push(req.query.proposal_id);
        w.push(`x.proposal_id=$${p.length}`);
    }

    if (req.query.q) {
        p.push('%' + req.query.q + '%');
        w.push(`(pr.title ILIKE $${p.length} OR ${extra.search} ILIKE $${p.length})`);
    }

    const { rows, meta } = await paged(req, {
        select: extra.select,
        from: `${table} x JOIN proposals pr ON pr.id=x.proposal_id JOIN users u ON u.id=x.requested_by`,
        where: w.map(s => s.replace(/\bp\./g, 'pr.')),
        params: p,
        sorts: {
            created: 'x.created_at',
            amount: 'x.amount',
            status: 'x.status'
        },
        defaultSort: 'created:desc'
    });

    ok(res, rows, { meta });
});

r.get('/expenses', authorize('finance', 'researcher'), lists('expenses', {
    search: 'x.description',
    select: 'x.id,x.proposal_id,x.head,x.amount,x.description,x.status,x.note,x.created_at,pr.title proposal_title,u.name requested_by'
}));

r.get('/transfers', authorize('finance', 'researcher'), lists('budget_transfers', {
    search: 'x.reason',
    select: 'x.id,x.proposal_id,x.from_head,x.to_head,x.amount,x.reason,x.status,x.note,x.created_at,pr.title proposal_title,u.name requested_by'
}));

r.post('/proposals/:id/expenses', authorize('researcher'), validate(z.object({
    head: HEAD,
    amount: z.coerce.number().positive('Amount must be above zero'),
    description: z.string().trim().min(3, 'Describe the expense')
})), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    S.requireOwner(req.user, p);
    S.requireActiveGrant(p);

    const f = await S.finance(p.id);
    const hd = f.heads.find(x => x.head === req.body.head);

    if (!hd) throw E.bad('That budget head has no approved allocation.');

    const e = await one(
        'INSERT INTO expenses(proposal_id,head,amount,description,requested_by) VALUES($1,$2,$3,$4,$5) RETURNING id',
        [p.id, req.body.head, req.body.amount, req.body.description, req.user.id]
    );

    await audit(undefined, req, 'request expense', 'proposal', p.id, req.body);

    await notify(
        undefined,
        (await q("SELECT id FROM users WHERE role='finance'")).rows.map(x => x.id),
        'Expense awaiting approval',
        '$' + req.body.amount + ' (' + req.body.head + ') on proposal #' + p.id,
        '/finance'
    );

    ok(res, e, { status: 201, message: 'Expense submitted for approval' });
}));

r.patch('/expenses/:id/decision', authorize('finance'), validate(z.object({
    decision: z.enum(['approved', 'rejected']),
    note: z.string().optional()
})), h(async (req, res) => {
    await tx(async db => {
        const e = await one(
            'SELECT * FROM expenses WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',
            [req.params.id],
            db
        );

        if (!e) throw E.notFound('Expense not found.');
        if (e.status !== 'pending') throw E.conflict('This expense was already decided.');

        const p = await S.getProposal(e.proposal_id, req.user, { lock: true, db });

        S.requireActiveGrant(p);

        if (req.body.decision === 'rejected' && !(req.body.note || '').trim()) {
            throw E.bad('Add a reason for rejecting.');
        }

        if (req.body.decision === 'approved') {
            const f = await S.finance(p.id, db);
            const hd = f.heads.find(x => x.head === e.head);

            if (!hd || cents(hd.spent + e.amount) > cents(hd.allocated)) {
                throw E.unproc(
                    `This would exceed the approved ${e.head} budget ($${hd ? hd.allocated - hd.spent : 0} left).`
                );
            }

            if (cents(f.spent + e.amount) > cents(f.released)) {
                throw E.unproc(
                    `Not enough released funds ($${+(f.released - f.spent).toFixed(2)} available). Release an installment first.`
                );
            }
        }

        await q(
            'UPDATE expenses SET status=$1,note=$2,decided_by=$3,decided_at=now() WHERE id=$4',
            [req.body.decision, req.body.note || null, req.user.id, e.id],
            db
        );

        await history(
            db,
            'expense',
            e.id,
            'pending',
            req.body.decision,
            req.user.id,
            req.body.note
        );

        await audit(
            db,
            req,
            'expense ' + req.body.decision,
            'proposal',
            p.id,
            { expense: e.id, amount: e.amount, head: e.head }
        );

        await notify(
            db,
            e.requested_by,
            'Expense ' + req.body.decision,
            '$' + e.amount + ' (' + e.head + ')' + (req.body.note ? ': ' + req.body.note : ''),
            '/proposals/' + p.id
        );
    });

    ok(res, null, { message: 'Expense ' + req.body.decision });
}));

// ----- budget transfers -----

r.post('/proposals/:id/transfers', authorize('researcher'), validate(z.object({
    from_head: HEAD,
    to_head: HEAD,
    amount: z.coerce.number().positive('Amount must be above zero'),
    reason: z.string().trim().min(5, 'Explain why')
}).refine(v => v.from_head !== v.to_head, {
    message: 'Choose two different heads',
    path: ['to_head']
})), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    S.requireOwner(req.user, p);
    S.requireActiveGrant(p);

    const f = await S.finance(p.id);
    const a = f.heads.find(x => x.head === req.body.from_head);

    if (!a || cents(a.allocated - a.spent) < cents(req.body.amount)) {
        throw E.unproc('The source head does not have that much unspent budget.');
    }

    const t = await one(
        'INSERT INTO budget_transfers(proposal_id,from_head,to_head,amount,reason,requested_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
        [p.id, req.body.from_head, req.body.to_head, req.body.amount, req.body.reason, req.user.id]
    );

    await audit(undefined, req, 'request transfer', 'proposal', p.id, req.body);

    ok(res, t, { status: 201, message: 'Transfer requested' });
}));

r.patch('/transfers/:id/decision', authorize('finance'), validate(z.object({
    decision: z.enum(['approved', 'rejected']),
    note: z.string().optional()
})), h(async (req, res) => {
    await tx(async db => {
        const t = await one(
            'SELECT * FROM budget_transfers WHERE id=$1 FOR UPDATE',
            [req.params.id],
            db
        );

        if (!t) throw E.notFound('Transfer not found.');
        if (t.status !== 'pending') throw E.conflict('Already decided.');

        const p = await S.getProposal(t.proposal_id, req.user, { lock: true, db });

        S.requireActiveGrant(p);

        if (req.body.decision === 'rejected' && !(req.body.note || '').trim()) {
            throw E.bad('Add a reason for rejecting.');
        }

        if (req.body.decision === 'approved') {
            const f = await S.finance(p.id, db);
            const a = f.heads.find(x => x.head === t.from_head);

            if (!a || cents(a.allocated - a.spent) < cents(t.amount)) {
                throw E.unproc('The source head no longer has enough unspent budget.');
            }

            await q(
                'UPDATE award_budget SET allocated=allocated-$1 WHERE proposal_id=$2 AND head=$3',
                [t.amount, p.id, t.from_head],
                db
            );

            await q(
                'INSERT INTO award_budget(proposal_id,head,allocated) VALUES($1,$2,$3) ON CONFLICT(proposal_id,head) DO UPDATE SET allocated=award_budget.allocated+$3',
                [p.id, t.to_head, t.amount],
                db
            );
        }

        await q(
            'UPDATE budget_transfers SET status=$1,note=$2,decided_by=$3,decided_at=now() WHERE id=$4',
            [req.body.decision, req.body.note || null, req.user.id, t.id],
            db
        );

        await history(
            db,
            'transfer',
            t.id,
            'pending',
            req.body.decision,
            req.user.id,
            req.body.note
        );

        await audit(
            db,
            req,
            'transfer ' + req.body.decision,
            'proposal',
            p.id,
            { from: t.from_head, to: t.to_head, amount: t.amount }
        );

        await notify(
            db,
            t.requested_by,
            'Budget transfer ' + req.body.decision,
            '$' + t.amount + ' from ' + t.from_head + ' to ' + t.to_head,
            '/proposals/' + p.id
        );
    });

    ok(res, null, { message: 'Transfer ' + req.body.decision });
}));

module.exports = r;
