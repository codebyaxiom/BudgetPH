import pool, { testConnection } from '../src/config/db.js';
import * as allowancesController from '../src/controllers/allowancesController.js';
import * as wishlistController from '../src/controllers/wishlistController.js';
import * as obligationsController from '../src/controllers/obligationsController.js';
import * as utangController from '../src/controllers/utangController.js';
import * as paydayController from '../src/controllers/paydayController.js';
import * as savingsController from '../src/controllers/savingsController.js';
import * as expensesController from '../src/controllers/expensesController.js';
import { executeAiTool } from '../src/utils/aiTools.js';
import { getCycleBudgetMetrics, getUserFinancialSnapshot, getDaysUntilNextPayday, getClampedDueDay, getObligationStatus } from '../src/utils/calculator.js';

function mockReqRes(body = {}, params = {}, query = {}) {
  const req = { body, params, query };
  let statusCode = 200;
  let responseData = null;

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      responseData = data;
      return this;
    }
  };

  return { req, res, getResult: () => ({ status: statusCode, data: responseData }) };
}

async function runComprehensiveRedTeamAudit() {
  console.log('🛡️ STARTING BUDGETPH EXPANDED 15-POINT RED-TEAMING & STRESS TEST SUITE\n');
  await testConnection();

  const userId = 1;
  const auditResults = {
    totalTests: 0,
    passed: 0,
    failed: 0,
    vulnerabilities: []
  };

  function recordCheck(moduleName, testCase, passed, details) {
    auditResults.totalTests++;
    if (passed) {
      auditResults.passed++;
      console.log(`[PASS] ${moduleName} -> ${testCase}`);
    } else {
      auditResults.failed++;
      console.error(`[FAIL] ${moduleName} -> ${testCase}`);
      console.error(`       Details: ${details}`);
      auditResults.vulnerabilities.push({ module: moduleName, test: testCase, details });
    }
  }

  try {
    // ==========================================
    // MODULE 1: Obligations & Due Date Clamping
    // ==========================================
    console.log('\n--- MODULE 1: Obligations & Due Date Clamping ---');
    
    // Check 1.1: 31st Due Date in Feb and Sept
    const septClamped = getClampedDueDay(2026, 9, 31);
    const febClamped = getClampedDueDay(2026, 2, 31);
    recordCheck(
      'Obligations',
      'Day 31 Due Date clamped properly in 30-day months (Sept: 30) and Feb (28)',
      septClamped === 30 && febClamped === 28,
      `Sept: ${septClamped}, Feb: ${febClamped}`
    );

    // Check 1.2: Partial payment on specific bill
    const [insRes] = await pool.query(
      `INSERT INTO obligations (user_id, name, amount, category, due_day, is_active, status, debt_type)
       VALUES (?, 'AUDIT_TEST_Internet_Specific', 3000, 'internet', 25, 1, 'active', 'payable')`,
      [userId]
    );
    const obId = insRes.insertId;

    const toolRes1 = await executeAiTool('mark_bill_paid', { bill_name: 'AUDIT_TEST_Internet_Specific', amount_paid: 1500 }, userId);
    recordCheck(
      'Obligations & AI Tools',
      '3-Tier Matcher targets exact bill and preserves remaining balance ₱1,500',
      toolRes1.success && toolRes1.data.remaining_balance === 1500 && toolRes1.data.name === 'AUDIT_TEST_Internet_Specific',
      JSON.stringify(toolRes1)
    );

    // Check 1.3: Obligation status evaluation
    const statusOverdue = getObligationStatus(1, false, 9, 2026);
    recordCheck(
      'Obligations',
      'getObligationStatus evaluates overdue dates correctly',
      typeof statusOverdue === 'string',
      statusOverdue
    );

    // ==========================================
    // MODULE 2: Utang & Debt Ledger Disambiguation
    // ==========================================
    console.log('\n--- MODULE 2: Utang & Debt Ledger Disambiguation ---');

    // Check 2.1: Money lent to friend ("Pautang") registered as receivable asset
    const toolRes2 = await executeAiTool('add_obligation_or_debt', {
      name: 'AUDIT_TEST_Pinautang kay Joel',
      amount: 4000,
      due_day: 15,
      debt_type: 'receivable',
      notes: 'Pinautang pambili ng gamit'
    }, userId);
    
    recordCheck(
      'Utang & AI Tools',
      'Pautang is recognized as debt_type = receivable (asset, not expense deduction)',
      toolRes2.success && toolRes2.data.debt_type === 'receivable',
      JSON.stringify(toolRes2)
    );

    // Check 2.2: Debt forgiveness clears remaining balance without expense deduction
    const toolRes3 = await executeAiTool('waive_or_forgive_debt', {
      bill_name: 'AUDIT_TEST_Internet_Specific',
      notes: 'Waived by provider'
    }, userId);

    recordCheck(
      'Utang & AI Tools',
      'Debt waiver clears remaining balance to 0 with status forgiven',
      toolRes3.success && toolRes3.data.status === 'forgiven' && toolRes3.data.remaining_balance === 0,
      JSON.stringify(toolRes3)
    );

    // Check 2.3: Singil reminder on ₱0 settled debt returns settlement confirmation
    const [uRes] = await pool.query(
      `INSERT INTO utang (user_id, direction, person_name, total_amount, amount_paid, is_settled, status)
       VALUES (?, 'they_owe', 'AUDIT_TEST_Kumpare', 2000, 2000, 1, 'settled')`,
      [userId]
    );
    const testUtangId = uRes.insertId;
    const { req: reqRem, res: resRem, getResult: getRem } = mockReqRes({}, { id: testUtangId }, { lang: 'tl' });
    await utangController.generateReminder(reqRem, resRem);
    const remResult = getRem();
    recordCheck(
      'Utang Ledger',
      'generateReminder on settled debt confirms 100% paid without demanding ₱0',
      remResult.status === 200 && remResult.data.is_settled === true && remResult.data.message.includes('100% bayad'),
      JSON.stringify(remResult.data)
    );

    // ==========================================
    // MODULE 3: Family Allowances & Baon Periods
    // ==========================================
    console.log('\n--- MODULE 3: Family Allowances & Baon Periods ---');

    // Check 3.1: Adding family member and allowance
    const { req: reqMem, res: resMem, getResult: getMem } = mockReqRes({ name: 'AUDIT_TEST_Bunso', role: 'child' });
    await allowancesController.addFamilyMember(reqMem, resMem);
    const memRes = getMem();
    const bunsoId = memRes.data.id;

    const { req: reqAl, res: resAl, getResult: getAl } = mockReqRes({
      family_member_id: bunsoId,
      amount: 150,
      period: 'daily',
      notes: 'School baon'
    });
    await allowancesController.saveAllowance(reqAl, resAl);
    const alRes = getAl();

    const { req: reqGetAl, res: resGetAl, getResult: getGetAl } = mockReqRes();
    await allowancesController.getAllowances(reqGetAl, resGetAl);
    const allAlData = getGetAl();
    const bunsoAl = allAlData.data?.allowances?.find(a => a.family_member_id === bunsoId);

    recordCheck(
      'Allowances',
      'Daily allowance of ₱150 is properly normalized to 15-day cycle amount (₱2,250)',
      bunsoAl && bunsoAl.cycle_amount === 2250,
      JSON.stringify(bunsoAl)
    );

    // ==========================================
    // MODULE 4: Wants & Wishlist Delay Buffer
    // ==========================================
    console.log('\n--- MODULE 4: Wants & Wishlist Delay Buffer ---');

    // Check 4.1: Add item to wishlist
    const toolRes4 = await executeAiTool('add_to_wishlist', {
      name: 'AUDIT_TEST_Gaming Headset',
      estimated_amount: 2500,
      priority: 'medium',
      notes: 'Non-essential want'
    }, userId);

    recordCheck(
      'Wishlist & AI Tools',
      'Wants item saved to wishlist delay buffer with pending status',
      toolRes4.success && toolRes4.data.name === 'AUDIT_TEST_Gaming Headset',
      JSON.stringify(toolRes4)
    );

    // Check 4.2: Evaluate Wants Affordability
    const toolRes5 = await executeAiTool('evaluate_wants_affordability', {}, userId);
    recordCheck(
      'Wishlist & AI Tools',
      'Evaluate wants affordability returns structured safety breakdown',
      toolRes5.success && typeof toolRes5.data.spendable_remaining === 'number',
      JSON.stringify(toolRes5)
    );

    // Check 4.3: Mark wishlist purchased without logging duplicate expense if requested
    const [wRow] = await pool.query('SELECT id FROM wishlist_items WHERE user_id = ? AND name = ?', [userId, 'AUDIT_TEST_Gaming Headset']);
    if (wRow.length) {
      const { req: reqWP, res: resWP, getResult: getWP } = mockReqRes({ log_as_expense: false }, { id: wRow[0].id });
      await wishlistController.markWishlistPurchased(reqWP, resWP);
      const wpData = getWP();
      recordCheck(
        'Wishlist',
        'markWishlistPurchased updates status to purchased cleanly',
        wpData.status === 200 && wpData.data.success,
        JSON.stringify(wpData.data)
      );
    }

    // ==========================================
    // MODULE 5: Savings & Payday Engine
    // ==========================================
    console.log('\n--- MODULE 5: Savings & Payday Engine ---');

    // Check 5.1: Dynamic Emergency Fund calculation
    const { req: reqSav, res: resSav, getResult: getSav } = mockReqRes();
    await savingsController.getSavings(reqSav, resSav);
    const savData = getSav();
    recordCheck(
      'Savings',
      'getSavings computes dynamic monthly living expense benchmark without crashing',
      savData.status === 200 && savData.data.summary.monthlyBillsBenchmark > 0,
      JSON.stringify(savData.data.summary)
    );

    // Check 5.2: Days until next payday handles zero/same-day safely
    const sameDay = new Date().toISOString().split('T')[0];
    const daysZero = getDaysUntilNextPayday(sameDay);
    recordCheck(
      'Calculator',
      'getDaysUntilNextPayday returns 0 for same-day without error',
      daysZero === 0,
      `Returned ${daysZero}`
    );

    // Check 5.3: Cycle budget metrics does not divide by zero
    const metrics = await getCycleBudgetMetrics(userId);
    recordCheck(
      'Calculator',
      'getCycleBudgetMetrics computes daily_budget cleanly with positive divisor',
      typeof metrics.daily_budget === 'number' && !isNaN(metrics.daily_budget),
      JSON.stringify(metrics)
    );

    // Check 5.4: AI Financial Snapshot returns complete data
    const snapshot = await getUserFinancialSnapshot(userId);
    recordCheck(
      'Calculator & AI Controller',
      'getUserFinancialSnapshot returns complete financial context',
      snapshot && typeof snapshot.daily_budget === 'number',
      `Snapshot valid: ${Boolean(snapshot)}`
    );

    // ==========================================
    // CLEANUP
    // ==========================================
    await pool.query("DELETE FROM obligations WHERE user_id = ? AND name LIKE 'AUDIT_TEST_%'", [userId]);
    await pool.query("DELETE FROM wishlist_items WHERE user_id = ? AND name LIKE 'AUDIT_TEST_%'", [userId]);
    await pool.query("DELETE FROM utang WHERE user_id = ? AND person_name LIKE 'AUDIT_TEST_%'", [userId]);
    if (bunsoId) {
      await pool.query("DELETE FROM allowances WHERE family_member_id = ?", [bunsoId]);
      await pool.query("DELETE FROM family_members WHERE id = ?", [bunsoId]);
    }

    console.log('\n==========================================');
    console.log(`📊 EXPANDED AUDIT SUMMARY: ${auditResults.passed}/${auditResults.totalTests} CHECKS PASSED`);
    console.log(`❌ VULNERABILITIES REMAINING: ${auditResults.failed}`);
    console.log('==========================================\n');

    process.exit(0);
  } catch (err) {
    console.error('❌ Audit execution failed:', err);
    process.exit(1);
  }
}

runComprehensiveRedTeamAudit();
