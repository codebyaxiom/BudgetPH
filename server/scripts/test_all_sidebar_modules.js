import pool, { testConnection } from '../src/config/db.js';
import { executeAiTool } from '../src/utils/aiTools.js';

async function testAllSidebarModules() {
  console.log('🏛️ TESTING ALL SIDEBAR MODULES & AI INTEGRATIONS...\n');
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

  // --- MODULE 1: FAMILY ALLOWANCES ---
  console.log('\n--- 1. FAMILY ALLOWANCES & BAON ---');
  // 1. Add Family Allowance
  const addFam = await executeAiTool('add_family_allowance', {
    name: 'TEST_Sofia',
    role: 'child',
    amount: 150,
    period: 'daily',
    notes: 'School baon'
  }, userId);
  assert(addFam.success && addFam.data.name === 'TEST_Sofia', 'Add Family Allowance with daily baon', addFam);

  // 2. Update Family Allowance Amount & Period
  const updFamAllow = await executeAiTool('update_family_allowance', {
    name: 'TEST_Sofia',
    amount: 200,
    period: 'daily',
    notes: 'Increased baon'
  }, userId);
  assert(updFamAllow.success && updFamAllow.data.amount === 200, 'Update Family Allowance amount to ₱200/day', updFamAllow);

  // 3. Rename Family Member
  const renameFam = await executeAiTool('update_family_member_name', {
    current_name: 'TEST_Sofia',
    new_name: 'TEST_Sofia_Bunso'
  }, userId);
  assert(renameFam.success && renameFam.data.new_name === 'TEST_Sofia_Bunso', 'Rename Family Member to Bunso', renameFam);

  // 4. Delete Family Member
  const delFam = await executeAiTool('delete_family_member', {
    name: 'TEST_Sofia_Bunso'
  }, userId);
  assert(delFam.success, 'Delete Family Member and clean up allowances', delFam);


  // --- MODULE 2: WANTS / WISHLIST DELAY BUFFER ---
  console.log('\n--- 2. WANTS & WISHLIST DELAY BUFFER ---');
  // 5. Add to Wishlist
  const addWish = await executeAiTool('add_to_wishlist', {
    name: 'TEST_Wireless_Earbuds',
    estimated_amount: 1990,
    priority: 'high',
    notes: 'For gym and commute'
  }, userId);
  assert(addWish.success && addWish.data.status === 'pending', 'Add item to Wishlist delay buffer', addWish);

  // 6. Evaluate Wants Affordability
  const evalWants = await executeAiTool('evaluate_wants_affordability', {}, userId);
  assert(evalWants.success && Array.isArray(evalWants.data.affordable_items), 'Evaluate Wishlist affordability against spendable budget', evalWants);

  // 7. Delete Item from Wishlist
  const delWish = await executeAiTool('delete_wishlist_item', {
    item_name: 'TEST_Wireless_Earbuds'
  }, userId);
  assert(delWish.success, 'Delete item from Wishlist buffer', delWish);


  // --- MODULE 3: SAVINGS & EMERGENCY FUND ---
  console.log('\n--- 3. SAVINGS & EMERGENCY FUND ---');
  // 8. Create Savings Goal
  const createGoal = await executeAiTool('create_savings_goal', {
    name: 'TEST_Tuition_Sinking_Fund',
    target_amount: 50000,
    current_amount: 5000,
    type: 'sinking_fund',
    per_payday_contribution: 2500,
    target_date: '2026-12-15'
  }, userId);
  assert(createGoal.success && createGoal.data.target_amount === 50000, 'Create Sinking Fund Savings Goal', createGoal);

  // 9. Deposit into Savings Goal
  const depGoal = await executeAiTool('deposit_to_savings', {
    goal_name: 'TEST_Tuition_Sinking_Fund',
    amount: 3000
  }, userId);
  assert(depGoal.success, 'Deposit ₱3,000 into Sinking Fund', depGoal);

  // 10. Withdraw from Savings Goal (Emergency Withdrawal)
  const withGoal = await executeAiTool('withdraw_from_savings', {
    goal_name: 'TEST_Tuition_Sinking_Fund',
    amount: 1500,
    reason: 'Emergency school supplies'
  }, userId);
  assert(withGoal.success && withGoal.data.withdrawn_amount === 1500, 'Emergency withdrawal from Savings with audit log', withGoal);


  // --- MODULE 4: PAYDAY SIMULATOR & INCOME SCHEDULE ---
  console.log('\n--- 4. PAYDAY SIMULATOR & CYCLES ---');
  // 11. Update Income Schedule
  const updSchedule = await executeAiTool('update_income_schedule', {
    frequency: 'semi_monthly',
    pay_days: '15,30',
    expected_amount: 25000
  }, userId);
  assert(updSchedule.success, 'Update Income Schedule to 15/30 semi-monthly', updSchedule);

  // 12. Record Payday Cycle
  const recPayday = await executeAiTool('record_payday', {
    received_amount: 25000
  }, userId);
  assert(recPayday.success && recPayday.data.received_amount === 25000, 'Record Payday cycle and compute allocations', recPayday);


  // --- MODULE 5: DAILY BUDGET & MOOD LOGGING ---
  console.log('\n--- 5. DAILY BUDGET & MOOD LOGGING ---');
  // 13. Log Need Expense
  const expNeed = await executeAiTool('log_expense', {
    amount: 250,
    description: 'TEST_Jollibee_Lunch',
    category: 'food',
    mood: 'need'
  }, userId);
  assert(expNeed.success && expNeed.data.amount === 250, 'Log daily expense with mood = need', expNeed);

  // 14. Log Regret Expense
  const expRegret = await executeAiTool('log_expense', {
    amount: 180,
    description: 'TEST_Milktea_Impulse',
    category: 'food',
    mood: 'regret'
  }, userId);
  assert(expRegret.success && expRegret.data.amount === 180, 'Log daily impulse expense with mood = regret', expRegret);


  // Cleanup test database artifacts
  await pool.query("DELETE FROM savings_goals WHERE user_id = ? AND name LIKE 'TEST_%'", [userId]);
  await pool.query("DELETE FROM expenses WHERE user_id = ? AND description LIKE 'TEST_%'", [userId]);

  console.log(`\n======================================================`);
  console.log(`🏁 SIDEBAR MODULES AUDIT: ${passedTests}/${totalTests} PASSED (${((passedTests/totalTests)*100).toFixed(1)}%)`);
  console.log(`======================================================\n`);

  process.exit(passedTests === totalTests ? 0 : 1);
}

testAllSidebarModules();
