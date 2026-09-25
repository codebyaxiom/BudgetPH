import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import pool from '../config/db.js';
import { generateToken } from '../middleware/auth.js';
import emailService from '../services/emailService.js';

/**
 * Register a new user
 * POST /api/auth/register
 */
export async function register(req, res) {
  try {
    const { name, email, password, civil_status } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Pangalan ay kailangan (Name is required).' });
    }

    if (!email || !email.trim() || !email.includes('@')) {
      return res.status(400).json({ success: false, error: 'Wastong email ay kailangan (Valid email is required).' });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, error: 'Ang password ay dapat hindi bababa sa 6 na karakter (Password must be at least 6 characters).' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    // Check if email already registered
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE LOWER(email) = LOWER(?)',
      [cleanEmail]
    );

    if (existing && existing.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Mayroon nang account gamit ang email na ito. Pakisubukang mag-login.'
      });
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Insert user
    const [insertResult] = await pool.query(
      `INSERT INTO users (name, email, password_hash, currency, theme, civil_status, profile_completed, email_verified)
       VALUES (?, ?, ?, 'PHP', 'system', ?, 0, 1)`,
      [cleanName, cleanEmail, passwordHash, civil_status || 'single']
    );

    const newUserId = insertResult.insertId || (insertResult[0] && insertResult[0].id);

    const userObj = {
      id: Number(newUserId),
      name: cleanName,
      email: cleanEmail,
      currency: 'PHP',
      theme: 'system',
      civil_status: civil_status || 'single',
      profile_completed: 0
    };

    const token = generateToken(userObj);

    return res.status(201).json({
      success: true,
      message: 'Matagumpay na nakagawa ng account!',
      token,
      user: userObj
    });
  } catch (err) {
    console.error('Registration error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Server error during registration.' });
  }
}

/**
 * Request Registration with Email Verification OTP
 * POST /api/auth/register-request
 */
