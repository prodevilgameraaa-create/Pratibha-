# PRATIBHA — Production Launch & Setup Guide

Use this checklist before opening PRATIBHA to public users or enabling real automated payments.

## 1. Required Server Secrets (Never prefix private secrets with `VITE_`)
Set these in your host's environment / Secrets manager:

- `NODE_ENV="production"`
- `GEMINI_API_KEY` — server-side Gemini API key for AI mentors, Proof Checker, and Skill Discovery.
- `SESSION_SIGNING_SECRET` — **required in production (min 32 characters)**. The server refuses to start in production without it.
  Generate one locally:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- `OWNER_EMAIL` — **required in production** (verified platform owner email; no hardcoded fallback exists).
- `OWNER_PASSCODE` — **required in production (min 10 characters)**. The server refuses to start in production without a strong `OWNER_EMAIL` + `OWNER_PASSCODE`.

## 2. Persistent Database & Safe SQLite → Supabase Migration
Container disks in ephemeral cloud previews reset on redeploy or restart. **Never launch publicly on an unmounted local SQLite file.**

1. **Take a verified online backup** (safe while running in WAL mode):
   ```bash
   npx tsx scripts/backup-sqlite.ts
   ```
   This writes a timestamped snapshot to `.pratibha-data/backups/` and runs `PRAGMA integrity_check`.
2. **Short-term persistent disk option (if Supabase is unavailable)**: Mount a persistent volume on your host and set:
   ```bash
   SQLITE_DB_PATH="/var/data/pratibha/pratibha.db"
   ```
3. **Recommended cloud database option (Supabase PostgreSQL)**:
   - Create a Supabase project (external account required).
   - Run `supabase/migrations/001_initial_schema.sql`, then `supabase/migrations/002_complete_production_schema.sql` in the Supabase SQL Editor (both are idempotent and enable Row-Level Security on every table).
   - Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` on the server.
   - Export rows from your verified SQLite database as idempotent SQL (saved with private `0600` file permissions):
     ```bash
     npx tsx scripts/export-to-supabase.ts
     ```
   - Load into a staging Postgres database first and verify row counts for `users`, `owner_credentials`, `coupons`, `subscriptions`, `payment_orders`, `pratibha_pay_transactions`, `projects`, `submissions`, `portfolio_entries`, `skill_path_progress`, `masterclass_progress`, `live_sessions`, and `pulse_notifications` before cutover.
   - Keep the verified SQLite backup archived for at least 30 days after cutover.

## 3. Payments (PRATIBHA PAY — Direct Google Pay Preferred, Razorpay Optional)
- **Manual UPI verification**:
  - `MERCHANT_UPI_ID` (valid VPA, e.g. `yourname@ybl`)
  - `MERCHANT_PAYMENT_PHONE`
  - PRO is **never** activated from unverified UTR submissions or screenshots; owner approval is enforced server-side.
- **Direct Google Pay India Merchant (preferred automated path)** *(requires official Google Pay Business / Omnichannel merchant onboarding & bank/PSP API approval)*:
  - `GOOGLE_PAY_MERCHANT_ID`
  - `GOOGLE_PAY_MERCHANT_UPI_ID`
  - `GOOGLE_PAY_MCC` (4-digit Merchant Category Code, e.g. `8299`)
  - `GOOGLE_PAY_OMNICHANNEL_ACCESS_TOKEN`
  - `GOOGLE_PAY_WEBHOOK_SECRET`
  - Point webhook callbacks to: `https://<your-domain>/api/pay/webhook/google_pay_provider`
- **Razorpay (strictly optional — never compulsory)**:
  - Only configure if you want optional card/netbanking/recurring checkout:
  - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID`, `RAZORPAY_ANNUAL_PLAN_ID`, `RAZORPAY_WEBHOOK_SECRET`
  - Point Razorpay webhook to: `https://<your-domain>/api/subscription/webhook`

## 4. Multi-User Live Classrooms (LiveKit)
*(Requires LiveKit Cloud account or self-hosted LiveKit server)*
- `LIVEKIT_URL` (must start with `wss://`)
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`
Without these, local camera/mic preview and room chat work, while cross-device audio/video streaming stays clearly marked unavailable.

## 5. Transactional Email (SMTP)
*(Requires verified sender domain with Resend, Brevo, SendGrid, or custom SMTP)*
- `SMTP_HOST`, `SMTP_PORT` (`587` or `465`), `SMTP_SECURE` (`false` for `587`, `true` for `465`)
- `SMTP_USER`, `SMTP_PASS`
- `EMAIL_FROM` (sender address verified with your SMTP provider; formatted with display name `PRATIBHA Team` automatically if no display name is provided)
- `EMAIL_REPLY_TO` (optional; defaults to `"PRATIBHA Team" <prodevilgamer.aaa@gmail.com>`)
Without these, automated emails are not sent and password recovery continues working using each user's PRATIBHA Account ID and private Recovery Code.

## 6. Optional Browser Web Push Notifications (VAPID)
In-app notifications (PRATIBHA PULSE) work automatically without extra configuration. To enable optional browser push notifications:
```bash
npx web-push generate-vapid-keys
```
Set:
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (server-side only; never prefix with `VITE_`)
- `VAPID_SUBJECT` (`mailto:you@domain.com` or `https://yourdomain.com`)

## 7. Pre-Launch QA Checklist
- Test registration, login, logout, password reset, and workspace sync on desktop and mobile.
- Test owner RBAC (confirm normal accounts receive `403` on `/api/owner/*` and unauthenticated requests receive `401`).
- Confirm Free vs Active PRO vs Expired PRO lockouts across courses and skill paths.
- Run one real payment webhook test (with HMAC signature validation) before enabling `PAYMENT_MODE="live"`.
- Run one two-device PRATIBHA LIVE class across separate networks after LiveKit credentials are added.
- Verify backups restore cleanly using `PRAGMA integrity_check`.
