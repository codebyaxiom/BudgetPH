# AI Conversational Guardrails & Anti-Loophole Standards

Permanent rules for conversational intent routing, entity resolution, financial disambiguation, and arithmetic preservation across all BudgetPH agent modules.

---

## 1. Disambiguation Rules: Utang vs. Pautang vs. Expenses

1. **"Pautang" / "Pinautang" (Lending Money Out):**
   - **RULE:** When a user says *"Pinautang ko si [Name] ng ₱X"* or *"Nagpautang ako"*, this is a **Receivable Asset (`they_owe`)**.
   - **FORBIDDEN:** NEVER trigger `log_expense`. Money lent out is an asset to collect on payday, NOT a consumption expense.
   - **ACTION:** Route strictly to `add_obligation_or_debt` with `debt_type = 'receivable'` or `saveUtang`.

2. **"Utang" / "Hiram" (Borrowing Money):**
   - **RULE:** When a user says *"May utang ako kay [Name]"* or *"Nanghiram ako"*, this is a **Payable Obligation (`i_owe`)**.
   - **ACTION:** Route to `add_obligation_or_debt` with `debt_type = 'payable'` or `saveUtang`.

3. **Debt Waivers / Forgiveness ("Pinatawad"):**
   - **RULE:** When debt is waived, forgiven, or written off, status becomes `forgiven` and remaining balance becomes `₱0.00`.
   - **FORBIDDEN:** NEVER log a cash expense or cash outflow for forgiven debt.

---

## 2. Wants & Wishlist Delay Buffer Guardrails

1. **Impulse Want Intent Separation:**
   - When user expresses conditional, future, or emotional intent to buy a non-essential item (e.g. *"Gusto kong bumili ng mechanical keyboard"*, *"Balak ko kumuha ng bagong shoes ₱3,500"*), **NEVER** log it as an immediate expense.
   - **ACTION:** Save to `wishlist_items` via `add_to_wishlist` and run `evaluate_wants_affordability`.
2. **Immediate Consumed Expenses:**
   - Only log to `expenses` if the user states the purchase has **already happened** (e.g. *"Bumili ako ng kape kanina ₱180"*).

---

## 3. Entity Resolution: 3-Tier Matching Protocol

When searching for existing bills, obligations, debts, or family members:
- **Tier 1 (Exact Match):** `entity.name.toLowerCase() === targetInput.toLowerCase()`
- **Tier 2 (Specific Substring Containment):** `entity.name.toLowerCase().includes(targetInput) || targetInput.includes(entity.name.toLowerCase())`
- **Tier 3 (Generic Category Synonym Fallback):** Only evaluate category/synonym matches if Tiers 1 and 2 return zero matches.

---

## 4. Arithmetic & Calendar Precision

1. **Month-End Clamping:**
   - Dates due on day 31 must be clamped using `getClampedDueDay(year, month, dueDay)` (e.g. Sept 30, Feb 28/29) to prevent date rollover into the next month.
2. **Daily Allowance Multipliers:**
   - Allowances with period `'daily'` (e.g. school baon) must be multiplied by the active cycle length (default 15 days for semi-monthly) during budget simulations.
3. **Zero-Balance Settlement Guard:**
   - When a debt is 100% settled (`balance <= 0`), reminder generators must return a settlement confirmation instead of generating a ₱0 demand message.
