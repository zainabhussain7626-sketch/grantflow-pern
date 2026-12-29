
// Demo data: users for every role, two open calls, one draft, one in review and one awarded grant with finance activity.

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const { pool, q, one, tx } = require('../src/db');
const cfg = require('../src/config');

const { audit, history } = require('../src/utils/audit');

const sys = {
    user: null,
    ip: 'seed'
};

(async () => {
    try {
        if ((await one('SELECT count(*)::int c FROM users')).c) {
            console.log('Database already has users. Run "npm run setup" to reset and reseed.');
            return;
        }

        const pw = await bcrypt.hash('Passw0rd!', 10);

        await tx(async db => {
            const dep = {};

            for (const n of [
                'Computer Science',
                'Environmental Science',
                'Public Health'
            ]) {
                dep[n] = (
                    await one(
                        'INSERT INTO departments(name) VALUES($1) RETURNING id',
                        [n],
                        db
                    )
                ).id;
            }

            const U = async (name, email, role, d, exp) => (
                await one(
                    'INSERT INTO users(name,email,password_hash,role,department_id,expertise,previous_grants) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',
                    [
                        name,
                        email,
                        pw,
                        role,
                        dep[d] || null,
                        exp,
                        role === 'researcher'
                            ? 'Seed grant 2023 (completed)'
                            : ''
                    ],
                    db
                )
            ).id;

            const admin = await U(
                'Amina Rahman',
                'admin@grantflow.test',
                'admin',
                'Computer Science',
                []
            );

            const omar = await U(
                'Dr. Omar Siddiqui',
                'researcher@grantflow.test',
                'researcher',
                'Computer Science',
                ['machine learning', 'remote sensing']
            );

            const sana = await U(
                'Dr. Sana Malik',
                'researcher2@grantflow.test',
                'researcher',
                'Environmental Science',
                ['water', 'public health']
            );

            const hana = await U(
                'Prof. Hana Qureshi',
                'supervisor@grantflow.test',
                'supervisor',
                'Computer Science',
                []
            );

            const env = await U(
                'Prof. Imran Ali',
                'supervisor2@grantflow.test',
                'supervisor',
                'Environmental Science',
                []
            );

            const lena = await U(
                'Dr. Lena Park',
                'reviewer@grantflow.test',
                'reviewer',
                'Environmental Science',
                ['climate', 'remote sensing', 'hydrology', 'flood']
            );

            const ravi = await U(
                'Dr. Ravi Nair',
                'reviewer2@grantflow.test',
                'reviewer',
                'Computer Science',
                ['machine learning', 'data', 'software']
            );

            const eth = await U(
                'Dr. Marcus Webb',
                'ethics@grantflow.test',
                'ethics',
                'Public Health',
                []
            );

            const fin = await U(
                'Sara Iqbal',
                'finance@grantflow.test',
                'finance',
                'Computer Science',
                []
            );

            await q(
                'UPDATE departments SET approver_id=$1 WHERE id=$2',
                [hana, dep['Computer Science']],
                db
            );

            await q(
                'UPDATE departments SET approver_id=$1 WHERE id=$2',
                [env, dep['Environmental Science']],
                db
            );

            const std = (
                await one(
                    "INSERT INTO proposal_templates(name) VALUES('Standard research proposal') RETURNING id",
                    [],
                    db
                )
            ).id;

            await q(
                "INSERT INTO proposal_templates(name,required_fields) VALUES('Short seed proposal','{abstract,objectives,methodology}')",
                [],
                db
            );

            const crit = [
                'Novelty',
                'Feasibility',
                'Impact',
                'Value for money'
            ];

            const mkCall = async (
                t,
                area,
                desc,
                elig,
                ceil,
                deadline,
                mode,
                docs,
                status = 'open'
            ) => {
                const c = (
                    await one(
                        'INSERT INTO funding_calls(title,research_area,description,eligibility,budget_ceiling,opens_on,deadline,review_mode,template_id,status,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id',
                        [
                            t,
                            area,
                            desc,
                            elig,
                            ceil,
                            '2026-09-01',
                            deadline,
                            mode,
                            std,
                            status,
                            admin
                        ],
                        db
                    )
                ).id;

                for (const d of docs) {
                    await q(
                        'INSERT INTO call_required_documents(call_id,name) VALUES($1,$2)',
                        [c, d],
                        db
                    );
                }

                for (const k of crit) {
                    await q(
                        'INSERT INTO call_criteria(call_id,name) VALUES($1,$2)',
                        [c, k],
                        db
                    );
                }

                return c;
            };

            const c1 = await mkCall(
                'Climate Resilience Seed Fund',
                'Environment',
                'Two-year projects that measure and reduce climate risk for communities.',
                'Full-time faculty with a PhD',
                60000,
                '2027-06-30',
                'blind',
                ['CV', 'Quotation']
            );

            const c2 = await mkCall(
                'Digital Health Innovation Grant',
                'Health',
                'Prototype tools that improve primary care access.',
                'Faculty or senior postdocs',
                45000,
                '2027-05-15',
                'identified',
                ['CV']
            );

            const c3 = await mkCall(
                'Open Science Infrastructure Grant',
                'Computing',
                'Shared datasets and software for open research.',
                'Any faculty member',
                50000,
                '2026-10-31',
                'identified',
                ['CV'],
                'closed'
            );

            const file = (pid, name, text) => {
                const d = path.join(cfg.uploadDir, String(pid));

                fs.mkdirSync(d, { recursive: true });

                fs.writeFileSync(
                    path.join(d, name),
                    text
                );
            };

            const doc = async (pid, cat, orig, uid) => {
                const s = 'seed-' + pid + '-' + cat + '.txt';

                file(
                    pid,
                    s,
                    'Sample ' + cat + ' document for demonstration.\n'
                );

                await q(
                    'INSERT INTO documents(proposal_id,category,original_name,stored_name,mime_type,size_bytes,uploaded_by) VALUES($1,$2,$3,$4,$5,$6,$7)',
                    [
                        pid,
                        cat,
                        orig,
                        s,
                        'text/plain',
                        40,
                        uid
                    ],
                    db
                );
            };

            const prop = async (
                call,
                owner,
                sup,
                title,
                fields,
                status,
                lines,
                extra = {}
            ) => {
                const p = (
                    await one(
                        'INSERT INTO proposals(call_id,owner_id,supervisor_id,title,abstract,objectives,methodology,timeline,outcomes,status,submitted_at,awarded_amount,decided_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id',
                        [
                            call,
                            owner,
                            sup,
                            title,
                            ...fields,
                            status,
                            status === 'draft' ? null : '2026-10-05',
                            extra.awarded || 0,
                            extra.awarded ? '2026-11-20' : null
                        ],
                        db
                    )
                ).id;

                for (const [h, d, a] of lines) {
                    await q(
                        'INSERT INTO budget_lines(proposal_id,head,description,amount) VALUES($1,$2,$3,$4)',
                        [p, h, d, a],
                        db
                    );
                }

                await history(
                    db,
                    'proposal',
                    p,
                    null,
                    'draft',
                    owner,
                    'Created'
                );

                return p;
            };

            // P1: complete draft, ready to submit

            const p1 = await prop(
                c1,
                omar,
                hana,
                'Flood Mapping from Satellite Imagery with Small Models',
                [
                    'We will build lightweight models that map flood extent from open satellite imagery so district offices can act within hours.',
                    'Build a labelled flood dataset; train compact segmentation models; deploy a district dashboard.',
                    'Transfer learning on remote sensing radar scenes for climate risk, validated against field surveys in two districts.',
                    'Months 1-6 data; 7-14 models; 15-24 deployment and training.',
                    'Open dataset, software package, two papers.'
                ],
                'draft',
                [
                    ['personnel', 'Research assistant (24 months)', 28000],
                    ['equipment', 'GPU workstation', 12000],
                    ['travel', 'Field surveys', 6000],
                    ['consumables', 'Cloud storage and labelling', 3000]
                ]
            );

            await doc(p1, 'cv', 'CV-Omar-Siddiqui.txt', omar);
            await doc(p1, 'quotation', 'GPU-quotation.txt', omar);

            // P3: in review (Sana), reviewer assigned

            const p3 = await prop(
                c2,
                sana,
                env,
                'Community Health Worker Triage App',
                [
                    'A phone app that helps community health workers triage common illnesses and refer patients.',
                    'Co-design the app; pilot in three clinics; measure referral accuracy.',
                    'Mixed-methods pilot with 90 patients and 12 health workers.',
                    'Months 1-4 design; 5-10 pilot; 11-12 evaluation.',
                    'Validated app, pilot report, one paper.'
                ],
                'in_review',
                [
                    ['personnel', 'Developer and nurse coordinator', 22000],
                    ['equipment', 'Tablets', 6000],
                    ['travel', 'Clinic visits', 4000],
                    ['consumables', 'Printing and data costs', 2000]
                ]
            );

            await doc(p3, 'cv', 'CV-Sana-Malik.txt', sana);

            await q(
                "INSERT INTO review_assignments(proposal_id,reviewer_id,assigned_by) VALUES($1,$2,$3)",
                [p3, ravi, admin],
                db
            );

            await history(
                db,
                'proposal',
                p3,
                'draft',
                'pending_approval',
                sana,
                'Submitted'
            );

            await history(
                db,
                'proposal',
                p3,
                'pending_approval',
                'in_review',
                env,
                'Approved by supervisor'
            );

            // P2: awarded grant with activity

            const p2 = await prop(
                c3,
                omar,
                hana,
                'Open Dataset of University Research Software',
                [
                    'We will catalogue and archive research software and data produced by our university so others can reuse it.',
                    'Create a searchable catalogue; archive 200 software packages; train staff.',
                    'Survey of departments, metadata harvesting scripts and a hosted repository.',
                    'Months 1-3 survey; 4-9 harvesting; 10-12 training.',
                    'Public catalogue, dataset, software, thesis.'
                ],
                'awarded',
                [
                    ['personnel', 'Data steward', 20000],
                    ['equipment', 'Server', 12000],
                    ['travel', 'Workshops', 5000],
                    ['consumables', 'Hosting', 3000]
                ],
                { awarded: 40000 }
            );

            await doc(p2, 'cv', 'CV-Omar-Siddiqui.txt', omar);

            for (const [h, a] of [
                ['personnel', 20000],
                ['equipment', 12000],
                ['travel', 5000],
                ['consumables', 3000]
            ]) {
                await q(
                    'INSERT INTO award_budget(proposal_id,head,allocated) VALUES($1,$2,$3)',
                    [p2, h, a],
                    db
                );
            }

            await history(
                db,
                'proposal',
                p2,
                'draft',
                'pending_approval',
                omar,
                'Submitted'
            );

            await history(
                db,
                'proposal',
                p2,
                'pending_approval',
                'in_review',
                hana,
                'Approved by supervisor'
            );

            await history(
                db,
                'proposal',
                p2,
                'in_review',
                'awarded',
                admin,
                'Strong reviews'
            );

            const ra = (
                await one(
                    "INSERT INTO review_assignments(proposal_id,reviewer_id,assigned_by,status,comments,total_score,completed_at,assigned_at) VALUES($1,$2,$3,'scored','Clear plan and good value.',8.1,'2026-11-10','2026-11-01') RETURNING id",
                    [p2, ravi, admin],
                    db
                )
            ).id;

            const cr = (
                await q(
                    'SELECT id FROM call_criteria WHERE call_id=$1 ORDER BY id',
                    [c3],
                    db
                )
            ).rows;

            for (const [i, s] of [8, 8, 9, 7].entries()) {
                await q(
                    'INSERT INTO review_scores(assignment_id,criterion_id,score) VALUES($1,$2,$3)',
                    [ra, cr[i].id, s],
                    db
                );
            }

            const e = (
                await one(
                    "INSERT INTO ethics_applications(proposal_id,risk_category,description,checklist,status,reviewer_note,created_by,decided_by,decided_at) VALUES($1,'minimal','Survey of staff about software practices; no sensitive data.','{\"consent_obtained\":true,\"data_protection\":true,\"anonymised\":true}','approved','Approved.',$2,$3,'2026-12-01') RETURNING id",
                    [p2, omar, eth],
                    db
                )
            ).id;

            await history(
                db,
                'ethics',
                e,
                null,
                'submitted',
                omar
            );

            await history(
                db,
                'ethics',
                e,
                'submitted',
                'approved',
                eth
            );

            await doc(p2, 'ethics_consent', 'Consent-form.txt', omar);

            const m1 = (
                await one(
                    "INSERT INTO milestones(proposal_id,title,due_date,status,completed_at) VALUES($1,'Department survey complete','2026-12-15','done','2026-12-14') RETURNING id",
                    [p2],
                    db
                )
            ).id;

            await q(
                "INSERT INTO milestones(proposal_id,title,due_date) VALUES($1,'Metadata harvesting prototype','2026-12-10')",
                [p2],
                db
            );

            await q(
                "INSERT INTO milestones(proposal_id,title,due_date) VALUES($1,'Repository launch','2027-03-30')",
                [p2],
                db
            );

            await q(
                'INSERT INTO installments(proposal_id,milestone_id,label,amount,released_by) VALUES($1,$2,$3,$4,$5)',
                [p2, m1, 'Installment 1', 15000, fin],
                db
            );

            await q(
                "INSERT INTO expenses(proposal_id,head,amount,description,status,requested_by,decided_by,decided_at) VALUES($1,'travel',3000,'Workshop travel','approved',$2,$3,now())",
                [p2, omar, fin],
                db
            );

            await q(
                "INSERT INTO expenses(proposal_id,head,amount,description,requested_by) VALUES($1,'equipment',1200,'Backup drives',$2)",
                [p2, omar],
                db
            );

            await q(
                "INSERT INTO progress_reports(proposal_id,type,period,summary,submitted_by) VALUES($1,'technical','Month 1-3','Survey finished; 14 of 16 departments responded.',$2)",
                [p2, omar],
                db
            );

            await q(
                "INSERT INTO research_outputs(proposal_id,type,title,citations,acknowledged,published_on) VALUES($1,'dataset','University software inventory 2026',4,true,'2026-12-05')",
                [p2],
                db
            );

            await q(
                "INSERT INTO research_outputs(proposal_id,type,title,acknowledged) VALUES($1,'paper','Research software in universities: a survey',false)",
                [p2],
                db
            );

            for (const [a, en, id, d] of [
                ['create', 'funding_call', c1, {}],
                ['submit', 'proposal', p2, {}],
                ['decision awarded', 'proposal', p2, { amount: 40000 }],
                ['release installment', 'proposal', p2, { amount: 15000 }]
            ]) {
                await audit(
                    db,
                    {
                        user: {
                            id: admin,
                            name: 'Amina Rahman',
                            role: 'admin'
                        },
                        ip: 'seed'
                    },
                    a,
                    en,
                    id,
                    d
                );
            }
        });

        console.log(
            'Demo data created. Sign in as admin@grantflow.test / Passw0rd!'
        );

    } catch (e) {
        console.error(e);
        process.exitCode = 1;

    } finally {
        await pool.end();
    }
})();
