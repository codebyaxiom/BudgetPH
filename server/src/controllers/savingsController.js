import pool from '../config/db.js';

export async function getSavings(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const [goals] = await pool.query(
      'SELECT * FROM savings_goals WHERE user_id = ? AND is_active = 1 ORDER BY created_at DESC',
      [userId]
    );

    // Calculate totals
    const totalTarget = goals.reduce((sum, g) => sum + parseFloat(g.target_amount || 0), 0);
    const totalCurrent = goals.reduce((sum, g) => sum + parseFloat(g.current_amount || 0), 0);
    const totalPerPayday = goals.reduce((sum, g) => sum + parseFloat(g.per_payday_contribution || 0), 0);

    // Get monthly living expenses for emergency fund month calculation
    const [incomes] = await pool.query('SELECT SUM(amount) as total FROM income_sources WHERE user_id = ?', [userId]);
    const userIncome = parseFloat(incomes[0]?.total || 0);
    const [obSum] = await pool.query('SELECT SUM(amount) as total FROM obligations WHERE user_id = ? AND is_active = 1', [userId]);
    const obTotal = parseFloat(obSum[0]?.total || 0);
    const monthlyBills = obTotal > 0 ? obTotal : (userIncome > 0 ? userIncome * 0.5 : 15000);
    
    const emergencyFundGoal = goals.find(g => g.type === 'emergency_fund');
    const emergencyFundAmount = emergencyFundGoal ? parseFloat(emergencyFundGoal.current_amount || 0) : 0;
    const emergencyFundMonths = monthlyBills > 0 ? (emergencyFundAmount / monthlyBills) : 0;

    // Milestones (1 month, 3 months, 6 months)
    const milestone1Month = monthlyBills;
    const milestone3Months = monthlyBills * 3;
    const milestone6Months = monthlyBills * 6;

    const runwayMilestones = [
      {
        tier: '1_month',
        label: '1 Month Starter Buffer',
        label_tl: '1 Buwan na Panimulang Pondo',
        target: milestone1Month,
        is_reached: emergencyFundAmount >= milestone1Month,
        progress_pct: Math.min(100, Math.round((emergencyFundAmount / milestone1Month) * 100))
      },
      {
        tier: '3_months',
        label: '3 Months Essential Safety Net',
        label_tl: '3 Buwan na Matibay na Proteksyon',
        target: milestone3Months,
        is_reached: emergencyFundAmount >= milestone3Months,
        progress_pct: Math.min(100, Math.round((emergencyFundAmount / milestone3Months) * 100))
      },
      {
        tier: '6_months',
        label: '6 Months Total Financial Fortress',
        label_tl: '6 Buwan na Ganap na Katatagan',
        target: milestone6Months,
        is_reached: emergencyFundAmount >= milestone6Months,
        progress_pct: Math.min(100, Math.round((emergencyFundAmount / milestone6Months) * 100))
      }
    ];

    // Compute goal projections (paydays remaining)
    const projectedGoals = goals.map(g => {
      const cur = parseFloat(g.current_amount || 0);
      const tgt = parseFloat(g.target_amount || 0);
      const perPayday = parseFloat(g.per_payday_contribution || 0);
      const remaining = Math.max(0, tgt - cur);
      
      let paydaysRemaining = null;
      let estimatedCompletionDate = g.target_date || null;

      if (perPayday > 0 && remaining > 0) {
        paydaysRemaining = Math.ceil(remaining / perPayday);
        const today = new Date();
        // Assuming semi-monthly (15 days per payday)
        const daysToAdd = paydaysRemaining * 15;
        const estDate = new Date(today.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
        if (!estimatedCompletionDate) {
          estimatedCompletionDate = estDate.toISOString().split('T')[0];
        }
      }

      return {
        ...g,
        current_amount: cur,
        target_amount: tgt,
        per_payday_contribution: perPayday,
        remaining_to_save: remaining,
        paydays_remaining: paydaysRemaining,
        estimated_completion_date: estimatedCompletionDate,
        progress_pct: tgt > 0 ? Math.min(100, Math.round((cur / tgt) * 100)) : 0
      };
    });

    res.json({
      success: true,
      goals: projectedGoals,
      runway_milestones: runwayMilestones,
      summary: {
        totalTarget,
        totalCurrent,
        totalPerPayday,
        emergencyFundAmount,
        emergencyFundMonths: parseFloat(emergencyFundMonths.toFixed(1)),
        monthlyBillsBenchmark: monthlyBills,
        milestone1Month,
        milestone3Months,
        milestone6Months
      }
    });
  } catch (err) {
    console.error('Error in getSavings:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function createGoal(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { name, type = 'regular', target_amount, current_amount = 0, target_date, per_payday_contribution = 0 } = req.body;

    const [result] = await pool.query(
      'INSERT INTO savings_goals (user_id, name, type, target_amount, current_amount, target_date, per_payday_contribution, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
      [userId, name, type, parseFloat(target_amount), parseFloat(current_amount || 0), target_date || null, parseFloat(per_payday_contribution || 0)]
    );

    res.json({ success: true, message: 'Savings goal created', goalId: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function depositToGoal(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { goal_id, amount } = req.body;
    const deposit = parseFloat(amount) || 0;

    if (deposit <= 0) {
      return res.status(400).json({ success: false, error: 'Deposit amount must be positive' });
    }

    await pool.query(
      'UPDATE savings_goals SET current_amount = current_amount + ? WHERE id = ? AND user_id = ?',
      [deposit, goal_id, userId]
    );

    res.json({ success: true, message: `Successfully deposited ₱${deposit.toLocaleString()}` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function withdrawFromGoal(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { goal_id, amount, reason = 'Emergency expense' } = req.body;
    const withdrawAmt = parseFloat(amount) || 0;

    if (withdrawAmt <= 0) {
      return res.status(400).json({ success: false, error: 'Withdrawal amount must be positive' });
    }

    const [goals] = await pool.query('SELECT * FROM savings_goals WHERE id = ? AND user_id = ?', [goal_id, userId]);
    if (!goals[0]) {
      return res.status(404).json({ success: false, error: 'Savings goal not found' });
    }

    const cur = parseFloat(goals[0].current_amount || 0);
    const newBal = Math.max(0, cur - withdrawAmt);

    await pool.query(
      'UPDATE savings_goals SET current_amount = ? WHERE id = ? AND user_id = ?',
      [newBal, goal_id, userId]
    );

    res.json({
      success: true,
      message: `Successfully withdrew ₱${withdrawAmt.toLocaleString()} from "${goals[0].name}"`,
      remaining_amount: newBal,
      reason
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

export async function deleteGoal(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { id } = req.params;

    await pool.query('UPDATE savings_goals SET is_active = 0 WHERE id = ? AND user_id = ?', [id, userId]);
    res.json({ success: true, message: 'Goal archived' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}
