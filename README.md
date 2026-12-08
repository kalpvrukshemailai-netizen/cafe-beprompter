# Roast & Ritual Cafe — QR Digital Menu, Ordering & Billing System

**Powered by BePrompter Services** • Built as a customer-facing QR dining experience integrated with **Petpooja Desktop POS**.

## Key Features
- **Unique Table QR Ordering (`/t/T01` – `/t/T14`)**: 14 pre-seeded tables across zones, with printable QR poster cards in `/dashboard`.
- **Custom-Branded Digital Menu**: Search, Veg Only & Bestseller filters, prep times, milk/bread/add-on customizations, and kitchen notes.
- **Real-Time Waiter Calling**: Guests request Waiter, Water Refill, Cutlery, or Bill Assistance; staff receive instant live SSE alerts on `/dashboard`.
- **Live Kitchen & Order Tracking**: 4-stage live progress tracker (`Received → Preparing → Ready → Served`) synced via Server-Sent Events (`/api/events`).
- **Billing, Split Bill & Dual Payments**: Itemized CGST + SGST + Service Charge bill, equal split-bill calculator, dynamic NPCI **UPI QR & deep link**, and **Cash at Counter** settlement.
- **Differentiators Over Standard Scan & Order**: Built-in Loyalty Points (earn & redeem by 10-digit phone), Guest Star Ratings & Feedback, Customer CRM, and Peak-Hour Sales Analytics.
- **Modular Petpooja POS Bridge (`src/lib/petpooja.ts`)**:
  - `sandbox` mode (default): Formats official Petpooja `SaveOrder` payloads, generates simulated `PP-ORD-*` / `KOT-*` confirmations, and lets you test inbound Petpooja Desktop POS webhook callbacks from `/dashboard`.
  - `official_api` mode: Set `PETPOOJA_MODE=official_api` and add your Petpooja partner keys (`PETPOOJA_APP_KEY`, `PETPOOJA_APP_SECRET`, `PETPOOJA_ACCESS_TOKEN`, `PETPOOJA_RESTAURANT_ID`) in `.env` (contact `jatan.vala@petpooja.com` for partner credentials).

## Running Locally

```bash
cp .env.example .env
npm install
npm run dev
```

- **Table Launcher & Pilot Hub**: http://localhost:3000
- **Customer QR Menu (e.g. Table 03)**: http://localhost:3000/t/T03
- **Staff & Admin Dashboard**: http://localhost:3000/dashboard
