
const r = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { q, one } = require('../db');
const { ok, h, E } = require('../utils/http');

const { sign, authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { audit } = require('../utils/audit');

const list = v =>
    Array.isArray(v)
        ? v
        : String(v || '').split(',').map(s => s.trim()).filter(Boolean);

const reg = z.object({
    name: z.string().trim().min(2, 'Enter your full name'),
    email: z.string().trim().toLowerCase().email('Enter a valid email'),
    password: z.string().min(8, 'Password must be at least 8 characters'),

    role: z.enum([
        'researcher',
        'supervisor',
        'reviewer',
        'ethics',
        'finance'
    ]),

    department_id: z.coerce.number()
        .int()
        .positive()
        .optional()
        .nullable()
        .or(z.literal('').transform(() => null)),

    expertise: z.any().optional()
});

const pub = u => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    department_id: u.department_id,
    expertise: u.expertise
});

r.post(
    '/register',
    validate(reg),
    h(async (req, res) => {
        const b = req.body;

        if (
            await one(
                'SELECT 1 x FROM users WHERE email=$1',
                [b.email]
            )
        ) {
            throw E.conflict('That email is already registered.');
        }

        const u = await one(
            'INSERT INTO users(name,email,password_hash,role,department_id,expertise) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',
            [
                b.name,
                b.email,
                await bcrypt.hash(b.password, 10),
                b.role,
                b.department_id || null,
                list(b.expertise)
            ]
        );

        req.user = u;

        await audit(undefined, req, 'register', 'user', u.id);

        ok(
            res,
            {
                token: sign(u),
                user: pub(u)
            },
            {
                message: 'Account created',
                status: 201
            }
        );
    })
);

r.post(
    '/login',
    validate(
        z.object({
            email: z.string().trim().toLowerCase().email('Enter a valid email'),
            password: z.string().min(1, 'Enter your password')
        })
    ),
    h(async (req, res) => {
        const u = await one(
            'SELECT * FROM users WHERE email=$1',
            [req.body.email]
        );

        if (
            !u ||
            !u.is_active ||
            !(await bcrypt.compare(req.body.password, u.password_hash))
        ) {
            throw E.unauth('Email or password is incorrect.');
        }

        req.user = u;

        await audit(undefined, req, 'login', 'user', u.id);

        ok(
            res,
            {
                token: sign(u),
                user: pub(u)
            },
            { message: 'Signed in' }
        );
    })
);

r.get(
    '/me',
    authenticate,
    h(async (req, res) => ok(
        res,
        await one(
            'SELECT u.id,u.name,u.email,u.role,u.department_id,d.name department,u.expertise,u.previous_grants FROM users u LEFT JOIN departments d ON d.id=u.department_id WHERE u.id=$1',
            [req.user.id]
        )
    ))
);

r.put(
    '/profile',
    authenticate,
    validate(
        z.object({
            name: z.string().trim().min(2).optional(),
            expertise: z.any().optional(),
            previous_grants: z.string().optional(),
            department_id: z.coerce.number()
                .int()
                .positive()
                .optional()
                .nullable()
        })
    ),
    h(async (req, res) => {
        const b = req.body;

        await q(
            'UPDATE users SET name=COALESCE($1,name),expertise=COALESCE($2,expertise),previous_grants=COALESCE($3,previous_grants),department_id=COALESCE($4,department_id) WHERE id=$5',
            [
                b.name,
                b.expertise !== undefined ? list(b.expertise) : null,
                b.previous_grants,
                b.department_id,
                req.user.id
            ]
        );

        await audit(undefined, req, 'update profile', 'user', req.user.id);

        ok(res, null, { message: 'Profile updated' });
    })
);

module.exports = r;
