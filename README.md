# ZENTRA AI

**ZENTRA AI** is a responsive, voice-first AI business management web application built for small Indian shopkeepers and local merchants. Designed with a mobile-first layout (`terracotta_ink_merchant` design system), it helps shop owners log sales, track inventory, manage customer credit (*Khata*), monitor expenses, and analyze profitability using natural voice or text commands in **Telugu, Hindi, English, and code-mixed speech (Tenglish / Hinglish)**.

---

## Key Features

- **Multilingual Voice AI Assistant (`/api/assistant`, `/api/transactions/confirm`, `/api/transactions/cancel`)**
  - Captures speech via the browser Web Speech API (`en-IN`, `hi-IN`, `te-IN` with automatic fallback) or manual text input.
  - Uses Google Gemini JSON extraction (with a built-in rule-based multilingual NLU fallback when `GEMINI_API_KEY` is not set) to detect intent, extract entities (`product_name`, `quantity`, `unit`, `amount`, `customer_name`, `payment_mode`), and prompt for missing slots.
  - Speaks confirmations, follow-up questions, and daily recaps in the detected language using browser Text-to-Speech (`src/lib/tts.ts`).
  - Supports inline product creation when a spoken item is not yet in inventory, duplicate-submission guards, and 1-tap Undo / Edit on recent transactions.

- **Sales & Profit Dashboard**
  - Displays live **Total Sales**, **Expenses**, **Net Profit**, and **Recent Activity / Voice Notes** scoped to the active shop.
  - Includes a spoken daily business summary action.

- **Inventory Management (`/api/products`)**
  - Track SKUs, categories, units, cost price, selling price, stock quantities, and low-stock thresholds with automatic stock deduction on confirmed sales.

- **Khata Credit Book (`/api/credits`, `/api/customers`)**
  - Manage customer-wise credit given (*Udhar*), repayments received, due dates, and net pending dues.

- **Expense Tracker (`/api/expenses`)**
  - Record and categorize operating expenses (`INVENTORY_RESTOCK`, `RENT`, `UTILITIES`, `SALARY`, `PACKAGING`, `TRANSPORT`, `OTHER`) with payment modes.

- **Live Business Analytics (`/api/analytics/*`)**
  - Dedicated sub-views for **Sales Report**, **Profitability**, **Stock Trends**, and **Customer Insights** powered by live database aggregations.

- **Customizable Business Reports & Export (`/api/reports/preview`, `/api/reports/export`)**
  - Filter reports by **Daily**, **Weekly**, **Monthly**, or **Yearly** timeframes with live record count previews.
  - Select individual modules (Shop & Owner Details, Executive Summary, Sales Report, Inventory & Stock Status, Credit Book, Expense Tracker) and export as printable **PDF/HTML**, **Excel-compatible**, or **CSV** files.

- **Multi-Shop Authentication & Settings (`/login`, `/signup`, `/shops`, `/api/auth/*`, `/api/shops/*`)**
  - User registration, login, demo account seeding (`/api/auth/demo`, `/api/seed`), and multi-shop switching where all business records remain isolated by `shopId`.
  - Left navigation drawer with dynamic merchant/shop profile, analytics shortcuts, **Manage Shops**, **Settings**, **Reset Sample Data**, and **Logout**.

- **Offline Queue & Sync (`src/lib/offline-queue.ts`, `src/hooks/useOnlineStatus.ts`, `OfflineBar`)**
  - Detects offline network state, queues pending entries locally per shop, and syncs automatically once connectivity returns.

---

## Tech Stack

