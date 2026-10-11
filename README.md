# Fixora

Fixora is "Fresha for home repairs": homeowners book vetted plumbers and electricians, and tradespeople run quotes, bookings, invoices and payments in one place.

This repository holds the customer website. It is a clickable prototype: pros, prices and reviews are sample data in `src/lib/data.ts`, jobs are saved in the browser's localStorage, and payments are simulated. No backend yet.

## What's in it

| Page | Path |
| --- | --- |
| Home: search, emergency call-out, trades, fixed-price jobs, trust | `/` |
| Job request: trade, problem and photos, urgency, address, review | `/request` |
| Your job: quotes arrive, accept and pay the call-out fee, booking status | `/jobs/[id]` |
| Find a pro: filter by trade, suburb, emergency; sort | `/pros` |
| Pro profile: badges, fixed prices, areas, reviews, request a quote | `/pros/[slug]` |
| For tradespeople: features, verification, pricing, waitlist | `/for-pros` |

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Settings

The launch city and currency are placeholders in `src/lib/config.ts` (Cape Town, rand). Change them there and the site follows; suburbs and sample pros are in `src/lib/data.ts`.

## Stack

Next.js 16 (App Router), TypeScript, Tailwind CSS 4, lucide-react icons. Planned next: Supabase (Postgres, auth, storage) for jobs and pros, and Stripe Connect for payments and payouts.
