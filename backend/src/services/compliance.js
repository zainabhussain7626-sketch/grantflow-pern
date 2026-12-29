
const { q, one } = require('../db');
const { budgetTotals, finance } = require('./proposals');

// Rule-based compliance score. Pre-submission checks use weights too; post-award checks add ethics and financial rules.

module.exports = async function compliance(p) {
    const call = await one(
        'SELECT c.*,t.required_fields FROM funding_calls c LEFT JOIN proposal_templates t ON t.id=c.template_id WHERE c.id=$1',
        [p.call_id]
    );

    const fields = call.required_fields || [
        'abstract',
        'objectives',
        'methodology',
        'timeline',
        'outcomes'
    ];

    const ch = [];
    const add = (t, ok, w, stage = 'submission') => ch.push({ t, ok, w, stage });

    const { total } = await budgetTotals(p.id);

    const docs = (await q(
        'SELECT lower(category) c FROM documents WHERE proposal_id=$1 AND deleted_at IS NULL',
        [p.id]
    )).rows.map(r => r.c);

    const req = (await q(
        'SELECT name FROM call_required_documents WHERE call_id=$1',
        [p.call_id]
    )).rows.map(r => r.name);

    add(
        'Required sections complete (' + fields.join(', ') + ')',
        fields.every(f => (p[f] || '').trim().length > 0),
        2
    );

    add(
        'Budget entered and within the call ceiling (' + call.budget_ceiling + ')',
        total > 0 && total <= call.budget_ceiling,
        2
    );

    for (const r of req) {
        add(
            'Required document uploaded: ' + r,
            docs.includes(r.toLowerCase()),
            1
        );
    }

    if (['awarded', 'closed'].includes(p.status)) {
        const eth = (await q(
            'SELECT status FROM ethics_applications WHERE proposal_id=$1',
            [p.id]
        )).rows;

        add(
            'Ethics approval granted',
            eth.some(e => ['approved', 'conditional'].includes(e.status)),
            3,
            'award'
        );

        add(
            'Ethics consent document uploaded',
            docs.includes('ethics_consent'),
            1,
            'award'
        );

        const f = await finance(p.id);

        add(
            'No budget head overspent',
            f.heads.every(h => h.spent <= h.allocated),
            2,
            'award'
        );

        add(
            'Funds released by installment',
            f.released > 0,
            1,
            'award'
        );

        const m = (await q(
            'SELECT status,due_date FROM milestones WHERE proposal_id=$1',
            [p.id]
        )).rows;

        const today = new Date().toISOString().slice(0, 10);

        add(
            'Milestones defined',
            m.length > 0,
            1,
            'award'
        );

        add(
            'No overdue milestones',
            !m.some(x => x.status === 'open' && x.due_date < today),
            2,
            'award'
        );

        add(
            'Progress report filed',
            +(await one(
                'SELECT count(*)::int c FROM progress_reports WHERE proposal_id=$1',
                [p.id]
            )).c > 0,
            1,
            'award'
        );

        const o = (await q(
            'SELECT acknowledged FROM research_outputs WHERE proposal_id=$1 AND deleted_at IS NULL',
            [p.id]
        )).rows;

        add(
            'Publication acknowledgement confirmed for all outputs',
            o.length > 0 && o.every(x => x.acknowledged),
            1,
            'award'
        );
    }

    const W = ch.reduce((a, x) => a + x.w, 0);
    const G = ch.filter(x => x.ok).reduce((a, x) => a + x.w, 0);

    return {
        score: W ? Math.round(100 * G / W) : 0,
        checks: ch,
        submittable: ch.filter(c => c.stage === 'submission').every(c => c.ok)
    };
};
