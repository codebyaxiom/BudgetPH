# BudgetPH v2

AI-powered personal budgeting web app built for Filipino payday rhythms, featuring 60-second onboarding, a live daily spendable limit, scoped AI advisory channels, and receipt OCR capture.

**Live Demo:** [https://budget-ph-eta.vercel.app](https://budget-ph-eta.vercel.app)

---

## Why BudgetPH?

Most budgeting apps fail because they demand dozens of accounts and past transactions before showing anything useful, and they only look backward at where money already went.

BudgetPH focuses on **time-to-value in under 60 seconds**:
1. Enter your net pay per cutoff and payday schedule (15th/30th, monthly, or weekly).
2. Pick quick Philippine bill presets (electricity, rent, internet, water) or enter a lump sum.
3. Instantly unlock your live **Daily Spendable** limit:

```text
Daily Limit = (Net Income - Committed Bills) / Days Until Next Payday
```

---

## Key Features

- **Fast-Track 60-Second Onboarding:** Start tracking safely today without spreadsheet fatigue.
- **Daily Spendable Gauge:** Real-time calculation showing what you can safely spend before the next cutoff.
- **6 Scoped AI Advisory Channels:** Dedicated topic threads (including general advisor, wants/wishlist delay buffer, and bills/debts tracking) so responses stay focused on the task at hand.
- **Receipt & Expense Capture:** Cascading vision OCR support to reduce manual typing.
- **Built for Local Context:** Handles semi-monthly 15th/30th cutoffs, family allowances, and informal debt tracking.

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS, Zustand, Recharts, Framer Motion
- **Backend:** Node.js, Express REST API, JWT & bcryptjs authentication
- **Database:** Supabase PostgreSQL / MySQL
- **AI & OCR:** Google Gemini API, Groq API, Tesseract OCR
- **Deployment:** Vercel

---

## Author

**Jerald C. Palecpec** (`codebyaxiom`)
BSCS Instructor & Full-Stack / Mobile Developer | Philippines (`UTC+8`)
- GitHub: [https://github.com/codebyaxiom](https://github.com/codebyaxiom)
- Email: jeraldpalecpec0418@gmail.com
