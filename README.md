# Powderpak Operations Command Center

8-dashboard operations platform for Powderpak, MA, LLC. Deploys to Vercel.

## What's included

| Route | Purpose |
|---|---|
| `/command-center` | Always-on wallboard (TV mounted in office) |
| `/orders` | Filterable order list with Gmail document drawer |
| `/checklist` | Per-order workflow tracker (6 product-line playbooks) |
| `/shipments` | Stylized map of US East Coast + Pacific transit |
| `/customers` | 68-customer profiles with payment patterns |
| `/suppliers` | 30-supplier profiles with spend trends |
| `/cashflow` | 90-day cash projection using exact QB data |
| `/ieepa` | IEEPA tariff refund tracker ($26K recovery) |

All routes are gated by Google sign-in (NextAuth). Gmail data fetched live server-side.

## Deploy in ~15 minutes

### 1. Create a Vercel project from this folder

```bash
git init
git add .
git commit -m "Initial Powderpak Ops dashboard"
# Create new repo on GitHub, then:
git remote add origin https://github.com/YOUR_USER/powderpak-ops.git
git push -u origin main
# In Vercel: New Project → Import this repo → Deploy
```

### 2. Google OAuth (5 min)

- https://console.cloud.google.com/apis/credentials
- Create OAuth client ID (Web application)
- Authorized redirect URI: `https://YOUR-DOMAIN.vercel.app/api/auth/callback/google`
- Enable Gmail API: https://console.cloud.google.com/apis/library/gmail.googleapis.com

### 3. Generate Gmail refresh token (3 min)

Locally:
```bash
npm install
cp .env.example .env.local
# Fill in GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local
node scripts/get-gmail-token.mjs
# Follow the URL, sign in as chempack2@gmail.com, paste the code back.
# Copy the printed GMAIL_REFRESH_TOKEN.
```

### 4. Set env vars in Vercel

Project Settings → Environment Variables:

| Key | Value |
|---|---|
| `GOOGLE_CLIENT_ID` | from step 2 |
| `GOOGLE_CLIENT_SECRET` | from step 2 |
| `GMAIL_REFRESH_TOKEN` | from step 3 |
| `NEXTAUTH_SECRET` | run `openssl rand -base64 32` |
| `NEXTAUTH_URL` | `https://YOUR-DOMAIN.vercel.app` |
| `ALLOWED_EMAILS` | `ryanrauschenbach@gmail.com,chempack2@gmail.com` |

Redeploy (or it auto-deploys on next push).

### 5. Open `https://YOUR-DOMAIN.vercel.app`

Sign in with one of the allowed Gmail accounts. Lands on Command Center. Pin that URL in the office TV browser.

## Refreshing QB data

The dashboards have QB data embedded (snapshot from 5/18/2026). To update:

```bash
# 1. Export 5 reports from QB Online as XLSX, "All Dates":
#    - Sales by Customer Detail
#    - A/R Aging Detail
#    - A/P Aging Detail
#    - Balance Sheet
#    - General Ledger
# 2. Drop into ./qb-snapshot/
# 3. Run:
npm run refresh-qb
# 4. Commit + push — Vercel auto-deploys
git add public/dashboards && git commit -m "Refresh QB" && git push
```

**Note:** The `refresh-qb.mjs` script handles Command Center. The full per-customer / per-supplier / cash-flow regeneration requires the Python pipeline (preserved in the parent Cowork session). For now, the dashboards inherit their embedded data — refreshing is a manual-but-quick swap. Plan B: convert the Python pipeline to Node next.

## Live Gmail integration

Each dashboard's "live" panels (Operational Pulse, Order Intelligence drawer, Customer Detail threads, Shipment list) call `/api/gmail` which proxies to the Gmail API server-side using the refresh token. Calls are authenticated via NextAuth session — only signed-in allowed emails can reach the proxy.

## Architecture

```
/public/dashboards/         Static HTML (Chart.js, Grid.js inline)
/pages/api/gmail.js         Server-side Gmail proxy
/pages/api/auth/...         NextAuth (Google)
/pages/index.js             Sign-in redirect
/middleware.js              Auth gate for all routes
/scripts/refresh-qb.mjs     QB → dashboard regeneration
/scripts/get-gmail-token.mjs  One-time OAuth helper
```

## What's NOT in this MVP

- **Live QuickBooks integration** — data is snapshot-based (refresh script regenerates). QBO API integration is the next-step upgrade.
- **Per-user audit log** — NextAuth session info is available but not surfaced.
- **Mobile responsive** — designed for desktop / TV. Mobile usable but layouts are wide.
- **Notifications** — no email/SMS when cash dips, etc. Easy add via Vercel Cron + Resend.

## Next-step upgrade path

1. **Live QBO** — add `/api/qbo` server route + OAuth flow → kills the manual refresh step
2. **Cron refresh** — Vercel Cron hits `/api/refresh` nightly → pushes a new snapshot
3. **Mobile layouts** — responsive grids on Command Center + Customer Detail
4. **Notifications** — Vercel Cron + Resend → daily email digest to Carl

---

Built in Cowork. Source dashboards in the `/public/dashboards/` folder are the artifacts you saw — same code, same dark Bloomberg/Tesla aesthetic, just hosted.
