# 🇵🇭 BudgetPH — AI Agent Operating Directives & Second Brain Bridge

> **CRITICAL FIRST STEP FOR ALL NEW AGENT SESSIONS:**
> Before proposing changes or writing code, the AI Assistant MUST read the master living specification in the Obsidian Second Brain:
> - **Master Living Spec:** `d:\Axiom_Vault\01 Projects\BudgetPH.md`
> - **Engineering Framework:** `d:\Axiom_Vault\03 Resources\AI-Native Development Blueprint.md`
> - **Red-Teaming Playbook:** `d:\Axiom_Vault\03 Resources\AI Financial Engineering & Red-Teaming Playbook.md`
> - **Vault Operating System:** `d:\Axiom_Vault\AGENTS.md`

---

## 🏗️ 1. Development & Engineering Workflow
1. **Specification-Driven First:** Never "vibe code" or generate full multi-component systems blindly in one prompt. Read the roadmap in `d:\Axiom_Vault\01 Projects\BudgetPH.md` and execute one atomic task at a time.
2. **Feature Additions:** Follow the 4-Step Feature Evolution Protocol (Update Spec in Obsidian ➔ Impact Check on Schema & API ➔ Append Scoped Tasks ➔ Build & Verify).
3. **Database Compatibility:** Supabase PostgreSQL is the primary cloud database. Always ensure SQL queries pass through `formatPgQuery` in `server/src/config/db.js` (`?` parameterization, date functions, regex translations).

---

## 🐞 2. Live Production Debugging & Incident Protocol
1. **Raw Log Inspection:** Never guess fixes. Inspect the raw terminal output, stack traces, and API responses.
2. **Automated Adversarial Test Harness:** Before deploying a fix, write or update an automated test script (`server/scripts/`) to reproduce the exact user edge case.
3. **Double-Entry Reconciliation:** When modifying debts, allowances, or goals, synchronize both parent tables and audit receipt ledgers (`utang_payments`, `obligation_payments`).
4. **Empirical Regression Check:** Run all 4 automated test suites (`audit_30_point_exhaustive.js`, `test_all_sidebar_modules.js`, `test_conversational_edge_cases.js`, `audit_redteam_full_system.js`) and ensure 100% pass rate.
5. **Live Process Reload:** Restart backend server (`node src/server.js`) and verify frontend build (`npm run build`).

---

## 🇵🇭 3. Filipino Financial Domain Rules
* **Pautang Disambiguation:** Money lent to others (`"umutang sakin"`, `"pinautang ko"`, `"paluwal"`, `"abonado"`) is strictly a **Receivable Asset (`they_owe`)**, NEVER an immediate expense deduction.
* **Wants Delay Buffer:** Future desires (*"Gusto ko sanang bilhin"*) route to `wishlist_items` delay buffer with affordability scoring, not immediate expense logging.
* **3-Tier Entity Resolution:** Bill searches resolve Exact Match ➔ Substring Containment ➔ Synonym Fallback (prevents cross-bill payment misdirection).
* **Daily Allowance Normalization:** Daily baon (e.g. ₱150/day) is multiplied by active cycle length ($150 \times 15 = ₱2,250$) for semi-monthly budgets.
* **Month-End Date Clamping:** Due days on day 31 must use `getClampedDueDay(year, month, dueDay)` to prevent month rollover.

---

## 👤 4. Communication & Collaboration Preferences
* **Language:** Keep all technical reasoning, architecture breakdowns, and direct chat responses in **English**. Use Taglish exclusively for localized Filipino financial copy and UI reminder templates.
* **Proactive Architecture:** Propose the best recommended solution with clear rationale and execute upon user approval. Avoid trivial interrogations.
