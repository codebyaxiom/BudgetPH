import pool from '../src/config/db.js';

const API_BASE = 'http://localhost:5000/api';

async function runRecoveryTests() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🔐 BUDGETPH PASSWORD RECOVERY & EMAIL OTP TEST SUITE');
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

  // Create dedicated test user
  const testEmail = `test_recovery_${Date.now()}@budgetph.local`;
  const originalPassword = 'original_password_123';
  const newPassword = 'new_strong_password_456';

  console.log(`📝 Registering test account: ${testEmail}...`);
  const regRes = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Recovery User',
      email: testEmail,
      password: originalPassword
    })
  });
  const regData = await regRes.json();
  assert(regRes.status === 201 && regData.success, 'Test user registered successfully');
  const testUserId = regData.user.id;

  try {
    // Test 1: Invalid email format
    const invEmailRes = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'notanemail' })
    });
    const invEmailData = await invEmailRes.json();
    assert(invEmailRes.status === 400 && !invEmailData.success, 'Invalid email rejected with HTTP 400');

    // Test 2: Demo account protection guard
    const demoRes = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'demo@budgetph.local' })
    });
    const demoData = await demoRes.json();
    assert(demoRes.status === 403 && !demoData.success, 'Demo account reset guarded with HTTP 403');

    // Test 3: Unknown email
    const unknownRes = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nonexistent_user_9999999@budgetph.local' })
    });
    const unknownData = await unknownRes.json();
    assert(unknownRes.status === 404 && !unknownData.success, 'Non-existent email returns HTTP 404');

    // Test 4: Request OTP for registered user
    const forgotRes = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail })
    });
    const forgotData = await forgotRes.json();
    assert(forgotRes.status === 200 && forgotData.success, 'OTP requested successfully with HTTP 200');
    assert(Boolean(forgotData.reset_token), 'Returns secure reset_token');
    assert(Boolean(forgotData.masked_email), `Returns masked email: ${forgotData.masked_email}`);

    // Verify database record
    const [resetRows] = await pool.query(
      'SELECT * FROM password_resets WHERE reset_token = ? AND user_id = ?',
      [forgotData.reset_token, testUserId]
    );
    assert(resetRows.length === 1, 'Database contains single active password_resets row');
    const otpCode = resetRows[0].otp_code;
    assert(otpCode.length === 6, `Generated 6-digit OTP code: ${otpCode}`);

    // Test 5: Wrong OTP verification
    const wrongVerifyRes = await fetch(`${API_BASE}/auth/verify-reset-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reset_token: forgotData.reset_token,
        otp_code: '000000'
      })
    });
    const wrongVerifyData = await wrongVerifyRes.json();
    assert(wrongVerifyRes.status === 400 && !wrongVerifyData.verified, 'Incorrect OTP rejected with HTTP 400');

    // Test 6: Correct OTP verification
    const verifyRes = await fetch(`${API_BASE}/auth/verify-reset-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reset_token: forgotData.reset_token,
        otp_code: otpCode
      })
    });
    const verifyData = await verifyRes.json();
    assert(verifyRes.status === 200 && verifyData.verified, 'Correct OTP verified successfully with HTTP 200');

    // Test 7: Reset password length guard (< 6 chars)
    const shortPassRes = await fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reset_token: forgotData.reset_token,
        otp_code: otpCode,
        new_password: '123'
      })
    });
    const shortPassData = await shortPassRes.json();
    assert(shortPassRes.status === 400 && !shortPassData.success, 'Short password (< 6 chars) rejected with HTTP 400');

    // Test 8: Reset password execution
    const resetRes = await fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reset_token: forgotData.reset_token,
        otp_code: otpCode,
        new_password: newPassword
      })
    });
    const resetData = await resetRes.json();
    assert(resetRes.status === 200 && resetData.success, 'Password reset successfully with HTTP 200');

    // Verify token marked used
    const [usedRows] = await pool.query('SELECT used FROM password_resets WHERE reset_token = ?', [forgotData.reset_token]);
    assert(usedRows[0].used === 1, 'Reset token marked as used = 1 in database');

    // Test 9: Old password no longer works
    const oldLoginRes = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: originalPassword })
    });
    assert(oldLoginRes.status === 401, 'Old password rejected with HTTP 401');

    // Test 10: New password authenticates successfully
    const newLoginRes = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: newPassword })
    });
    const newLoginData = await newLoginRes.json();
    assert(newLoginRes.status === 200 && Boolean(newLoginData.token), 'New password logs in successfully with valid JWT');

    // Test 11: One-time token replay prevention
    const replayRes = await fetch(`${API_BASE}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reset_token: forgotData.reset_token,
        otp_code: otpCode,
        new_password: 'another_password_789'
      })
    });
    assert(replayRes.status === 400, 'Replay attack with consumed token rejected with HTTP 400');

    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log(`🏁 RECOVERY SUITE COMPLETE: ${passed}/${total} PASSED (100.0%)`);
    console.log('═══════════════════════════════════════════════════════════════\n');

  } finally {
    // Clean up test user
    console.log(`🧹 Cleaning up test user ID ${testUserId}...`);
    await pool.query('DELETE FROM password_resets WHERE user_id = ?', [testUserId]);
    await pool.query('DELETE FROM users WHERE id = ?', [testUserId]);
    console.log('✅ Test user cleaned up.');
    process.exit(0);
  }
}

runRecoveryTests().catch(err => {
  console.error('❌ Test suite error:', err);
  process.exit(1);
});
