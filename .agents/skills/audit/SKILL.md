---
name: audit
description: >-
  Executes the pre-launch adversarial AI audit (6 gates: git hygiene, reverse proxy trust, rate limiters, backend dry-run, test assertions, and frontend production build) before deploying or launching an app.
  Use whenever the user asks to "audit the app", "run audit", "check before launch", "audit before deploy", "is this ready to launch", or types "/audit".
---

# 🚀 Pre-Launch Adversarial AI Audit Skill (`/audit`)

> *"Bago mo pindutin yung 'Launch,' ipa-audit mo muna sa AI yung buong app. Mas okay makakita ng bug bago users mo ang makakita."*  
> — Joshua Ladero (`#VibeCoding #AIBuilders #AppDevelopment #SaaS`)

This skill orchestrates a rigorous 6-gate adversarial code, security, concurrency, and compilation audit to uncover edge cases and prevent silent bugs before end-users or production traffic hit the application.

---

## 🛠️ When to Run
Trigger this skill whenever:
- The user types `/audit` or `/audit <project>` in the chat.
- The user asks: *"Audit this before we deploy"*, *"Run pre-launch audit"*, *"Check if ready to launch"*, or *"Is this ready to deploy?"*.
- Significant architectural or backend changes were made and need full pre-flight verification.
- Preparing to merge a branch into `main` or deploy to Vercel/Supabase.

---

## 📋 The 6-Gate Audit Procedure

When invoked, the agent executes the 6 audit gates:

### Gate 1: Git Hygiene & Sensitive Secret Leaks
- Check `git status` and ensure live `.env` files or secret keys are NOT tracked by Git (`git ls-files "*.env"`).
- Verify `.gitignore` includes local database files (`database.sqlite`), `.env`, and sensitive upload directories.

### Gate 2: Reverse Proxy & Network Discipline
- Verify `app.set('trust proxy', 1)` is declared in Express before any IP-based middleware.
- Confirm client IPs will be accurately read behind Vercel Edge, Cloudflare, or Nginx.

### Gate 3: Rate Limiting & Denial-of-Service Defense
- Verify authentication routes (`/login`, `/register`, `/reset-password`) are guarded by Fixed Window limiters (e.g. `express-rate-limit`).
- Verify external cloud AI / LLM / OCR routes (Groq, Gemini) use Token Bucket rate limiting (`rate-limiter-flexible`) keyed by `userId` to prevent runaway credit card costs.

### Gate 4: Backend Dry-Run & Runtime Initialization
- Execute a headless dry-run import of the backend (`node -e "require('./app')"` or `import('./src/app.js')`).
- Confirm zero unhandled promise rejections, circular dependency errors, or database syntax crashes.

### Gate 5: Automated Test Suite & Assertion Pass Rate
- Run the project's automated test suite (e.g. `node tests/test_e2e_journeys.js` or `npm test`).
- Enforce a mandatory **100% assertion pass rate**. Zero test regressions permitted.

### Gate 6: Production Frontend Build Verification
- Execute `npm run build` in the client/frontend directory.
- Confirm zero Vite/Webpack compilation errors, missing Tailwind tokens, or broken asset links.

---

## ⚡ Automated Runner Script

Execute the automated runner script directly via PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File "D:\Axiom_Vault\.agents\skills\audit\scripts\audit_app.ps1" -Target "attendproof"
```
Or for BudgetPH:
```powershell
powershell -ExecutionPolicy Bypass -File "D:\Axiom_Vault\.agents\skills\audit\scripts\audit_app.ps1" -Target "budgetph"
```
Or for any arbitrary path:
```powershell
powershell -ExecutionPolicy Bypass -File "D:\Axiom_Vault\.agents\skills\audit\scripts\audit_app.ps1" -Path "<path_to_project>"
```

---

## 📊 Standard Scorecard Presentation
After completing the audit, present the findings in this clear, standardized markdown format:

```markdown
### 🛡️ Pre-Launch Audit Scorecard: [Project Name]
- **Git & Secret Hygiene:** ✅ Passed (No .env or API keys leaked)
- **Reverse Proxy Discipline:** ✅ Passed (trust proxy enabled)
- **Rate Limiting & DoS Defense:** ✅ Passed (Auth & AI throttled)
- **Backend Runtime Health:** ✅ Passed (Clean module bootstrap)
- **Automated Tests:** ✅ Passed (X/X assertions verified)
- **Frontend Production Build:** ✅ Passed (Compiled cleanly)

**Verdict:** 🟢 **READY FOR PRODUCTION LAUNCH** (or 🔴 **BLOCKED: [Reason]**)
```
