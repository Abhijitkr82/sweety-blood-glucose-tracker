// Express 4 does not catch errors from async route handlers by itself.
// This wrapper sends them to the error handler in index.js.
module.exports = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