- **Framework:** [Next.js 15](https://nextjs.org/) (`15.5.7`, App Router) & [React 19](https://react.dev/)
- **Language:** TypeScript (`5.8.3`)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`), Space Grotesk & Hanken Grotesk fonts, Material Symbols Outlined & `lucide-react`
- **ORM & Database:** Prisma (`6.19.0`) with **PostgreSQL** (e.g., Neon / Supabase)
- **AI / NLU:** Google Gemini API (`GEMINI_API_KEY`, optional) + local multilingual parser fallback

---

## Project Structure

```text
ZENTRA AI/
├── prisma/
│   ├── schema.prisma          # PostgreSQL Prisma schema (User, Shop, Product, Customer, Sale, CreditLedger, Expense, VoiceTransactionLog)
│   └── seed.ts                # CLI seed script (npm run db:seed)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analytics/     # customer-insights, profitability, sales-report, stock-trends
│   │   │   ├── assistant/     # Multilingual voice/text intent & slot extraction endpoint
│   │   │   ├── auth/          # demo, login, logout, me, signup
│   │   │   ├── credits/       # Khata credit ledger CRUD
│   │   │   ├── customers/     # Customer list & creation
│   │   │   ├── dashboard/     # Active shop dashboard summary
│   │   │   ├── expenses/      # Expense CRUD
│   │   │   ├── products/      # Inventory SKU CRUD
│   │   │   ├── reports/       # preview & export (PDF/HTML, CSV, Excel)
│   │   │   ├── sales/         # Sales CRUD
│   │   │   ├── seed/          # Sample data reset endpoint
│   │   │   ├── shops/         # Multi-shop CRUD & active shop switching
│   │   │   ├── transactions/  # Atomic confirm & cancel endpoints
│   │   │   └── voice-logs/    # Voice log history, undo, & corrections
│   │   ├── login/             # Login page
│   │   ├── signup/            # 2-step Sign-up & first shop creation page
│   │   ├── shops/             # Manage Shops page
│   │   ├── globals.css        # Global styles & Tailwind imports
│   │   ├── layout.tsx         # Root layout & Google Fonts
│   │   └── page.tsx           # Main authenticated dashboard entry
│   ├── components/            # ZentraApp, NavigationDrawer, DashboardView, InventoryView, CreditBookView, ExpenseTrackerView, AnalyticsView, VoiceAssistantModal, ReportExportModal, ShopsManagerView, OfflineBar
│   ├── hooks/                 # useOnlineStatus.ts
│   ├── lib/                   # assistant-engine.ts, auth.ts, dashboard-service.ts, format.ts, offline-queue.ts, prisma.ts, report-utils.ts, seed-data.ts, tts.ts, voice-engine.ts
│   └── types/                 # Shared TypeScript interfaces (zentra.ts)
├── .env.example               # Environment variable template
├── .gitignore                 # Excludes .env*, node_modules, .next, local *.db files
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## Local Setup & Installation

1. **Clone the repository**
   ```bash
   git clone <your-repository-url>
   cd "ZENTRA AI"
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your PostgreSQL connection string (for example, from Neon or Supabase) and optional Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Example `.env` structure:
   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?sslmode=require"
   GEMINI_API_KEY=""
   NODE_ENV="development"
   ```

4. **Sync the Prisma schema & seed sample data**
   ```bash
   npx prisma db push
   npm run db:seed
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Deployment Notes (Vercel)

ZENTRA AI is configured for serverless deployment on **Vercel** with a cloud PostgreSQL database (such as **Neon** or **Supabase**):

1. Push your repository to GitHub/GitLab (`.gitignore` already excludes `.env`, `.env*.local`, and local `*.db` files).
2. Import the project in **Vercel**. The `package.json` build script automatically runs `prisma generate && next build`.
3. In **Project Settings → Environment Variables**, configure:
   - `DATABASE_URL` *(required)*: Your pooled cloud PostgreSQL connection string (with `?sslmode=require`).
   - `GEMINI_API_KEY` *(optional)*: Google Gemini API key for LLM-based multilingual intent parsing; if omitted, the app uses its built-in rule-based multilingual parser.
   - `NODE_ENV`: `production`
4. Ensure your cloud PostgreSQL schema is initialized before serving traffic by running `npx prisma db push` (and optionally `npm run db:seed` for demo data) against your production database.
