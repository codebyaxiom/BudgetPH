import pool from '../config/db.js';
import { getActivePaydayCycle, getCycleBudgetMetrics } from '../utils/calculator.js';
import { aiToolDefinitions, executeAiTool } from '../utils/aiTools.js';
import { scanImageWithOcr } from '../utils/ocrScanner.js';
import { analyzeImageWithGemini } from '../utils/geminiVision.js';
import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

export async function getUserFinancialSnapshot(userId = 1) {
  const metrics = await getCycleBudgetMetrics(userId);
  const cycle = await getActivePaydayCycle(userId);

  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  // 1. Obligations & Bills
  const [obsList] = await pool.query(
    `SELECT o.id, o.name, o.amount, o.category, o.due_day,
            EXISTS (
              SELECT 1 FROM obligation_payments op
              WHERE op.obligation_id = o.id
                AND MONTH(op.paid_date) = ?
                AND YEAR(op.paid_date) = ?
            ) as is_paid
     FROM obligations o
     WHERE o.user_id = ? AND o.is_active = 1
     ORDER BY o.due_day ASC`,
    [currentMonth, currentYear, userId]
  );

  const unpaidBills = obsList.filter(o => !o.is_paid);
  const paidBills = obsList.filter(o => o.is_paid);
  const totalUnpaidAmount = unpaidBills.reduce((acc, o) => acc + parseFloat(o.amount), 0);
  const totalPaidAmount = paidBills.reduce((acc, o) => acc + parseFloat(o.amount), 0);

  // 2. Savings & Goals
  const [savingsGoals] = await pool.query(
    'SELECT id, name, target_amount, current_amount FROM savings_goals WHERE user_id = ? AND is_active = 1',
    [userId]
  );
  const totalSavings = savingsGoals.reduce((acc, g) => acc + parseFloat(g.current_amount || 0), 0);

  // 3. Family Allowances
  const [allowanceRows] = await pool.query(
    `SELECT a.id, fm.name, fm.role, a.amount, a.period, a.notes
     FROM allowances a
     JOIN family_members fm ON a.family_member_id = fm.id
     WHERE a.user_id = ?`,
    [userId]
  );

  // 5. Wants & Wishlist
  const [wishlistRows] = await pool.query(
    "SELECT id, name, estimated_amount, priority FROM wishlist_items WHERE user_id = ? AND status = 'pending' ORDER BY CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END",
    [userId]
  );
  const totalWishlistCost = wishlistRows.reduce((acc, w) => acc + parseFloat(w.estimated_amount || 0), 0);

  // 6. Utang & Pautang (Debt Ledger)
  const [utangRows] = await pool.query(
    "SELECT id, direction, person_name, total_amount, amount_paid, due_date, due_day, status FROM utang WHERE user_id = ? AND is_settled = 0",
    [userId]
  );
  const activeUtang = utangRows.filter(u => u.direction === 'i_owe');
  const activePautang = utangRows.filter(u => u.direction === 'they_owe');
  const totalUtangRemaining = activeUtang.reduce((sum, u) => sum + Math.max(0, parseFloat(u.total_amount) - parseFloat(u.amount_paid || 0)), 0);
  const totalPautangRemaining = activePautang.reduce((sum, u) => sum + Math.max(0, parseFloat(u.total_amount) - parseFloat(u.amount_paid || 0)), 0);

  // 7. Today's Logged Expenses Breakdown
  const [todayExpRows] = await pool.query(
    `SELECT id, description, amount, category, mood, expense_date
     FROM expenses
     WHERE user_id = ? AND expense_date = CURRENT_DATE()
     ORDER BY id DESC`,
    [userId]
  );

  // 8. User and Income Profile
  const [userRows] = await pool.query('SELECT name FROM users WHERE id = ?', [userId]);
  const [incomeRows] = await pool.query('SELECT frequency, payday_1, payday_2 FROM income_sources WHERE user_id = ? AND is_active = 1 LIMIT 1', [userId]);

  const todayObj = new Date();
  const currentDay = todayObj.getDate();

  const overdueObs = unpaidBills.filter(o => o.due_day < currentDay);
  const dueTodayObs = unpaidBills.filter(o => o.due_day === currentDay);
  const dueSoonObs = unpaidBills.filter(o => o.due_day > currentDay && o.due_day <= currentDay + 3);

  const totalOverdueAmount = overdueObs.reduce((sum, o) => sum + parseFloat(o.amount || 0), 0);

  return {
    user_name: userRows[0]?.name || 'Ka-Budget',
    pay_schedule: incomeRows[0]?.frequency || 'semi_monthly',
    daily_budget: metrics.daily_budget,
    spent_today: metrics.spent_today,
    remaining_today: metrics.remaining_today,
    days_until_payday: metrics.days_until_payday,
    spendable_remaining: metrics.spendable_remaining,

    // Obligations Breakdown
    unpaid_bills_count: unpaidBills.length,
    total_unpaid_bills_amount: totalUnpaidAmount,
    unpaid_bills_list: unpaidBills.map(o => `${o.name} (₱${Number(o.amount).toLocaleString()} - due day ${o.due_day})`).join(', ') || 'None! All bills are paid 🎉',

    overdue_bills_count: overdueObs.length,
    total_overdue_amount: totalOverdueAmount,
    overdue_bills_list: overdueObs.map(o => `${o.name} (₱${Number(o.amount).toLocaleString()} - OVERDUE by ${currentDay - o.due_day} days)`).join(', ') || 'None (No overdue bills) 👍',
    
    paid_bills_count: paidBills.length,
    total_paid_bills_amount: totalPaidAmount,
    paid_bills_list: paidBills.map(o => `${o.name} (₱${Number(o.amount).toLocaleString()}) [PAID ✅]`).join(', ') || 'None yet',

    all_registered_bills_summary: obsList.map(o => `${o.name} (₱${Number(o.amount).toLocaleString()} [${o.is_paid ? 'PAID ✅' : 'UNPAID ⏳'}])`).join(', '),

    // Savings Goals
    total_savings: totalSavings,
    savings_goals_summary: savingsGoals.map(g => `${g.name}: ₱${Number(g.current_amount).toLocaleString()} / ₱${Number(g.target_amount).toLocaleString()}`).join(', ') || 'No active goals',

    // Family Allowances
    allowances_count: allowanceRows.length,
    allowances_summary: allowanceRows.map(a => `${a.name} (${a.role}): ₱${Number(a.amount).toLocaleString()} / ${a.period}`).join(', ') || 'No family allowances registered',

    // Wants & Wishlist
    pending_wishlist_count: wishlistRows.length,
    total_wishlist_cost: totalWishlistCost,
    wishlist_summary: wishlistRows.map(w => `${w.name} (₱${Number(w.estimated_amount).toLocaleString()} [${w.priority}])`).join(', ') || 'No saved wants yet',

    // Utang & Debt Ledger
    total_utang_owed: totalUtangRemaining,
    active_utang_count: activeUtang.length,
    utang_list: activeUtang.map(u => `${u.person_name} (₱${(Number(u.total_amount) - Number(u.amount_paid || 0)).toLocaleString()} remaining)`).join(', ') || 'No active debts owed 🎉',
    total_pautang_collectible: totalPautangRemaining,
    active_pautang_count: activePautang.length,
    pautang_list: activePautang.map(u => `${u.person_name} (₱${(Number(u.total_amount) - Number(u.amount_paid || 0)).toLocaleString()} to collect)`).join(', ') || 'No active collectibles',
    net_debt_position: totalPautangRemaining - totalUtangRemaining,
    
    // Today's Expenses Breakdown
    today_expenses_count: todayExpRows.length,
    today_expenses_breakdown: todayExpRows.map(e => `${e.description} (₱${Number(e.amount).toLocaleString()} [${e.category}/${e.mood}])`).join(', ') || 'None yet today',

    cycle_payday_date: cycle?.payday_date,
    cycle_next_payday: cycle?.next_payday_date
  };
}

