# 🛡️ Rule: API Architecture, Rate Limiting & Auth Standards

## 1. Architectural Context & Purpose
When developing web applications across the Axiom ecosystem (AttendProof, BudgetPH, SmartFaculty, etc.), APIs must remain resilient under high concurrency, immune to credential stuffing, and safeguarded against unmetered LLM/cloud cost draining.

---

## 2. Authentication Hierarchy (REST API Standard)
1. **Stateless JWT as Primary Standard:**
   - All client-facing REST APIs must use signed JSON Web Tokens (`jsonwebtoken`) over Bearer auth headers (`Authorization: Bearer <token>`).
   - Sessions must NEVER be stored in server RAM (`req.session`) when deploying to horizontally scalable or serverless environments (Vercel Lambdas, Cloudflare Workers, multi-worker PM2 clusters).
2. **Reverse Proxy Trust Discipline:**
   - `app.set('trust proxy', 1)` MUST be declared in the Express bootstrap file before any rate limiting or IP-dependent middleware.
   - Ensures rate limiters and error logs evaluate genuine client IPs rather than reverse proxy gateways (Vercel Edge, Cloudflare, Nginx).

---

## 3. Rate Limiting Algorithm Selection Matrix

| Traffic Type | Recommended Algorithm | Mechanism & Rationale | Standard Limit Threshold |
| :--- | :--- | :--- | :--- |
| **Authentication Endpoints** (`/auth/login`, `/auth/register`, `/auth/reset-password`) | **Fixed Window** (`express-rate-limit`) | Resets on a deterministic window. Simple, zero-dependency, and strictly prevents automated credential brute-forcing. | **10 attempts / 5 minutes** per client IP |
| **General CRUD API Routes** (`/api/*`) | **Generous Fixed Window** (`express-rate-limit`) | Guards backend pools against scraping or runaway frontend fetch loops without choking legitimate user bursts. | **200–300 req / minute** per client IP |
| **AI / LLM & Compute-Heavy Endpoints** (`/api/ai/*`, OCR, Photo Inference) | **Token Bucket** (`rate-limiter-flexible` via `RateLimiterMemory` or Redis) | Continuously refilling token capacity. Absorbs natural conversational bursts while preventing unbounded credit card drain on external APIs (Groq, Google Gemini, OpenAI). | **20 points / 60 seconds** (30s block penalty), **Keyed per authenticated `userId`** |

### Why Key AI Rate Limiters by `userId` (Not IP)?
In Philippine network topologies, hundreds of users commonly share a single public IP address under Carrier-Grade NAT (CGNAT) or shared campus/barangay WiFi networks. Limiting AI calls strictly by IP unfairly blocks innocent peers. Keying by `req.userId` ensures per-account isolation.

---

## 4. Standard Response Formats
- **429 Rate Limit Exceeded:**
  - Must return `HTTP 429 Too Many Requests`
  - Must include standard `Retry-After` header indicating remaining wait time in seconds
  - Must return structured JSON with localized, user-friendly error copy:
    ```json
    {
      "success": false,
      "error": "Sandali lang! Masyadong mabilis ang requests mo. Maghintay bago sumubok muli.",
      "code": "RATE_LIMIT_EXCEEDED"
    }
    ```
