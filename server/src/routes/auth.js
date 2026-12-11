const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const asyncHandler = require('../asyncHandler');
const { validateSignup, validateLogin, errorMessage } = require('../validation');

const router = express.Router();

function createToken(userId) {
  return jwt.sign({}, process.env.JWT_SECRET, {
    subject: String(userId),
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    algorithm: 'HS256',
  });
}

// POST /api/auth/signup  { name, email, password }
router.post('/signup', asyncHandler(async (req, res) => {
  const { errors, data } = validateSignup(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: errorMessage(errors), errors });
  }

  const passwordHash = await bcrypt.hash(data.password, 10);
  try {
    const result = await db.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email',
      [data.name, data.email, passwordHash]
    );
    const user = result.rows[0];
    res.status(201).json({ token: createToken(user.id), user });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    throw err;
  }
}));

// POST /api/auth/login  { email, password }
router.post('/login', asyncHandler(async (req, res) => {
  const { errors, data } = validateLogin(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ message: errorMessage(errors), errors });
  }

  const result = await db.query(
    'SELECT id, name, email, password_hash FROM users WHERE email = $1',
    [data.email]
  );
  const row = result.rows[0];
  const passwordOk = row ? await bcrypt.compare(data.password, row.password_hash) : false;
  if (!passwordOk) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  const user = { id: row.id, name: row.name, email: row.email };
  res.json({ token: createToken(user.id), user });
}));

module.exports = router;
