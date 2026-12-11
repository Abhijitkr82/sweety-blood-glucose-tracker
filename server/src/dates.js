// All dates in this app are plain "YYYY-MM-DD" strings.

function pad(n) {
  return String(n).padStart(2, '0');
}

// Today's date in APP_TIMEZONE (default Asia/Kolkata).
function todayString() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// True only for real calendar dates like 2026-02-28 (not 2026-02-30).
function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function addDays(value, days) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function firstDayOfMonth(value) {
  return `${value.slice(0, 8)}01`;
}

// First and last day of the calendar month before the month of `value`.
function previousMonthRange(value) {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
  return {
    start: `${prevYear}-${pad(prevMonth)}-01`,
    end: `${prevYear}-${pad(prevMonth)}-${pad(lastDay)}`,
  };
}

module.exports = { todayString, isValidDateString, addDays, firstDayOfMonth, previousMonthRange };
