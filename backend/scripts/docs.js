
// Generates docs/ERD.md (Mermaid) and docs/DATA_DICTIONARY.md from the live database.

const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');

(async () => {
    try {
        const cols = (
            await pool.query(`
                SELECT
                    c.table_name t,
                    c.column_name n,
                    c.data_type ||
                    CASE
                        WHEN c.character_maximum_length IS NOT NULL
                        THEN '(' || c.character_maximum_length || ')'
                        ELSE ''
                    END ty,
                    c.is_nullable nl,
                    c.column_default df,

                    (
                        SELECT string_agg(tc.constraint_type, ', ')
                        FROM information_schema.table_constraints tc
                        JOIN information_schema.key_column_usage k
                            ON k.constraint_name = tc.constraint_name
                            AND k.table_name = tc.table_name
                        WHERE k.table_name = c.table_name
                            AND k.column_name = c.column_name
                            AND tc.constraint_type IN (
                                'PRIMARY KEY',
                                'UNIQUE',
                                'FOREIGN KEY'
                            )
                    ) ck

                FROM information_schema.columns c
                WHERE c.table_schema = 'public'
                ORDER BY c.table_name, c.ordinal_position
            `)
        ).rows;

        const fks = (
            await pool.query(`
                SELECT
                    tc.table_name t,
                    k.column_name c,
                    ccu.table_name rt

                FROM information_schema.table_constraints tc

                JOIN information_schema.key_column_usage k
                    ON k.constraint_name = tc.constraint_name

                JOIN information_schema.constraint_column_usage ccu
                    ON ccu.constraint_name = tc.constraint_name

                WHERE tc.constraint_type = 'FOREIGN KEY'
                    AND tc.table_schema = 'public'

                ORDER BY 1, 2
            `)
        ).rows;

        const tables = [...new Set(cols.map(c => c.t))];

        const dir = path.join(__dirname, '../../docs');

        fs.mkdirSync(dir, { recursive: true });

        let e = [
            '# Entity relationship diagram',
            '',
            'Generated from the PostgreSQL schema. Paste into any Mermaid viewer (GitHub renders it automatically).',
            '',
            '```mermaid',
            'erDiagram'
        ];

        for (const f of fks) {
            e.push(`  ${f.rt} ||--o{ ${f.t} : "${f.c}"`);
        }

        for (const t of tables) {
            e.push(`  ${t} {`);

            for (const c of cols.filter(x => x.t === t)) {
                const tag = /PRIMARY/.test(c.ck || '')
                    ? ' PK'
                    : /FOREIGN/.test(c.ck || '')
                        ? ' FK'
                        : '';

                e.push(`    ${c.ty.replace(/[ ()]/g, '_')} ${c.n}${tag}`);
            }

            e.push('  }');
        }

        e.push('```', '');

        fs.writeFileSync(
            path.join(dir, 'ERD.md'),
            e.join('\n')
        );

        let d = [
            '# Data dictionary',
            '',
            'Generated from the live PostgreSQL schema. PK = primary key, FK = foreign key (see ERD).',
            ''
        ];

        for (const t of tables) {
            d.push(
                '## ' + t,
                '',
                '| Column | Type | Null | Default | Key |',
                '|---|---|---|---|---|'
            );

            for (const c of cols.filter(x => x.t === t)) {
                d.push(
                    `| ${c.n} | ${c.ty} | ${c.nl} | ${(c.df || '').replace(/\|/g, '/').slice(0, 40)} | ${c.ck || ''}${fks.filter(f => f.t === t && f.c === c.n).map(f => ' -> ' + f.rt).join('')} |`
                );
            }

            d.push('');
        }

        fs.writeFileSync(
            path.join(dir, 'DATA_DICTIONARY.md'),
            d.join('\n')
        );

        console.log(
            'ERD.md and DATA_DICTIONARY.md written (' + tables.length + ' tables)'
        );

    } catch (e) {
        console.error(e.message);
        process.exitCode = 1;

    } finally {
        await pool.end();
    }
})();
