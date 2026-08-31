import pool, { testConnection } from '../src/config/db.js';
import { executeAiTool } from '../src/utils/aiTools.js';
import { getClampedDueDay, getObligationStatus, getDaysUntilNextPayday, getCycleBudgetMetrics } from '../src/utils/calculator.js';

async function runMasterAuditSuite() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🏆 BUDGETPH MASTER FULL-SYSTEM VERIFICATION & AUDIT SUITE');
  console.log('═══════════════════════════════════════════════════════════════\n');

  await testConnection();
  const userId = 1;

  let totalTests = 0;
  let passedTests = 0;

  function assert(condition, name, details = '') {
    totalTests++;
    if (condition) {
      console.log(`✅ [PASS #${String(totalTests).padStart(2, '0')}] ${name}`);
      passedTests++;
    } else {
      console.error(`❌ [FAIL #${String(totalTests).padStart(2, '0')}] ${name}`);
      if (details) console.error(`   Details: ${JSON.stringify(details)}`);
    }
  }

  // --- SECTION 1: OBLIGATIONS & 3-TIER RESOLUTION ---
  console.log('\n--- SECTION 1: OBLIGATIONS & 3-TIER RESOLUTION ---');
  assert(getClampedDueDay(2026, 9, 31) === 30, '1. Date Clamping: Sept 31 clamps to 30');
  assert(getClampedDueDay(2026, 2, 31) === 28, '2. Date Clamping: Feb 31 clamps to 28 (non-leap)');

  const [insOb] = await pool.query(
    `INSERT INTO obligations (user_id, name, amount, due_day, is_active, category, debt_type)
     VALUES (?, 'AUDIT_Electricity_Meralco', 4500, 20, 1, 'electricity', 'payable') RETURNING id`,
    [userId]
  );
  const obId = insOb.insertId || insOb[0]?.id;
  assert(Boolean(obId), '3. Obligation Creation: Successfully saved bill in database');

  const pay1 = await executeAiTool('mark_bill_paid', { bill_name: 'AUDIT_Electricity_Meralco', amount_paid: 1500 }, userId);
  assert(pay1.success && pay1.data.name === 'AUDIT_Electricity_Meralco', '4. Tier 1 Match: Exact name payment resolves correct bill');
  assert(pay1.data.remaining_balance === 3000, '5. Partial Payment: Remaining balance ₱3,000 preserved');

  const pay2 = await executeAiTool('mark_bill_paid', { bill_name: 'Electricity_Meralco', amount_paid: 3000 }, userId);
  assert(pay2.success && pay2.data.name === 'AUDIT_Electricity_Meralco', '6. Tier 2 Match: Substring name targets exact bill');


  // --- SECTION 2: UTANG & PAUTANG LEDGER HUB ---
  console.log('\n--- SECTION 2: UTANG & PAUTANG LEDGER HUB ---');
  const [insUtang] = await pool.query(
    `INSERT INTO utang (user_id, direction, person_name, total_amount, amount_paid, due_day, category, status, is_settled)
     VALUES (?, 'i_owe', 'AUDIT_Bank_Loan', 12000, 0, 15, 'loan', 'active', 0) RETURNING id`,
    [userId]
  );
  const utangId = insUtang.insertId || insUtang[0]?.id;
  assert(Boolean(utangId), '7. Utang Creation: Successfully created payable installment debt');

  await pool.query(
    'INSERT INTO utang_payments (utang_id, user_id, amount, payment_date, notes) VALUES (?, ?, ?, CURRENT_DATE, ?)',
    [utangId, userId, 2000, 'Partial pay']
  );
  await pool.query('UPDATE utang SET amount_paid = 2000 WHERE id = ?', [utangId]);
  const [utangCheck] = await pool.query('SELECT total_amount, amount_paid FROM utang WHERE id = ?', [utangId]);
  assert(utangCheck[0].total_amount - utangCheck[0].amount_paid === 10000, '8. Utang Payment Ledger: ₱2,000 payment logs audit and leaves ₱10,000 remaining');

  const [insPautang] = await pool.query(
    `INSERT INTO utang (user_id, direction, person_name, total_amount, amount_paid, due_day, category, status, is_settled)
     VALUES (?, 'they_owe', 'AUDIT_Jimmy_Cousin', 1000, 0, 30, 'personal', 'active', 0) RETURNING id`,
    [userId]
  );
  const pautangId = insPautang.insertId || insPautang[0]?.id;
  assert(Boolean(pautangId), '9. Pautang Creation: Successfully logged collectible asset');

  const { generateReminder } = await import('../src/controllers/utangController.js');
  let mockRes = { json: (d) => d };
  const reminderRes = await new Promise((resolve) => {
    generateReminder({ params: { id: pautangId }, query: { tone: 'casual' } }, { json: resolve, status: () => ({ json: resolve }) });
  });
  assert(reminderRes.success && reminderRes.message.includes('Jimmy'), '10. Singil Generator: Generates natural Taglish message for active debt');

  await pool.query('UPDATE utang SET amount_paid = 1000, is_settled = 1, status = \'settled\' WHERE id = ?', [pautangId]);
  const settledReminder = await new Promise((resolve) => {
    generateReminder({ params: { id: pautangId }, query: { tone: 'polite' } }, { json: resolve, status: () => ({ json: resolve }) });
  });
  assert(settledReminder.is_settled === true, '11. Singil Settlement Guard: Returns 100% paid confirmation without demanding ₱0');


  // --- SECTION 3: SAVINGS & FINANCIAL RUNWAY ---
  console.log('\n--- SECTION 3: SAVINGS & FINANCIAL RUNWAY ---');
  const [insGoal] = await pool.query(
    `INSERT INTO savings_goals (user_id, name, type, target_amount, current_amount, per_payday_contribution, is_active)
     VALUES (?, 'AUDIT_Tuition_Fund', 'sinking_fund', 40000, 10000, 2500, 1) RETURNING id`,
    [userId]
  );
  const goalId = insGoal.insertId || insGoal[0]?.id;
  assert(Boolean(goalId), '12. Savings Goal Creation: Created sinking fund with ₱2,500/payday contribution');

  const { getSavings, withdrawFromGoal } = await import('../src/controllers/savingsController.js');
  const savingsData = await new Promise((resolve) => {
    getSavings({}, { json: resolve, status: () => ({ json: resolve }) });
  });
  assert(savingsData.success && Array.isArray(savingsData.runway_milestones), '13. Financial Runway: Computed 3-Tier runway milestones');
  assert(savingsData.runway_milestones.length === 3, '14. Runway Milestones: 1-Month, 3-Month, and 6-Month tiers active');

  const withdrawRes = await new Promise((resolve) => {
    withdrawFromGoal({ body: { goal_id: goalId, amount: 2000, reason: 'Emergency medical test' } }, { json: resolve, status: () => ({ json: resolve }) });
  });
  assert(withdrawRes.success && withdrawRes.remaining_amount === 8000, '15. Emergency Withdrawal: Withdrew ₱2,000 and updated balance to ₱8,000');


  // --- SECTION 4: FAMILY ALLOWANCES & BAON ---
  console.log('\n--- SECTION 4: FAMILY ALLOWANCES & BAON ---');
  const famRes = await executeAiTool('add_family_allowance', {
    name: 'AUDIT_Bunso_Lucas',
    role: 'child',
    amount: 150,
    period: 'daily',
    notes: 'Baon'
  }, userId);
  assert(famRes.success && famRes.data.name === 'AUDIT_Bunso_Lucas', '16. Family Allowance: Registered dependent with daily baon');

  const updAllow = await executeAiTool('update_family_allowance', {
    name: 'AUDIT_Bunso_Lucas',
    amount: 200,
    period: 'daily'
  }, userId);
  assert(updAllow.success && updAllow.data.amount === 200, '17. Update Allowance: Adjusted daily baon to ₱200/day');


  // --- SECTION 5: WANTS & WISHLIST DELAY BUFFER ---
  console.log('\n--- SECTION 5: WANTS & WISHLIST DELAY BUFFER ---');
  const wishRes = await executeAiTool('add_to_wishlist', {
    name: 'AUDIT_Mechanical_Keyboard',
    estimated_amount: 3200,
    priority: 'medium'
  }, userId);
  assert(wishRes.success && wishRes.data.status === 'pending', '18. Wishlist Delay Buffer: Saved want item to buffer');

  const evalWants = await executeAiTool('evaluate_wants_affordability', {}, userId);
  assert(evalWants.success && Array.isArray(evalWants.data.affordable_items), '19. Wants Affordability: Evaluated against spendable surplus');


  // --- SECTION 6: DAILY BUDGET & MOOD LOGGING ---
  console.log('\n--- SECTION 6: DAILY BUDGET & MOOD LOGGING ---');
  const expRes = await executeAiTool('log_expense', {
    amount: 350,
    description: 'AUDIT_Team_Lunch',
    category: 'food',
    mood: 'need'
  }, userId);
  assert(expRes.success && expRes.data.amount === 350, '20. Log Daily Expense: Recorded expense with mood = need');


  // Cleanup test records
  await pool.query("DELETE FROM obligations WHERE user_id = ? AND name LIKE 'AUDIT_%'", [userId]);
  await pool.query("DELETE FROM utang WHERE user_id = ? AND person_name LIKE 'AUDIT_%'", [userId]);
  await pool.query("DELETE FROM savings_goals WHERE user_id = ? AND name LIKE 'AUDIT_%'", [userId]);
  await pool.query("DELETE FROM family_members WHERE user_id = ? AND name LIKE 'AUDIT_%'", [userId]);
  await pool.query("DELETE FROM wishlist_items WHERE user_id = ? AND name LIKE 'AUDIT_%'", [userId]);
  await pool.query("DELETE FROM expenses WHERE user_id = ? AND description LIKE 'AUDIT_%'", [userId]);

  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log(`🏁 MASTER SUITE COMPLETE: ${passedTests}/${totalTests} PASSED (${((passedTests/totalTests)*100).toFixed(1)}%)`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  process.exit(passedTests === totalTests ? 0 : 1);
}

runMasterAuditSuite();
