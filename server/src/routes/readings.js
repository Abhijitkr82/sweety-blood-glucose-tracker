const express = require('express');
const db = require('../db');
const requireAuth = require('../middleware/auth');
const asyncHandler = require('../asyncHandler');
const { isValidDateString } = require('../dates');
const { SLOTS, errorMessage, validateReading } = require('../validation');

const router = express.Router();
router.use(requireAuth); // every route below needs a valid JWT

const COLUMNS = 'id, reading_date, slot, value, created_at, updated_at';
const MAX_PER_DAY = 4;

function parseId(raw) {
  return /^\d+$/.test(raw) && Number(raw) <= 2147483647 ? Number(raw) : null;
}

// Business rules that need the database: one per slot per day, max 4 per day.
// excludeId lets an edit ignore the reading being edited.
async function findRuleViolation(userId, data, excludeId) {
  const sameSlot = await db.query(
    'SELECT id FROM readings WHERE user_id = $1 AND reading_date = $2 AND slot = $3 AND id <> $4',
    [userId, data.reading_date, data.slot, excludeId]
  );
  if (sameSlot.rowCount > 0) {
    return {
      status: 409,
      message: `You already have a "${SLOTS[data.slot]}" reading for ${data.reading_date}. Edit that reading instead.`,
    };
  }
  const count = await db.query(
    'SELECT COUNT(*)::int AS n FROM readings WHERE user_id = $1 AND reading_date = $2 AND id <> $3',
    [userId, data.reading_date, excludeId]
  );
  if (count.rows[0].n >= MAX_PER_DAY) {
    return { status: 400, message: `You can record at most ${MAX_PER_DAY} readings per day.` };
  }
  return null;
}

// Converts PostgreSQL constraint errors into friendly responses.
function databaseErrorResponse(err) {
  if (err.code === '23505') {
    return { status: 409, message: 'You already have a reading for that slot on that date.' };
  }
  if (err.code === '23514') {
    if (err.constraint === 'readings_value_range') {
      return { status: 400, message: 'Blood glucose value must be between 40 and 600 mg/dL.' };
    }
    if (err.constraint === 'readings_slot_allowed') {
      return { status: 400, message: 'Slot is not one of the four allowed slots.' };
    }
    return { status: 400, message: err.message }; // future-date trigger message
  }
  return null;
}

// GET /api/readings?date=YYYY-MM-DD
router.get('/', asyncHandler(async (req, res) => {
  const { date } = req.query;
  if (!isValidDateString(date)) {
    return res.status(400).json({ message: 'A valid "date" query parameter (YYYY-MM-DD) is required.' });
  }
  const result = await db.query(
    `SELECT ${COLUMNS} FROM readings
     WHERE user_id = $1 AND reading_date = $2
     ORDER BY CASE slot
       WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2
       WHEN 'after_lunch' THEN 3 ELSE 4 END`,
    [req.userId, date]
  );
  res.json({ readings: result.rows });
}));

// POST /api/readings  { reading_date, slot, value }
router.post('/', asyncHandler(async (req, res) => {
  const { errors, data } = validateReading(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: errorMessage(errors), errors });
  }

  const problem = await findRuleViolation(req.userId, data, 0);
  if (problem) return res.status(problem.status).json({ message: problem.message });

  try {
    const result = await db.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      [req.userId, data.reading_date, data.slot, data.value] // user_id from the JWT only
    );
    res.status(201).json({ reading: result.rows[0] });
  } catch (err) {
    const mapped = databaseErrorResponse(err);
    if (!mapped) throw err;
    res.status(mapped.status).json({ message: mapped.message });
  }
}));

// PUT /api/readings/:id  { reading_date, slot, value }
router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const notFound = { message: 'Reading not found.' };
  if (id === null) return res.status(404).json(notFound);

  // Ownership check: a reading that belongs to someone else looks like "not found".
  const owned = await db.query('SELECT id FROM readings WHERE id = $1 AND user_id = $2', [id, req.userId]);
  if (owned.rowCount === 0) return res.status(404).json(notFound);

  const { errors, data } = validateReading(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: errorMessage(errors), errors });
  }

  const problem = await findRuleViolation(req.userId, data, id);
  if (problem) return res.status(problem.status).json({ message: problem.message });

  try {
    const result = await db.query(
      `UPDATE readings
       SET reading_date = $1, slot = $2, value = $3, updated_at = now()
       WHERE id = $4 AND user_id = $5
       RETURNING ${COLUMNS}`,
      [data.reading_date, data.slot, data.value, id, req.userId]
    );
    if (result.rowCount === 0) return res.status(404).json(notFound);
    res.json({ reading: result.rows[0] });
  } catch (err) {
    const mapped = databaseErrorResponse(err);
    if (!mapped) throw err;
    res.status(mapped.status).json({ message: mapped.message });
  }
}));

// DELETE /api/readings/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(404).json({ message: 'Reading not found.' });

  const result = await db.query(
    'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, req.userId]
  );
  if (result.rowCount === 0) return res.status(404).json({ message: 'Reading not found.' });
  res.json({ message: 'Reading deleted.' });
}));

module.exports = router;
