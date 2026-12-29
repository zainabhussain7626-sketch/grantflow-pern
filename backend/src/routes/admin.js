
const r = require('express').Router();
const { z } = require('zod');
const { q, one, tx } = require('../db');
const { ok, h, E } = require('../utils/http');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { audit } = require('../utils/audit');
const { paged } = require('../utils/paging');

r.get('/meta', h(async (req, res) => {
    ok(res, {
        departments: (
            await q(
                'SELECT d.id,d.name,d.approver_id,u.name approver FROM departments d LEFT JOIN users u ON u.id=d.approver_id ORDER BY d.name'
            )
        ).rows,

        templates: (
            await q(
                'SELECT id,name,required_fields FROM proposal_templates ORDER BY name'
            )
        ).rows
    });
}));

r.use(authenticate);

r.get(
    '/users/directory',
    authorize('researcher'),
    h(async (req, res) => ok(
        res,
        (
            await q(
                "SELECT id,name,email,role,expertise FROM users WHERE is_active AND ($1='' OR name ILIKE '%'||$1||'%' OR email ILIKE '%'||$1||'%') ORDER BY name LIMIT 20",
                [req.query.q || '']
            )
        ).rows
    ))
);

r.get('/users', authorize(), h(async (req, res) => {
    const w = [];
    const p = [];

    if (req.query.role) {
        p.push(req.query.role);
        w.push(`u.role=$${p.length}`);
    }

    if (req.query.q) {
        p.push('%' + req.query.q + '%');
        w.push(`(u.name ILIKE $${p.length} OR u.email ILIKE $${p.length})`);
    }

    const { rows, meta } = await paged(req, {
        select: 'u.id,u.name,u.email,u.role,u.is_active,d.name department,u.expertise,u.created_at',
        from: 'users u LEFT JOIN departments d ON d.id=u.department_id',
        where: w,
        params: p,
        sorts: {
            name: 'u.name',
            role: 'u.role',
            created: 'u.created_at'
        },
        defaultSort: 'name:asc'
    });

    ok(res, rows, { meta });
}));

r.patch(
    '/users/:id',
    authorize(),
    validate(
        z.object({
            role: z.enum([
                'researcher',
                'supervisor',
                'reviewer',
                'ethics',
                'finance',
                'admin'
            ]).optional(),

            is_active: z.boolean().optional(),

            department_id: z.coerce.number()
                .int()
                .positive()
                .nullable()
                .optional()
        })
    ),
    h(async (req, res) => {
        if (
            +req.params.id === req.user.id &&
            (
                req.body.is_active === false ||
                (req.body.role && req.body.role !== 'admin')
            )
        ) {
            throw E.conflict('You cannot remove your own admin access.');
        }

        const u = await one(
            'UPDATE users SET role=COALESCE($1,role),is_active=COALESCE($2,is_active),department_id=COALESCE($3,department_id) WHERE id=$4 RETURNING id,name,role,is_active',
            [
                req.body.role,
                req.body.is_active,
                req.body.department_id,
                req.params.id
            ]
        );

        if (!u) {
            throw E.notFound('User not found.');
        }

        await audit(undefined, req, 'update user', 'user', u.id, req.body);

        ok(res, u, { message: 'User updated' });
    })
);

const dept = z.object({
    name: z.string().trim().min(2, 'Enter a department name'),
    approver_id: z.coerce.number().int().positive().nullable().optional()
});

r.post(
    '/departments',
    authorize(),
    validate(dept),
    h(async (req, res) => {
        const d = await one(
            'INSERT INTO departments(name,approver_id) VALUES($1,$2) RETURNING *',
            [req.body.name, req.body.approver_id || null]
        );

        await audit(undefined, req, 'create', 'department', d.id, req.body);

        ok(res, d, {
            status: 201,
            message: 'Department created'
        });
    })
);

r.put(
    '/departments/:id',
    authorize(),
    validate(dept),
    h(async (req, res) => {
        const d = await one(
            'UPDATE departments SET name=$1,approver_id=$2 WHERE id=$3 RETURNING *',
            [
                req.body.name,
                req.body.approver_id || null,
                req.params.id
            ]
        );

        if (!d) {
            throw E.notFound('Department not found.');
        }

        await audit(undefined, req, 'update', 'department', d.id, req.body);

        ok(res, d, { message: 'Department updated' });
    })
);

const tpl = z.object({
    name: z.string().trim().min(2),
    required_fields: z.array(
        z.enum([
            'abstract',
            'objectives',
            'methodology',
            'timeline',
            'outcomes'
        ])
    ).min(1)
});

r.post(
    '/templates',
    authorize(),
    validate(tpl),
    h(async (req, res) => {
        const t = await one(
            'INSERT INTO proposal_templates(name,required_fields) VALUES($1,$2) RETURNING *',
            [req.body.name, req.body.required_fields]
        );

        await audit(undefined, req, 'create', 'template', t.id, req.body);

        ok(res, t, {
            status: 201,
            message: 'Template created'
        });
    })
);

r.put(
    '/templates/:id',
    authorize(),
    validate(tpl),
    h(async (req, res) => {
        const t = await one(
            'UPDATE proposal_templates SET name=$1,required_fields=$2 WHERE id=$3 RETURNING *',
            [
                req.body.name,
                req.body.required_fields,
                req.params.id
            ]
        );

        if (!t) {
            throw E.notFound('Template not found.');
        }

        await audit(undefined, req, 'update', 'template', t.id, req.body);

        ok(res, t, { message: 'Template updated' });
    })
);

module.exports = r;
