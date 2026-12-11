const { isValidDateString, todayString } = require('./dates');

const SLOTS = {
  morning: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};
const SLOT_ORDER = Object.keys(SLOTS);

// Turns { field: 'message' } into one readable sentence for the API response.
function errorMessage(errors) {
  return Object.values(errors).join(' ');
}

function validateSignup(body) {
  const b = body || {};
  const errors = {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  const password = typeof b.password === 'string' ? b.password : '';

  if (!name) errors.name = 'Name is required.';
  else if (name.length > 100) errors.name = 'Name must be 100 characters or fewer.';

  if (!email) errors.email = 'Email is required.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) errors.password = 'Password is required.';
  else if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
  else if (password.length > 72) errors.password = 'Password must be 72 characters or fewer.';

  return { errors, data: { name, email, password } };
}

function validateLogin(body) {
  const b = body || {};
  const errors = {};
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  const password = typeof b.password === 'string' ? b.password : '';
  if (!email) errors.email = 'Email is required.';
  if (!password) errors.password = 'Password is required.';
  return { errors, data: { email, password } };
}

function validateReading(body) {
  const b = body || {};
  const errors = {};

  // date
  const date = typeof b.reading_date === 'string' ? b.reading_date.trim() : b.reading_date;
  if (!date) errors.reading_date = 'Date is required.';
  else if (!isValidDateString(date)) errors.reading_date = 'Date must be a valid date (YYYY-MM-DD).';
  else if (date > todayString()) errors.reading_date = 'Future dates are not allowed.';

  // slot
  if (!b.slot) errors.slot = 'Slot is required.';
  else if (!SLOT_ORDER.includes(b.slot)) {
    errors.slot = `Slot must be one of: ${SLOT_ORDER.join(', ')}.`;
  }

  // value
  let value = b.value;
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    errors.value = 'Blood glucose value is required.';
  } else {
    const num = typeof value === 'string' ? Number(value.trim()) : value;
    if (typeof num !== 'number' || !Number.isInteger(num)) {
      errors.value = 'Blood glucose value must be a whole number (no decimals).';
    } else if (num < 40 || num > 600) {
      errors.value = 'Blood glucose value must be between 40 and 600 mg/dL.';
    } else {
      value = num;
    }
  }

  return { errors, data: { reading_date: date, slot: b.slot, value } };
}

module.exports = {
  SLOTS,
  SLOT_ORDER,
  errorMessage,
  validateSignup,
  validateLogin,
  validateReading,
};
