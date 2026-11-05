@AGENTS.md

# LekkerFix

LekkerFix connects people with local service businesses for anything a home needs: plumbers, electricians, cleaners, domestic workers, gardeners, pool, security, movers and more. Customers search, compare businesses by price, photos and reviews, and request a job from the one they choose. Businesses are approved by the LekkerFix team, list their own services and prices, and accept or turn down requests.

Design for both audiences:
- **Customers**, including older people and people who aren't confident with technology.
- **Service businesses**, which are busy and mostly work from a phone.

Planned launch areas: **Windhoek (Namibia)** and **the Western Cape (South Africa)**, not every Western Cape town at once. The code today is set up for Cape Town only (see "Markets" below), so never treat Cape Town as the only supported location.

The repo is `RikusJ/fixora` (the product's first name); the product is written "LekkerFix". `README.md` and `mobile/README.md` hold the product flow, setup and code maps: read the relevant one before working on an area.

## Architecture

- **Website** (repo root): Next.js 16 App Router with Cache Components, React 19, TypeScript, Tailwind CSS 4, lucide-react, Supabase (Postgres and Auth) via `@supabase/ssr`, PayFast for business subscriptions (`src/lib/server/billing/`, `docs/subscriptions.md`). Pages in `src/app/`, server-only data code in `src/lib/server/`, the JSON API for the app in `src/app/api/v1/` (contract: `src/lib/api/contract.ts`), database changes as numbered SQL files in `supabase/migrations/` (the owner runs them by hand in the Supabase SQL Editor, so say so when a change adds one).
- **App** (`mobile/`): Expo SDK 58, React Native 0.88, Expo Router, TypeScript, lucide-react-native. It has no database of its own: it calls the website's `/api/v1` and signs in with the same Supabase project. Everything must run in Expo Go. Android and iOS are both targets; today's build setup and docs are Android-only.
- **Shared code:** the app imports the pure modules in `src/lib/` (search, places, prices, jobs, appointments, config, types, the API contract...) as `@shared/*`. A change there changes both platforms, so check it against both. Those files must not import packages or server code (`mobile/README.md`, "Code shared with the website").
- **Before working in `mobile/`, read `mobile/AGENTS.md` and follow it.**

## Commands that exist

| Where | Command | What it does |
|---|---|---|
| root | `npm run dev` / `build` / `start` | Next.js. Needs `.env.local` (see README); without Supabase settings pages show a setup notice. |
| root | `npm run lint` | ESLint (ignores `mobile/`). |
| root | `npx next typegen`, then `npx tsc --noEmit` | Typecheck (no script for it). On a fresh clone `typegen` must run first, or `tsc` fails on the generated `PageProps` types; `npm run dev`/`build` also generate them. |
| root | `npm run create-admin` | Makes an admin account from `.env.local`. |
| `mobile/` | `npm run start` / `android` / `web` | Expo dev server, Android, or the app in a browser. |
| root | `npm test` | Node's test runner on `tests/*.test.ts` (PayFast and subscriptions; Node 22.18+). |
| root | `DATABASE_URL=... npm run test:db` | Every migration plus `tests/database/*.test.sql` on a throwaway Postgres 16+ (never Supabase). |
| `mobile/` | `npm run typecheck` | `tsc --noEmit` for the app. |

The automated tests cover subscriptions only. There's **no visual test setup and no CI**. Don't claim a check ran unless you ran it.

## Product rules

Confirmed decisions:
- **No quotes.** No quote step, quote marketplace or customer quote-approval flow. "Something else" stays: a customer can describe work a business doesn't list, and the two agree the price directly. (`quote` still exists in code as a booking type and as the "No set price" price type; leave those names alone.)
- **Customer journey:** search, results, business profile, request a job (service or "Something else", preferred day and time of day, details, address, photos). `/request` without a business goes back to search.
- **The business accepts or turns down every request.** Turning down gives a reason; the customer then chooses another business.
- **Customer accounts are optional.** Requesting without an account (a private link to the request) must keep working. Accounts are customer or business, chosen at sign-up.
- **Maps:** don't add a map to search results without asking first.
- **Payments:** customers pay businesses directly. Prices are shown and saved with a request, but nothing is paid in the app. This is the current model, not a permanent limit.

### Business subscriptions

Businesses pay LekkerFix a monthly plan (added 2026-11-05; how it works: `docs/subscriptions.md`). Solo R 80 (one person) and Team R 120 (two or more), per business, monthly, by card through PayFast's hosted checkout. No per-seat charges, annual plans, free trials, or fees for cancelling or changing plan without the owner's approval.
- A plan is active only after PayFast's notification passes every check on the server (`src/lib/server/billing/`). Never activate from a redirect, the browser or the app, and never store card details or put PayFast credentials in `NEXT_PUBLIC_` variables or shared code.
- Statuses: pending, active, payment_failed, past_due, suspended, cancelled (`src/lib/subscriptions.ts`). Payment problems get a grace period; nothing is deleted. Cancelling runs to the end of the paid month.
- Enforcement is server-side (`canTakeNewWork`, `listableBusinessIds`) and only when `SUBSCRIPTIONS_REQUIRED=true`: an unpaid business isn't listed and can't accept new requests, but can finish accepted jobs.
- People in a business (`business_members`, names only, the owner counts as one) decide which plan fits; the database enforces the limit.
- **The apps never sell plans:** no prices, buy buttons, or links or directions to where plans are sold (Apple 3.1.1/3.1.3, Google Play Payments). They only show the plan's status. In-app purchase needs the owner's decision first; the backend takes other providers in the same table.
- Prices live in `src/lib/subscriptions.ts` and `subscription_plans` (migration 9): change both.

### Booking

Keep these four ideas separate in code, copy and docs: the customer's **preferred** day/time, the job being **accepted**, the business's **estimated** day(s), and a **confirmed appointment**. README.md ("Booking: how it works") has the details.

- Statuses stay `open`/`booked`/`done`/`cancelled`. The stage shown comes from them plus `starts_at`: `booked` without `starts_at` is **Accepted**, with it **Appointment confirmed** (`jobStage` and `stageLabels` in `src/lib/jobs.ts`). Use those labels everywhere.
- Every request keeps a `preferred_date`. Accepting needs an estimate (first day, optional last day, morning/afternoon/evening/any) and is not an appointment: no confirmation, calendar files or reminders until the business enters the time agreed by message or phone.
- Before an appointment the business can change the estimate or hand the job back with a reason; after it, the existing move and cancel apply. Only the business marks a job completed (needs an appointment); the customer confirms it before reviewing, or reports a problem.
- Don't build calendars, availability management or automatic appointment confirmation.

### Markets

`src/lib/config.ts` holds one market: Cape Town, rand (`R`), `en-ZA`, and a Cape Town map box for address suggestions. `src/lib/places.ts` lists about 110 Cape Town metro suburbs. WhatsApp links only work for South African numbers (`src/lib/phone.ts`). Times assume UTC+2 (true for both countries). Windhoek and per-market currency, phone and place settings aren't built. When touching this code, don't add new Cape Town-only assumptions: keep market-specific values in config.

## Design

### The approved look: "Premium Marketplace"

| | Website | App |
|---|---|---|
| Tokens | `src/app/globals.css` (`@theme`, heading utilities) | `mobile/src/lib/theme.ts` |
| UI kit | `src/components/ui/` | `mobile/src/components/ui/` |
| Font | Plus Jakarta Sans (`next/font`, `src/app/layout.tsx`) | Plus Jakarta Sans (`assets/fonts`, loaded in `app/_layout.tsx`) |
| Icons | `lucide-react` | `lucide-react-native` |

**Approved identity: "Premium Marketplace"** (Concept A, approved by the owner on 2026-11-05; it replaces "Workbench" from 2026-11-03). The concepts, previews and comparison are in the "LekkerFix marketplace concepts" canvas (https://claude.ai/artifact/HcUMLTGikKrCcFqEAuAPqg). It was rolled out to the website and the app in six stages (PR #28). The two token files hold the same values: change both together. The app keeps its own names for a few things (`cocoa`, `apricot` and `brass` point at navy, yellow and the seal blue, as on the website).

- **Colours** (tokens in `globals.css`; the old names such as `cocoa`, `brass`, `peach` still work and point at the new values):
  - Navy `#0B1F44` (`navy`): the hero, dark bands, the footer, the mark's square, the dashboard header.
  - Action blue `#2563EB` (`brand-600`): every primary button; `brand-700` `#1D4ED8` for links and blue text; `brand-50`/`brand-100` (`#EFF6FF`/`#DBEAFE`) for washes, selected states and icon discs.
  - Yellow `#FACC15` (`sun`): on navy only (the mark's wrench, icons and the one `sun` button there) and for stars. Never text or icons on white.
  - Page `#F8FAFC` (`canvas`) with white cards; `sand` `#EEF2F7` for soft bands; lines `#E2E8F0`; input edges `#64748B` (`control`).
  - Text: ink `#0F172A`, `heading` `#0B1F44`, `ink-soft` `#475569`; on navy `on-dark` white and `on-dark-soft` `#CBD5E1`.
  - Checks LekkerFix made: a blue seal on pale blue (`seal`, `seal-tint`, `seal-ink`). Stars: yellow with a dark gold edge (`star`, `star-edge`).
  - Status keeps an icon and words: waiting amber, accepted blue (`info`), appointment confirmed navy with a yellow icon, completed green, cancelled grey, errors red (`alarm`).
- **Type:** Plus Jakarta Sans for everything. Headings 800 (heading-3 700), tracked in slightly (`heading-display` 40/60px, `heading-1` 34/48, `heading-2` 30/36, `heading-panel` 26/30, `heading-3` 20/22). Body 18px, dashboards and hints 17px, nothing under 16px. Prices use the `price` utility (even-width figures, never broken over two lines).
- **Shape and depth:** corners 6px badges, 10px buttons, inputs and chips, 14px cards, 16px panels and the hero photo. White cards have a 1px `line` edge and a soft navy shadow; tappable cards turn their edge blue on hover. Shadows only on cards, menus and the hero's floating card.
- **Spacing and width:** the page container is 1312px wide with 16/24/40px gutters (phone/tablet/desktop); sections are 64px apart on phones, 96px on desktops.
- **Components:** buttons `primary` (blue, one per view), `secondary` (white with a light edge), `tertiary` (underlined text), `danger`, `sun` (yellow, on navy only), `on-dark`/`on-dark-outline`. The header is white with a hairline and keeps the 2026-10-29 layout (logo, search except on the home page, For businesses on wide screens, Menu; My account only when signed in; no Log in button). The footer is navy.
- **Photos:** only the businesses' own photos (cover and work photos from Supabase), never stock photos of people in LekkerFix branding: LekkerFix doesn't employ the trades. Where a business has no photo, show its initials or the service's icon, not a stock picture.

If you find a leftover of an older look (green actions, slate, brass, Archivo on the website, pill buttons, orange), move it to Premium Marketplace; don't copy it. Not approved yet, so don't add them: an About page, a Help menu in the header, a header Log in or account link for signed-out visitors, and search filters by check. Light mode only; no dark mode without approval.

### Standards every design must meet

- Text never below 16px (web) or 16sp (app); website body text about 18px.
- WCAG 2.2 AA. Never show meaning by colour alone: status has an icon and words.
- Touch targets at least 48px where practical; one obvious main action per view.
- Visible focus, logical keyboard order, reduced-motion support.
- Every field has a label and an error that says how to fix it. Every screen handles loading, empty, success and error.
- Text scales with browser zoom and the phone's font size without breaking.
- Plain, short, friendly copy. The same words, flow and tokens on web and app where a screen mirrors a page, with each platform's own patterns (hover and keyboard on web; touch, safe areas and the keyboard in the app).

### How to do design work

- **Use the `frontend-design:frontend-design` skill** for any meaningful UI/UX design or implementation: a new page or screen, a redesign, a new component, or changes to layout, type, colour or motion. Small fixes don't need it. If the skill isn't available, say so.
- **Reuse before building.** Check the UI kit and the components for that area (`src/components/`, `mobile/src/components/{ui,customer,business}`) first. Extend what exists; add a kit part only when nothing fits, with an API like its neighbours'. Don't change how a kit part behaves without checking every use.
- **Avoid generic AI design:** repetitive card grids, needless gradients, blobs, glassmorphism, emoji icons, filler stats, generic marketing copy. Get distinctiveness from type, spacing, real business photos and data, a local voice, and careful states.
- Put design values in tokens, not in screens. New fonts, colours, icon sets or UI libraries only as part of an approved direction (in the app they must also run in Expo Go).

### Major redesigns need the owner's approval first

A major redesign is a new visual identity, new colours or fonts, a page or screen redesign, header/menu/navigation changes, or anything that changes the look across many screens. The process:

1. Load the `frontend-design:frontend-design` skill.
2. Inspect the current website and app, and pick the important screens and journeys.
3. Develop 2 or 3 genuinely different visual directions, not variations of the current look, and explain the thinking behind each.
4. Make previews on real LekkerFix screens with realistic content, at phone and desktop size where relevant.
5. Present the options and **wait for explicit approval**. Don't choose the direction yourself or start building before then.
6. After approval: update tokens on both platforms, then the UI kits, then the important screens, then roll out everywhere.

When unsure whether a change is major, ask.

### Check design work by looking at it

Design work isn't done until it has been seen. Where a browser is available, run the site (`npm run dev`) or the app in a browser (`npm run web` in `mobile/`), and screenshot at phone width (about 390px) and desktop width (about 1440px). Check real states (empty, loading, error, long text, signed in and out, customer and business), keyboard focus, zoom and large text. The app in a browser is only a quick look: say what still needs checking on Android and iOS. Share the screenshots, and say plainly what was and wasn't checked.

## Before calling work done

- Root: `npm run lint`, then `npx next typegen` and `npx tsc --noEmit`. App: `npm run typecheck` in `mobile/` plus the checks in `mobile/AGENTS.md`.
- A change to `src/lib/` shared code: typecheck both.
- A new migration: say it must be run in Supabase before deploying, and run `npm run test:db` if a Postgres is available.
- A change to subscriptions or PayFast: `npm test`.
- Update `README.md` / `mobile/README.md` when behaviour, setup or commands change.
