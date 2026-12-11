// Creates (or resets) the demo user and fills ~46 days of sample readings,
// so the current month and the previous month both have data.
require('dotenv').config();
const bcrypt = require('bcrypt');
const { pool } = require('../src/db');
const { todayString, addDays } = require('../src/dates');
const { SLOT_ORDER } = require('../src/validation');

const DEMO = { name: 'Demo User', email: 'demo@sweety.test', password: 'Demo@1234' };
const BASE_VALUE = { morning: 95, after_breakfast: 145, after_lunch: 135, after_dinner: 150 };

async function seed() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is missing. Copy .env.example to .env and fill it in.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(DEMO.password, 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userResult = await client.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [DEMO.name, DEMO.email, passwordHash]
    );
    const userId = userResult.rows[0].id;
    await client.query('DELETE FROM readings WHERE user_id = $1', [userId]);

    const today = todayString();
    const dates = [];
    const slots = [];
    const values = [];
    for (let daysAgo = 0; daysAgo <= 45; daysAgo++) {
      const date = addDays(today, -daysAgo);
      SLOT_ORDER.forEach((slot, index) => {
        if (daysAgo === 0 && index > 1) return; // today: only the first two slots
        if (daysAgo > 0 && (daysAgo + index) % 9 === 0) return; // a few gaps
        dates.push(date);
        slots.push(slot);
        values.push(BASE_VALUE[slot] + ((daysAgo * 7 + index * 13) % 41) - 15); // 80-175 mg/dL
      });
    }

    await client.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       SELECT $1::int, t.d, t.s, t.v
       FROM unnest($2::date[], $3::text[], $4::int[]) AS t(d, s, v)`,
      [userId, dates, slots, values]
    );

    await client.query('COMMIT');
    console.log(`Seeded ${values.length} readings for ${DEMO.email} (password: ${DEMO.password})`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error('Seeding failed:', err.message);
  process.exit(1);
});
