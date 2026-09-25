import pool from '../config/db.js';

/**
 * Calculate due status info for a debt
 */
function calculateDueInfo(dueDate, dueDay) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let targetDate = null;

  if (dueDate) {
    targetDate = new Date(dueDate);
    targetDate.setHours(0, 0, 0, 0);
  } else if (dueDay) {
    const curMonth = today.getMonth();
    const curYear = today.getFullYear();
    const maxDaysThisMonth = new Date(curYear, curMonth + 1, 0).getDate();
    const clampedDay = Math.min(parseInt(dueDay, 10), maxDaysThisMonth);
    targetDate = new Date(curYear, curMonth, clampedDay);
    if (targetDate < today) {
      const nextMonth = curMonth + 1;
      const maxDaysNextMonth = new Date(curYear, nextMonth + 1, 0).getDate();
      const clampedNextDay = Math.min(parseInt(dueDay, 10), maxDaysNextMonth);
      targetDate = new Date(curYear, nextMonth, clampedNextDay);
    }
  }

  if (!targetDate || isNaN(targetDate.getTime())) {
    return {
      hasDueDate: false,
      isOverdue: false,
      isDueToday: false,
      isDueSoon: false,
      daysRemaining: null,
      formattedDate: null
    };
  }

  const diffTime = targetDate - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return {
    hasDueDate: true,
    isOverdue: diffDays < 0,
    isDueToday: diffDays === 0,
    isDueSoon: diffDays > 0 && diffDays <= 5,
    daysRemaining: diffDays,
    formattedDate: targetDate.toISOString().split('T')[0]
  };
}

/**
 * Get all utang and pautang items with payment histories and aggregate statistics
 */
