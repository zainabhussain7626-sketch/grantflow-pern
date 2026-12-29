

// Creates all tables. Use --reset to drop everything first (deletes data!).

const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');

(async () => {
    try {
        if (process.argv.includes('--reset')) {
            await pool.query(
                'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
            );
        }

        const has = (
            await pool.query(
                "SELECT to_regclass('public.users') t"
            )
        ).rows[0].t;

        if (has) {
            console.log(
                'Tables already exist. Run "npm run setup" to rebuild from scratch.'
            );

            return;
        }

        await pool.query(
            fs.readFileSync(
                path.join(__dirname, '../sql/schema.sql'),
                'utf8'
            )
        );

        console.log('Database tables created.');

    } catch (e) {
        console.error(e.message);
        process.exitCode = 1;

    } finally {
        await pool.end();
    }
})();
