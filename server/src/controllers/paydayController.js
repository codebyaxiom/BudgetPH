import pool from '../config/db.js';
import { getActivePaydayCycle, getCycleBudgetMetrics } from '../utils/calculator.js';

export async function getPaydaySetup(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const [incomes] = await pool.query('SELECT * FROM income_sources WHERE user_id = ?', [userId]);
    const [obligations] = await pool.query('SELECT * FROM obligations WHERE user_id = ? AND is_active = 1 ORDER BY due_day ASC', [userId]);
    const [allowances] = await pool.query(`
      SELECT a.*, fm.name as member_name, fm.role as member_role 
      FROM allowances a
      JOIN family_members fm ON a.family_member_id = fm.id
      WHERE a.user_id = ?
    `, [userId]);
    const [familyMembers] = await pool.query('SELECT * FROM family_members WHERE user_id = ?', [userId]);
    const activeCycle = await getActivePaydayCycle(userId);
    const activeMetrics = await getCycleBudgetMetrics(userId);
    const leftoverSpendable = activeMetrics ? activeMetrics.spendable_remaining : 0;

    const [savingsGoals] = await pool.query(
      `SELECT id, name, type, current_amount, target_amount 
       FROM savings_goals 
       WHERE user_id = ? AND is_active = 1 
       ORDER BY CASE WHEN type = 'emergency_fund' THEN 1 ELSE 2 END, created_at ASC`,
      [userId]
    );

    // Normalize allowances for a semi-monthly 15-day payday cycle
    const cycleDays = 15;
    const normalizedAllowances = allowances.map(a => {
      const rawAmt = parseFloat(a.amount || 0);
      let cycleAmt = rawAmt;
      if (a.period === 'daily') {
        cycleAmt = rawAmt * cycleDays;
      } else if (a.period === 'monthly') {
        cycleAmt = rawAmt / 2;
      } else if (a.period === 'weekly') {
        cycleAmt = rawAmt * 2;
      }
      return {
        ...a,
        cycle_amount: cycleAmt
      };
    });

    res.json({
      success: true,
      incomes,
      obligations,
      allowances: normalizedAllowances,
      familyMembers,
      activeCycle,
      leftover_spendable: leftoverSpendable,
      savings_goals: savingsGoals
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function simulatePayday(req, res) {
  const connection = await pool.getConnection();
  try {
    const userId = req.userId || req.user?.id || 1;
    const { 
      income_source_id, payday_date, next_payday_date, 
      expected_amount, actual_amount, allocations,
      rollover_action = 'fresh', // 'sweep' | 'rollover' | 'fresh'
      rollover_amount = 0,
      target_goal_id = null
    } = req.body;

    await connection.beginTransaction();

    const parsedRollover = parseFloat(rollover_amount) || 0;

    // 1. Handle Sweep to Savings / Emergency Fund
    if (rollover_action === 'sweep' && parsedRollover > 0) {
      let goalId = target_goal_id;
      if (!goalId) {
        const [goals] = await connection.query(
          `SELECT id FROM savings_goals 
           WHERE user_id = ? AND is_active = 1 
           ORDER BY CASE WHEN type = 'emergency_fund' THEN 1 ELSE 2 END LIMIT 1`,
          [userId]
        );
        goalId = goals[0]?.id || null;
      }

      if (goalId) {
        await connection.query(
          `UPDATE savings_goals SET current_amount = current_amount + ? WHERE id = ? AND user_id = ?`,
          [parsedRollover, goalId, userId]
        );
        await connection.query(
          `INSERT INTO savings_transactions (goal_id, user_id, amount, type, transaction_date, notes)
           VALUES (?, ?, ?, 'deposit', CURRENT_DATE, ?)`,
          [goalId, userId, parsedRollover, 'Payday Sweep: Natirang pera mula sa nakaraang sahod']
        );
      }
    }

    // 2. Mark previous cycles completed
    await connection.query(
      "UPDATE payday_cycles SET status = 'completed' WHERE user_id = ? AND status = 'active'",
      [userId]
    );

    // 3. Insert new active cycle
    const [cycleResult] = await connection.query(
      `INSERT INTO payday_cycles (user_id, income_source_id, payday_date, next_payday_date, expected_amount, actual_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, 'active')`,
      [userId, income_source_id || null, payday_date, next_payday_date, expected_amount, actual_amount || expected_amount]
    );
    const cycleId = cycleResult.insertId;

    // 4. Handle Rollover to Spendable (adds extra allocation to wants)
    if (rollover_action === 'rollover' && parsedRollover > 0) {
      await connection.query(
        `INSERT INTO payday_allocations (payday_cycle_id, category, reference_id, label, amount)
         VALUES (?, 'wants', null, 'Rollover mula sa Nakaraang Sahod', ?)`,
        [cycleId, parsedRollover]
      );
    }

    // 5. Insert allocations into payday_allocations (columns: payday_cycle_id, category, reference_id, label, amount)
    if (Array.isArray(allocations)) {
      for (const al of allocations) {
        if (parseFloat(al.amount) > 0) {
          const categoryEnum = ['obligation','allowance','savings','emergency_fund','sinking_fund','wants'].includes(al.category) 
            ? al.category 
            : 'wants';
          await connection.query(
            `INSERT INTO payday_allocations (payday_cycle_id, category, reference_id, label, amount)
             VALUES (?, ?, ?, ?, ?)`,
            [cycleId, categoryEnum, al.target_id || null, al.notes || al.category, al.amount]
          );
        }
      }
    }

    await connection.commit();
    res.json({ 
      success: true, 
      cycle_id: cycleId,
      rollover_action,
      rollover_amount: parsedRollover
    });
  } catch (error) {
    await connection.rollback();
    console.error('Simulate error:', error);
    res.status(500).json({ success: false, error: error.message });
  } finally {
    connection.release();
  }
}

export async function getPaydayCycles(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const [cycles] = await pool.query(
      'SELECT * FROM payday_cycles WHERE user_id = ? ORDER BY payday_date DESC',
      [userId]
    );
    res.json({ success: true, cycles });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

/**
 * Reconcile system balance with user's actual cash in hand.
 * Adjusts for unrecorded cash expenses or extra income so system matches physical wallet.
 */
export async function reconcileBalance(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { actual_cash_in_hand, notes, adjustment_scope = 'past' } = req.body;

    if (actual_cash_in_hand === undefined || actual_cash_in_hand === null || isNaN(parseFloat(actual_cash_in_hand))) {
      return res.status(400).json({ success: false, error: 'Valid cash in hand amount is required' });
    }

    const actualCash = parseFloat(actual_cash_in_hand);
    if (actualCash < 0) {
      return res.status(400).json({ success: false, error: 'Cash in hand cannot be negative' });
    }

    const cycle = await getActivePaydayCycle(userId);
    if (!cycle) {
      return res.status(400).json({ success: false, error: 'No active payday cycle found to reconcile' });
    }

    const currentMetrics = await getCycleBudgetMetrics(userId);
    const currentSpendable = currentMetrics.spendable_remaining;
    const delta = parseFloat((currentSpendable - actualCash).toFixed(2));

    // Determine adjustment date:
    // Past/yesterday by default avoids blowing today's daily limit
    let adjustmentDate;
    if (adjustment_scope === 'today') {
      adjustmentDate = new Date().toISOString().split('T')[0];
    } else {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      adjustmentDate = yesterday.toISOString().split('T')[0];
    }

    if (delta > 0) {
      // System had MORE than physical cash: Unrecorded spending occurred
      const desc = notes ? notes.trim() : 'Balance Reconciliation: Unrecorded cash spending';
      await pool.query(
        `INSERT INTO expenses (user_id, payday_cycle_id, category, description, amount, expense_date, mood)
         VALUES (?, ?, 'other', ?, ?, ?, 'need')`,
        [userId, cycle.id, desc, delta, adjustmentDate]
      );
    } else if (delta < 0) {
      // System had LESS than physical cash: Extra cash found / unrecorded income
      const extraAmt = Math.abs(delta);
      const desc = notes ? notes.trim() : 'Balance Reconciliation: Extra cash found / unrecorded income';
      await pool.query(
        `INSERT INTO payday_allocations (payday_cycle_id, category, label, amount)
         VALUES (?, 'wants', ?, ?)`,
        [cycle.id, desc, extraAmt]
      );
    }

    const updatedMetrics = await getCycleBudgetMetrics(userId);

    res.json({
      success: true,
      delta,
      previous_spendable: currentSpendable,
      new_spendable: updatedMetrics.spendable_remaining,
      new_daily_budget: updatedMetrics.daily_budget,
      metrics: updatedMetrics,
      message: delta > 0
        ? `Naitala ang ₱${delta.toLocaleString()} na hindi naitalang gastos. Na-align na ang badyet!`
        : delta < 0
        ? `Naidagdag ang ₱${Math.abs(delta).toLocaleString()} na sobrang pera sa iyong spendable buffer!`
        : 'Tugma na ang iyong badyet sa totoong pera!'
    });
  } catch (error) {
    console.error('reconcileBalance error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}