export async function registerRequest(req, res) {
  try {
    const { name, email, password, civil_status } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Pangalan ay kailangan (Name is required).' });
    }

    if (!email || !email.trim() || !email.includes('@')) {
      return res.status(400).json({ success: false, error: 'Wastong email ay kailangan (Valid email is required).' });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, error: 'Ang password ay dapat hindi bababa sa 6 na karakter (Password must be at least 6 characters).' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    // Check if email already registered in users table
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE LOWER(email) = LOWER(?)',
      [cleanEmail]
    );

    if (existing && existing.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Mayroon nang account gamit ang email na ito. Pakisubukang mag-login.'
      });
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Generate 6-digit OTP code & 48-char verification token
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const verificationToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes validity

    // Invalidate previous unused verifications for this email
    await pool.query(
      'UPDATE email_verifications SET used = 1 WHERE LOWER(email) = LOWER(?) AND used = 0',
      [cleanEmail]
    );

    // Insert pending registration
    await pool.query(
      `INSERT INTO email_verifications (name, email, password_hash, civil_status, otp_code, verification_token, expires_at, used)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      [cleanName, cleanEmail, passwordHash, civil_status || 'single', otpCode, verificationToken, expiresAt]
    );

    // Send Activation OTP via Brevo
    await emailService.sendRegistrationOTP({
      name: cleanName,
      email: cleanEmail,
      otpCode
    });

    const emailParts = cleanEmail.split('@');
    const maskedName = emailParts[0].length > 2 
      ? emailParts[0].slice(0, 2) + '***' 
      : emailParts[0] + '***';
    const maskedEmail = `${maskedName}@${emailParts[1] || ''}`;

    return res.status(200).json({
      success: true,
      requires_verification: true,
      message: `Ipinadala na ang 6-digit activation code sa ${maskedEmail}.`,
      verification_token: verificationToken,
      masked_email: maskedEmail,
      dev_otp_preview: process.env.NODE_ENV !== 'production' ? otpCode : undefined
    });
  } catch (err) {
    console.error('registerRequest error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Server error during registration request.' });
  }
}

/**
 * Verify Registration OTP and finalize user creation
 * POST /api/auth/verify-registration-otp
 */
export async function verifyRegistrationOTP(req, res) {
  try {
    const { verification_token, otp_code } = req.body;

    if (!verification_token || !otp_code) {
      return res.status(400).json({
        success: false,
        error: 'Kailangan ang verification token at activation code.'
      });
    }

    const cleanOtp = String(otp_code).trim();

    const [rows] = await pool.query(
      `SELECT * FROM email_verifications
       WHERE verification_token = ? AND otp_code = ? AND used = 0 AND expires_at > CURRENT_TIMESTAMP
       LIMIT 1`,
      [verification_token, cleanOtp]
    );

    if (!rows || rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Mali, nagamit na, o expired na ang activation code. Pakisubukang mag-request muli.'
      });
    }

    const pending = rows[0];

    // Check if email was already registered in users table in the meantime
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE LOWER(email) = LOWER(?)',
      [pending.email.toLowerCase()]
    );

    if (existing && existing.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Mayroon nang aktibong account gamit ang email na ito. Pakisubukang mag-login.'
      });
    }

    // Insert user with email_verified = 1
    const [insertResult] = await pool.query(
      `INSERT INTO users (name, email, password_hash, currency, theme, civil_status, profile_completed, email_verified)
       VALUES (?, ?, ?, 'PHP', 'system', ?, 0, 1)`,
      [pending.name, pending.email, pending.password_hash, pending.civil_status || 'single']
    );

    const newUserId = insertResult.insertId || (insertResult[0] && insertResult[0].id);

    // Mark pending verification row as used
    await pool.query(
      'UPDATE email_verifications SET used = 1 WHERE id = ?',
      [pending.id]
    );

    const userObj = {
      id: Number(newUserId),
      name: pending.name,
      email: pending.email,
      currency: 'PHP',
      theme: 'system',
      civil_status: pending.civil_status || 'single',
      profile_completed: 0,
      email_verified: 1
    };

    const token = generateToken(userObj);

    return res.status(201).json({
      success: true,
      message: 'Matagumpay na na-verify ang iyong email! Maligayang pagdating sa BudgetPH!',
      token,
      user: userObj
    });
  } catch (err) {
    console.error('verifyRegistrationOTP error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Server error verifying registration.' });
  }
}

/**
 * Log in with email & password
 * POST /api/auth/login
 */
export async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Pakilagay ang email at password.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    const [rows] = await pool.query(
      'SELECT * FROM users WHERE LOWER(email) = LOWER(?)',
      [cleanEmail]
    );

    if (!rows || rows.length === 0) {
      return res.status(401).json({ success: false, error: 'Maling email o password.' });
    }

    const user = rows[0];

    // If password_hash is missing, allow migration or verify
    if (!user.password_hash) {
      return res.status(401).json({
        success: false,
        error: 'Kailangang mag-reset ng password ang account na ito.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, error: 'Maling email o password.' });
    }

    // Check if account email is verified
    if (user.email_verified === 0) {
      return res.status(403).json({
        success: false,
        requires_verification: true,
        email: user.email,
        error: 'Kailangan munang i-verify ang iyong email bago mag-login. Pakisuri ang iyong inbox.'
      });
    }

    const userObj = {
      id: Number(user.id),
      name: user.name,
      email: user.email,
      currency: user.currency || 'PHP',
      theme: user.theme || 'system',
      civil_status: user.civil_status || 'single',
      profile_completed: Number(user.profile_completed || 0)
    };

    const token = generateToken(userObj);

    return res.json({
      success: true,
      message: `Maligayang pagbabalik, ${user.name}!`,
      token,
      user: userObj
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Server error during login.' });
  }
}

/**
 * Get current authenticated user profile
 * GET /api/auth/me
 */
export async function getMe(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;

    const [rows] = await pool.query(
      'SELECT id, name, email, currency, theme, civil_status, profile_completed, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User profile not found.' });
    }

    const user = rows[0];
    return res.json({
      success: true,
      user: {
        id: Number(user.id),
        name: user.name,
        email: user.email,
        currency: user.currency || 'PHP',
        theme: user.theme || 'system',
        civil_status: user.civil_status || 'single',
        profile_completed: Number(user.profile_completed || 0),
        created_at: user.created_at
      },
      isGuest: Boolean(req.user?.isGuest)
    });
  } catch (err) {
    console.error('getMe error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Server error fetching user profile.' });
  }
}

/**
 * Update user password
 * POST /api/auth/password
 */
export async function updatePassword(req, res) {
  try {
    const userId = req.userId || req.user?.id;
    const { current_password, new_password } = req.body;

    if (!userId || req.user?.isGuest) {
      return res.status(401).json({ success: false, error: 'Authentication required.' });
    }

    if (!new_password || new_password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Ang bagong password ay dapat hindi bababa sa 6 na karakter.'
      });
    }

    const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [userId]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    const user = rows[0];
    if (user.password_hash) {
      const match = await bcrypt.compare(current_password, user.password_hash);
      if (!match) {
        return res.status(400).json({ success: false, error: 'Maling kasalukuyang password (Incorrect current password).' });
      }
    }

    const newHash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, userId]);

    return res.json({ success: true, message: 'Matagumpay na napalitan ang password!' });
  } catch (err) {
    console.error('updatePassword error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Server error updating password.' });
  }
}

/**
 * Request Password Reset OTP via Email
 * POST /api/auth/forgot-password
 */
export async function requestPasswordReset(req, res) {
  try {
    const { email } = req.body;

    if (!email || !email.trim() || !email.includes('@')) {
      return res.status(400).json({
        success: false,
        error: 'Mangyaring maglagay ng wastong email address.'
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Security guard: Public demo account is protected and cannot be reset
    if (cleanEmail === 'demo@budgetph.local') {
      return res.status(403).json({
        success: false,
        error: 'Ang demo preview account ay protektado at hindi maaaring palitan ng password.'
      });
    }

    const [rows] = await pool.query(
      'SELECT id, name, email FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1',
      [cleanEmail]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Walang account na natagpuan gamit ang email address na ito. Pakisuri ang baybay.'
      });
    }

    const user = rows[0];

    // Generate 6-digit cryptographically secure OTP and 48-char reset token
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const resetToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes validity

    // Invalidate any previous unused reset requests for this user
    await pool.query(
      'UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0',
      [user.id]
    );

    // Save reset record
    await pool.query(
      `INSERT INTO password_resets (user_id, email, otp_code, reset_token, expires_at, used)
       VALUES (?, ?, ?, ?, ?, 0)`,
      [user.id, user.email, otpCode, resetToken, expiresAt]
    );

    // Dispatch branded email via Brevo REST API
    await emailService.sendPasswordResetOTP({
      user,
      otpCode,
      resetToken
    });

    // Mask email for user privacy display (e.g. je***@gmail.com)
    const emailParts = user.email.split('@');
    const maskedName = emailParts[0].length > 2 
      ? emailParts[0].slice(0, 2) + '***' 
      : emailParts[0] + '***';
    const maskedEmail = `${maskedName}@${emailParts[1] || ''}`;

    return res.status(200).json({
      success: true,
      message: `Ipinadala na ang 6-digit verification code sa ${maskedEmail}.`,
      reset_token: resetToken,
      masked_email: maskedEmail,
      dev_otp_preview: process.env.NODE_ENV !== 'production' ? otpCode : undefined
    });
  } catch (err) {
    console.error('requestPasswordReset error:', err);
    return res.status(500).json({
      success: false,
      error: 'Hindi maipadala ang verification code. Pakisubukan muli makalipas ang ilang sandali.'
    });
  }
}

/**
 * Verify Reset OTP Code
 * POST /api/auth/verify-reset-otp
 */
export async function verifyPasswordResetOTP(req, res) {
  try {
    const { reset_token, otp_code } = req.body;

    if (!reset_token || !otp_code) {
      return res.status(400).json({
        success: false,
        error: 'Kailangan ang reset token at verification code.'
      });
    }

    const cleanOtp = String(otp_code).trim();

    const [rows] = await pool.query(
      `SELECT id, user_id, email, expires_at 
       FROM password_resets 
       WHERE reset_token = ? AND otp_code = ? AND used = 0 AND expires_at > CURRENT_TIMESTAMP
       LIMIT 1`,
      [reset_token, cleanOtp]
    );

    if (!rows || rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Mali, nagamit na, o expired na ang verification code. Pakisubukang humiling ng bago.'
      });
    }

    return res.status(200).json({
      success: true,
      verified: true,
      message: 'Matagumpay na nakumpirma ang code. Maaari mo nang itakda ang iyong bagong password.'
    });
  } catch (err) {
    console.error('verifyPasswordResetOTP error:', err);
    return res.status(500).json({
      success: false,
      error: 'Server error sa pag-verify ng code.'
    });
  }
}

/**
 * Reset Password with Verified OTP Token
 * POST /api/auth/reset-password
 */
export async function resetPassword(req, res) {
  try {
    const { reset_token, otp_code, new_password } = req.body;

    if (!reset_token || !otp_code || !new_password) {
      return res.status(400).json({
        success: false,
        error: 'Lahat ng impormasyon ay kailangan (reset token, OTP code, at bagong password).'
      });
    }

    if (new_password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Ang bagong password ay dapat hindi bababa sa 6 na karakter.'
      });
    }

    const cleanOtp = String(otp_code).trim();

    const [rows] = await pool.query(
      `SELECT id, user_id, email 
       FROM password_resets 
       WHERE reset_token = ? AND otp_code = ? AND used = 0 AND expires_at > CURRENT_TIMESTAMP
       LIMIT 1`,
      [reset_token, cleanOtp]
    );

    if (!rows || rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Paso na o hindi wasto ang reset session na ito. Pakisubukang humiling muli.'
      });
    }

    const resetRecord = rows[0];

    // Hash new password
    const newHash = await bcrypt.hash(new_password, 10);

    // Update user password in database and mark email_verified = 1
    await pool.query(
      'UPDATE users SET password_hash = ?, email_verified = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [newHash, resetRecord.user_id]
    );

    // Mark reset record as consumed
    await pool.query(
      'UPDATE password_resets SET used = 1 WHERE id = ?',
      [resetRecord.id]
    );

    return res.status(200).json({
      success: true,
      message: 'Matagumpay na napalitan ang iyong password! Maaari ka nang mag-log in gamit ang bagong password.'
    });
  } catch (err) {
    console.error('resetPassword error:', err);
    return res.status(500).json({
      success: false,
      error: 'Server error habang pinapalitan ang password.'
    });
  }
}
