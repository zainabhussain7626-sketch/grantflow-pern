
const { q, one } = require('../db');
const { E } = require('../utils/http');

// Allowed proposal status changes (anything else is rejected with 409).
const TRANSITIONS = {
    draft: ['pending_approval'],
    revision_requested: ['pending_approval'],
    pending_approval: ['in_review', 'revision_requested'],
    in_review: ['awarded', 'rejected', 'revision_requested'],
    awarded: ['closed'],
    rejected: [],
    closed: []
};

const assertTransition = (from, to) => {
    if (!(TRANSITIONS[from] || []).includes(to)) {
        throw E.conflict(`A proposal cannot move from "${from}" to "${to}".`);
    }
};

async function canView(u, p) {
    switch (u.role) {
        case 'admin':
            return true;

        case 'researcher':
            return p.owner_id === u.id || !!(await one(
                'SELECT 1 x FROM proposal_team WHERE proposal_id=$1 AND user_id=$2',
                [p.id, u.id]
            ));

        case 'supervisor':
            return p.supervisor_id === u.id;

        case 'reviewer':
            return !!(await one(
                'SELECT 1 x FROM review_assignments WHERE proposal_id=$1 AND reviewer_id=$2',
                [p.id, u.id]
            ));

        default:
            return ['awarded', 'closed'].includes(p.status);
    }
}

// Loads a proposal and enforces object-level access (prevents reading other people's proposals by guessing ids).
async function getProposal(id, user, { lock = false, db } = {}) {
    if (!/^\d+$/.test(String(id))) {
        throw E.bad('Invalid proposal id.');
    }

    const p = await one(
        `SELECT p.*,c.review_mode,c.budget_ceiling,c.deadline,c.title call_title,c.status call_status FROM proposals p JOIN funding_calls c ON c.id=p.call_id WHERE p.id=$1 AND p.deleted_at IS NULL${lock ? ' FOR UPDATE OF p' : ''}`,
        [id],
        db
    );

    if (!p) {
        throw E.notFound('Proposal not found.');
    }

    if (!(await canView(user, p))) {
        throw E.forbid('You do not have access to this proposal.');
    }

    return p;
}

const requireOwner = (u, p) => {
    if (u.role !== 'admin' && p.owner_id !== u.id) {
        throw E.forbid('Only the proposal owner can do this.');
    }
};

const requireAwarded = p => {
    if (!['awarded', 'closed'].includes(p.status)) {
        throw E.conflict('This is only available after the proposal is awarded.');
    }
};

const requireActiveGrant = p => {
    if (p.status !== 'awarded') {
        throw E.conflict('This grant is not active (it must be awarded and not closed).');
    }
};

const requireSupervisor = (u, p) => {
    if (u.role !== 'admin' && p.supervisor_id !== u.id) {
        throw E.forbid('You are not the assigned supervisor for this proposal.');
    }
};

async function budgetTotals(id, db) {
    const r = (await q(
        'SELECT head,COALESCE(sum(amount),0) amount FROM budget_lines WHERE proposal_id=$1 GROUP BY head',
        [id],
        db
    )).rows;

    return {
        byHead: Object.fromEntries(r.map(x => [x.head, x.amount])),
        total: r.reduce((a, x) => a + x.amount, 0)
    };
}

// Approved spending per head, total spending and total released funds for an awarded grant.
async function finance(id, db) {
    const alloc = (await q(
        'SELECT head,allocated FROM award_budget WHERE proposal_id=$1',
        [id],
        db
    )).rows;

    const sp = (await q(
        "SELECT head,COALESCE(sum(amount),0) s FROM expenses WHERE proposal_id=$1 AND status='approved' AND deleted_at IS NULL GROUP BY head",
        [id],
        db
    )).rows;

    const rel = (await one(
        'SELECT COALESCE(sum(amount),0) r FROM installments WHERE proposal_id=$1',
        [id],
        db
    )).r;

    const heads = alloc.map(a => ({
        head: a.head,
        allocated: a.allocated,
        spent: sp.find(s => s.head === a.head)?.s || 0
    }));

    return {
        heads,
        released: rel,
        spent: heads.reduce((a, h) => a + h.spent, 0)
    };
}

module.exports = {
    assertTransition,
    getProposal,
    requireOwner,
    requireAwarded,
    requireActiveGrant,
    requireSupervisor,
    budgetTotals,
    finance
};
