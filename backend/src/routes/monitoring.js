
// Milestones, progress reports, extensions, research outputs, grant closure. Mounted at /api.

const r = require('express').Router();
const { z } = require('zod');
const { q, one, tx } = require('../db');
const { ok, h, E } = require('../utils/http');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { audit, history, notify } = require('../utils/audit');
const S = require('../services/proposals');

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date');

r.use(authenticate);

const mine = async (req, { activeOnly = true } = {}) => {
    const p = await S.getProposal(req.params.id, req.user);

    S.requireOwner(req.user, p);

    if (activeOnly) {
        S.requireActiveGrant(p);
    } else {
        S.requireAwarded(p);
    }

    return p;
};

r.post('/proposals/:id/milestones', authorize('researcher'), validate(z.object({
    title: z.string().trim().min(3, 'Give the milestone a title'),
    description: z.string().default(''),
    due_date: date
})), h(async (req, res) => {
    const p = await mine(req);

    const m = await one(
        'INSERT INTO milestones(proposal_id,title,description,due_date) VALUES($1,$2,$3,$4) RETURNING *',
        [p.id, req.body.title, req.body.description, req.body.due_date]
    );

    await audit(undefined, req, 'add milestone', 'proposal', p.id, req.body);

    ok(res, m, { status: 201, message: 'Milestone added' });
}));

r.patch('/milestones/:id/complete', authorize('researcher'), h(async (req, res) => {
    const m = await one(
        'SELECT * FROM milestones WHERE id=$1',
        [req.params.id]
    );

    if (!m) throw E.notFound('Milestone not found.');

    const p = await S.getProposal(m.proposal_id, req.user);

    S.requireOwner(req.user, p);

    if (m.status === 'done') {
        throw E.conflict('Already completed.');
    }

    await q(
        "UPDATE milestones SET status='done',completed_at=now() WHERE id=$1",
        [m.id]
    );

    await audit(
        undefined,
        req,
        'complete milestone',
        'proposal',
        p.id,
        { title: m.title }
    );

    await notify(
        undefined,
        (await q("SELECT id FROM users WHERE role='finance'")).rows.map(x => x.id),
        'Milestone completed',
        '"' + m.title + '" on proposal #' + p.id + '. An installment can be released.',
        '/proposals/' + p.id
    );

    ok(res, null, { message: 'Milestone marked done' });
}));

r.post('/proposals/:id/reports', authorize('researcher'), validate(z.object({
    type: z.enum(['technical', 'financial']),
    period: z.string().trim().min(2, 'Enter the reporting period'),
    summary: z.string().trim().min(10, 'Write a short summary')
})), h(async (req, res) => {
    const p = await mine(req);

    const x = await one(
        'INSERT INTO progress_reports(proposal_id,type,period,summary,submitted_by) VALUES($1,$2,$3,$4,$5) RETURNING id',
        [p.id, req.body.type, req.body.period, req.body.summary, req.user.id]
    );

    await audit(
        undefined,
        req,
        'file report',
        'proposal',
        p.id,
        { type: req.body.type }
    );

    ok(res, x, { status: 201, message: 'Report filed' });
}));

r.post('/proposals/:id/extensions', authorize('researcher'), validate(z.object({
    type: z.enum(['extension', 'scope_change']),
    reason: z.string().trim().min(10, 'Explain the request'),
    new_end_date: date.optional().nullable().or(
        z.literal('').transform(() => null)
    )
})), h(async (req, res) => {
    const p = await mine(req);

    const x = await one(
        'INSERT INTO extension_requests(proposal_id,type,reason,new_end_date,requested_by) VALUES($1,$2,$3,$4,$5) RETURNING id',
        [
            p.id,
            req.body.type,
            req.body.reason,
            req.body.new_end_date || null,
            req.user.id
        ]
    );

    await audit(
        undefined,
        req,
        'request ' + req.body.type,
        'proposal',
        p.id,
        req.body
    );

    await notify(
        undefined,
        p.supervisor_id
            ? [p.supervisor_id]
            : (await q("SELECT id FROM users WHERE role='admin'")).rows.map(u => u.id),
        'Extension/scope request',
        'Proposal #' + p.id + ' needs a decision.',
        '/proposals/' + p.id
    );

    ok(res, x, { status: 201, message: 'Request submitted' });
}));

r.patch('/extensions/:id/decision', authorize('supervisor'), validate(z.object({
    decision: z.enum(['approved', 'rejected']),
    note: z.string().optional()
})), h(async (req, res) => {
    await tx(async db => {
        const x = await one(
            'SELECT * FROM extension_requests WHERE id=$1 FOR UPDATE',
            [req.params.id],
            db
        );

        if (!x) throw E.notFound('Request not found.');

        if (x.status !== 'pending') {
            throw E.conflict('Already decided.');
        }

        const p = await S.getProposal(x.proposal_id, req.user, { db });

        S.requireSupervisor(req.user, p);

        if (req.body.decision === 'rejected' && !(req.body.note || '').trim()) {
            throw E.bad('Add a reason for rejecting.');
        }

        await q(
            'UPDATE extension_requests SET status=$1,note=$2,decided_by=$3,decided_at=now() WHERE id=$4',
            [req.body.decision, req.body.note || null, req.user.id, x.id],
            db
        );

        await history(
            db,
            'extension',
            x.id,
            'pending',
            req.body.decision,
            req.user.id,
            req.body.note
        );

        await audit(
            db,
            req,
            'extension ' + req.body.decision,
            'proposal',
            p.id
        );

        await notify(
            db,
            x.requested_by,
            'Extension request ' + req.body.decision,
            req.body.note || '',
            '/proposals/' + p.id
        );
    });

    ok(res, null, { message: 'Decision recorded' });
}));

