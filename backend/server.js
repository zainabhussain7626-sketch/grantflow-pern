
const cfg = require('./src/config');
const app = require('./src/app');
const { pool } = require('./src/db');

// Test PostgreSQL connection
pool.query('SELECT 1')
    .then(() => {
        console.log('PostgreSQL connected successfully');

        // Start local server only
        if (require.main === module) {
            app.listen(cfg.port, () =>
                console.log(
                    'GrantFlow API running on http://localhost:' + cfg.port
                )
            );
        }
    })
    .catch(e => {
        console.error(
            'Cannot connect to PostgreSQL. Check DATABASE_URL.\n' +
            e.message
        );

        if (require.main === module) {
            process.exit(1);
        }
    });

module.exports = app;
