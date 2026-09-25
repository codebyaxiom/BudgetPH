import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import pool from '../config/db.js';
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'budgetph_super_jwt_secret_token_key_2026';

let cachedDemoUserId = null;

async function resolveDemoUserId() {
  if (cachedDemoUserId) return cachedDemoUserId;
  try {
    const [rows] = await pool.query("SELECT id FROM users WHERE LOWER(email) = 'demo@budgetph.local' LIMIT 1");
    if (rows && rows.length > 0) {
      cachedDemoUserId = Number(rows[0].id);
      return cachedDemoUserId;
    }
  } catch (err) {
    console.warn('Could not resolve demo user id:', err.message);
  }
  return 9;
}

// Initial prefetch
resolveDemoUserId();

/**
 * Generate a JWT token for an authenticated user
 */
export function generateToken(user) {
  return jwt.sign(
    {
      id: Number(user.id),
      name: user.name,
      email: user.email
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

/**
 * Global authentication middleware:
 * - Checks for Authorization: Bearer <token>
 * - If valid, sets req.user and req.userId
 * - If no token is provided, safely falls back to dedicated Demo User (never touches User 1's personal data)
 */
export async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    const demoId = await resolveDemoUserId();
    req.user = { id: demoId, name: 'Juan dela Cruz (Demo)', email: 'demo@budgetph.local', isGuest: true };
    req.userId = demoId;
    return next();
  }

  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err) {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired session token. Please log in again.',
        code: 'TOKEN_INVALID'
      });
    }

    const demoId = await resolveDemoUserId();
    const isDemo = Number(decoded.id) === demoId || decoded.email === 'demo@budgetph.local' || Boolean(decoded.isDemo);

    req.user = {
      id: Number(decoded.id),
      name: decoded.name,
      email: decoded.email,
      isGuest: isDemo || Boolean(decoded.isGuest),
      isDemo
    };
    req.userId = Number(decoded.id);
    next();
  });
}

/**
 * Strict Demo Mode Database Write Guard:
 * Prevents any demo user or guest from running mutating database queries (POST, PUT, DELETE, PATCH).
 * The shared database demo baseline remains 100% immutable and protected from corruption.
 */
export async function guardDemoWrite(req, res, next) {
  const demoId = await resolveDemoUserId();
  const isDemoSession = req.userId === demoId || req.user?.isDemo || req.user?.isGuest;

  // Always permit safe read methods
  if (['GET', 'OPTIONS', 'HEAD'].includes(req.method)) {
    return next();
  }

  // Always permit public authentication routes (login, register, email verification, password recovery)
  if (
    req.originalUrl?.includes('/api/auth/login') ||
    req.originalUrl?.includes('/api/auth/register') ||
    req.originalUrl?.includes('/api/auth/register-request') ||
    req.originalUrl?.includes('/api/auth/verify-registration-otp') ||
    req.originalUrl?.includes('/api/auth/forgot-password') ||
    req.originalUrl?.includes('/api/auth/verify-reset-otp') ||
    req.originalUrl?.includes('/api/auth/reset-password')
  ) {
    return next();
  }

  // Intercept and block any write attempts in Demo mode
  if (isDemoSession) {
    return res.status(403).json({
      success: false,
      isDemoReadOnly: true,
      error: 'Nasa Demo Mode ka (Read-Only Preview). Protektado ang demo database upang hindi mabago ng bisita. Mag-sign up para sa sarili mong account!'
    });
  }

  next();
}

/**
 * Strict authentication guard: requires an actual authenticated user (not a guest fallback)
 */
export function requireAuth(req, res, next) {
  if (!req.user || req.user.isGuest || req.user.isDemo) {
    return res.status(401).json({
      success: false,
      error: 'You must be logged in to perform this action.',
      code: 'AUTH_REQUIRED'
    });
  }
  next();
}
