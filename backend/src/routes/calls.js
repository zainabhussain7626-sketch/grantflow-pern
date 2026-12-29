
const r = require('express').Router();
const { z } = require('zod');
const { q, one, tx } = require('../db');
const { ok, h, E } = require('../utils/http');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { audit } = require('../utils/audit');
const { paged } = require('../utils/paging');

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date');

const arr = v => Array.isArray(v)
    ? v
    : String(v || '').split(',').map(s => s.trim()).filter(Boolean);

const call = z.object({
    title: z.string().trim().min(3, 'Enter a title'),
    research_area: z.string().trim().default(''),
    description: z.string().default(''),
    eligibility: z.string().default(''),
    budget_ceiling: z.coerce.number().positive('Ceiling must be above zero'),
    opens_on: date.optional(),
    deadline: date,
    review_mode: z.enum(['blind', 'identified']).default('identified'),
    template_id: z.coerce.number().int().positive().nullable().optional().or(
        z.literal('').transform(() => null)
    ),
    required_documents: z.any().optional(),
    criteria: z.any().optional()
});

r.use(authenticate);

r.get('/', h(async (req, res) => {
    const w = ['c.deleted_at IS NULL'];
    const p = [];

    const { status, area, q: s } = req.query;

    if (req.query.archived === 'true' && req.user.role === 'admin') {
        w[0] = 'c.deleted_at IS NOT NULL';
    }

    if (status) {
        p.push(status);
        w.push(`c.status=$${p.length}`);
    }

    if (area) {
        p.push(area);
        w.push(`c.research_area=$${p.length}`);
    }

    if (s) {
        p.push('%' + s + '%');
        w.push(`(c.title ILIKE $${p.length} OR c.description ILIKE $${p.length})`);
    }

    const { rows, meta } = await paged(req, {
        select: `c.id,c.title,c.research_area,c.description,c.eligibility,c.budget_ceiling,c.opens_on,c.deadline,c.review_mode,c.status,(SELECT count(*)::int FROM proposals x WHERE x.call_id=c.id AND x.deleted_at IS NULL AND x.status<>'draft') submissions,
  (SELECT COALESCE(array_agg(name ORDER BY id),'{}') FROM call_required_documents d WHERE d.call_id=c.id) required_documents`,
        from: 'funding_calls c',
        where: w,
        params: p,
        sorts: {
            deadline: 'c.deadline',
            title: 'c.title',
            ceiling: 'c.budget_ceiling',
            created: 'c.created_at'
        },
        defaultSort: 'deadline:asc'
    });

    ok(res, rows, { meta });
}));

r.get('/:id', h(async (req, res) => {
    const c = await one(
        'SELECT * FROM funding_calls WHERE id=$1 AND deleted_at IS NULL',
        [req.params.id]
    );

    if (!c) throw E.notFound('Funding call not found.');

    c.required_documents = (
        await q(
            'SELECT name FROM call_required_documents WHERE call_id=$1 ORDER BY id',
            [c.id]
        )
    ).rows.map(x => x.name);

    c.criteria = (
        await q(
            'SELECT id,name,weight,max_score FROM call_criteria WHERE call_id=$1 ORDER BY id',
            [c.id]
        )
    ).rows;

    ok(res, c);
}));

r.post('/', authorize(), validate(call), h(async (req, res) => {
    const b = req.body;

    if (b.deadline < (b.opens_on || new Date().toISOString().slice(0, 10))) {
        throw E.bad('The deadline must be after the opening date.');
    }

    const crit = (
        Array.isArray(b.criteria) && b.criteria.length
            ? b.criteria
            : arr(b.criteria || 'Novelty,Feasibility,Impact,Value for money')
    ).map(c => typeof c === 'string'
        ? { name: c, weight: 1, max_score: 10 }
        : c
    );

    const c = await tx(async db => {
        const c = await one(
            'INSERT INTO funding_calls(title,research_area,description,eligibility,budget_ceiling,opens_on,deadline,review_mode,template_id,created_by) VALUES($1,$2,$3,$4,$5,COALESCE($6,CURRENT_DATE),$7,$8,$9,$10) RETURNING *',
            [
                b.title,
                b.research_area,
                b.description,
                b.eligibility,
                b.budget_ceiling,
                b.opens_on,
                b.deadline,
                b.review_mode,
                b.template_id || null,
                req.user.id
            ],
            db
        );

        for (const d of arr(b.required_documents)) {
            await q(
                'INSERT INTO call_required_documents(call_id,name) VALUES($1,$2) ON CONFLICT DO NOTHING',
                [c.id, d],
                db
            );
        }

        for (const k of crit) {
            await q(
                'INSERT INTO call_criteria(call_id,name,weight,max_score) VALUES($1,$2,$3,$4)',
                [c.id, k.name, k.weight || 1, k.max_score || 10],
                db
            );
        }

        await audit(db, req, 'create', 'funding_call', c.id, { title: c.title });

        return c;
    });

    ok(res, c, { status: 201, message: 'Funding call published' });
}));

r.put('/:id', authorize(), validate(call.partial().extend({
    status: z.enum(['open', 'closed']).optional()
})), h(async (req, res) => {
    const b = req.body;

    const c = await one(
        `UPDATE funding_calls SET title=COALESCE($1,title),research_area=COALESCE($2,research_area),description=COALESCE($3,description),eligibility=COALESCE($4,eligibility),budget_ceiling=COALESCE($5,budget_ceiling),
  deadline=COALESCE($6,deadline),status=COALESCE($7,status) WHERE id=$8 AND deleted_at IS NULL RETURNING *`,
        [
            b.title,
            b.research_area,
            b.description,
            b.eligibility,
            b.budget_ceiling,
            b.deadline,
            b.status,
            req.params.id
        ]
    );

    if (!c) throw E.notFound('Funding call not found.');

    await audit(undefined, req, 'update', 'funding_call', c.id, b);

    ok(res, c, { message: 'Funding call updated' });
}));

r.delete('/:id', authorize(), h(async (req, res) => {
    const c = await one(
        'UPDATE funding_calls SET deleted_at=now(),status=\'closed\' WHERE id=$1 AND deleted_at IS NULL RETURNING id',
        [req.params.id]
    );

    if (!c) throw E.notFound('Funding call not found.');

    await audit(undefined, req, 'archive', 'funding_call', c.id);

    ok(res, null, { message: 'Funding call archived' });
}));

r.post('/:id/restore', authorize(), h(async (req, res) => {
    const c = await one(
        'UPDATE funding_calls SET deleted_at=NULL WHERE id=$1 RETURNING id',
        [req.params.id]
    );

    if (!c) throw E.notFound('Funding call not found.');

    await audit(undefined, req, 'restore', 'funding_call', c.id);

    ok(res, null, { message: 'Funding call restored' });
}));

module.exports = r;
