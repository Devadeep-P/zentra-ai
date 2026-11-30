# 🏪 Zentra AI — Voice-First AI Business OS for Bharat's Merchants

> **Submission for Hackathon**  
> *Empowering 60M+ Indian MSMEs & Kirana Store Owners with Multilingual Voice AI, Real-time Khata Ledger, Offline Sync, and Business Intelligence.*

[![Next.js 15](https://img.shields.io/badge/Next.js-15.5.7-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.0-61dafb?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8.3-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Prisma ORM](https://img.shields.io/badge/Prisma-6.19.0-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-336791?style=for-the-badge&logo=postgresql)](https://www.postgresql.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS_v4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)
[![Gemini AI](https://img.shields.io/badge/AI-Google_Gemini_NLU-orange?style=for-the-badge&logo=google)](https://deepmind.google/technologies/gemini/)
[![Docker](https://img.shields.io/badge/Docker-Compose_Ready-2496ED?style=for-the-badge&logo=docker)](https://www.docker.com/)

---

## 📌 Executive Summary

Traditional retail in India is driven by fast-paced micro-merchants—Kirana stores, provisional shops, and street vendors. These store owners face three major friction points every day:
1. **Manual Data Entry Bottleneck:** Complex accounting software requires tedious typing and SKU searches, disrupting counter service during peak customer rushes.
2. **Language & Literacy Barriers:** Existing ERP/POS tools are tailored for English-speaking corporate retailers, failing to support vernacular tongues or code-mixed dialects like Hinglish and Tenglish.
3. **Credit Management Friction (*Khata*):** Tracking customer credit (*Udhar*) and repayments manually in physical paper diaries leads to delayed cash cycles, calculation errors, and missed collections.

**Zentra AI** is built from the ground up as a **voice-first, multilingual AI business operating system**. By leveraging real-time speech recognition, LLM-powered entity/intent extraction (Google Gemini + deterministic fallback), offline-first synchronization, and automated Khata bookkeeping, Zentra AI enables shopkeepers to manage their entire enterprise hands-free in seconds—just by speaking naturally.

---

## 🎯 Key Innovation & Differentiators

| Feature | Legacy POS / Bookkeeping Apps | Zentra AI |
| :--- | :--- | :--- |
| **Input Interface** | Form-filling, manual barcode scans, keyboard-heavy | **Voice-first NLU**, 1-tap microphone, hands-free counter logging |
| **Language Support** | Standard English / Hindi text only | **Telugu, Hindi, English, and Code-Mixed** (Tenglish & Hinglish) |
| **AI Reliability** | Fragile API dependency or none | **Dual-Engine NLU**: Gemini JSON extraction with instant local regex/pattern fallback |
| **Connectivity** | Requires persistent high-speed internet | **Offline-First Queue**: Local queue + auto-sync when network recovers |
| **Credit Book (Khata)** | Standalone app or disjointed ledger | **Deeply Integrated**: Spoken sales automatically update customer Khata & stock |
| **Multi-Tenancy** | Single shop tied per account or paid tier | **Seamless Multi-Shop Architecture** with strict database isolation |
| **Deployment** | Complex manual server setup | **1-Command Docker Compose** (`docker compose up --build`) or **Vercel** serverless |
| **Design Language** | Generic enterprise UI | **Terracotta Ink Merchant** design system engineered for low-contrast mobile screens |

---

## 🚀 Core Features

### 🎙️ 1. Multilingual Voice Assistant & NLU
- **Speech Capture:** Driven by the browser Web Speech API (`en-IN`, `hi-IN`, `te-IN`) with continuous fallback and manual text input.
- **Dual-Engine Entity & Intent Extraction:**
  - **Gemini LLM (`/api/assistant`):** Analyzes conversational speech to extract structured payloads: `intent`, `product_name`, `quantity`, `unit`, `amount`, `customer_name`, and `payment_mode` (`CASH`, `UPI`, `CREDIT`).
  - **Local Deterministic Fallback (`src/lib/voice-engine.ts`):** Runs offline or when `GEMINI_API_KEY` is not provided, ensuring 100% operational uptime at zero cost.
- **Context-Aware Dialogue:** Prompts for missing slots (e.g., asking *"Which customer should this credit be added to?"* or *"What was the payment mode?"*).
- **Interactive Voice Feedback (`src/lib/tts.ts`):** Emits audible confirmations and daily recaps in the speaker's detected language using browser SpeechSynthesis.
- **Safety & Undo Guardrails:** Duplicate-submission guards and 1-tap undo/reversal (`/api/transactions/cancel`, `/api/voice-logs`) of recent transactions directly from the voice audit feed.

### 📊 2. Real-Time Sales & Profit Dashboard
- Live computation of **Total Sales**, **Operating Expenses**, **Net Profit**, and **Recent Activity / Voice Notes** (`/api/dashboard`).
- Scoped dynamically to the authenticated merchant's active store.
- **Spoken Daily Recap:** One-tap audio briefing summarizing daily revenue, expenses, and pending collections.

### 📦 3. Smart Inventory Management (`/api/products`)
- SKU tracking, category segmentation, unit measures (`kg`, `L`, `pcs`, `packets`), cost vs. selling price, and stock levels.
- **Low-Stock Alerting:** Highlights items dipping below configured `lowStockThreshold` values.
- **Spoken Auto-Creation:** If an unknown item is sold via voice, Zentra AI supports inline SKU registration on the fly.

### 📒 4. Digital Khata (Customer Credit Book)
- Track customer-wise *Udhar* (credit extended) and repayments received (`/api/credits`, `/api/customers`).
- Real-time balances, due dates, customer contact records, and settled/unsettled filter views.
- Eliminates disputes with itemized audit logs tied to voice transactions.

### 💸 5. Expense Tracking & Categorization (`/api/expenses`)
- Monitor daily operational overheads: `INVENTORY_RESTOCK`, `RENT`, `UTILITIES`, `SALARY`, `PACKAGING`, `TRANSPORT`, and `OTHER`.
- Tracks outgoing payment channels (`CASH`, `UPI`, `BANK_TRANSFER`).

### 📈 6. Advanced Analytics & Exportable Reports
- **Dynamic Analytics Views (`/api/analytics/*`):** Sub-dashboards for *Sales Report*, *Profitability*, *Stock Trends*, and *Customer Insights*.
- **Report Generation (`/api/reports/preview`, `/api/reports/export`):** Filter by **Daily**, **Weekly**, **Monthly**, or **Yearly** timeframes with live record previews; select individual modules (Shop & Owner Details, Executive Summary, Sales Report, Inventory & Stock Status, Credit Book, Expense Tracker) and export as printable **PDF / HTML**, **Excel-compatible**, or **CSV** files.

### 🏢 7. Multi-Shop Isolation & Settings
- Switch between multiple shop locations (e.g., "Branch 1 - Market Road", "Branch 2 - Station Bazar") without logging out (`/shops`, `/api/shops`).
- Complete data isolation enforced at the Prisma ORM layer using scoped `shopId` foreign keys.
- Mobile-first left navigation drawer with **Analytics**, **Manage Shops**, **Settings**, **Reset Sample Data**, and **Logout**.

### 📴 8. Offline Resilience
- Automated network detection via `useOnlineStatus` (`src/hooks/useOnlineStatus.ts`).
- Background queue (`src/lib/offline-queue.ts`, `OfflineBar`) preserves pending entries locally per shop during connectivity drops and syncs automatically upon reconnection.

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Layer (Mobile-First Web App)"]
        UI["Terracotta Ink Merchant UI\n(Next.js 15 + React 19 + Tailwind v4)"]
        SpeechIn["Web Speech API\n(te-IN / hi-IN / en-IN)"]
        TTSOut["SpeechSynthesis TTS\n(Multilingual Audio Feedback)"]
        OfflineQ["Offline Storage & Sync Queue"]
    end

    subgraph API ["Next.js App Router API Routes"]
        AssistantAPI["/api/assistant\n(Voice Processing & Intent Classifier)"]
        TxnAPI["/api/transactions\n(Confirm / Cancel / Undo)"]
        EntityAPIs["/api/(sales|products|credits|expenses)"]
        AnalyticsAPI["/api/analytics & /api/reports"]
        AuthAPI["/api/auth & /api/shops"]
    end

    subgraph AI ["AI & NLP Processing"]
        Gemini["Google Gemini API\n(Structured JSON Intent Extractor)"]
        LocalNLP["Deterministic Multilingual Parser\n(Offline Regex / Rule-Based)"]
    end

    subgraph DB ["Data Persistence"]
        Prisma["Prisma ORM 6"]
        Postgres[("PostgreSQL\n(Docker / Neon / Supabase)")]
    end

    SpeechIn --> UI
    UI <--> OfflineQ
    UI --> AssistantAPI
    UI --> TxnAPI
    UI --> EntityAPIs
    UI --> AnalyticsAPI
    UI --> AuthAPI

    AssistantAPI --> Gemini
    AssistantAPI -. Fallback .-> LocalNLP
    AssistantAPI --> TTSOut

    TxnAPI --> Prisma
    EntityAPIs --> Prisma
    AnalyticsAPI --> Prisma
    AuthAPI --> Prisma
    Prisma --> Postgres
```

---

## 💻 Tech Stack & Tools

- **Frontend & App Framework:** [Next.js 15.5.7](https://nextjs.org/) (App Router, `standalone` output), [React 19](https://react.dev/)
- **Programming Language:** [TypeScript 5.8](https://www.typescriptlang.org/)
- **Styling & UI:** [Tailwind CSS v4](https://tailwindcss.com/), Space Grotesk & Hanken Grotesk typography, Lucide Icons (`lucide-react`) & Material Symbols Outlined
- **Database & ORM:** [Prisma 6.19.0](https://www.prisma.io/) with **PostgreSQL** (`postgres:16-alpine` in Docker or Neon / Supabase in cloud)
- **AI & Multilingual Understanding:** Google Gemini Generative Language API + Custom Multilingual Natural Language Parsing Engine
- **Voice Capabilities:** Native Browser Web Speech Recognition & SpeechSynthesis APIs
- **Client State & Sync:** React Hooks + LocalStorage Persistent Queue
- **Containerization:** Multi-stage **Docker** (`node:22-alpine`) + **Docker Compose** (`web` + `db` services)

---

## 📂 Project Structure

```text
zentra-ai/
├── prisma/
│   ├── schema.prisma              # PostgreSQL schema (User, Shop, Product, Customer, Sale, CreditLedger, Expense, VoiceTransactionLog)
│   └── seed.ts                    # Database seeding script (npm run db:seed)
├── public/                        # Static public assets directory
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analytics/         # Analytical endpoints (profitability, sales-report, stock-trends, customer-insights)
│   │   │   ├── assistant/         # Voice command parsing & slot filling
│   │   │   ├── auth/              # Authentication (login, signup, logout, demo, me)
│   │   │   ├── credits/           # Khata credit book endpoints
│   │   │   ├── customers/         # Customer database endpoints
│   │   │   ├── dashboard/         # Aggregated active shop overview data
│   │   │   ├── expenses/          # Expense categorization endpoints
│   │   │   ├── products/          # Inventory & SKU tracking endpoints
│   │   │   ├── reports/           # Financial preview & export endpoints (PDF/CSV/Excel)
│   │   │   ├── sales/             # Sales record endpoints
│   │   │   ├── seed/              # In-app demo sample data reset endpoint
│   │   │   ├── shops/             # Multi-store tenancy & active shop switching
│   │   │   ├── transactions/      # Atomic transaction confirmation & cancellation
│   │   │   └── voice-logs/        # Audit trail of voice queries, undo, & corrections
│   │   ├── login/                 # Merchant login portal
│   │   ├── signup/                # Two-step onboarding & initial shop setup
│   │   ├── shops/                 # Shop manager screen
│   │   ├── globals.css            # Custom CSS properties & Tailwind directives
│   │   ├── layout.tsx             # Root layout with localized fonts & metadata
│   │   └── page.tsx               # Main authenticated dashboard controller
│   ├── components/
│   │   ├── AnalyticsView.tsx      # Multi-metric visual reporting component
│   │   ├── CreditBookView.tsx     # Customer Udhar & repayment manager
│   │   ├── DashboardView.tsx      # Main summary screen with quick cards
│   │   ├── ExpenseTrackerView.tsx # Categorized expense tracking UI
│   │   ├── InventoryView.tsx      # Catalog, pricing, and stock monitoring
│   │   ├── NavigationDrawer.tsx   # Mobile-first slide-out navigation menu
│   │   ├── OfflineBar.tsx         # Network status banner & pending sync indicator
│   │   ├── ReportExportModal.tsx  # Modular PDF / CSV / Excel export generator
│   │   ├── ShopsManagerView.tsx   # Multi-outlet management interface
│   │   ├── VoiceAssistantModal.tsx# Speech visualizer, intent confirmation, & slot-filler
│   │   └── ZentraApp.tsx          # Root client-side state orchestrator
│   ├── hooks/
│   │   └── useOnlineStatus.ts     # Window connectivity listener hook
│   ├── lib/
│   │   ├── assistant-engine.ts    # AI prompt engineering & schema validation
│   │   ├── auth.ts                # Session management & credential hashing
│   │   ├── dashboard-service.ts   # Database aggregation logic for dashboard metrics
│   │   ├── format.ts              # Currency (₹ INR), date, and measurement unit formatters
│   │   ├── offline-queue.ts       # Client-side LocalStorage sync worker
│   │   ├── prisma.ts              # Shared Prisma Client singleton
│   │   ├── report-utils.ts        # PDF/HTML and CSV export compilation utilities
│   │   ├── seed-data.ts           # Realistic Indian retail seed dataset
│   │   ├── tts.ts                 # Multilingual Text-To-Speech audio player
│   │   └── voice-engine.ts        # Rule-based multilingual NLU engine fallback
│   └── types/
│       └── zentra.ts              # Universal TypeScript data contracts & enums
├── .dockerignore                  # Excludes secrets, node_modules, & build artifacts from Docker context
├── .env.example                   # Environment variable template
├── .gitignore                     # Excludes .env*, node_modules, .next, and local *.db files
├── Dockerfile                     # Multi-stage Docker build (deps → builder → runner)
├── docker-compose.yml             # Orchestrates 'web' (Next.js) + 'db' (PostgreSQL 16) services
├── next.config.ts                 # Next.js config with output: "standalone"
├── package.json                   # Dependencies and build scripts
└── tsconfig.json                  # TypeScript compiler settings
```

---

## 🐳 Running with Docker Compose (Recommended — Zero Cloud Setup)

Zentra AI ships with a complete multi-stage **Docker** and **Docker Compose** setup that runs the Next.js production server and a local **PostgreSQL 16** database with a single command—no external cloud database required.

### Prerequisites
- **[Docker Desktop](https://www.docker.com/products/docker-desktop/)** installed and running

### 1. Configure Environment Variables
```bash
cp .env.example .env
```
Open `.env` and optionally add your `GEMINI_API_KEY` (the voice assistant still works offline/without a key using its built-in multilingual parser):
```env
GEMINI_API_KEY="your-gemini-api-key-here"
```
> **Note:** You do **not** need to edit `DATABASE_URL` for Docker. `docker-compose.yml` automatically injects `postgresql://zentra:zentra_pass@db:5432/zentra_db?schema=public` for the `web` container, overriding `.env`.

### 2. Build & Start All Services
```bash
docker compose up --build
```
What happens automatically:
1. **`db` service (`postgres:16-alpine`):** Starts PostgreSQL with a persistent named volume (`postgres_data`) and runs a `pg_isready` healthcheck.
2. **`web` service (`Dockerfile`):**
   - **Stage 1 (`deps`):** Installs Node dependencies on `node:22-alpine` with `openssl` and `libc6-compat`.
   - **Stage 2 (`builder`):** Generates the Prisma Client and compiles Next.js (`output: "standalone"`).
   - **Stage 3 (`runner`):** Runs as a non-root `nextjs` user, automatically executes `prisma db push --skip-generate` to sync database tables once `db` is healthy, and starts `node server.js` on port `3000`.
3. Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 3. Seed Sample Retail Data (Optional)
In a separate terminal while the containers are running:
```bash
docker compose exec web npx prisma db seed
```

### Common Docker Commands

| Action | Command |
| :--- | :--- |
| Start (foreground) | `docker compose up --build` |
| Start (background / detached) | `docker compose up --build -d` |
| View live app logs | `docker compose logs -f web` |
| Stop all containers | `docker compose down` |
| Stop & wipe PostgreSQL volume | `docker compose down -v` |
| Rebuild only the web image | `docker compose build web` |

---

## ⚡ Getting Started (Local Development without Docker)

### Prerequisites
- **Node.js:** v18.18.0 or newer (v22 recommended)
- **Package Manager:** `npm`
- **Database:** A running PostgreSQL instance (or free serverless database via [Neon.tech](https://neon.tech) / [Supabase](https://supabase.com))

### 1. Clone & Install
```bash
git clone https://github.com/your-username/zentra-ai.git
cd zentra-ai
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the root directory:
```bash
cp .env.example .env
```
Populate the configuration values:
```env
# PostgreSQL connection string
DATABASE_URL="postgresql://username:password@ep-sample-pooler.region.aws.neon.tech/zentradb?sslmode=require"

# Optional: Google Gemini API Key (for LLM intent extraction)
# If omitted or empty, Zentra AI automatically runs its built-in rule-based NLU engine!
GEMINI_API_KEY="your-gemini-api-key-here"

# Environment
NODE_ENV="development"
```

### 3. Initialize Database & Seed Sample Data
Sync the Prisma schema to your PostgreSQL database and load realistic retail test data (Kirana products, sample Khata entries, and sales):
```bash
npx prisma db push
npm run db:seed
```

### 4. Run Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

> **💡 Quick Hackathon Demo Access:**  
> Use the **"Explore Demo Store"** button on the login screen to jump directly into a fully populated Kirana store dashboard without entering credentials.

---

## 🎙️ Sample Voice Commands for Demo

You can test Zentra AI using either speech or the manual prompt input across multiple Indian languages:

| Language / Dialect | Spoken Command | Detected Action |
| :--- | :--- | :--- |
| **English** | *"Sold 2 bags of basmati rice for 300 rupees by UPI"* | Records sale, logs ₹300 UPI revenue, decrements 2 units of Rice from stock. |
| **Telugu** | *"రమేష్ గారికి 500 రూపాయలు ఉధార్ ఇచ్చాను"* | Adds ₹500 credit (*Udhar*) under customer Ramesh in Khata. |
| **Hindi** | *"Dukan ka bijli bill 1200 rupaye cash me bhara"* | Logs ₹1,200 utility expense under `UTILITIES` with payment mode `CASH`. |
| **Tenglish** | *"Suresh 200 rupees phonepe dwara return chesadu"* | Records ₹200 repayment from Suresh, reducing outstanding balance. |
| **Hinglish** | *"Sugar 5 packets stock me add karo 40 rupaye price pe"* | Updates or registers Sugar SKU with updated quantity and cost price. |

---

## 🗄️ Database Schema Design

The Prisma schema (`prisma/schema.prisma`) is structured specifically around retail merchant workflows:
- **`User`**: Account authentication, primary contact, UI language preference (`en`, `hi`, `te`), and `activeShopId`.
- **`Shop`**: Retail entity container enabling multi-shop management per owner (supports archiving).
- **`Product`**: Inventory catalog with SKU, category, unit, cost vs. selling price, supplier, and stock warning levels.
- **`Customer`**: Merchant's buyer list, supporting phone numbers, address, and notes.
- **`Sale`**: Itemized transaction records with invoice numbers, quantity, unit price, cost, gross profit, and payment methods.
- **`CreditLedger`**: Khata tracking credit given vs payments collected, due dates, and settlement status.
- **`Expense`**: Operating expenditures categorized by overhead type (`INVENTORY_RESTOCK`, `RENT`, `UTILITIES`, `SALARY`, etc.).
- **`VoiceTransactionLog`**: Comprehensive audit log recording speech transcripts, detected language, parsed JSON payloads, execution badges, linked entities, and undo payloads.

---

## 🚢 Deployment (Vercel + Cloud PostgreSQL)

Zentra AI is fully compatible with **Vercel** (`output: "standalone"` in `next.config.ts` does not affect Vercel deployments):

1. Push your repository to **GitHub** (`.gitignore` excludes `.env`, `.env*.local`, and local `*.db` files).
2. Connect your repository on **[Vercel](https://vercel.com/)**.
3. In **Project Settings → Environment Variables**, add:
   - `DATABASE_URL` *(required)*: Your cloud PostgreSQL pooled connection URL (`?sslmode=require`).
   - `GEMINI_API_KEY` *(optional)*: Your Gemini API key.
   - `NODE_ENV`: `production`.
4. Deploy! The `package.json` build script automatically runs `prisma generate && next build`.
5. Initialize your production schema (and optionally seed demo data):
   ```bash
   npx prisma db push
   npm run db:seed
   ```

---

## 🏆 Hackathon Evaluation Criteria Alignment

- **Innovation & Originality:** Solves high-friction retail data entry via voice-first interaction tuned for Indian regional languages and colloquial speech patterns.
- **Technical Execution:** Seamlessly combines modern Next.js 15 App Router, React 19, Prisma ORM, Dual-Engine AI (LLM + Regex Fallback), resilient offline queues, and containerized Docker Compose deployment.
- **User Experience & Accessibility:** Purpose-built **Terracotta Ink Merchant** UI designed with high readability, large tactile touch targets, voice synthesis feedback, and mobile ergonomics.
- **Social & Economic Impact:** Digitizes unorganized retail and rural small businesses, granting merchants real-time financial literacy and automated credit bookkeeping.

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for more information.

---

<div align="center">
  <sub>Built with ❤️ for Indian Local Merchants and Hackathon 2026.</sub>
</div>