const out = z.object({
    type: z.enum(['dataset', 'software', 'paper', 'patent', 'thesis']),
    title: z.string().trim().min(3, 'Enter a title'),
    url: z.string().trim().optional().default(''),
    published_on: date.optional().nullable().or(
        z.literal('').transform(() => null)
    ),
    citations: z.coerce.number().int().min(0).default(0),
    acknowledged: z.boolean().default(false)
});

r.post('/proposals/:id/outputs', authorize('researcher'), validate(out), h(async (req, res) => {
    const p = await mine(req, { activeOnly: false });
    const b = req.body;

    const x = await one(
        'INSERT INTO research_outputs(proposal_id,type,title,url,published_on,citations,acknowledged) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',
        [p.id, b.type, b.title, b.url, b.published_on || null, b.citations, b.acknowledged]
    );

    await audit(
        undefined,
        req,
        'add output',
        'proposal',
        p.id,
        { title: b.title }
    );

    ok(res, x, { status: 201, message: 'Output logged' });
}));

r.patch('/outputs/:id', authorize('researcher'), validate(z.object({
    acknowledged: z.boolean().optional(),
    citations: z.coerce.number().int().min(0).optional()
})), h(async (req, res) => {
    const o = await one(
        'SELECT * FROM research_outputs WHERE id=$1 AND deleted_at IS NULL',
        [req.params.id]
    );

    if (!o) throw E.notFound('Output not found.');

    const p = await S.getProposal(o.proposal_id, req.user);

    S.requireOwner(req.user, p);

    await q(
        'UPDATE research_outputs SET acknowledged=COALESCE($1,acknowledged),citations=COALESCE($2,citations) WHERE id=$3',
        [req.body.acknowledged, req.body.citations, o.id]
    );

    await audit(
        undefined,
        req,
        'update output',
        'proposal',
        p.id,
        req.body
    );

    ok(res, null, { message: 'Output updated' });
}));

r.delete('/outputs/:id', authorize('researcher'), h(async (req, res) => {
    const o = await one(
        'SELECT * FROM research_outputs WHERE id=$1 AND deleted_at IS NULL',
        [req.params.id]
    );

    if (!o) throw E.notFound('Output not found.');

    const p = await S.getProposal(o.proposal_id, req.user);

    S.requireOwner(req.user, p);

    await q(
        'UPDATE research_outputs SET deleted_at=now() WHERE id=$1',
        [o.id]
    );

    await audit(undefined, req, 'archive output', 'proposal', p.id);

    ok(res, null, { message: 'Output archived' });
}));

r.post('/proposals/:id/close', authorize('researcher'), validate(z.object({
    final_report: z.string().trim().min(20, 'Write a final report (at least 20 characters)')
})), h(async (req, res) => {
    const c = await tx(async db => {
        const p = await S.getProposal(req.params.id, req.user, { lock: true, db });

        S.requireOwner(req.user, p);
        S.assertTransition(p.status, 'closed');

        if (+(
            await one(
                "SELECT (SELECT count(*) FROM expenses WHERE proposal_id=$1 AND status='pending' AND deleted_at IS NULL)+(SELECT count(*) FROM budget_transfers WHERE proposal_id=$1 AND status='pending') n",
                [p.id],
                db
            )
        ).n) {
            throw E.unproc('Resolve pending expenses and transfers before closing.');
        }

        const f = await S.finance(p.id, db);
        const unused = +(p.awarded_amount - f.spent).toFixed(2);

        const c = await one(
            'INSERT INTO grant_closures(proposal_id,final_report,total_spent,unused_funds,unused_status,closed_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',
            [
                p.id,
                req.body.final_report,
                f.spent,
                unused,
                unused > 0 ? 'pending_return' : 'none',
                req.user.id
            ],
            db
        );

        await q(
            "UPDATE proposals SET status='closed' WHERE id=$1",
            [p.id],
            db
        );

        await history(
            db,
            'proposal',
            p.id,
            'awarded',
            'closed',
            req.user.id,
            'Grant closed'
        );

        await audit(
            db,
            req,
            'close grant',
            'proposal',
            p.id,
            { unused }
        );

        await notify(
            db,
            (await q("SELECT id FROM users WHERE role='finance'", [], db)).rows.map(x => x.id),
            'Grant closed',
            'Proposal #' + p.id + ' closed with $' + unused + ' unused.',
            '/proposals/' + p.id
        );

        return c;
    });

    ok(res, c, { message: 'Grant closed' });
}));

r.patch('/proposals/:id/closure/returned', authorize('finance'), h(async (req, res) => {
    const p = await S.getProposal(req.params.id, req.user);

    const c = await one(
        "UPDATE grant_closures SET unused_status='returned' WHERE proposal_id=$1 AND unused_status='pending_return' RETURNING id",
        [p.id]
    );

    if (!c) {
        throw E.conflict('There are no unused funds waiting to be returned.');
    }

    await audit(undefined, req, 'unused funds returned', 'proposal', p.id);

    ok(res, null, { message: 'Unused funds marked as returned' });
}));

module.exports = r;
