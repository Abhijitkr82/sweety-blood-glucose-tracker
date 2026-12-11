const { Pool, types } = require('pg');

// Return DATE columns as plain "YYYY-MM-DD" strings (not JS Date objects),
// so timezones can never shift a reading onto a different day.
types.setTypeParser(1082, (value) => value);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 15000, // Neon may need a few seconds to wake up
});

// Neon closes idle connections; without this handler that would crash Node.
pool.on('error', (err) => {
  console.error('Idle database client error:', err.message);
});

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};