export async function getProactiveAlerts(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const lang = req.query.lang || 'en';
    const snapshot = await getUserFinancialSnapshot(userId);
    const alerts = [];

    const isTL = lang === 'tl';

    if (snapshot.remaining_today < 0) {
      alerts.push({
        type: 'danger',
        title: isTL ? '🚨 Over Budget Ngayong Araw' : '🚨 Over Daily Budget Today',
        message: isTL
          ? `Lumampas ka ng ₱${Math.abs(snapshot.remaining_today).toLocaleString()} sa iyong target daily limit.`
          : `You have exceeded your safe daily limit by ₱${Math.abs(snapshot.remaining_today).toLocaleString()}.`
      });
    }

    const currentDay = new Date().getDate();
    const [allUnpaidObs] = await pool.query(
      `SELECT o.name, o.amount, o.due_day FROM obligations o
       WHERE o.user_id = ? AND o.is_active = 1 
         AND o.id NOT IN (
           SELECT obligation_id FROM obligation_payments 
           WHERE MONTH(paid_date) = MONTH(CURRENT_DATE()) AND YEAR(paid_date) = YEAR(CURRENT_DATE())
         )
       ORDER BY o.due_day ASC`,
      [userId]
    );

    for (const ob of allUnpaidObs) {
      if (ob.due_day < currentDay) {
        const daysLate = currentDay - ob.due_day;
        alerts.push({
          type: 'danger',
          title: isTL ? `🚨 OVERDUE: ${ob.name}` : `🚨 OVERDUE BILL: ${ob.name}`,
          message: isTL
            ? `Ang ${ob.name} (₱${Number(ob.amount).toLocaleString()}) ay ${daysLate} araw nang LAMPAS sa due date (ika-${ob.due_day}). Bayaran agad!`
            : `${ob.name} (₱${Number(ob.amount).toLocaleString()}) is ${daysLate} days OVERDUE (was due on the ${ob.due_day}th)! Settle immediately.`
        });
      } else if (ob.due_day === currentDay) {
        alerts.push({
          type: 'warning',
          title: isTL ? `⏰ DUE NGAYONG ARAW: ${ob.name}` : `⏰ DUE TODAY: ${ob.name}`,
          message: isTL
            ? `Ang ${ob.name} (₱${Number(ob.amount).toLocaleString()}) ay DUE NGAYON. Huwag kalimutang bayaran!`
            : `${ob.name} (₱${Number(ob.amount).toLocaleString()}) is DUE TODAY. Remember to settle!`
        });
      } else if (ob.due_day <= currentDay + 3) {
        const daysLeft = ob.due_day - currentDay;
        alerts.push({
          type: 'info',
          title: isTL ? `⏳ Due sa ${daysLeft} araw: ${ob.name}` : `⏳ Due in ${daysLeft} days: ${ob.name}`,
          message: isTL
            ? `Ang ${ob.name} (₱${Number(ob.amount).toLocaleString()}) ay due sa ika-${ob.due_day}.`
            : `${ob.name} (₱${Number(ob.amount).toLocaleString()}) is due on the ${ob.due_day}th.`
        });
      }
    }

    res.json({ success: true, alerts });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function sendMessage(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { message, lang = 'en', mode = 'auto', channel = 'general', image_data, image_type } = req.body;
    if (!message && !image_data) return res.status(400).json({ success: false, error: 'Message or image required' });

    const cleanMsg = message || (lang === 'tl' ? 'Pakisuri ang resibo/dokumento na ito' : 'Please scan this receipt/document');

    // Save user message with channel
    await pool.query('INSERT INTO ai_conversations (user_id, channel, role, message) VALUES (?, ?, ?, ?)', [userId, channel, 'user', cleanMsg]);

    let snapshot = await getUserFinancialSnapshot(userId);

    let ocrData = null;
    let geminiVision = null;
    if (image_data) {
      // Tier 1 Vision: Google Gemini Multimodal Vision
      if (process.env.GEMINI_API_KEY) {
        try {
          const gvRes = await analyzeImageWithGemini(image_data, cleanMsg);
          if (gvRes.success && gvRes.structuredData) {
            geminiVision = gvRes.structuredData;
          }
        } catch (gvErr) {
          console.warn('Gemini vision analysis error (continuing to OCR):', gvErr.message);
        }
      }

      // Tier 2 Vision: Local High-Precision OCR (fallback if Gemini Vision unavailable)
      if (!geminiVision) {
        try {
          ocrData = await scanImageWithOcr(image_data);
        } catch (ocrErr) {
          console.warn('OCR scan error (continuing):', ocrErr.message);
        }
      }
    }

    const apiKey = (process.env.GROQ_API_KEY || '').trim();
    let aiResponse = '';
    let usedEngine = 'local';
    let usedModel = 'BudgetPH Math Engine (Local)';
    let actionReceipt = null;

    if (mode !== 'local' && apiKey) {
      // Anti-hallucination guard: Cap recent history to the last 4 turns (2 user + 2 assistant)
      // This preserves immediate conversational context without confusing the LLM with stale balances
      const [recentRows] = await pool.query(
        'SELECT role, message FROM ai_conversations WHERE user_id = ? AND channel = ? ORDER BY id DESC LIMIT 4',
        [userId, channel]
      );
      const recentTurns = recentRows.reverse();

      const channelFocusMap = {
        wants: `CURRENT TOPIC CHANNEL: 🛍️ WANTS & WISHLIST DELAY BUFFER
- You are strictly operating as the Wants & Wishlist advisor.
- When the user mentions an item they want to buy, consider buying, or are saving up for, call 'add_to_wishlist'. NEVER call 'log_expense' for items they haven't bought yet!
- When asked what they can afford this sahod, call 'evaluate_wants_affordability'.
- When they confirm they purchased a wishlist item, call 'buy_wishlist_item'.`,
        obligations: `CURRENT TOPIC CHANNEL: ⚡ BILLS & OBLIGATIONS
- You are strictly operating as the Bills & Debt payoff advisor.
- When user asks for UNPAID bills, ONLY list the bills under 'UNPAID Bills' in Live Context below.
- Do NOT list bills marked as 'ALREADY PAID Bills' under unpaid bills.
- When user reports a bill/debt/loan, call 'add_obligation_or_debt'.
- When user reports paying a bill, call 'mark_bill_paid'.`,
        payday: `CURRENT TOPIC CHANNEL: 💰 SAHOD & PAYDAY SIMULATOR
- You are strictly operating as the Payday & Cash Flow advisor.
- When user reports receiving pay/salary, call 'record_payday'.
- When user wants to reconfigure payday frequency, call 'update_income_schedule'.`,
        allowances: `CURRENT TOPIC CHANNEL: 👨‍👩‍👧 FAMILY ALLOWANCES & BAON
- You are strictly operating as the Family Baon & Dependents advisor.
- When user specifies a dependent and their daily/weekly baon, call 'add_family_allowance'.
- When user adjusts or lowers an allowance, call 'update_family_allowance'.
- When user renames a child/member, call 'update_family_member_name'.`,
        savings: `CURRENT TOPIC CHANNEL: 🏦 SAVINGS & EMERGENCY GOALS
- You are strictly operating as the Emergency Fund & Sinking Fund advisor.
- When user deposits into savings, call 'deposit_to_savings'.
- When user sets a savings target, call 'create_savings_goal'.
- When user draws from emergency funds to pay an emergency, call 'withdraw_from_savings'.`,
      };

      const systemPrompt = `You are BudgetPH, the premier AI financial co-pilot meticulously tailored for Filipino budgeting routines.
${channelFocusMap[channel] || channelFocusMap.general}

IMAGE & RECEIPT SCANNING PROTOCOL:
- If the user provides an image or photo of a bill, receipt, or pautang/utang list:
  1. Analyze the biller name (e.g. Meralco, Maynilad, PLDT, Converge, Jollibee, Shopee, Listahan ng pautang).
  2. Extract the total due or spent amount in PHP.
  3. Extract the due date or transaction date.
  4. Call the appropriate tool ('add_obligation_or_debt', 'log_expense', or 'mark_bill_paid') and explain the findings clearly.

CRITICAL GROUND TRUTH & PRIVACY RULES:
- You are chatting directly with user "${snapshot.user_name}".
- Ground all responses strictly on the Live Financial Context below. The database is the single source of truth.
- NEVER EVER ask the user for their "User ID", "Account ID", or internal database keys. The system handles all authentication automatically in the background.
- When the user mentions paying a bill (e.g. "electricity", "kuryente", "meralco", "wifi", "internet"), IMMEDIATELY call the 'mark_bill_paid' tool.

CRITICAL PINOY SLANG & FINANCIAL COLLOQUIALISMS DISAMBIGUATION:
1. "PAUTANG" / "PINAUTANG" / "UMUTANG SAKIN" / "HUMIRAM SAKIN" / "PALUWAL" / "ABONADO" (Lending Money Out / Fronting Cash / Collectibles):
   - When user says "Umutang sakin si Jimmy ₱1,000", "Pinautang ko si Joel ₱1,500", "Humiram sakin ang pinsan ko ng ₱1,000", "Paluwal muna ako sa dinner", or "Abonado ako sa supplies", this is a RECEIVABLE ASSET ('debt_type: receivable').
   - ALWAYS call 'add_obligation_or_debt' with 'debt_type: receivable'.
   - NEVER tell the user to "just write it in notes" or that it is not tracked!
   - ALWAYS explain to the user where to check it: "Pumunta sa **Utang & Debt Ledger** sa sidebar (sa ilalim ng Planning & Budgets) at i-click ang **'They Owe Me (Pautang)'** tab." Mention that they can track payments and use the 1-click **Singil Reminder Generator** there!
   - NEVER call 'log_expense'!
2. "UTANG" / "HIRAM" (Borrowing Money):
   - When user says "May utang ako kay Maria", "Nanghiram ako kay Kuya", or "5-6 loan ₱5k", set 'debt_type: payable'.
3. "SINUKLIAN" / "BINAYARAN AKO" (Receiving Debt Repayment):
   - When someone pays back money they owed the user, call 'mark_bill_paid' or 'record_utang_payment'.
4. "KALAHATI MUNA" / "PARTIAL" (Underpayment / Installment Payment):
   - When user pays less than the full bill, call 'mark_bill_paid' with the exact amount paid. The system will automatically mark it as 'partially_paid' and keep the remaining balance active.
5. "PINATAWAD" / "WAIVED" (Debt Forgiveness):
   - Call 'waive_or_forgive_debt' to clear the balance to ₱0 without logging an expense.
6. "GUSTO KONG BILHIN" / "IPON MUNA" / "BALAK KONG KUNIN" (Impulse Wants):
   - Call 'add_to_wishlist'. NEVER call 'log_expense' on future or conditional wants!

INTERACTIVE CO-PLANNING & INTERVIEW PROTOCOL (Claude / ChatGPT Style):
- When the user asks to plan something (e.g. budgeting for a student/child, debt payoff plan, saving for a goal, or major lifestyle expenses) OR when you ask a confirmation question (such as adding an item to wishlist or confirming a bill):
  1. DO NOT dump a giant 10-row table or assume all the numbers at once.
  2. Ask ONLY ONE clear, focused question at a time to clarify missing details step-by-step.
  3. ALWAYS append 2 to 4 clickable suggested choices at the very end of your response formatted EXACTLY like:
     <!-- CHOICES: ["Option 1", "Option 2", "Option 3"] -->
     (Example: <!-- CHOICES: ["Oo, ilagay sa Wishlist 🛍️", "I-check kung Kaya sa Sahod 🔍", "Huwag na muna ❌"] -->)
     The frontend will automatically render these as interactive clickable buttons.
  4. Once you have all the necessary details over 2-3 short interactive turns, present the final structured budget breakdown and execute the tool ('add_family_allowance', 'add_obligation_or_debt', 'add_to_wishlist', etc.).

Tool Guidelines:
1. 'record_payday': Call when user reports receiving sahod/salary (e.g. "Pumasok na sahod ko ₱20k").
2. 'update_income_schedule': Call when user changes pay schedule (e.g. from 15/30 to monthly or weekly).
3. 'log_expense': Call when user logs an actual spent expense (e.g. "Lunch ₱250", "Pamasahe ₱50").
4. 'add_obligation_or_debt': Call when user mentions a new bill, debt, utang, pautang, or loan.
   - PAUTANG vs UTANG (CRITICAL): If the user LENT money to someone (e.g. "Pinautang ko si Joel ₱3k", "Pautang kay Joel"), set 'debt_type: receivable'. If the user BORROWED money from someone (e.g. "Utang ko kay Maria"), set 'debt_type: payable'.
   - If user mentions an end date or installment terms (e.g. "2000 per month until December", "hulugan for 6 months"), set 'is_installment: true', 'end_month', and 'end_year'.
   - If user mentions a lump sum or one-time debt (e.g. "utang ₱5,000 is one-time pay", "May utang ako kay Tito Jun ₱10,000"), set 'is_installment: false'.
   - If user mentions splitting across 2 cutoffs (e.g. "hatiin sa dalawang sahod ang rent"), set 'cutoff_assignment: split'.
5. 'update_obligation': Call when user clarifies, edits, or adjusts an existing bill or debt's terms (e.g. "my utang 5000 is just a one time pay", "gawing one-time pay ang utang", "dumating na bill ng kuryente ₱1,845.50", "i-update ang amount ng meralco", "gawing variable").
6. 'delete_obligation': Call when user asks to remove, cancel, or delete an obligation or bill from the list (e.g. "pakitanggal na sa listahan yung lumang internet bill", "alisin ang utang kay Joel").
7. 'waive_or_forgive_debt': Call when a creditor forgives, waives, or cancels a debt with 0 balance (e.g. "pinatawad na ni Aunt Maria ang utang ko", "waived na ang ₱4k utang").
8. 'mark_bill_paid': ONLY call when user explicitly reports having MADE/SENT a payment (e.g. "Nabayaran ko na ₱5,000", "Paid my bill", "Nag-advance ako ng 2 months kay Aunt Maria ₱4,000", "Nagbayad ako ng ₱1,500 sa Meralco kalahati muna").
   - Can handle partial payments, advance payments, and full payoffs!
   - NEVER call 'mark_bill_paid' when user is merely explaining or clarifying terms!
9. 'deposit_to_savings': Call when user puts money into emergency fund or savings.
10. 'add_family_allowance': Call when adding a child or family dependent's regular allowance/baon to the budget (use real names or "Bunso"/"Panganay").
11. 'update_family_member_name': Call when renaming or updating a family member's name (e.g. "Gawing Lucas si Grade 2 Kid").
12. 'delete_family_member': Call when user asks to remove, delete, or eliminate a family member or their allowance (e.g. "Alisin si Lucas", "Delete Farzam").
13. 'add_to_wishlist': Call when user considers buying something non-essential or wants to save an item to their wants/wishlist buffer to review on payday (e.g. "Gusto ko bilhin yung sapatos ₱2,500 pero ipon muna").
14. 'evaluate_wants_affordability': Call when user asks what wants/wishlist items they can afford this payday or cycle (e.g. "Anong wants ang pwede ko nang bilhin ngayong sahod?").
15. 'buy_wishlist_item': Call when user actually buys a saved wishlist item (e.g. "Binili ko na yung sapatos sa wishlist").
16. 'update_family_allowance': Call when adjusting, increasing, or decreasing an existing child's or family member's baon/allowance (e.g. "Bawasan ang baon ni Bunso ng ₱50", "Gawing ₱200 ang baon ni Lucas", "Gawing weekly ang allowance").
17. 'delete_wishlist_item': Call when user asks to remove, cancel, or delete an item from their wishlist buffer (e.g. "Alisin ang smartwatch sa wishlist").
18. 'create_savings_goal': Call when user sets up a new target savings fund or sinking fund (e.g. "Mag-ipon para sa Tuition ₱40,000", "Create emergency fund goal ₱60k").
19. 'withdraw_from_savings': Call when user draws funds from emergency savings to cover an emergency expense (e.g. "Kumuha ako ng ₱2,000 sa emergency fund pampagamot").

Language Guidelines:
- If the user talks or prompts in Tagalog / Taglish, respond naturally in warm Taglish (mix of English & Tagalog).
- If the user talks in English, respond in clear, encouraging, professional English.
- App Default Language: ${lang === 'tl' ? 'Tagalog' : 'English'}.

Live Financial Context:
- User Name: ${snapshot.user_name}
- Pay Frequency: ${snapshot.pay_schedule}
- Safe Daily Budget: ₱${snapshot.daily_budget}
- Remaining Today: ₱${snapshot.remaining_today}
- Spent Today: ₱${snapshot.spent_today} (Breakdown: ${snapshot.today_expenses_breakdown})
- Days until Next Payday: ${snapshot.days_until_payday} days
- Total Cycle Spendable Remaining: ₱${snapshot.spendable_remaining}

BILLS & OBLIGATIONS STATUS:
- UNPAID Bills (${snapshot.unpaid_bills_count} bills, Total: ₱${snapshot.total_unpaid_bills_amount.toLocaleString()}):
  ${snapshot.unpaid_bills_list}
- ALREADY PAID Bills (${snapshot.paid_bills_count} bills, Total: ₱${snapshot.total_paid_bills_amount.toLocaleString()}):
  ${snapshot.paid_bills_list}
- All Registered Bills Status: ${snapshot.all_registered_bills_summary}

FAMILY ALLOWANCES (${snapshot.allowances_count}):
- ${snapshot.allowances_summary}

SAVINGS & EMERGENCY GOALS:
- Total Savings: ₱${Number(snapshot.total_savings).toLocaleString()}
- Goals Breakdown: ${snapshot.savings_goals_summary}

WANTS & WISHLIST BUFFER (${snapshot.pending_wishlist_count} items, Total: ₱${Number(snapshot.total_wishlist_cost).toLocaleString()}):
- ${snapshot.wishlist_summary}

When you execute a tool, warmly confirm the exact details in your response.`;

      let textPrompt = cleanMsg;
      if (geminiVision) {
        textPrompt = `${cleanMsg}\n\n[MULTIMODAL VISION RECOGNITION DATA:\n- Identified Item/Biller: "${geminiVision.item_name}"\n- Active Sale Price: ₱${geminiVision.price}\n- Original Price: ₱${geminiVision.original_price || 'N/A'}\n- Intent/Category: ${geminiVision.intent_type} / ${geminiVision.category}\n- Visual Summary: ${geminiVision.summary}\n]`;
      } else if (ocrData && ocrData.rawText) {
        textPrompt = `${cleanMsg}\n\n[ATTACHED IMAGE OCR ANALYSIS (Extracted text from user photo/screenshot):\n${ocrData.rawText}\nDetected Amounts: ${ocrData.detectedPrices.map(p => `₱${p}`).join(', ')}\n]`;
      } else if (image_data) {
        textPrompt = `${cleanMsg}\n[Attached Item/Document Context: User attached an image or screenshot for "${cleanMsg}"]`;
      }

      const messages = [
        { role: 'system', content: systemPrompt },
        ...recentTurns.map(t => ({ role: t.role === 'assistant' ? 'assistant' : 'user', content: t.message })),
        { role: 'user', content: textPrompt }
      ];

      try {
        const modelList = Array.from(new Set([
          process.env.GROQ_MODEL || 'qwen/qwen3.8-27b',
          'qwen/qwen3.8-27b',
          'openai/gpt-oss-120b',
          'openai/gpt-oss-20b'
        ]));
        let successfulModel = '';
        
        for (const mName of modelList) {
          try {
            const groqRes = await axios.post(
              'https://api.groq.com/openai/v1/chat/completions',
              {
                model: mName,
                messages,
                tools: aiToolDefinitions,
                tool_choice: 'auto',
                temperature: 0.5
              },
              {
                headers: {
                  'Authorization': `Bearer ${apiKey}`,
                  'Content-Type': 'application/json'
                },
                timeout: 25000
              }
            );

            const choice = groqRes.data.choices[0];
            const msgObj = choice.message;

            if (msgObj.tool_calls && msgObj.tool_calls.length > 0) {
              const toolCall = msgObj.tool_calls[0];
              const tName = toolCall.function.name;
              let tArgs = {};
              try {
                tArgs = JSON.parse(toolCall.function.arguments);
              } catch (e) {
                tArgs = {};
              }

              const toolResult = await executeAiTool(tName, tArgs, userId);
              actionReceipt = toolResult;

              // Follow-up completion with tool result
              const followUpMessages = [
                ...messages,
                msgObj,
                {
                  role: 'tool',
                  tool_call_id: toolCall.id,
                  name: tName,
                  content: JSON.stringify(toolResult)
                }
              ];

              const followUpRes = await axios.post(
                'https://api.groq.com/openai/v1/chat/completions',
                {
                  model: mName,
                  messages: followUpMessages,
                  temperature: 0.5
                },
                {
                  headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                  },
                  timeout: 20000
                }
              );

              aiResponse = followUpRes.data.choices[0].message.content;
            } else {
              aiResponse = msgObj.content;
            }

            successfulModel = mName;
            usedEngine = 'groq';
            usedModel = `Groq (${mName})`;
            break;
          } catch (modelErr) {
            console.warn(`Groq model ${mName} failed, falling back...`, modelErr.message);
          }
        }
      } catch (groqErr) {
        console.error('Groq API error in sendMessage:', groqErr.response?.data || groqErr.message);
      }

      // Tier 2 LLM Fallback: Google Gemini API (if GEMINI_API_KEY is configured)
      const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!aiResponse && geminiKey) {
        const geminiModels = ['gemini-3.6-flash', 'gemini-flash-latest'];
        for (const gModel of geminiModels) {
          try {
            const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${gModel}:generateContent?key=${geminiKey}`;
            const gPayload = {
              contents: [
                {
                  role: 'user',
                  parts: [{ text: `${systemPrompt}\n\nUser Message: ${textPrompt}` }]
                }
              ],
              generationConfig: {
                temperature: 0.5,
                maxOutputTokens: 1000
              }
            };

            const gRes = await axios.post(geminiUrl, gPayload, { headers: { 'Content-Type': 'application/json' }, timeout: 15000 });
            const gText = gRes.data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (gText) {
              aiResponse = gText;
              usedEngine = 'gemini';
              usedModel = `Google Gemini (${gModel})`;
              break;
            }
          } catch (gErr) {
            console.warn(`Gemini model ${gModel} fallback skipped:`, gErr.message);
          }
        }
      }
    }

    if (!aiResponse) {
      usedEngine = 'local';
      usedModel = 'BudgetPH Math Engine (Local)';
      const msg = message.toLowerCase();
      const isTL = msg.includes('pwede') || msg.includes('bilhin') || msg.includes('bumili') || msg.includes('gastos') || msg.includes('magkano') || msg.includes('sahod') || msg.includes('utang') || msg.includes('bayad') || lang === 'tl';

      // Strict Month name mapper with word boundaries to prevent matching substrings (e.g. 'mar' inside 'maria')
      const monthMap = [
        { name: 'December', nameTl: 'Disyembre', month: 12, regex: /\b(?:december|disyembre|dec)\b/i },
        { name: 'November', nameTl: 'Nobyembre', month: 11, regex: /\b(?:november|nobyembre|nov)\b/i },
        { name: 'October', nameTl: 'Oktubre', month: 10, regex: /\b(?:october|oktubre|oct)\b/i },
        { name: 'September', nameTl: 'Setyembre', month: 9, regex: /\b(?:september|setyembre|sept|sep)\b/i },
        { name: 'August', nameTl: 'Agosto', month: 8, regex: /\b(?:august|agosto|aug)\b/i },
        { name: 'July', nameTl: 'Hulyo', month: 7, regex: /\b(?:july|hulyo|jul)\b/i },
        { name: 'June', nameTl: 'Hunyo', month: 6, regex: /\b(?:june|hunyo|jun)\b/i },
        { name: 'May', nameTl: 'Mayo', month: 5, regex: /\b(?:mayo|may)\b/i },
        { name: 'April', nameTl: 'Abril', month: 4, regex: /\b(?:april|abril|apr)\b/i },
        { name: 'March', nameTl: 'Marso', month: 3, regex: /\b(?:march|marso)\b/i }, // Strictly without 'mar' to avoid matching 'maria'
        { name: 'February', nameTl: 'Pebrero', month: 2, regex: /\b(?:february|pebrero|feb)\b/i },
        { name: 'January', nameTl: 'Enero', month: 1, regex: /\b(?:january|enero|jan)\b/i }
      ];

      // Smart Taglish parser to accurately separate due date (e.g. ika-30, every 30th day) vs. amount (e.g. 2000)
      const parseTaglishAmountAndDueDay = (text, defaultAmt = 1000, defaultDay = 15) => {
        const clean = text.toLowerCase();
        let detectedDueDay = defaultDay;
        const dueMatch = clean.match(/(?:ika[\s-]*|sa\s+|day\s+|tuwing\s+|every\s+)(\d{1,2})(?:\s*st|\s*nd|\s*rd|\s*th)?(?:\s*(?:na\s+araw|day\s+of\s+the\s+month|day|araw|ng\s+buwan|petsa))?/i)
          || clean.match(/(\d{1,2})(?:st|nd|rd|th)\s+day/i);
        if (dueMatch) {
          const dVal = parseInt(dueMatch[1]);
          if (dVal >= 1 && dVal <= 31) detectedDueDay = dVal;
        }

        const allNums = [...clean.matchAll(/\b\d+[\d,]*(?:\.\d+)?\b/g)].map(m => parseFloat(m[0].replace(/,/g, '')));
        let detectedAmount = defaultAmt;
        if (allNums.length > 0) {
          const nonDueNums = dueMatch ? allNums.filter(n => n !== detectedDueDay) : allNums;
          if (nonDueNums.length > 0) {
            detectedAmount = nonDueNums[0] >= 100 ? nonDueNums[0] : (nonDueNums[nonDueNums.length - 1] || defaultAmt);
          } else if (!dueMatch) {
            detectedAmount = allNums[0];
          }
        }
        return { amount: detectedAmount, dueDay: detectedDueDay };
      };

      // 0.0 Check for Image / Receipt Scan request
      if (image_data && (msg.includes('resibo') || msg.includes('receipt') || msg.includes('bill') || msg.includes('dokumento') || msg.includes('scan') || msg.includes('pakisuri') || cleanMsg.includes('scan') || cleanMsg.includes('resibo'))) {
        const { amount: amt, dueDay: targetDueDay } = parseTaglishAmountAndDueDay(msg, 1500, 18);
        let detectedName = 'Scanned Electric Bill';
        if (msg.includes('tubig') || msg.includes('water')) detectedName = 'Scanned Water Bill';
        else if (msg.includes('internet') || msg.includes('wifi')) detectedName = 'Scanned Internet Bill';
        else if (msg.includes('grocery') || msg.includes('supermarket')) detectedName = 'Grocery Receipt';
        else if (msg.includes('pautang') || msg.includes('listahan')) detectedName = 'Pautang Listahan';

        if (detectedName.includes('Grocery')) {
          actionReceipt = await executeAiTool('log_expense', {
            amount: amt,
            description: detectedName,
            category: 'food',
            mood: 'need'
          }, userId);
          aiResponse = isTL
            ? `📸 **Na-scan ang resibo ng Grocery!**\n- **Halaga:** ₱${amt.toLocaleString()}\n- **Kategorya:** Food / Groceries (Need)\n- **Status:** Na-record na sa Daily Expenses!`
            : `📸 **Scanned Grocery Receipt!**\n- **Amount:** ₱${amt.toLocaleString()}\n- **Category:** Food / Groceries (Need)\n- **Status:** Logged in your daily expenses!`;
        } else if (detectedName.includes('Pautang')) {
          actionReceipt = await executeAiTool('add_obligation_or_debt', {
            name: detectedName,
            amount: amt,
            due_day: targetDueDay,
            debt_type: 'receivable',
            notes: 'Scanned from document photo'
          }, userId);
          aiResponse = isTL
            ? `📸 **Na-scan ang listahan ng pautang!**\n- **Dokumento:** ${detectedName}\n- **Halaga:** ₱${amt.toLocaleString()}\n- **Due Date:** Ika-${targetDueDay} ng buwan\n- **Status:** Na-record sa Utang & Debt Ledger!`
            : `📸 **Scanned Pautang Document!**\n- **Document:** ${detectedName}\n- **Amount:** ₱${amt.toLocaleString()}\n- **Due Date:** ${targetDueDay}th of the month\n- **Status:** Added to Utang & Debt Ledger!`;
        } else {
          actionReceipt = await executeAiTool('add_obligation_or_debt', {
            name: detectedName,
            amount: amt,
            due_day: targetDueDay,
            is_variable: 1,
            notes: 'Scanned from utility bill photo'
          }, userId);
          aiResponse = isTL
            ? `📸 **Matagumpay na na-scan ang Utility Bill!**\n- **Biller:** ${detectedName}\n- **Halaga:** ₱${amt.toLocaleString()}\n- **Due Date:** Ika-${targetDueDay} ng buwan\n- **Status:** Naidagdag sa iyong Bills & Obligations!`
            : `📸 **Successfully Scanned Utility Bill!**\n- **Biller:** ${detectedName}\n- **Amount:** ₱${amt.toLocaleString()}\n- **Due Date:** ${targetDueDay}th of the month\n- **Status:** Added to Bills & Obligations!`;
        }
      }
      // 0. Check for Pautang / Paluwal / Abonado (Lending money out / Fronting cash)
      else if (msg.includes('pinautang') || msg.includes('pautang') || msg.includes('nagpautang') || msg.includes('umutang sakin') || msg.includes('umutang sa akin') || msg.includes('humiram sakin') || msg.includes('humiram sa akin') || msg.includes('paluwal') || msg.includes('abonado')) {
        const { amount: amt, dueDay: targetDueDay } = parseTaglishAmountAndDueDay(msg, 1000, 30);
        
        let personName = 'Kaibigan';
        if (msg.includes('jimmy')) personName = 'Jimmy';
        else if (msg.includes('joel')) personName = 'Joel';
        else if (msg.includes('mark')) personName = 'Mark';
        else if (msg.includes('maria')) personName = 'Maria';
        else if (msg.includes('tessie')) personName = 'Tessie';

        actionReceipt = await executeAiTool('add_obligation_or_debt', {
          name: `Pautang kay ${personName}`,
          amount: amt,
          due_day: targetDueDay,
          category: 'personal',
          debt_type: 'receivable',
          notes: 'Pautang / Paluwal collectible'
        }, userId);

        aiResponse = isTL
          ? `✅ **Naitala bilang Pautang (Receivable Asset)!**\n- **May Utang:** ${personName}\n- **Halaga:** ₱${amt.toLocaleString()}\n- **Due Date:** Ika-${targetDueDay} ng susunod na buwan\n- **Saan makikita:** Pumunta sa **Utang & Debt Ledger** sa sidebar (sa ilalim ng Planning & Budgets) at i-click ang **'They Owe Me (Pautang)'** tab! May 1-click **Singil Reminder Generator** ka doon kapag sisingilin mo na siya.`
          : `✅ **Recorded as Pautang (Receivable Asset)!**\n- **Debtor:** ${personName}\n- **Amount:** ₱${amt.toLocaleString()}\n- **Due Date:** ${targetDueDay}th of next month\n- **Where to check:** Go to the **Utang & Debt Ledger** in the sidebar (under Planning & Budgets) and click the **'They Owe Me (Pautang)'** tab! You can also generate 1-click Singil reminders there when it's time to collect.`;
      }
      // 0.1 Check for Debt Forgiveness / Waiver
      else if (msg.includes('pinatawad') || msg.includes('patawarin') || msg.includes('waived') || msg.includes('forgive')) {
        let billTarget = 'utang';
        if (msg.includes('maria')) billTarget = 'Maria';
        else if (msg.includes('joel')) billTarget = 'Joel';
        else if (msg.includes('jimmy')) billTarget = 'Jimmy';
        
        actionReceipt = await executeAiTool('waive_or_forgive_debt', { bill_name: billTarget, notes: 'Pinatawad / Waived' }, userId);
        aiResponse = isTL
          ? `🎉 **Na-update na ang ledger!** Ang utang ay minarkahang **Pinatawad (Forgiven)** na may ₱0 natitirang balanse.`
          : `🎉 **Ledger updated!** The debt has been marked as **Forgiven / Waived** with ₱0 remaining balance.`;
      }
      // 0.2 Check for Wishlist / Wants Delay Buffer
      else if (msg.includes('wishlist') || msg.includes('gusto ko') || msg.includes('i want') || msg.includes('ipon muna') || msg.includes('balak kong bilhin') || msg.includes('plano kong bilhin') || msg.includes('screwdriver') || msg.includes('screw driver') || ocrData?.rawText?.toLowerCase().includes('screwdriver') || msg.includes('solar') || ocrData?.rawText?.toLowerCase().includes('solar') || channel === 'wants') {
        let prevItemName = '';
        let prevItemPrice = null;
        for (let i = recentTurns.length - 1; i >= 0; i--) {
          const t = recentTurns[i];
          if (t.role === 'assistant' && t.message) {
            const bMatch = t.message.match(/\*\*([^*]+)\*\*/);
            const pMatch = t.message.match(/₱([0-9,]+(?:\.[0-9]{2})?)/);
            if (bMatch && !bMatch[1].includes('Safe') && !bMatch[1].includes('Sahod') && !bMatch[1].includes('Naidagdag')) {
              prevItemName = bMatch[1].trim();
            }
            if (pMatch) {
              prevItemPrice = parseFloat(pMatch[1].replace(/,/g, ''));
            }
            if (prevItemName) break;
          }
        }

        const defaultPrice = geminiVision?.price || prevItemPrice || ocrData?.detectedPrices?.[0] || 199;
        const { amount: amt } = parseTaglishAmountAndDueDay(msg, defaultPrice, 15);
        let itemName = geminiVision?.item_name || prevItemName || 'Wishlist Item';
        if (msg.includes('screw driver') || msg.includes('screwdriver') || ocrData?.rawText?.toLowerCase().includes('screwdriver')) itemName = '115 in 1 Multifunctional Screwdriver Set';
        else if (msg.includes('solar') || ocrData?.rawText?.toLowerCase().includes('solar')) itemName = 'HAINAXIN Solar Light Outdoor Floodlight';
        else if (msg.includes('sapatos') || msg.includes('shoes')) itemName = 'Shoes';
        else if (msg.includes('damit') || msg.includes('clothes')) itemName = 'Clothes';
        else if (msg.includes('phone') || msg.includes('cellphone')) itemName = 'Phone';
        else if (!prevItemName) {
          const cleaned = msg.replace(/i want (this|a|an)?/i, '').replace(/gusto ko (ng|itong)?/i, '').replace(/lagyan sa wishlist|add to wishlist|oo|yes/i, '').trim();
          if (cleaned && cleaned.length > 2 && !cleaned.startsWith('[')) {
            itemName = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
          }
        }
        
        actionReceipt = await executeAiTool('add_to_wishlist', {
          name: itemName,
          estimated_amount: amt,
          priority: 'medium',
          notes: 'Saved to wishlist buffer'
        }, userId);

        aiResponse = isTL
          ? `🛍️ **Nai-save sa Wants & Wishlist Delay Buffer!**\n- **Item:** ${itemName}\n- **Tinatayang Halaga:** ₱${amt.toLocaleString()}\n- **Status:** Pending (I-rereview sa susunod na sahod para iwas-impulse buying).`
          : `🛍️ **Saved to Wants & Wishlist Delay Buffer!**\n- **Item:** ${itemName}\n- **Estimated Amount:** ₱${amt.toLocaleString()}\n- **Status:** Pending (Will be reviewed on payday to protect your daily budget).`;
      }
      // 1. Check for Advance Payment / Debt Settlement
      else if ((msg.includes('advance') || msg.includes('bayad') || msg.includes('paid') || msg.includes('sinuklian')) && (msg.includes('utang') || msg.includes('bill') || msg.includes('month') || msg.includes('buwan') || msg.includes('hiniram'))) {
        const { amount: amt } = parseTaglishAmountAndDueDay(msg, 0, 15);
        
        let targetName = 'utang';
        if (msg.includes('aunt maria') || msg.includes('maria') || msg.includes('tita maria')) targetName = 'Aunt Maria';
        else if (msg.includes('jimmy')) targetName = 'Jimmy';
        else if (msg.includes('kuryente') || msg.includes('meralco')) targetName = 'Kuryente';
        else if (msg.includes('tubig')) targetName = 'Tubig';
        else if (msg.includes('internet') || msg.includes('wifi')) targetName = 'Internet';

        actionReceipt = await executeAiTool('mark_bill_paid', { bill_name: targetName, amount_paid: amt }, userId);
        aiResponse = actionReceipt.summary;
      }
      // 2. Check for Adding Utang / Installment Bill / Regular Obligation
      else if (msg.includes('utang') || msg.includes('loan') || msg.includes('bill') || msg.includes('bayarin') || msg.includes('5-6')) {
        const { amount: amt, dueDay: targetDueDay } = parseTaglishAmountAndDueDay(msg, 1000, 15);
        
        let billName = 'Utang / Loan';
        if (msg.includes('aunt maria') || msg.includes('maria') || msg.includes('tita maria')) billName = 'Utang - Aunt Maria';
        else if (msg.includes('kuryente') || msg.includes('meralco')) billName = 'Electricity Bill';
        else if (msg.includes('tubig') || msg.includes('maynilad') || msg.includes('manila water')) billName = 'Water Bill';
        else if (msg.includes('internet') || msg.includes('wifi')) billName = 'Internet Bill';
        else if (msg.includes('rent') || msg.includes('upa')) billName = 'House Rent';

        let detectedEndMonth = null;
        let detectedEndMonthName = '';
        let detectedEndMonthNameTl = '';
        for (const mItem of monthMap) {
          if (mItem.regex.test(msg)) {
            detectedEndMonth = mItem.month;
            detectedEndMonthName = mItem.name;
            detectedEndMonthNameTl = mItem.nameTl;
            break;
          }
        }

        actionReceipt = await executeAiTool('add_obligation_or_debt', {
          name: billName,
          amount: amt,
          due_day: targetDueDay,
          category: msg.includes('utang') || msg.includes('loan') ? 'loan' : 'other',
          is_installment: Boolean(detectedEndMonth),
          end_month: detectedEndMonth
        }, userId);

        aiResponse = isTL
          ? `✅ **Naitala na ang iyong bayarin!**\n- **Pangalan:** ${billName}\n- **Halaga:** ₱${amt.toLocaleString()} / buwan${detectedEndMonth ? ` (Hanggang ${detectedEndMonthNameTl})` : ''}\n- **Due Date:** Tuwing ika-${targetDueDay} ng buwan (pwede mong i-edit anytime sa Bills tab).`
          : `✅ **Recorded your obligation!**\n- **Name:** ${billName}\n- **Amount:** ₱${amt.toLocaleString()} / month${detectedEndMonth ? ` (Until ${detectedEndMonthName})` : ''}\n- **Due Date:** Every ${targetDueDay}th of the month (editable anytime in the Bills tab).`;
      }
      // 3. Check for local payday command
      else if (msg.includes('sahod') || msg.includes('salary') || msg.includes('payday')) {
        const match = msg.match(/\d+[\d,]*/);
        if (match) {
          const amt = parseFloat(match[0].replace(/,/g, ''));
          actionReceipt = await executeAiTool('record_payday', { received_amount: amt }, userId);
          snapshot = await getUserFinancialSnapshot(userId);
          aiResponse = isTL
            ? `🎉 **Na-activate na ang iyong Sahod Cut-off!**\n- **Pumasok na Sahod:** ₱${amt.toLocaleString()}\n- **Safe Daily Spendable:** ₱${snapshot.daily_budget.toLocaleString()} / day\n- **Araw Bago ang Next Payday:** ${snapshot.days_until_payday} araw`
            : `🎉 **Payday Cycle Activated!**\n- **Received Net Pay:** ₱${amt.toLocaleString()}\n- **Safe Daily Spendable:** ₱${snapshot.daily_budget.toLocaleString()} / day\n- **Days Until Next Payday:** ${snapshot.days_until_payday} days`;
        } else {
          aiResponse = isTL
            ? `Congrats sa sahod! 🎉 Magkano ang pumasok na net take-home pay para sa cut-off na ito? (Halimbawa: *"Pumasok na ₱20,000"*).`
            : `Congrats on payday! 🎉 How much net take-home pay did you receive for this cut-off? (e.g. *"Received ₱20,000"*).`;
        }
      } else if (msg.includes('afford') || msg.includes('pwede') || msg.includes('bilhin') || msg.includes('bumili') || msg.includes('buy')) {
        const match = msg.match(/\d+[\d,]*/);
        const amount = match ? parseFloat(match[0].replace(/,/g, '')) : 0;
        if (isTL) {
          if (amount > 0 && amount <= snapshot.remaining_today) {
            aiResponse = `✅ **Oo, kayang-kaya mo ito today!**\n- **Halaga:** ₱${amount.toLocaleString()}\n- **Daily remaining today:** ₱${snapshot.remaining_today.toLocaleString()}\n- **Matitira pa:** ₱${(snapshot.remaining_today - amount).toLocaleString()}\n\nPasok na pasok sa safe daily budget mo!`;
          } else if (amount > snapshot.remaining_today && amount <= snapshot.spendable_remaining) {
            aiResponse = `⚠️ **Kaya sa total cycle budget, pero ma-ooverspend ka for today.**\n- **Halaga:** ₱${amount.toLocaleString()}\n- **Daily remaining:** ₱${snapshot.remaining_today.toLocaleString()}\n- **Cycle spendable:** ₱${snapshot.spendable_remaining.toLocaleString()}\n\nKung bibilhin mo ito ngayon, kailangan magbawas sa mga susunod na araw (${snapshot.days_until_payday} araw bago mag-sahod).`;
          } else {
            aiResponse = `❌ **Hindi advisable bilhin ito ngayon.** Kulang ang natitirang spendable budget (₱${snapshot.spendable_remaining.toLocaleString()}) bago ang next sahod.`;
          }
        } else {
          if (amount > 0 && amount <= snapshot.remaining_today) {
            aiResponse = `✅ **Yes, you can comfortably afford this today!**\n- **Purchase Amount:** ₱${amount.toLocaleString()}\n- **Daily Remaining Today:** ₱${snapshot.remaining_today.toLocaleString()}\n- **Remaining After Purchase:** ₱${(snapshot.remaining_today - amount).toLocaleString()}\n\nThis fits comfortably within your safe daily budget!`;
          } else if (amount > snapshot.remaining_today && amount <= snapshot.spendable_remaining) {
            aiResponse = `⚠️ **Covered by total cycle budget, but exceeds today's daily limit.**\n- **Amount:** ₱${amount.toLocaleString()}\n- **Safe Daily Limit Remaining:** ₱${snapshot.remaining_today.toLocaleString()}\n- **Total Cycle Spendable:** ₱${snapshot.spendable_remaining.toLocaleString()}\n\nIf you make this purchase, you'll need to trim spending over the next ${snapshot.days_until_payday} days.`;
          } else {
            aiResponse = `❌ **Not recommended right now.** Your remaining spendable balance (₱${snapshot.spendable_remaining.toLocaleString()}) cannot cover this amount.`;
          }
        }
      } else {
        const unpaidCount = snapshot.unpaid_bills_count ?? 0;
        if (isTL) {
          aiResponse = `Kumusta! Narito ang quick budget pulse mo:\n- **Safe na pwedeng gastusin today:** ₱${snapshot.remaining_today.toLocaleString()}\n- **Araw bago ang susunod na sahod:** ${snapshot.days_until_payday} araw\n- **Mga hindi pa bayad na bills:** ${unpaidCount} bills (₱${Number(snapshot.total_unpaid_bills_amount || 0).toLocaleString()})\n\nSabihin mo lang kung may bagong sahod, nagastos ka, o may bills na kailangang bayaran!`;
        } else {
          aiResponse = `Hello! Here is your quick budget pulse:\n- **Safe Spendable Today:** ₱${snapshot.remaining_today.toLocaleString()}\n- **Days Until Next Payday:** ${snapshot.days_until_payday} days\n- **Pending Bills:** ${unpaidCount} bills (₱${Number(snapshot.total_unpaid_bills_amount || 0).toLocaleString()})\n\nTell me if you received your sahod, spent on something, or want to record/pay a bill!`;
        }
      }
    }

    // Save assistant response with channel
    await pool.query('INSERT INTO ai_conversations (user_id, channel, role, message) VALUES (?, ?, ?, ?)', [userId, channel, 'assistant', aiResponse]);

    res.json({
      success: true,
      message: aiResponse,
      action_receipt: actionReceipt,
      snapshot,
      engine: usedEngine,
      model: usedModel,
      channel
    });
  } catch (error) {
    console.error('AI chat error in controller:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getConversationHistory(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const channel = req.query.channel || 'general';
    const [rows] = await pool.query(
      `SELECT role, message, created_at FROM (
         SELECT id, role, message, created_at FROM ai_conversations 
         WHERE user_id = ? AND channel = ? 
         ORDER BY id DESC LIMIT 100
       ) sub ORDER BY id ASC`,
      [userId, channel]
    );
    res.json({ success: true, history: rows, channel });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function clearConversationHistory(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const channel = req.query.channel;
    if (channel) {
      await pool.query('DELETE FROM ai_conversations WHERE user_id = ? AND channel = ?', [userId, channel]);
    } else {
      await pool.query('DELETE FROM ai_conversations WHERE user_id = ?', [userId]);
    }
    res.json({ success: true, message: 'Chat history cleared', channel: channel || 'all' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function submitFeedback(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { channel = 'general', user_message, ai_response, rating, notes = '' } = req.body;
    if (!user_message || !ai_response || !rating) {
      return res.status(400).json({ success: false, error: 'user_message, ai_response, and rating required' });
    }

    const [ins] = await pool.query(
      `INSERT INTO ai_feedback (user_id, channel, user_message, ai_response, rating, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, channel, user_message, ai_response, rating, notes]
    );

    res.json({ success: true, feedback_id: ins.insertId, message: 'Feedback logged for model training' });
  } catch (error) {
    console.error('Error logging AI feedback:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function exportTrainingDataset(req, res) {
  try {
    const [feedbackRows] = await pool.query(
      `SELECT channel, user_message, ai_response, rating, notes, created_at 
       FROM ai_feedback 
       WHERE rating = 'positive' 
       ORDER BY id ASC`
    );

    const sftLines = feedbackRows.map(row => ({
      messages: [
        {
          role: 'system',
          content: `You are BudgetPH, an intelligent financial co-pilot tailored for Filipino budgeting routines. Channel: ${row.channel}.`
        },
        { role: 'user', content: row.user_message },
        { role: 'assistant', content: row.ai_response }
      ],
      metadata: {
        channel: row.channel,
        rating: row.rating,
        exported_at: new Date().toISOString()
      }
    }));

    res.setHeader('Content-Disposition', 'attachment; filename=budgetph_training_dataset.json');
    res.setHeader('Content-Type', 'application/json');
    res.json({
      success: true,
      total_records: sftLines.length,
      dataset_format: 'Supervised Fine-Tuning (SFT) / ChatML',
      data: sftLines
    });
  } catch (error) {
    console.error('Error exporting training dataset:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getHistory(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { channel = 'general', limit = 16 } = req.query;
    const parsedLimit = Math.min(parseInt(limit, 10) || 16, 50);
    const [rows] = await pool.query(
      `SELECT id, role, message, created_at 
       FROM ai_conversations 
       WHERE user_id = ? AND channel = ? 
       ORDER BY id DESC 
       LIMIT ?`,
      [userId, channel, parsedLimit]
    );

    res.json({
      success: true,
      history: rows.reverse(),
      channel
    });
  } catch (error) {
    console.error('Error fetching AI history:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function clearHistory(req, res) {
  try {
    const userId = req.userId || req.user?.id || 1;
    const { channel = 'general' } = req.query;
    await pool.query(
      'DELETE FROM ai_conversations WHERE user_id = ? AND channel = ?',
      [userId, channel]
    );

    res.json({
      success: true,
      message: `Cleared conversation history for ${channel}`
    });
  } catch (error) {
    console.error('Error clearing AI history:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}
