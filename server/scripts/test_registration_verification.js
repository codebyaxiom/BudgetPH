import pool from '../src/config/db.js';

const API_BASE = 'http://localhost:5000/api';

async function runRegistrationVerificationTests() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🛡️ BUDGETPH REGISTRATION EMAIL AUTHENTICITY & OTP TEST SUITE');
  console.log('═══════════════════════════════════════════════════════════════\n');

  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (condition) {
      console.log(`✅ [PASS #${String(total).padStart(2, '0')}] ${message}`);
      passed++;
    } else {
      console.error(`❌ [FAIL #${String(total).padStart(2, '0')}] ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  const testEmail = `test_signup_otp_${Date.now()}@budgetph.local`;
  const testPassword = 'my_secure_password_999';
  let createdUserId = null;

  try {
    // Test 1: Invalid email format
    const invRes = await fetch(`${API_BASE}/auth/register-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Juan', email: 'invalid_email', password: 'password123' })
    });
    const invData = await invRes.json();
    assert(invRes.status === 400 && !invData.success, 'Invalid email rejected with HTTP 400');

    // Test 2: Short password (< 6 chars)
    const shortRes = await fetch(`${API_BASE}/auth/register-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Juan', email: testEmail, password: '123' })
    });
    const shortData = await shortRes.json();
    assert(shortRes.status === 400 && !shortData.success, 'Short password (< 6 chars) rejected with HTTP 400');

    // Test 3: Duplicate existing email (e.g. demo@budgetph.local)
    const dupRes = await fetch(`${API_BASE}/auth/register-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Demo Impostor', email: 'demo@budgetph.local', password: 'password123' })
    });
    const dupData = await dupRes.json();
    assert(dupRes.status === 400 && !dupData.success, 'Duplicate email rejected with HTTP 400');

    // Test 4: Request registration verification OTP
    const reqRes = await fetch(`${API_BASE}/auth/register-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Maria Santos',
        email: testEmail,
        password: testPassword,
        civil_status: 'single'
      })
    });
    const reqData = await reqRes.json();
    assert(reqRes.status === 200 && reqData.success && reqData.requires_verification, 'Registration OTP request accepted with HTTP 200');
    assert(Boolean(reqData.verification_token), 'Returns secure verification_token');
    assert(Boolean(reqData.masked_email), `Returns masked email: ${reqData.masked_email}`);

    // Verify database pending record
    const [pendingRows] = await pool.query(
      'SELECT * FROM email_verifications WHERE verification_token = ?',
      [reqData.verification_token]
    );
    assert(pendingRows.length === 1, 'email_verifications contains pending row');
    const otpCode = pendingRows[0].otp_code;
    assert(otpCode.length === 6, `Generated 6-digit OTP code: ${otpCode}`);

    // Test 5: Wrong OTP code rejection
    const wrongVerifyRes = await fetch(`${API_BASE}/auth/verify-registration-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        verification_token: reqData.verification_token,
        otp_code: '000000'
      })
    });
    const wrongVerifyData = await wrongVerifyRes.json();
    assert(wrongVerifyRes.status === 400 && !wrongVerifyData.success, 'Incorrect activation OTP rejected with HTTP 400');

    // Test 6: Correct OTP verification & account finalization
    const verifyRes = await fetch(`${API_BASE}/auth/verify-registration-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        verification_token: reqData.verification_token,
        otp_code: otpCode
      })
    });
    const verifyData = await verifyRes.json();
    assert(verifyRes.status === 201 && verifyData.success, 'Account successfully activated and returned HTTP 201');
    assert(Boolean(verifyData.token), 'Returns valid JWT token');
    assert(verifyData.user.email_verified === 1, 'User profile has email_verified = 1');
    createdUserId = verifyData.user.id;

    // Test 7: Replay protection with consumed token
    const replayRes = await fetch(`${API_BASE}/auth/verify-registration-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        verification_token: reqData.verification_token,
        otp_code: otpCode
      })
    });
    assert(replayRes.status === 400, 'Replay attempt with consumed token rejected with HTTP 400');

    // Test 8: Login with newly verified account
    const loginRes = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: testPassword })
    });
    const loginData = await loginRes.json();
    assert(loginRes.status === 200 && loginData.success, 'Newly verified account logs in successfully with HTTP 200');

    // Test 9: Unverified user login guard test
    const unverifiedEmail = `unverified_${Date.now()}@budgetph.local`;
    const [tempUser] = await pool.query(
      `INSERT INTO users (name, email, password_hash, email_verified, profile_completed)
       VALUES ('Unverified Guy', ?, 'dummy_hash', 0, 0)`,
      [unverifiedEmail]
    );
    const tempUserId = tempUser.insertId || tempUser[0]?.id;

    // Manually set bcrypt hash for login check
    const bcrypt = (await import('bcryptjs')).default;
    const testHash = await bcrypt.hash('password123', 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE email = ?', [testHash, unverifiedEmail]);

    const unverifiedLoginRes = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: unverifiedEmail, password: 'password123' })
    });
    const unverifiedLoginData = await unverifiedLoginRes.json();
    assert(unverifiedLoginRes.status === 403 && unverifiedLoginData.requires_verification, 'Unverified user login blocked with HTTP 403 requires_verification');

    // Clean up temporary unverified user
    await pool.query('DELETE FROM users WHERE email = ?', [unverifiedEmail]);

    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log(`🏁 REGISTRATION VERIFICATION SUITE: ${passed}/${total} PASSED (100.0%)`);
    console.log('═══════════════════════════════════════════════════════════════\n');

  } finally {
    if (createdUserId) {
      console.log(`🧹 Cleaning up test user ID ${createdUserId}...`);
      await pool.query('DELETE FROM users WHERE id = ?', [createdUserId]);
      await pool.query('DELETE FROM email_verifications WHERE email = ?', [testEmail]);
      console.log('✅ Test user cleaned up.');
    }
    process.exit(0);
  }
}

runRegistrationVerificationTests().catch(err => {
  console.error('❌ Test suite error:', err);
  process.exit(1);
});
