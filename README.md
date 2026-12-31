# Elvora — Multi-Tenant GST Billing, Inventory & Accounting SaaS

<div align="center">

![Elvora Banner](https://img.shields.io/badge/Elvora-GST%20%26%20Business%20ERP-3A6B4C?style=for-the-badge&logo=appveyor&logoColor=white)
<br />
*Simpler Business. Smarter Growth.*

[![Next.js](https://img.shields.io/badge/Next.js-15.5-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.0-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.19-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20Replica%20Set-47A248?style=flat-square&logo=mongodb)](https://www.mongodb.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Vitest-44%20Suites-4EAA25?style=flat-square&logo=vitest)](https://vitest.dev/)
[![License](https://img.shields.io/badge/License-Proprietary-3A6B4C?style=flat-square)](#)

</div>

---

## Overview

**Elvora** is a multi-tenant GST billing, inventory, counter POS, and double-entry accounting SaaS built for Indian retail stores, wholesalers, distributors, and service businesses. It unifies fast walk-in billing, HSN/GST tax compliance, multi-warehouse variant inventory, customer credit (*Udhar Khata*), supplier payables, automated double-entry ledgers, multilingual support (English, Hindi, Hinglish), and the **Elvori** business assistant inside one workspace.

---

## Key Architecture & Features

### Multi-Tenant Isolation & Security Hardening
- **Server-Derived Auth Context**: Tenant identity and RBAC roles (`OWNER`, `MANAGER`, `BILLER`, `ACCOUNTANT`, `STAFF`) are verified strictly from signed HTTP-only JWT session cookies (`requireTenantContext`); client-supplied tenant IDs are ignored.
- **Persistent Session & Admin Revocation**: User logout and platform admin logout persist SHA-256 token hashes into `RevokedToken` in MongoDB. Platform admin authentication requires a dedicated `ADMIN_SESSION_SECRET`, verifies active status (`isActive`) and role from the database on every request, and enforces role-based route authorization.
- **Webhook & Onboarding Protection**: Billing webhooks fail closed in production without configured provider signing verification, and tenant onboarding routes enforce `EDIT_SHOP_PROFILE` permissions, GSTIN validation, and audit logging (`AuditLog`).
- **Reverse-Proxy CSRF & Security Headers**: Middleware validates origin/host against `x-forwarded-host` and `NEXT_PUBLIC_APP_URL`, blocks indexing on private routes (`X-Robots-Tag`), and configures CSP/HSTS headers in `next.config.ts`.

### Financial Integrity & MongoDB Replica-Set Transactions
- **ACID Transactions & Retry Protection**: Multi-document mutations (`runInTransaction` / `runTransactionWithRetry`) fail closed on non-replica standalone MongoDB instances and retry transient `WriteConflict` / `TransientTransactionError` errors with jitter.
- **Transaction-Scoped Invoice Sequences**: Invoice numbering executes inside the active transaction client (`tx`) so failed transactions never leak or corrupt sequence counters.
- **Database-Level Idempotency (`IdempotencyRecord`)**: Financial mutations (sales invoices, customer payments, purchase bills, supplier payments, expenses, credit/debit notes, stock adjustments, journal entries/reversals) verify deterministic request hashes inside transactions, reject payload mismatches (`409`), safely handle stale `PENDING` records, and block silent re-execution on malformed `COMPLETED` records.
- **Precision GST & Discount Engine (`Decimal.js`)**: Exact arithmetic (`ROUND_HALF_UP`) across 0%, 5%, 12%, 18%, and 28% GST slabs, intra-state CGST+SGST vs. inter-state IGST routing, proportional two-pass clamped `additionalDiscount`, legal round-off, and INR amount-in-words conversion.

### Counter POS, Inventory & Accounting Modules
- **Counter POS (`F2` Search · `F8` Print)**: Barcode scanning, keyboard-first checkout, Cash/UPI/Card/Credit tenders, dynamic UPI QR codes, 80mm thermal receipts, and A4 tax invoices.
- **Multi-Warehouse Inventory & Atomic Reservations**: Variant SKU tracking, warehouse-isolated `LocationStock`, anti-fabrication legacy stock preservation, and compare-and-swap (CAS) `StockReservation` handling with automatic overdue reservation expiry.
- **Customer & Supplier Khata**: Credit limits, receivables aging, vendor purchase bills, debit notes, credit notes, return quantity caps, and double-entry cancellation/reversal checks.
- **Double-Entry General Ledger & Analytics**: Automated balanced voucher posting, Trial Balance, Profit & Loss, Balance Sheet, Cash/Bank ledgers, tax reports (GSTR-1 / GSTR-3B ready), and SWR-cached dashboard metrics.
- **Multilingual UI & Elvori Assistant**: Reactive English (`en`), Hindi (`hi`), and Hinglish (`hi-Latn`) localization across public and app routes, plus dual-mode Elvori assistant (public product guidance + authenticated RBAC-checked business tools).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework** | Next.js `15.5.28` (App Router), React `19.0`, TypeScript `5.8` |
| **Styling & UI** | Tailwind CSS `3.4`, Lucide React, Warm Stone & Forest Sage design system |
| **Data & Caching** | SWR `2.5` (client cache), Zod `3.24` (validation) |
| **Database & ORM** | MongoDB Atlas (Replica Set), Prisma ORM `6.19` |
| **Auth & Security** | Jose (`HS256` JWT), Bcrypt (`bcryptjs`), persistent `RevokedToken` store |
| **Financial Math** | `Decimal.js` `10.6` |
| **Testing** | Vitest `3.1`, React Testing Library (`@testing-library/react` `16.2`) |

---

## Repository Structure

```text
├── app/
│   ├── (auth)/                  # Login, Register, Forgot/Reset Password
│   ├── (dashboard)/             # Authenticated Workspace (Dashboard, POS, Invoices,
│   │                            # Inventory, Purchases, Customers, Payments, Expenses,
│   │                            # Accounting, Analytics, Automations, Reports, Setup, Settings, Assistant)
│   ├── admin/                   # Platform Admin Console & Login
│   ├── api/                     # Tenant-isolated Next.js API Route Handlers
│   ├── page.tsx                 # Public Landing Page (Asymmetric Split + Interactive Previews)
│   └── ...                      # SEO Solution Pages, Free Invoice Generator, Blog & Guides
├── components/
│   ├── ui/                      # Design System Primitives (Button, Card, Table, Dialog, Badge)
│   ├── previews/                # Interactive Dashboard & Counter POS Preview Frames
│   ├── hero-hairline-ledger.tsx # Interactive Isometric SVG Ledger Component
│   ├── assistant/               # Elvori Assistant Launcher, Rich Cards & Safe Markdown
│   └── auth/                    # Reusable Auth Layout & Form Controls
├── lib/
│   ├── accounting/              # Chart of Accounts, Journal Entries, P&L, Balance Sheet
│   ├── admin/                   # Platform Admin JWT Auth, RBAC & Revocation
│   ├── api/                     # Request Security, Pagination & Error Redaction
│   ├── assistant/               # Intent Engine, Business Tools & Knowledge Base
│   ├── auth/                    # Session JWT, Permissions & Rate Limiting
│   ├── billing/                 # Subscription Tiers & Webhook Guards
│   ├── db/                      # Prisma Client, Replica-Set Transactions & Idempotency
│   ├── finance/                 # Decimal.js GST, Discount & Round-Off Calculations
│   ├── i18n/                    # English, Hindi & Hinglish Dictionaries & Formatters
│   ├── inventory/               # Variant Inventory, Warehouses & Atomic Reservations
│   ├── invoices/                # Sales Invoices, Returns, Cancellations & Collections
│   ├── purchases/               # Purchase Bills, Supplier Payments & Debit Notes
│   └── tenant/                  # Strict Tenant Isolation & Ownership Validation
├── prisma/
│   └── schema.prisma            # MongoDB Models, Enums & Compound Indexes
└── tests/                       # 44 Vitest Suites (Unit, Security, Financial Safety, UI & Replica-Set)
```

---

## Local Development Setup

### Prerequisites
- **Node.js** v20+ / v22+
- **MongoDB Replica Set** (MongoDB Atlas or local `mongod --replSet rs0`, required for Prisma multi-document transactions)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` (or `.env`) and fill in values:

```env
NODE_ENV="development"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
DATABASE_URL="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority"

# Required in production (distinct 64+ char random hex secrets)
SESSION_SECRET="your-64-char-session-secret"
ADMIN_SESSION_SECRET="your-distinct-64-char-admin-session-secret"

# Optional billing / email / distributed rate-limiting
BILLING_PROVIDER="mock"
# RAZORPAY_KEY_ID=""
# RAZORPAY_KEY_SECRET=""
# RAZORPAY_WEBHOOK_SECRET=""
# RESEND_API_KEY=""
# REDIS_URL=""
```

### 3. Sync Prisma Schema & Start Dev Server
```bash
npx prisma generate
npx prisma db push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Verification & Testing

```bash
# TypeScript strict check
npm run type-check

# ESLint check
npm run lint

# Offline unit/integration suite (43 mocked suites = 553 tests pass; 1 replica-set file skipped by default)
npm test

# Production Next.js build
npm run build
```

### Opt-In Real MongoDB Replica-Set Concurrency Tests
`tests/phase2a-replica-set-concurrency.test.ts` (`4` concurrency tests) runs only against a dedicated non-production MongoDB replica set when explicitly enabled:

```powershell
$env:RUN_REPLICA_SET_TESTS="1"
$env:TEST_REPLICA_SET_DATABASE_URL="mongodb://127.0.0.1:27017/elvora_test?replicaSet=rs0"
npx vitest run tests/phase2a-replica-set-concurrency.test.ts
```

---

## Deployment Notes (Netlify)

Elvora ships with `netlify.toml` (`@netlify/plugin-nextjs`) and requires no dedicated VPS server for standard SSR + API serverless workloads:

1. **Base Directory**: If deploying from a parent workspace repository containing `shopledger/`, set Netlify's **Base directory** to `shopledger`.
2. **Required Environment Variables**: Configure `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `SESSION_SECRET`, and a separate `ADMIN_SESSION_SECRET` in Netlify Site Settings. Configure real `RAZORPAY_*` or `STRIPE_*` keys when enabling paid billing webhooks.
3. **Database Sync & Network**: Allow serverless egress in MongoDB Atlas Network Access (`0.0.0.0/0` with strong credentials) and run `npx prisma db push` against your cluster before rolling out schema changes.
4. **Scheduled Jobs / Rate Limiting**: For automated recurring jobs (`/api/automations/run`) without manual triggers, wire Netlify Scheduled Functions or an external cron caller; optionally configure Upstash `REDIS_URL` for cross-instance rate limiting.

---

## License

Proprietary and confidential. Unauthorized copying, distribution, or modification without explicit permission is prohibited.

<div align="center">
  <b>Built for Indian Commerce.</b><br />
  <sub>Elvora © 2026. All rights reserved.</sub>
</div>
