
const cfg = require('./src/config');
const app = require('./src/app');
const { pool } = require('./src/db');

// Test PostgreSQL connection
pool.query('SELECT 1')
    .then(() => {
        console.log('PostgreSQL connected successfully');

        if (require.main === module) {
            app.get('/', (req, res) => {
    res.send('GrantFlow API is running successfully!');
});
            app.listen(cfg.port, '0.0.0.0', () => {
                console.log(
                    'GrantFlow API running on port ' + cfg.port
                );
            });
        }
    })
    .catch(error => {
        console.error(
            'Cannot connect to PostgreSQL. Check DATABASE_URL.\n' +
            error.message
        );

        if (require.main === module) {
            process.exit(1);
        }
    });

module.exports = app;
