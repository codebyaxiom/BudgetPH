import pool, { testConnection } from '../src/config/db.js';

async function runAuthTestSuite() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🔐 BUDGETPH AUTHENTICATION & JWT SUITE VERIFICATION');
  console.log('═══════════════════════════════════════════════════════════════\n');

  await testConnection();

  const BASE_URL = 'http://localhost:5000/api';
  let totalTests = 0;
  let passedTests = 0;

  function assert(condition, name, details = '') {
    totalTests++;
    if (condition) {
      console.log(`✅ [PASS #${String(totalTests).padStart(2, '0')}] ${name}`);
      passedTests++;
    } else {
      console.error(`❌ [FAIL #${String(totalTests).padStart(2, '0')}] ${name}`);
      if (details) console.error(`   Details:`, details);
    }
  }

  const testEmail = `auth_test_${Date.now()}@budgetph.local`;
  const testPassword = 'Password123!';
  const testName = 'Maria Santos';
  let authToken = null;
  let registeredUserId = null;

  try {
    // 1. Health check
    const healthRes = await fetch('http://localhost:5000/health');
    const healthData = await healthRes.json();
    assert(healthRes.ok && healthData.status === 'ok', '1. Server Health Check: API is reachable');

    // 2. Register New User
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: testName,
        email: testEmail,
        password: testPassword,
        civil_status: 'married'
      })
    });
    const regData = await regRes.json();
    assert(regRes.status === 201 && regData.success && regData.token, '2. User Registration: Returns 201 Created with valid JWT', regData);
    authToken = regData.token;
    registeredUserId = regData.user?.id;

    // 3. Duplicate Email Guard
    const dupRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Another Maria',
        email: testEmail,
        password: testPassword
      })
    });
    const dupData = await dupRes.json();
    assert(dupRes.status === 400 && !dupData.success, '3. Duplicate Email Guard: Rejects already registered email');

    // 4. Short Password Guard
    const shortRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Short Pass User',
        email: `short_${Date.now()}@budgetph.local`,
        password: '123'
      })
    });
    assert(shortRes.status === 400, '4. Password Length Guard: Minimum 6 characters enforced');

    // 5. Successful Login
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword
      })
    });
    const loginData = await loginRes.json();
    assert(loginRes.status === 200 && loginData.success && loginData.token, '5. User Login: Authenticates with valid email & password');

    // 6. Wrong Password Rejection
    const wrongRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'wrong_password_xyz'
      })
    });
    assert(wrongRes.status === 401, '6. Wrong Password Guard: Rejects invalid password with 401 Unauthorized');

    // 7. Non-existent Email Rejection
    const nonExistRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'does_not_exist@budgetph.local',
        password: 'some_password'
      })
    });
    assert(nonExistRes.status === 401, '7. Non-existent User Guard: Rejects unknown email with 401');

    // 8. Protected Profile /auth/me with Bearer Token
    const meRes = await fetch(`${BASE_URL}/auth/me`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });
    const meData = await meRes.json();
    assert(meRes.ok && meData.success && meData.user?.email === testEmail, '8. Protected Profile (/auth/me): Authenticates Bearer Token successfully');

    // 9. Backward-Compatible Guest / Unauthenticated Fallback
    const unauthMeRes = await fetch(`${BASE_URL}/auth/me`);
    const unauthMeData = await unauthMeRes.json();
    assert(unauthMeRes.ok && unauthMeData.success && unauthMeData.isGuest === true, '9. Backward Compatibility: Unauthenticated request defaults to Guest mode');

    // 10. User 1 Existing Account Login (jerald@budgetph.local)
    const user1LoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jerald@budgetph.local',
        password: 'password123'
      })
    });
    const user1LoginData = await user1LoginRes.json();
    assert(user1LoginRes.status === 200 && user1LoginData.success, '10. Seeded Account Login: Existing User 1 logs in with default password');

    // 11. Scoped User Data Isolation (New user has 0 expenses)
    const userExpensesRes = await fetch(`${BASE_URL}/expenses/daily`, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    const userExpensesData = await userExpensesRes.json();
    assert(userExpensesRes.ok && Array.isArray(userExpensesData.todayExpenses) && userExpensesData.todayExpenses.length === 0, '11. Data Isolation: Newly registered user has fresh empty expense feed');

  } catch (err) {
    console.error('Fatal test runner error:', err);
  } finally {
    // Cleanup created test user
    if (registeredUserId) {
      console.log(`\n🧹 Cleaning up test user ID ${registeredUserId}...`);
      await pool.query('DELETE FROM users WHERE id = ?', [registeredUserId]);
      console.log('✅ Test user cleaned up.');
    }
  }

  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log(`🏁 AUTH SUITE COMPLETE: ${passedTests}/${totalTests} PASSED (${((passedTests/totalTests)*100).toFixed(1)}%)`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  if (passedTests === totalTests) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runAuthTestSuite();
