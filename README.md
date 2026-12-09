# BillingFlow — Billing & Subscription Management SaaS

BillingFlow is a full-stack Billing & Subscription Management SaaS application built with **Next.js App Router**, **TypeScript**, **MongoDB / Mongoose**, **Tailwind CSS**, **Recharts**, **Zod**, and **@react-pdf/renderer**.

> **Note:** Payments are simulated for portfolio/sandbox demonstration. No real credit card numbers, CVVs, or banking credentials are collected.

## Core Modules

- **Dashboard & Analytics (`/dashboard`)**: Live MongoDB aggregations separating **MRR**, **Collected Cash**, **Invoiced Revenue**, and **Outstanding Balance**, with date-range filtering, Recharts revenue trends, subscription status distribution, upcoming renewals, recent transactions, and activity logs.
- **Customer Management (`/customers`, `/customers/[id]`)**: Create, edit, search, paginate, safely delete or archive (protecting historical financial records), and view customer profiles with subscriptions, invoices, and payments.
- **Products & Pricing Plans (`/products`)**: Create/edit/enable/disable/archive products and attach monthly, yearly, or one-time INR pricing plans.
- **Subscription Management (`/subscriptions`, `/subscriptions/[id]`)**: Assign customers to plans, calculate month-end & leap-year safe billing dates, upgrade/downgrade plans, pause/resume/cancel, simulate renewals, and track full history.
- **Invoice Management & PDF (`/invoices`, `/invoices/[id]`)**: Multi-line-item builder, server-side integer-paise subtotal/discount/tax calculations, sequential `INV-00001` numbering, overdue sync, and server-rendered PDF preview/download (`/api/invoices/[id]/pdf`).
- **Payment Management (`/payments`)**: Manual & simulated `succeeded` / `failed` / `pending` payments, partial payments, idempotency keys, and atomic/transactional invoice balance updates.

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and set your MongoDB Atlas connection string:
   ```env
   MONGODB_URI=mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/billingflow
   ```

3. **Seed demo data (optional)**
   ```bash
   npx tsx --env-file=.env.local scripts/seed.ts
   ```

4. **Run development server**
   ```bash
   npm run dev
   ```

## Scripts

- `npm run typecheck` — Next.js typegen + TypeScript strict check (`tsc --noEmit`)
- `npm run lint` — ESLint
- `npm test` — Vitest unit & integration tests (uses `mongodb-memory-server`)
- `npm run test:e2e` — Playwright end-to-end tests
- `npm run build` — Production build

## Deployment (Vercel + MongoDB Atlas)

1. Push the repository to GitHub.
2. Import the project in Vercel and set `MONGODB_URI` in Environment Variables.
3. Deploy — Next.js App Router API routes and Server Components will connect to MongoDB Atlas automatically.
