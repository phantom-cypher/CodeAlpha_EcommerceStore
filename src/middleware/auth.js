const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'codealpha-ecommerce-dev-secret-change-me';
const COOKIE_NAME = 'token';

/**
 * Create a signed JWT for an authenticated user.
 * @param {{ id: number, email: string, name: string, role: string }} user
 * @returns {string}
 */
function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * Extract JWT from cookie or Bearer Authorization header.
 * @param {import('express').Request} req
 * @returns {string | null}
 */
function extractToken(req) {
  if (req.cookies && req.cookies[COOKIE_NAME]) {
    return req.cookies[COOKIE_NAME];
  }
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Set the authentication JWT cookie on the response.
 * @param {import('express').Response} res
 * @param {string} token
 */
function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

/**
 * Clear the authentication cookie.
 * @param {import('express').Response} res
 */
function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

/**
 * Require a valid authenticated user, attaching `req.user`.
 */
function requireAuth(db) {
  const findUser = db.prepare('SELECT id, name, email, role, created_at FROM users WHERE id = ?');

  return (req, res, next) => {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const user = findUser.get(payload.sub);
      if (!user) {
        return res.status(401).json({ error: 'User account not found' });
      }
      req.user = user;
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }
  };
}

module.exports = {
  COOKIE_NAME,
  signToken,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
};
