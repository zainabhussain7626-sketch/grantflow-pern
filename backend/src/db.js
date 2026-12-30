
const { Pool, neonConfig } = require('@neondatabase/serverless');
const ws = require('ws');
const { types } = require('pg');
const c = require('./config');

// Configure WebSocket for Node.js 18
neonConfig.webSocketConstructor = ws;

// Preserve PostgreSQL data type parsers
types.setTypeParser(1700, parseFloat);
types.setTypeParser(20, value => parseInt(value, 10));
types.setTypeParser(1082, value => value);

// Connect to Neon PostgreSQL
const pool = new Pool({
  connectionString: c.databaseUrl,
  types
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

module.exports = { pool, q, one, tx };
