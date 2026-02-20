# TuniFia

TuniFia is a Next.js fintech platform for personal finance management with AI-assisted workflows. It combines everyday money tracking with bill and check management, investment views, and explainable loan readiness insights.

## What This App Does

- Tracks accounts, transactions, and categories with recurring activity support
- Manages bills and check flows with AI-assisted scan and confirmation steps
- Provides investment dashboards and market data views
- Generates qualitative loan readiness explanations using retrieval-augmented insights

## Core Modules

### Accounts and Transactions

- Multi-account support with default account handling
- Transaction creation and update flows
- Category analytics and reporting

### Bills

- Create, track, and pay bills
- AI-assisted bill scan with review and confirmation step
- Reminders and background tasks via Inngest

### Checks

- Issued and received check tracking
- Status workflow (pending, cleared, bounced)
- Risk monitoring for insufficient funds
- AI-assisted scan with confidence and review

### Loan Readiness (RAG)

- Embeddings generated from historical loan cases
- Vector search with Qdrant
- LLM-generated qualitative explanations (no numeric scoring)

### Investments

- Market data and analytics views
- Watchlist and dashboard pages

## Tech Stack

- Next.js App Router, React, Tailwind
- Clerk for authentication
- Supabase Postgres + Prisma
- Qdrant for vector search
- OpenRouter for LLM explanations
- Sentence Transformers for embeddings
- Inngest for background jobs
- Resend for email

## Project Structure

Key folders and what they contain:

- `app/` - Next.js routes, layouts, and pages
- `actions/` - server actions for data operations
- `components/` - shared UI components and domain widgets
- `lib/` - data access, AI helpers, and integrations
- `prisma/` - Prisma schema and migrations
- `scripts/` - data seeding and utilities
- `data/` - datasets for loan readiness seeding

## Getting Started

### Prerequisites

- Node.js and npm installed
- Access credentials for the services in the environment variables section

### Install Dependencies

```bash
npm install
```

### Run the Dev Server

```bash
npm run dev
```

The app will be available at `http://localhost:3000` by default.

## Environment Variables

Create a `.env` file at the project root.

### Authentication

```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=
NEXT_PUBLIC_CLERK_SIGN_UP_URL=
```

### Database

```
DATABASE_URL=
DIRECT_URL=
```

### AI and Email

```
OPENROUTER_API_KEY=
RESEND_API_KEY=
RESEND_FROM=
```

### Vector Store

```
QDRANT_URL=
QDRANT_API_KEY=
QDRANT_COLLECTION=loan_embeddings
```

### Storage (Check Scans)

```
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_CHECKS_BUCKET=check-scans
```

## Database and Migrations

- Prisma schema: `prisma/schema.prisma`
- Migrations are stored under `prisma/migrations/`
- Make sure your `DATABASE_URL` and `DIRECT_URL` are configured before running migrations

## Loan Readiness Data Seeding

### Step 1: Add the Dataset

```
data/loan_approval_dataset.csv
```

### Step 2: Build Profiles

```bash
node scripts/loans/build-loan-profiles.mjs
```

### Step 3: Seed Embeddings in Qdrant

```bash
node scripts/loans/seed-loan-embeddings.mjs
```

## Scripts

- `npm run dev` - start dev server
- `npm run build` - production build
- `npm run start` - start production server
- `npm run inngest` - run Inngest dev server

## Troubleshooting

- If the app loads but AI features fail, verify `OPENROUTER_API_KEY` and Qdrant settings.
- If email reminders do not send, verify `RESEND_API_KEY` and `RESEND_FROM`.
- If loan readiness results are empty, confirm the dataset was seeded and Qdrant is reachable.

## Notes

- Loan readiness is qualitative and does not use credit scores.
- AI scan flows always require user review and confirmation.
- Uploaded scan files are temporary and cleaned after processing.

## Disclaimer

Loan readiness results are informational and do not guarantee approval.
