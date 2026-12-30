
const cfg = require('./src/config');
const app = require('./src/app');
const { pool } = require('./src/db');

// Homepage route
app.get('/', (req, res) => {
    res.send('GrantFlow API is running successfully!');
});

// Railway port
const PORT = process.env.PORT || 8080;

// Test PostgreSQL connection
pool.query('SELECT 1')
    .then(() => {
        console.log('PostgreSQL connected successfully');

        if (require.main === module) {
            app.listen(PORT, '0.0.0.0', () => {
                console.log(`GrantFlow API running on port ${PORT}`);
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