export async function getUtangList(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;

    // Fetch all utang records
    const [rows] = await pool.query(
      `SELECT * FROM utang WHERE user_id = ? ORDER BY is_settled ASC, created_at DESC`,
      [userId]
    );

    // Fetch all payments for this user to attach
    const [paymentRows] = await pool.query(
      `SELECT * FROM utang_payments WHERE user_id = ? ORDER BY payment_date DESC, created_at DESC`,
      [userId]
    );

    const paymentsByUtangId = {};
    (paymentRows || []).forEach(p => {
      if (!paymentsByUtangId[p.utang_id]) paymentsByUtangId[p.utang_id] = [];
      paymentsByUtangId[p.utang_id].push({
        ...p,
        amount: parseFloat(p.amount || 0),
        balance_after: p.balance_after !== null ? parseFloat(p.balance_after) : null
      });
    });

    const formatted = rows.map(u => {
      const totalAmt = parseFloat(u.total_amount || 0);
      const paidAmt = parseFloat(u.amount_paid || 0);
      const remaining = Math.max(0, totalAmt - paidAmt);
      const monthly = u.monthly_payment ? parseFloat(u.monthly_payment) : null;
      const interest = u.interest_rate ? parseFloat(u.interest_rate) : 0;
      const isSettled = Boolean(u.is_settled) || u.status === 'settled' || u.status === 'forgiven' || remaining <= 0;
      const progress = totalAmt > 0 ? Math.min(100, Math.round((paidAmt / totalAmt) * 100)) : (isSettled ? 100 : 0);
      const dueInfo = calculateDueInfo(u.due_date, u.due_day);
      const history = paymentsByUtangId[u.id] || [];

      return {
        ...u,
        total_amount: totalAmt,
        amount_paid: paidAmt,
        remaining_balance: isSettled && u.status === 'forgiven' ? 0 : remaining,
        monthly_payment: monthly,
        interest_rate: interest,
        is_settled: isSettled,
        progress_percentage: progress,
        due_info: dueInfo,
        payments: history
      };
    });

    // Partition into categories
    const iOwe = formatted.filter(u => u.direction === 'i_owe' && !u.is_settled);
    const theyOwe = formatted.filter(u => u.direction === 'they_owe' && !u.is_settled);
    const settled = formatted.filter(u => u.is_settled);

    // Compute Summary Stats
    const totalIOweRemaining = iOwe.reduce((sum, u) => sum + u.remaining_balance, 0);
    const totalIOweOriginal = iOwe.reduce((sum, u) => sum + u.total_amount, 0);
    const totalIOweMonthly = iOwe.reduce((sum, u) => sum + (u.monthly_payment || u.remaining_balance), 0);

    const totalTheyOweRemaining = theyOwe.reduce((sum, u) => sum + u.remaining_balance, 0);
    const totalTheyOweOriginal = theyOwe.reduce((sum, u) => sum + u.total_amount, 0);

    const netDebtPosition = totalTheyOweRemaining - totalIOweRemaining; // > 0 means net creditor, < 0 means net debtor

    // Estimated months to debt freedom (Snowball projection)
    let debtFreeMonths = null;
    if (totalIOweMonthly > 0 && totalIOweRemaining > 0) {
      debtFreeMonths = Math.ceil(totalIOweRemaining / totalIOweMonthly);
    }

    res.json({
      success: true,
      items: formatted,
      i_owe: iOwe,
      they_owe: theyOwe,
      settled: settled,
      stats: {
        total_i_owe_remaining: totalIOweRemaining,
        total_i_owe_original: totalIOweOriginal,
        total_i_owe_monthly: totalIOweMonthly,
        active_i_owe_count: iOwe.length,
        total_they_owe_remaining: totalTheyOweRemaining,
        total_they_owe_original: totalTheyOweOriginal,
        active_they_owe_count: theyOwe.length,
        net_debt_position: netDebtPosition,
        debt_free_months: debtFreeMonths,
        total_settled_count: settled.length
      }
    });
  } catch (error) {
    console.error('getUtangList error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

/**
 * Get single Utang item by ID with full transaction audit timeline
 */
export async function getUtangById(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { id } = req.params;

    const [rows] = await pool.query('SELECT * FROM utang WHERE id = ? AND user_id = ?', [id, userId]);
    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'Debt record not found' });
    }

    const u = rows[0];
    const [payments] = await pool.query(
      'SELECT * FROM utang_payments WHERE utang_id = ? AND user_id = ? ORDER BY payment_date DESC, created_at DESC',
      [id, userId]
    );

    const totalAmt = parseFloat(u.total_amount || 0);
    const paidAmt = parseFloat(u.amount_paid || 0);
    const remaining = Math.max(0, totalAmt - paidAmt);
    const isSettled = Boolean(u.is_settled) || u.status === 'settled' || u.status === 'forgiven' || remaining <= 0;

    res.json({
      success: true,
      item: {
        ...u,
        total_amount: totalAmt,
        amount_paid: paidAmt,
        remaining_balance: isSettled && u.status === 'forgiven' ? 0 : remaining,
        monthly_payment: u.monthly_payment ? parseFloat(u.monthly_payment) : null,
        interest_rate: u.interest_rate ? parseFloat(u.interest_rate) : 0,
        is_settled: isSettled,
        due_info: calculateDueInfo(u.due_date, u.due_day),
        payments: payments.map(p => ({
          ...p,
          amount: parseFloat(p.amount || 0),
          balance_after: p.balance_after !== null ? parseFloat(p.balance_after) : null
        }))
      }
    });
  } catch (error) {
    console.error('getUtangById error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

/**
 * Create or update Utang / Pautang
 */
export async function saveUtang(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const {
      id,
      direction = 'i_owe',
      person_name,
      total_amount,
      monthly_payment = null,
      interest_rate = 0,
      due_date = null,
      due_day = null,
      category = 'personal',
      cutoff_assignment = 'auto',
      description = '',
      notes = ''
    } = req.body;

    if (!person_name || !total_amount) {
      return res.status(400).json({ success: false, error: 'Person/creditor name and total amount are required' });
    }

    const finalTotal = parseFloat(total_amount);
    const finalMonthly = monthly_payment ? parseFloat(monthly_payment) : null;
    const finalInterest = interest_rate ? parseFloat(interest_rate) : 0;
    const finalDueDay = due_day ? parseInt(due_day, 10) : null;
    const finalDueDate = due_date || null;

    if (id) {
      // Update existing record
      await pool.query(
        `UPDATE utang
         SET direction = ?, person_name = ?, total_amount = ?, monthly_payment = ?,
             interest_rate = ?, due_date = ?, due_day = ?, category = ?,
             cutoff_assignment = ?, description = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ?`,
        [
          direction, person_name, finalTotal, finalMonthly,
          finalInterest, finalDueDate, finalDueDay, category,
          cutoff_assignment, description, notes,
          id, userId
        ]
      );
      return res.json({ success: true, id: parseInt(id, 10), message: 'Debt updated successfully' });
    } else {
      // Insert new record
      const [result] = await pool.query(
        `INSERT INTO utang (
          user_id, direction, person_name, total_amount, amount_paid,
          monthly_payment, interest_rate, due_date, due_day, category,
          cutoff_assignment, status, description, notes, is_settled
        ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 'active', ?, ?, 0)`,
        [
          userId, direction, person_name, finalTotal,
          finalMonthly, finalInterest, finalDueDate, finalDueDay, category,
          cutoff_assignment, description, notes
        ]
      );
      return res.json({ success: true, id: result.insertId, message: 'Debt recorded successfully' });
    }
  } catch (error) {
    console.error('saveUtang error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

/**
 * Record a payment, partial payment, advance, or collection with audit trail
 */
export async function recordPayment(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const {
      utang_id,
      amount,
      payment_date = new Date().toISOString().split('T')[0],
      payment_type = 'payment', // 'regular' | 'partial' | 'advance' | 'full_settlement'
      notes = ''
    } = req.body;

    if (!utang_id || !amount || parseFloat(amount) <= 0) {
      return res.status(400).json({ success: false, error: 'Utang ID and valid payment amount are required' });
    }

    const [rows] = await pool.query('SELECT * FROM utang WHERE id = ? AND user_id = ?', [utang_id, userId]);
    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'Debt record not found' });
    }

    const u = rows[0];
    const payAmt = parseFloat(amount);
    const prevPaid = parseFloat(u.amount_paid || 0);
    const totalAmt = parseFloat(u.total_amount || 0);
    const newPaid = prevPaid + payAmt;
    const newRemaining = Math.max(0, totalAmt - newPaid);

    let newStatus = u.status;
    let newSettled = u.is_settled;

    if (newRemaining <= 0) {
      newStatus = 'settled';
      newSettled = 1;
    } else if (newPaid > 0) {
      newStatus = 'partially_paid';
    }

    // 1. Insert into utang_payments ledger
    const [pResult] = await pool.query(
      `INSERT INTO utang_payments (utang_id, user_id, amount, payment_date, payment_type, balance_after, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [utang_id, userId, payAmt, payment_date, payment_type, newRemaining, notes]
    );

    // 2. Update utang record
    await pool.query(
      `UPDATE utang
       SET amount_paid = ?, status = ?, is_settled = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ?`,
      [newPaid, newStatus, newSettled, utang_id, userId]
    );

    res.json({
      success: true,
      payment_id: pResult.insertId,
      amount_paid: payAmt,
      total_paid: newPaid,
      remaining_balance: newRemaining,
      status: newStatus,
      is_settled: Boolean(newSettled)
    });
  } catch (error) {
    console.error('recordPayment error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

/**
 * Forgive or waive a debt (debt forgiveness)
 */
export async function forgiveUtang(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { id } = req.params;
    const { notes = 'Debt forgiven / waived' } = req.body;

    const [rows] = await pool.query('SELECT * FROM utang WHERE id = ? AND user_id = ?', [id, userId]);
    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'Debt record not found' });
    }

    const u = rows[0];
    const prevPaid = parseFloat(u.amount_paid || 0);
    const totalAmt = parseFloat(u.total_amount || 0);
    const remainingBefore = Math.max(0, totalAmt - prevPaid);

    // Insert forgiveness audit record
    await pool.query(
      `INSERT INTO utang_payments (utang_id, user_id, amount, payment_date, payment_type, balance_after, notes)
       VALUES (?, ?, 0, CURRENT_DATE, 'forgiven', 0, ?)`,
      [id, userId, notes]
    );

    // Mark as forgiven
    await pool.query(
      `UPDATE utang
       SET status = 'forgiven', is_settled = 1, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ?`,
      [id, userId]
    );

    res.json({
      success: true,
      id: parseInt(id, 10),
      waived_amount: remainingBefore,
      status: 'forgiven',
      message: 'Debt marked as forgiven successfully'
    });
  } catch (error) {
    console.error('forgiveUtang error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

/**
 * Delete a debt and all its payment logs
 */
export async function deleteUtang(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { id } = req.params;

    await pool.query('DELETE FROM utang_payments WHERE utang_id = ? AND user_id = ?', [id, userId]);
    await pool.query('DELETE FROM utang WHERE id = ? AND user_id = ?', [id, userId]);

    res.json({ success: true, message: 'Debt deleted successfully' });
  } catch (error) {
    console.error('deleteUtang error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

/**
 * Generate culturally natural Tagalog / English collection reminder messages
 */
export async function generateReminder(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { id } = req.params;
    const { tone = 'polite', lang = 'tl' } = req.query;

    const [rows] = await pool.query('SELECT * FROM utang WHERE id = ? AND user_id = ?', [id, userId]);
    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'Debt record not found' });
    }

    const u = rows[0];
    const totalAmt = parseFloat(u.total_amount || 0);
    const paidAmt = parseFloat(u.amount_paid || 0);
    const balance = Math.max(0, totalAmt - paidAmt);
    const isAlreadySettled = Boolean(u.is_settled) || u.status === 'settled' || u.status === 'forgiven' || balance <= 0;
    const name = u.person_name || 'Kaibigan';
    const dueStr = u.due_date ? new Date(u.due_date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) : 'sa takdang petsa';
    const selectedLang = lang === 'en' ? 'en' : 'tl';

    if (isAlreadySettled) {
      const settledMsg = selectedLang === 'tl'
        ? `Ang utang ni ${name} ay 100% bayad / settled na (₱0 balance). Hindi na kailangan mag-send ng singil reminder! 🎉`
        : `The debt for ${name} is already 100% settled (₱0 balance). No payment reminder needed! 🎉`;
      return res.json({
        success: true,
        person_name: name,
        remaining_balance: 0,
        is_settled: true,
        tone,
        lang: selectedLang,
        message: settledMsg
      });
    }

    const templates = {
      tl: {
        polite: `Magandang araw ${name}! Kumusta ka? Magalang lang sanang mag-follow up tungkol sa natitirang balance na ₱${balance.toLocaleString()} ${u.due_date ? `(due nung ${dueStr})` : ''}. Ipaalam mo lang kung kailan magiging komportable para sa'yo mag-send. Maraming salamat! 🙏`,
        casual: `Hi ${name}! Follow up ko lang yung balance na ₱${balance.toLocaleString()} ${u.due_date ? `noong ${dueStr}` : ''} kung kaya na ngayong sahod/linggo. Pwede via GCash or Maya. Salamat! 😊`,
        direct: `Hello ${name}, paalala lang sa utang na ₱${balance.toLocaleString()} na due nung ${dueStr}. Pakisabi lang kung anong petsa mo balak ma-settle para ma-update ko sa aking ledger. Salamat!`,
        urgent: `Hi ${name}, urgent follow-up po sa ₱${balance.toLocaleString()} balance. Kailangan ko na kasi itong mai-budget para sa paparating na bills ngayong linggo. Paki-settle po agad kung maaari. Maraming salamat.`
      },
      en: {
        polite: `Good day ${name}! Hope all is well with you. Just gently following up on the remaining balance of ₱${balance.toLocaleString()} ${u.due_date ? `(due on ${dueStr})` : ''}. Please let me know what date works best for you. Thank you very much! 🙏`,
        casual: `Hi ${name}! Just checking in on the ₱${balance.toLocaleString()} balance ${u.due_date ? `from ${dueStr}` : ''} when you get the chance. GCash or Maya works fine. Thanks! 😊`,
        direct: `Hello ${name}, friendly reminder regarding the ₱${balance.toLocaleString()} balance due on ${dueStr}. Please let me know your target date to settle so I can update my ledger. Thanks!`,
        urgent: `Hi ${name}, urgent follow-up regarding the ₱${balance.toLocaleString()} balance. I need to allocate this for our upcoming bills this week. Please settle as soon as possible. Thank you.`
      }
    };

    const message = templates[selectedLang][tone] || templates[selectedLang].polite;

    res.json({
      success: true,
      person_name: name,
      remaining_balance: balance,
      tone,
      lang: selectedLang,
      message
    });
  } catch (error) {
    console.error('generateReminder error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}
