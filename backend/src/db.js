
const { Pool, types } = require('pg');
const c = require('./config');

// Preserve PostgreSQL data type parsers
types.setTypeParser(1700, parseFloat);
types.setTypeParser(20, value => parseInt(value, 10));
types.setTypeParser(1082, value => value);

// Connect to Neon PostgreSQL using standard TCP
const pool = new Pool({
    connectionString: c.databaseUrl,
    ssl: {
        rejectUnauthorized: false
    }
});

// Existing database helpers
const q = async (text, params = [], client = pool) => {
    try {
        return await client.query(text, params);
    } catch (error) {
        console.error("\nFAILED SQL QUERY:");
        console.error(text);
        console.error("ERROR:", error.message || error);
        throw error;
    }
};

// Get one row from database
const one = async (text, params, client) =>
    (await q(text, params, client)).rows[0];

// Run operations inside a PostgreSQL transaction
async function tx(fn) {
    const cl = await pool.connect();

    try {
        await cl.query('BEGIN');

        const result = await fn(cl);

        await cl.query('COMMIT');

        return result;

    } catch (error) {
        await cl.query('ROLLBACK');
        throw error;

    } finally {
        cl.release();
    }
}

// Export database functions
module.exports = { pool, q, one, tx };
