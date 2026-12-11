const express = require('express');
const db = require('../db');
const requireAuth = require('../middleware/auth');
const asyncHandler = require('../asyncHandler');
const { isValidDateString, firstDayOfMonth, previousMonthRange } = require('../dates');

const router = express.Router();
router.use(requireAuth);

// Highest, lowest, average (1 decimal) and count for the user's readings between two dates (inclusive).
async function summarize(userId, startDate, endDate) {
  const result = await db.query(
    `SELECT COUNT(*)::int AS count,
            MAX(value) AS highest,
            MIN(value) AS lowest,
            ROUND(AVG(value)::numeric, 1)::float8 AS average
     FROM readings
     WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, startDate, endDate]
  );
  return result.rows[0]; // highest/lowest/average are null when count is 0
}

// Reads and validates ?date=YYYY-MM-DD. Sends the 400 itself and returns null if invalid.
function requireDate(req, res) {
  const { date } = req.query;
  if (!isValidDateString(date)) {
    res.status(400).json({ message: 'A valid "date" query parameter (YYYY-MM-DD) is required.' });
    return null;
  }
  return date;
}

// GET /api/reports/daily?date=YYYY-MM-DD
router.get('/daily', asyncHandler(async (req, res) => {
  const date = requireDate(req, res);
  if (!date) return;
  const readings = await db.query(
    `SELECT id, reading_date, slot, value FROM readings
     WHERE user_id = $1 AND reading_date = $2
     ORDER BY CASE slot
       WHEN 'morning' THEN 1 WHEN 'after_breakfast' THEN 2
       WHEN 'after_lunch' THEN 3 ELSE 4 END`,
    [req.userId, date]
  );
  const summary = await summarize(req.userId, date, date);
  res.json({ date, start_date: date, end_date: date, summary, readings: readings.rows });
}));

// GET /api/reports/month-to-date?date=YYYY-MM-DD  (1st of that month up to and including the date)
router.get('/month-to-date', asyncHandler(async (req, res) => {
  const date = requireDate(req, res);
  if (!date) return;
  const start = firstDayOfMonth(date);
  const summary = await summarize(req.userId, start, date);
  res.json({ date, start_date: start, end_date: date, summary });
}));

// GET /api/reports/previous-month?date=YYYY-MM-DD  (the full calendar month before the date's month)
router.get('/previous-month', asyncHandler(async (req, res) => {
  const date = requireDate(req, res);
  if (!date) return;
  const { start, end } = previousMonthRange(date);
  const summary = await summarize(req.userId, start, end);
  res.json({ date, start_date: start, end_date: end, summary });
}));

module.exports = router;
