
// Single source for the Postman collection and docs/API.md.
// [group, name, method, path, who, body, description]

const J = o => JSON.stringify(o, null, 2);

const L = r => ({
    email: r + '@grantflow.test',
    password: 'Passw0rd!'
});

module.exports = [
    [
        'Auth',
        'Register',
        'POST',
        '/auth/register',
        'public',
        J({
            name: 'New Researcher',
            email: 'new@example.com',
            password: 'Passw0rd!',
            role: 'researcher',
            department_id: 1,
            expertise: 'climate, data'
        }),
        'Create an account (any role except admin)'
    ],

    ...[
        'admin',
        'researcher',
        'researcher2',
        'supervisor',
        'supervisor2',
        'reviewer',
        'reviewer2',
        'ethics',
        'finance'
    ].map(r => [
        'Auth',
        'Login as ' + r,
        'POST',
        '/auth/login',
        'public',
        J(L(r)),
        'Returns a JWT; the Postman test saves it to {{token}}'
    ]),

    [
        'Auth',
        'Current user',
        'GET',
        '/auth/me',
        'any',
        null,
        'Profile of the signed-in user'
    ],

    [
        'Auth',
        'Update profile',
        'PUT',
        '/auth/profile',
        'any',
        J({
            expertise: 'climate, remote sensing',
            previous_grants: 'Seed grant 2023'
        }),
        'Update expertise and previous grants'
    ],

    [
        'Setup',
        'Meta (departments, templates)',
        'GET',
        '/meta',
        'public',
        null,
        'Lookup data for forms'
    ],

    [
        'Setup',
        'List users',
        'GET',
        '/users?q=&role=&page=1&limit=10&sort=name:asc',
        'admin',
        null,
        'Search, filter, sort, paginate users'
    ],

    [
        'Setup',
        'Update user',
        'PATCH',
        '/users/:id',
        'admin',
        J({
            role: 'reviewer',
            is_active: true
        }),
        'Change role or deactivate'
    ],

    [
        'Setup',
        'Create department',
        'POST',
        '/departments',
        'admin',
        J({
            name: 'Physics',
            approver_id: 4
        }),
        'Department with approval authority'
    ],

    [
        'Setup',
        'Update department',
        'PUT',
        '/departments/:id',
        'admin',
        J({
            name: 'Physics',
            approver_id: 4
        }),
        'Change approver'
    ],

    [
        'Setup',
        'Create proposal template',
        'POST',
        '/templates',
        'admin',
        J({
            name: 'Short template',
            required_fields: ['abstract', 'objectives']
        }),
        'Configurable required sections'
    ],

    [
        'Setup',
        'User directory',
        'GET',
        '/users/directory?q=omar',
        'researcher',
        null,
        'Find people to invite to a team'
    ],

    [
        'Calls',
        'List calls',
        'GET',
        '/calls?status=open&q=&area=&sort=deadline:asc&page=1&limit=10',
        'any',
        null,
        'Search, filter, sort, paginate'
    ],

    [
        'Calls',
        'Get call',
        'GET',
        '/calls/:id',
        'any',
        null,
        'Includes criteria and required documents'
    ],

    [
        'Calls',
        'Create call',
        'POST',
        '/calls',
        'admin',
        J({
            title: 'Ocean Science Grant',
            research_area: 'Environment',
            description: 'Marine research',
            eligibility: 'Faculty',
            budget_ceiling: 50000,
            deadline: '2027-08-31',
            review_mode: 'blind',
            template_id: 1,
            required_documents: ['CV', 'Quotation'],
            criteria: [
                {
                    name: 'Novelty',
                    weight: 2,
                    max_score: 10
                },
                {
                    name: 'Feasibility',
                    weight: 1,
                    max_score: 10
                }
            ]
        }),
        'Funding call with eligibility, ceiling, deadline, documents, criteria'
    ],

    [
        'Calls',
        'Update / close call',
        'PUT',
        '/calls/:id',
        'admin',
        J({ status: 'closed' }),
        'Edit fields or close'
    ],

    [
        'Calls',
        'Archive call',
        'DELETE',
        '/calls/:id',
        'admin',
        null,
        'Soft delete'
    ],

    [
        'Calls',
        'Restore call',
        'POST',
        '/calls/:id/restore',
        'admin',
        null,
        'Undo archive'
    ],

    [
        'Proposals',
        'List proposals',
        'GET',
        '/proposals?status=&q=&call_id=&sort=created:desc&page=1&limit=10',
        'any',
        null,
        'Role-scoped list with search/filter/sort/pagination'
    ],

    [
        'Proposals',
        'Create proposal',
        'POST',
        '/proposals',
        'researcher',
        J({
            call_id: 1,
            title: 'My new research proposal'
        }),
        'Starts a draft; supervisor comes from the department approver'
    ],

    [
        'Proposals',
        'Get proposal (detail)',
        'GET',
        '/proposals/:id',
        'access-checked',
        null,
        'Everything about one proposal; blind review hides the applicant from reviewers'
    ],

    [
        'Proposals',
        'Update draft',
        'PUT',
        '/proposals/:id',
        'owner',
        J({
            abstract: '...',
            objectives: '...',
            methodology: '...',
            timeline: '...',
            outcomes: '...'
        }),
        'Only in draft or revision_requested'
    ],

    [
        'Proposals',
        'Save budget lines',
        'PUT',
        '/proposals/:id/budget',
        'owner',
        J({
            lines: [
                {
                    head: 'personnel',
                    description: 'Research assistant',
                    amount: 20000
                },
                {
                    head: 'equipment',
                    description: 'Laptop',
                    amount: 3000
                }
            ]
        }),
        'Replaces all lines in one transaction; ceiling checked on submit'
    ],

    [
        'Proposals',
        'Invite team member',
        'POST',
        '/proposals/:id/team',
        'owner',
        J({
            name: 'Dr. Lena Park',
            email: 'reviewer@grantflow.test',
            role: 'co-investigator'
        }),
        'Notifies the member if registered'
    ],

    [
        'Proposals',
        'Remove team member',
        'DELETE',
        '/proposals/:id/team/:tid',
        'owner',
        null,
        ''
    ],

    [
        'Proposals',
        'Upload document',
        'POST',
        '/proposals/:id/documents',
        'owner',
        'form-data: file (File), category (text: cv, quotation, letter, ethics_consent...)',
        'Versioned; 10 MB; pdf/images/office/text'
    ],

    [
        'Proposals',
        'Download document',
        'GET',
        '/proposals/:id/documents/:docId/download',
        'access-checked',
        null,
        'Protected download'
    ],

    [
        'Proposals',
        'Remove document',
        'DELETE',
        '/proposals/:id/documents/:docId',
        'owner',
        null,
        'Soft delete'
    ],

    [
        'Proposals',
        'Submit for approval',
        'POST',
        '/proposals/:id/submit',
        'owner',
        null,
        'Runs completeness, ceiling, required-document and deadline checks'
    ],

    [
        'Proposals',
        'Supervisor decision',
        'POST',
        '/proposals/:id/supervisor-decision',
        'supervisor',
        J({
            approve: true,
            note: ''
        }),
        'Approve to review or return for revision'
    ],

    [
        'Proposals',
        'Suggest reviewers',
        'GET',
        '/proposals/:id/suggest-reviewers',
        'admin',
        null,
        'Ranked by expertise keywords and workload'
    ],

    [
        'Proposals',
        'Assign reviewer',
        'POST',
        '/proposals/:id/reviewers',
        'admin',
        J({ reviewer_id: 6 }),
        'Blocks team members and owner'
    ],

    [
        'Proposals',
        'Submit review / declare COI',
        'POST',
        '/proposals/:id/review',
        'reviewer',
        J({
            coi: false,
            comments: 'Solid proposal',
            scores: [
                {
                    criterion_id: 1,
                    score: 8
                },
                {
                    criterion_id: 2,
                    score: 7
                }
            ]
        }),
        'Criteria-based scoring or conflict-of-interest declaration'
    ],

    [
        'Proposals',
        'Final decision',
        'POST',
        '/proposals/:id/decision',
        'admin',
        J({
            decision: 'awarded',
            amount: 40000,
            note: ''
        }),
        'awarded | rejected | revision_requested; creates the award budget'
    ],

    [
        'Proposals',
        'Award letter',
        'GET',
        '/proposals/:id/award-letter',
        'access-checked',
        null,
        'Printable HTML'
    ],

    [
        'Proposals',
        'Compliance score',
        'GET',
        '/proposals/:id/compliance',
        'not reviewer',
        null,
        'Rule-based score'
    ],

    [
        'Proposals',
        'Similarity check',
        'GET',
        '/proposals/:id/similarity',
        'supervisor/reviewer',
        null,
        'Placeholder for a plagiarism API'
    ],

    [
        'Proposals',
        'Archive proposal',
        'DELETE',
        '/proposals/:id',
        'owner',
        null,
        'Draft only (soft delete)'
    ],

    [
        'Proposals',
        'Restore proposal',
        'POST',
        '/proposals/:id/restore',
        'admin',
        null,
        ''
    ],

    [
        'Ethics',
        'List ethics applications',
        'GET',
        '/ethics?status=submitted&risk_category=&sort=created:desc&page=1',
        'ethics/researcher',
        null,
        ''
    ],

    [
        'Ethics',
        'Submit ethics application',
        'POST',
        '/proposals/:id/ethics',
        'owner',
        J({
            risk_category: 'low',
            description: 'Interviews with district officers',
            checklist: {
                consent_obtained: true,
                data_protection: true
            }
        }),
        'Awarded proposals only'
    ],

    [
        'Ethics',
        'Ethics decision',
        'PATCH',
        '/ethics/:id/decision',
        'ethics',
        J({
            decision: 'approved',
            note: ''
        }),
        'approved | conditional | revision_requested | rejected'
    ],

    [
        'Finance',
        'Release installment',
        'POST',
        '/proposals/:id/installments',
        'finance',
        J({
            label: 'Installment 1',
            amount: 10000
        }),
        'Needs ethics approval; cannot exceed award'
    ],

    [
        'Finance',
        'Submit expense',
        'POST',
        '/proposals/:id/expenses',
        'owner',
        J({
            head: 'travel',
            amount: 500,
            description: 'Conference travel'
        }),
        ''
    ],

    [
        'Finance',
        'List expenses',
        'GET',
        '/expenses?status=pending&q=&sort=created:desc&page=1',
        'finance/researcher',
        null,
        ''
    ],

    [
        'Finance',
        'Expense decision',
        'PATCH',
        '/expenses/:id/decision',
        'finance',
        J({
            decision: 'approved',
            note: ''
        }),
        'Checks head budget and released funds in a transaction'
    ],

    [
        'Finance',
        'Request budget transfer',
        'POST',
        '/proposals/:id/transfers',
        'owner',
        J({
            from_head: 'consumables',
            to_head: 'travel',
            amount: 300,
            reason: 'More fieldwork needed'
        }),
        ''
    ],

    [
        'Finance',
        'List transfers',
        'GET',
        '/transfers?status=pending',
        'finance/researcher',
        null,
        ''
    ],

    [
        'Finance',
        'Transfer decision',
        'PATCH',
        '/transfers/:id/decision',
        'finance',
        J({
            decision: 'approved',
            note: ''
        }),
        ''
    ],

    [
        'Finance',
        'Mark unused funds returned',
        'PATCH',
        '/proposals/:id/closure/returned',
        'finance',
        null,
        ''
    ],

    [
        'Monitoring',
        'Add milestone',
        'POST',
        '/proposals/:id/milestones',
        'owner',
        J({
            title: 'Dataset ready',
            description: '',
            due_date: '2027-03-01'
        }),
        ''
    ],

    [
        'Monitoring',
        'Complete milestone',
        'PATCH',
        '/milestones/:id/complete',
        'owner',
        null,
        ''
    ],

    [
        'Monitoring',
        'File progress report',
        'POST',
        '/proposals/:id/reports',
        'owner',
        J({
            type: 'technical',
            period: 'Month 1-3',
            summary: 'Data collection is complete.'
        }),
        'technical | financial'
    ],

    [
        'Monitoring',
        'Request extension / scope change',
        'POST',
        '/proposals/:id/extensions',
        'owner',
        J({
            type: 'extension',
            reason: 'Fieldwork delayed by floods',
            new_end_date: '2027-12-31'
        }),
        ''
    ],

    [
        'Monitoring',
        'Extension decision',
        'PATCH',
        '/extensions/:id/decision',
        'supervisor',
        J({
            decision: 'approved',
            note: ''
        }),
        ''
    ],

    [
        'Monitoring',
        'Log research output',
        'POST',
        '/proposals/:id/outputs',
        'owner',
        J({
            type: 'paper',
            title: 'Flood mapping with small models',
            url: '',
            citations: 0,
            acknowledged: true
        }),
        'dataset | software | paper | patent | thesis'
    ],

    [
        'Monitoring',
        'Update output',
        'PATCH',
        '/outputs/:id',
        'owner',
        J({
            acknowledged: true,
            citations: 3
        }),
        'Publication acknowledgement'
    ],

    [
        'Monitoring',
        'Archive output',
        'DELETE',
        '/outputs/:id',
        'owner',
        null,
        'Soft delete'
    ],

    [
        'Monitoring',
        'Close grant',
        'POST',
        '/proposals/:id/close',
        'owner',
        J({
            final_report: 'All objectives were met and the dataset was published.'
        }),
        'Computes unused funds'
    ],

    [
        'Reports',
        'Dashboard (role-specific)',
        'GET',
        '/reports/dashboard',
        'any',
        null,
        'KPIs, pending actions, chart data'
    ],

    [
        'Reports',
        'Analytics',
        'GET',
        '/reports/analytics',
        'admin/supervisor/finance/ethics',
        null,
        'Funding, utilization, success rates, workload, portfolio, alerts'
    ],

    [
        'Reports',
        'CSV: budget utilization',
        'GET',
        '/reports/budget-utilization.csv',
        'supervisor/finance',
        null,
        'Download'
    ],

    [
        'Reports',
        'CSV: funding by department',
        'GET',
        '/reports/funding-by-department.csv',
        'supervisor/finance',
        null,
        'Download'
    ],

    [
        'Reports',
        'CSV: reviewer workload',
        'GET',
        '/reports/reviewer-workload.csv',
        'supervisor/finance',
        null,
        'Download'
    ],

    [
        'Reports',
        'CSV: all proposals',
        'GET',
        '/reports/proposals.csv',
        'supervisor/finance',
        null,
        'Download'
    ],

    [
        'Notifications',
        'List notifications',
        'GET',
        '/notifications?unread=true&page=1',
        'any',
        null,
        'meta.unread has the unread count'
    ],

    [
        'Notifications',
        'Mark read',
        'PATCH',
        '/notifications/:id/read',
        'any',
        null,
        ''
    ],

    [
        'Notifications',
        'Mark all read',
        'POST',
        '/notifications/read-all',
        'any',
        null,
        ''
    ],

    [
        'Audit',
        'Audit log',
        'GET',
        '/audit?q=&entity_type=&from=&to=&page=1',
        'finance/admin',
        null,
        'Append-only log'
    ],

    [
        'System',
        'Health check',
        'GET',
        '/health',
        'public',
        null,
        ''
    ]
];
