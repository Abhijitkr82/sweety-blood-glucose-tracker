const jwt = require('jsonwebtoken');

// Protects a route. The user id comes ONLY from the verified token.
module.exports = function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Authentication required. Please log in.' });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const userId = Number(payload.sub);
    if (!Number.isInteger(userId)) throw new Error('Invalid token subject');
    req.userId = userId;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Your session is invalid or has expired. Please log in again.' });
  }
};
