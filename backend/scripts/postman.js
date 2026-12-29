
const fs = require('fs');
const path = require('path');
const E = require('./endpoints');

const url = p => ({
    raw: '{{baseUrl}}' + p.replace(/:(\w+)/g, '{{$1}}'),
    host: ['{{baseUrl}}'],

    path: p.split('?')[0]
        .replace(/^\//, '')
        .split('/')
        .map(s => s.startsWith(':')
            ? '{{' + s.slice(1) + '}}'
            : s
        ),

    query: (p.split('?')[1] || '')
        .split('&')
        .filter(Boolean)
        .map(x => ({
            key: x.split('=')[0],
            value: x.split('=')[1] || ''
        }))
});

const groups = {};

for (const [g, name, method, p, who, body, desc] of E) {

    const login = name.startsWith('Login');
    const form = body && body.startsWith('form-data');

    const item = {
        name,

        request: {
            method,

            header: [
                ...(body && !form
                    ? [{
                        key: 'Content-Type',
                        value: 'application/json'
                    }]
                    : []
                ),

                ...(who === 'public'
                    ? []
                    : [{
                        key: 'Authorization',
                        value: 'Bearer {{token}}'
                    }]
                )
            ],

            url: url(p),

            description: `Role: ${who}. ${desc}`,

            ...(body
                ? form
                    ? {
                        body: {
                            mode: 'formdata',

                            formdata: [
                                {
                                    key: 'file',
                                    type: 'file',
                                    src: ''
                                },
                                {
                                    key: 'category',
                                    value: 'cv',
                                    type: 'text'
                                }
                            ]
                        }
                    }
                    : {
                        body: {
                            mode: 'raw',
                            raw: body,

                            options: {
                                raw: {
                                    language: 'json'
                                }
                            }
                        }
                    }
                : {}
            )
        }
    };

    item.event = [
        {
            listen: 'test',

            script: {
                type: 'text/javascript',

                exec: [
                    ...(login
                        ? [
                            "const d=pm.response.json();",
                            "if(d.data&&d.data.token){pm.collectionVariables.set('token',d.data.token);}"
                        ]
                        : []
                    ),

                    "pm.test('Request succeeded or failed with a clear message',function(){pm.expect(pm.response.code).to.be.below(500);});",

                    "pm.test('Consistent JSON shape',function(){if(pm.response.headers.get('Content-Type').includes('json')){pm.expect(pm.response.json()).to.have.property('success');}});"
                ]
            }
        }
    ];

    (groups[g] = groups[g] || []).push(item);
}

const c = {
    info: {
        name: 'GrantFlow API',

        schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',

        description: 'Log in as a role first (Auth folder) - the token is saved automatically. Replace {{proposalId}}, {{callId}} etc. in the collection variables.'
    },

    item: Object.entries(groups).map(([name, item]) => ({
        name,
        item
    })),

    variable: [
        {
            key: 'baseUrl',
            value: 'http://localhost:3000/api'
        },
        {
            key: 'token',
            value: ''
        },

        ...['id', 'tid', 'docId', 'proposalId', 'callId'].map(k => ({
            key: k,
            value: '1'
        }))
    ]
};

fs.mkdirSync(
    path.join(__dirname, '../postman'),
    { recursive: true }
);

fs.writeFileSync(
    path.join(__dirname, '../postman/GrantFlow.postman_collection.json'),
    JSON.stringify(c, null, 2)
);

const md = [
    '# GrantFlow API reference',
    '',

    'Base URL: `/api`. Every response has the shape `{ "success": true|false, "message": "...", "data": ..., "meta": {...} }`. Errors add `errors: [{field,message}]` for validation problems.',

    'Authenticate with `Authorization: Bearer <JWT>` (token from `/auth/login`). List endpoints accept `page`, `limit`, `sort=field:asc|desc` plus the filters shown.',

    ''
];

for (const g of Object.keys(groups)) {

    md.push(
        '## ' + g,
        '',
        '| Method | Endpoint | Who | Purpose |',
        '|---|---|---|---|'
    );

    for (const [gg, name, m, p, who, b, d] of E) {

        if (gg === g && !name.startsWith('Login as')) {

            md.push(
                `| ${m} | \`${p.split('?')[0]}\` | ${who} | ${name}. ${d} |`
            );
        }
    }

    md.push('');
}

md.push(
    'Demo logins: see Auth > "Login as ..." requests in the Postman collection (password `Passw0rd!`).',
    ''
);

fs.mkdirSync(
    path.join(__dirname, '../../docs'),
    { recursive: true }
);

fs.writeFileSync(
    path.join(__dirname, '../../docs/API.md'),
    md.join('\n')
);

console.log('Postman collection and docs/API.md written');
