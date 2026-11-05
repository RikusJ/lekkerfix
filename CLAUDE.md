@AGENTS.md

# LekkerFix

LekkerFix connects people with local service businesses for anything a home needs: plumbers, electricians, cleaners, domestic workers, gardeners, pool, security, movers and more. Customers search, compare businesses by price, photos and reviews, and request a job from the one they choose. Businesses are approved by the LekkerFix team, list their own services and prices, and accept or turn down requests.

Design for both audiences:
- **Customers**, including older people and people who aren't confident with technology.
- **Service businesses**, which are busy and mostly work from a phone.

Planned launch areas: **Windhoek (Namibia)** and **the Western Cape (South Africa)**, not every Western Cape town at once. The code today is set up for Cape Town only (see "Markets" below), so never treat Cape Town as the only supported location.

The repo is `RikusJ/fixora` (the product's first name); the product is written "LekkerFix". `README.md` and `mobile/README.md` hold the product flow, setup and code maps: read the relevant one before working on an area.

**Where the project stands and what comes next** is the "Launch roadmap" at the end of this file. It is the source of truth for progress, open decisions and launch planning: read "Do next" before starting work, and keep it current (see "Keeping the roadmap current").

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
- Update the "Launch roadmap" below when the work finishes a task, changes a plan or follows from a decision.

# Launch roadmap

The plan from today's state to a public website, then the apps, then the full launch. Last reviewed **2026-11-05** against the code (lint, both typechecks, `npm test` and `npm run build` pass on that date). Nothing is live yet: no public website, no store listings, no live payments.

**Labels.** Who: **[Claude]** development work, **[You]** something rikus does personally, **[Provider]** an outside account or approval process (CIPC, bank, PayFast, Apple, Google...). When: **Now** can start today; **Waits** needs another task first (named). **[Approval]** needs rikus's explicit yes before anyone does it. Statuses: Not started, In progress, Blocked, Awaiting approval, Completed. Tick a box only after checking it; write *needs checking* when a step may be done but nobody has confirmed it.

## Keeping the roadmap current

- Update this roadmap in the same change whenever rikus approves, changes, postpones or removes a feature, requirement, price, design, launch area, or a business, hosting, payment or publishing decision, and whenever a milestone is verified done.
- Reconcile, don't append: change the task, status, dependencies and "Do next" so nothing outdated or contradictory remains, and fix the matching rule earlier in this file too.
- Add a line to the decision log (date, what changed, why). Never invent progress, dates, approvals or decisions: an unknown decision is **Awaiting rikus's decision**.
- Keep "Do next" to five actions. Keep the roadmap short: done detail belongs in the decision log or the READMEs.

## Where we are (2026-11-05)

**Current phase: 1 and 2 (getting the website ready), with phase 3 (the company) able to start in parallel.**

Built and merged (checked in the code): search with typo-tolerant service and place suggestions, results, business profiles, the request flow without an account, optional customer accounts (email and Google), business sign-up and admin approval with admin-confirmed checks (ID, background, licence, insurance; ticked by the team, no document upload), services, prices and photos, accept or turn down, estimates, appointments, moving and cancelling, completion and customer confirmation, messages, reviews, complaints, emails through Resend (logged only until a key is set), day-before reminders, account deletion on web and app, privacy page, rate limits, the app API, the Expo app for customers and businesses, the Premium Marketplace look on web and app (PR #28), and Solo/Team subscriptions through PayFast (PR #29, enforcement off by default).

Not built, or found missing in this review:
- **No Terms of use page.** Only `/privacy` exists, and it doesn't name who runs LekkerFix, doesn't list Resend, PayFast or Google sign-in, and refers to South Africa's POPIA only.
- **No email to a business when it's approved,** although `/business/subscription` says "We email you then" (`src/app/admin/actions.ts` only changes the status).
- **Windhoek isn't supported:** places, the address box, WhatsApp links and the privacy policy are Cape Town / South Africa only (see "Markets").
- Photos are stored as text inside the database (`src/lib/server/photos.ts`); fine for a small start, but they fill the database quickly.
- No error monitoring, analytics or uptime check; no security headers in `next.config.ts`; no CAPTCHA (rate limits only); no CI.
- The app has no push notifications, no `ios.bundleIdentifier` and no EAS project yet, and hasn't been tried on an iPhone or on Android with large text.
- `README.md` and `mobile/README.md` still say Node 20; Supabase's library and `npm test` need Node 22 (22.18+ for the tests).
- `vercel.json` doesn't pin a region, so Vercel would run the site in the US, far from both Supabase and users.

Needs checking by rikus (can't be seen from the code): which of the nine migrations have run in the Supabase project (migration 9 hasn't), whether that project is meant to become production, whether `hello@lekkerfix.com` receives mail, and the Supabase Auth settings (site URL, redirect URLs, Confirm email, Google).

## Do next

1. **[You] Now:** in Supabase, check which migrations have run and run the missing ones in order, including `20261105090000_business_subscriptions.sql`. Then decide the questions under "Decisions waiting for rikus", starting with company ownership and the first launch area.
2. **[Claude] Now, [Approval]:** fix the website gaps above that need no outside account: the approval email, Node 22 in the READMEs, a pinned Vercel region, security headers, and a first draft of the Terms page and privacy-policy updates for rikus (and ideally a lawyer) to review.
3. **[You] Now:** create a Vercel account, import `RikusJ/fixora` without a domain, add the Supabase and `CRON_SECRET` variables, and open a preview deployment; create a PayFast **sandbox** account (no company needed).
4. **[Claude + You] Waits for 3:** test every journey on the preview (customer, business, admin, subscriptions in the sandbox) on a phone and a computer, and fix what breaks.
5. **[You] Now, in parallel:** settle ownership, then register the company at CIPC and open its bank account; these take the longest and unlock PayFast live, D-U-N-S and the store accounts.

**Focus now:** a website that works end to end on a preview deployment, the legal pages, and starting the company. **Leave until later:** app store accounts and submissions, iOS setup, in-app purchase, push notifications, analytics, Windhoek support (unless it launches first), and moving photos to Storage (before traffic grows).

## Decisions waiting for rikus

| Decision | Options | Blocks |
| --- | --- | --- |
| Company ownership (shareholders, directors) | Not assumed; rikus to settle before registering | CIPC, bank, PayFast live, D-U-N-S, store organisation accounts, the operator named in privacy and terms |
| Who runs LekkerFix until the company exists | The company only (wait), or rikus personally for a soft launch | Going live with a named operator (POPIA) |
| First launch area | Western Cape areas first (code is ready for Cape Town); Windhoek first or together (needs Windhoek places, +264 WhatsApp, address box and a Namibian privacy check first) | Phase 1 market work, Phase 8 |
| Which Western Cape areas | To be chosen | Places list, business recruitment |
| When businesses start paying | A: free at launch, switch billing on later; B: free "founding" period for early businesses, then required; C: required from day one (needs PayFast live first) | `SUBSCRIPTIONS_REQUIRED`, Phase 5 order |
| Namibian businesses' plans | Pay in rand through PayFast, or another provider | Windhoek billing |
| Production hosting | Vercel Pro (recommended 2026-10-26; Hobby is for non-commercial use) with Supabase Pro in London or Paris; or other | Phase 4 |
| Business email | Forwarding to Gmail, or a mailbox (Google Workspace, Zoho...) | Support address, store accounts |
| Store accounts | Organisation accounts (need the company and D-U-N-S) or a personal Google account first (needs 12 testers for 14 days) | Phase 6 |
| iOS bundle identifier | `com.lekkerfix.app` (matches Android) or other; permanent after the first upload | First iOS build |
| Terms of use content | Draft by Claude, reviewed by rikus and ideally a lawyer | Going live |

## Phase 1: Website readiness

**Status:** In progress. **Who:** mostly [Claude], reviews by [You]. **Depends on:** nothing. **Done when:** every journey below works on a preview deployment at phone, tablet and desktop width, the gaps found are fixed or deliberately deferred, and rikus has looked at it.

- [x] Premium Marketplace look rolled out on web and app (PR #28, approved 2026-11-05).
- [x] Lint, typechecks, tests and a production build pass (2026-11-05).
- [ ] [Claude] Now: send the business an email when the team approves it (copy already promises one).
- [ ] [Claude] Now, [Approval]: draft a Terms of use page and update `/privacy` (operator once decided, PayFast, Resend, Google sign-in, Namibia if it launches there); link Terms from the footer, sign-up and the app. Ideally reviewed by a lawyer [You].
- [ ] [Claude] Now: README and mobile README say Node 22; small fixes from the review.
- [ ] [Claude + You] Waits for Phase 4's preview: walk through every page and journey signed out, as a customer, as a business and as an admin, at about 390, 768 and 1440 px; forms, errors, empty states, keyboard focus, zoom and large text; booking from request to review; turning down and handing back.
- [ ] [Claude] Waits for the walk-through: fix bugs found; accessibility (WCAG 2.2 AA), speed (Lighthouse) and security checks.
- [ ] [Claude] Waits for the launch-area decision: market settings for the chosen areas (Western Cape places beyond the metro if needed; Windhoek places, +264 WhatsApp and address box if Windhoek launches).
- Not for launch unless rikus approves: About page, Help menu, header account link, filtering by check, maps on results, quotes, calendars.

## Phase 2: Backend, database and security

**Status:** In progress (rules exist; review not done). **Who:** [Claude], with [You] in the Supabase dashboard. **Depends on:** nothing; the production checks wait for Phase 4. **Done when:** migrations are all run in production, access rules are reviewed, auth emails come from LekkerFix's own sender, and secrets live only in Vercel and Supabase.

- [x] Row level security on every table; database tests for subscriptions (`npm run test:db`).
- [ ] [You] Now: run any missing migrations (1 to 9) in Supabase, in order.
- [ ] [Claude] Now: review every policy, trigger and `security definer` function and the `/api/v1` endpoints for who can read and change what; extend the database tests beyond subscriptions.
- [ ] [Claude] Now, [Approval]: security headers (content security policy and others) in `next.config.ts`; pin the Vercel region next to Supabase in `vercel.json`.
- [ ] [You] Waits for Resend (Phase 4): turn on Confirm email and set custom SMTP in Supabase Auth, sender name "LekkerFix".
- [ ] [You] Waits for the domain: Supabase Auth site URL and redirect URLs for `https://www.lekkerfix.com`, the app and Expo Go; Google sign-in published with `lekkerfix.com`.
- [ ] [Claude] Later, [Approval]: move photos to Supabase Storage before traffic grows (new migration; no change to how people use it).
- [ ] [You + Provider] Waits for hosting: Supabase Pro for production (daily backups) and a test of restoring a backup.
- Rules: no destructive database changes or workflow changes without rikus's approval; secrets never in `NEXT_PUBLIC_`/`EXPO_PUBLIC_` variables, the repo or docs.

## Phase 3: Company and administration

**Status:** Blocked: awaiting the ownership decision. **Who:** [You] and [Provider]. **Runs in parallel** with Phases 1 and 2. **Done when:** the company exists with its documents, bank account, tax registration, business email and a contact address, ready for PayFast, Apple and Google.

- [ ] [You] Now: agree ownership and roles (shareholders, directors, any agreement between founders). Nothing below assumes rikus is the only owner.
- [ ] [You + Provider] Waits for ownership: reserve the name and register a private company (Pty) Ltd at CIPC; keep the registration certificate (CoR 14.3) and the MOI. Check the LekkerFix trademark at CIPC at the same time (lekkerfix.co.za belongs to someone else).
- [ ] [You + Provider] Waits for CIPC: open a business bank account in the company's name (PayFast pays out into it).
- [ ] [You + Provider] Waits for CIPC: income tax is registered with SARS through CIPC; confirm it, and ask an accountant about VAT (compulsory above SARS's turnover threshold), provisional tax and annual CIPC returns.
- [ ] [You + Provider] Waits for CIPC: apply for a free D-U-N-S number (Dun & Bradstreet) in the company's exact legal name; Apple and Google organisation accounts need it, and it can take weeks.
- [ ] [You] Now: domain email (`hello@lekkerfix.com` forwarding or a mailbox, plus a support address); Porkbun two-factor login and auto-renew.
- [ ] [You] Waits for CIPC: a company address and phone number you're willing to show publicly (stores, PayFast and the privacy policy show them).
- [ ] [You + Provider] Waits for the launch-area decision: if launching in Windhoek, ask an adviser whether a Namibian registration or data-protection steps are needed.

## Phase 4: Domain and public website

**Status:** Not started (domain bought). **Who:** [You] for accounts and settings, [Claude] for code and checks. **Depends on:** a preview can start now; going live needs Phases 1 and 2, and the legal pages from Phase 1. Payments are not needed to go live if billing starts off.

Needed before going live:
- [x] `lekkerfix.com` bought at Porkbun (2026-10-17); `www.lekkerfix.com` chosen as the main address.
- [ ] [You] Now: Vercel account, import the repo, preview deployment (no domain yet). Production use needs Vercel Pro [Approval: cost].
- [ ] [You] Waits for the hosting decision: production Supabase project (Pro, London or Paris), migrations 1 to 9, `npm run create-admin`.
- [ ] [You] Production variables in Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL=https://www.lekkerfix.com`, `CRON_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`; PayFast and `SUBSCRIPTIONS_REQUIRED` per Phase 5 (see `.env.example`).
- [ ] [You] Resend: verify `notifications.lekkerfix.com` with the DNS records at Porkbun; use it for Supabase's SMTP too.
- [ ] [You] Point `lekkerfix.com` and `www` at Vercel at Porkbun; Vercel issues HTTPS and redirects the bare domain to `www`.
- [ ] [Claude + You] Deploy, then test on the live address on a phone and a computer: sign-up and login (email and Google), password reset, business sign-up, approval, services and photos, a real request from search to review, emails arriving, crons running (Vercel's cron log).
- [ ] [Claude] Check nothing points at localhost or a PC address, and the site works with no development machine running.

Soon after going live (not required to go live):
- [ ] [Claude] Waits for [Approval]: error monitoring (for example Sentry) and privacy-friendly analytics (for example Vercel Analytics); both need privacy-policy lines.
- [ ] [You] An uptime check on the home page and `/api/payfast/notify`.

## Phase 5: Payments and subscriptions

**Status:** In progress: code built (PR #29); accounts not started; **when businesses start paying is awaiting rikus's decision.** **Who:** [Claude] code and tests, [You] and [Provider] for PayFast. **Done when:** a live R 80 payment made by rikus is activated by PayFast's notification, appears in admin, and is cancelled again; and the chosen start option is switched on.

The plans (decided 2026-11-05): Solo R 80 a month (one person), Team R 120 a month (two or more people in the business), per business, monthly by card through PayFast, chosen only after LekkerFix approves the business. How it works: `docs/subscriptions.md`.

Order:
1. [x] Plans, checkout, verified notifications (signature, sender, merchant, PayFast validation, amount, once only), renewals, failed payments with 7 days' grace, pausing, cancellation to the end of the paid month, entitlements (`canTakeNewWork`, `listableBusinessIds`), admin view, emails, tests.
2. [ ] [You] Now: PayFast **sandbox** account; [Claude + You] Waits for a preview deployment: run the sandbox test plan in `docs/subscriptions.md` and fix what differs.
3. [ ] [You + Provider] Waits for the company and bank account: live PayFast merchant account in the company's name, verified (company documents, director ID, bank confirmation); enable Recurring Billing; set the passphrase.
4. [ ] [You] Waits for 3: live keys and `PAYFAST_MODE=live` in Vercel Production; one real R 80 payment, check, cancel, refund in PayFast.
5. [ ] [You] Waits for the decision below: switch billing on, tell businesses, and later set `SUBSCRIPTIONS_REQUIRED=true` on the date announced.

Start options (**Awaiting rikus's decision**): A, launch free and switch billing on once PayFast live is ready; B, a free founding period for early businesses, then plans required; C, plans required from day one (going live waits for steps 3 and 4). A and B let the website go live before the company and PayFast are ready.

The apps (decided 2026-11-05): the apps never sell plans; they show the plan's status only, with no prices, buy buttons or links to where plans are sold. Google Play allows apps that only use what was bought elsewhere when nothing can be bought in the app. Apple requires in-app purchase for unlocking digital features (guideline 3.1.1); the closest exception is 3.1.3(f), free companion apps to a paid web tool, with no purchasing or calls to action in the app. If Apple's review objects, the fallback is Apple's in-app purchase for the same plans (needs a development build and store products) [Approval]. Payments from customers to businesses are physical services outside both stores' billing, and stay outside LekkerFix for now.

## Phase 6: Mobile apps

A separate release from the website, after it. **Status:** In progress: the app is built and runs in Expo Go; store readiness not started. **Who:** [Claude] app work, [You] devices and store accounts, [Provider] Apple and Google review. **Depends on:** the live website (the app's API address must be `https://`), the privacy policy and terms, and the company plus D-U-N-S for organisation accounts. **Done when:** the apps are approved and live on Google Play and the App Store.

- [x] Customer and business screens, Premium Marketplace look, icon, splash, Plus Jakarta Sans, account deletion in the app, minimal permissions (camera, location while open).
- [ ] [You] Now: try the app in Expo Go on a real Android phone and an iPhone, with large text; [Claude] fix what you find.
- [ ] [Claude] Waits for the iOS identifier decision: `ios.bundleIdentifier` in `app.json`, iOS settings in `eas.json`, iOS permission texts; README for iOS.
- [ ] [You] Waits for the live website: an Expo account, EAS project, production variables (`EXPO_PUBLIC_API_URL=https://www.lekkerfix.com`, Supabase URL and publishable key) on expo.dev.
- [ ] [Claude] Later, [Approval]: push notifications (would need a development build and EAS project; emails cover it for now).
- [ ] [You + Provider] [Approval] Waits for the company and D-U-N-S: Google Play Console organisation account (US$25 once) and Apple Developer Program as an organisation (US$99 a year). A personal Google account works without a company but must run a closed test with 12 testers for 14 days first. Nobody creates these without rikus's go-ahead.
- [ ] [Claude + You] Store material: screenshots, short and full descriptions, privacy policy link, Google's Data safety form, Apple's privacy labels, content rating, support URL, reviewer test logins (customer and business), notes explaining the plans are status-only.
- [ ] [You] [Approval] Build with EAS (`production`), test the build, submit through internal or closed testing first, then for review. `com.lekkerfix.app` is permanent after the first upload.
- Updates later: small fixes by over-the-air update (`eas update`); native changes need a new build and review.

## Phase 7: Final checks before launch

**Status:** Not started. **Who:** [Claude + You]. **Depends on:** Phases 1, 2 and 4 (5 and 6 when included). **Done when:** every box is ticked on the live site.

- [ ] Website loads on `https://www.lekkerfix.com` and `lekkerfix.com` redirects; HTTPS valid.
- [ ] Sign-up, confirmation email, login, Google login, password reset, account deletion (customer and business).
- [ ] Business sign-up, admin approval and checks, approval email, services, prices and photos; listed in search for the launch areas.
- [ ] Request without an account and with one; accept with an estimate, turn down, hand back, appointment, move, cancel, complete, confirm, review, complaint.
- [ ] Messages, call and WhatsApp links (South African and, if launching there, Namibian numbers); every email arrives, from LekkerFix, not in spam; the day-before reminder runs.
- [ ] Subscriptions behave as decided (off, or live and tested); sandbox can't unlock anything in production.
- [ ] Access: a business sees only its own requests, customers see nothing of other customers, admin pages refuse non-admins, secrets only on the server.
- [ ] Phones: the site on Android and iPhone browsers; the app on both if it launches together.
- [ ] Privacy policy and terms published with the operator's name and address; `hello@lekkerfix.com` answered.
- [ ] Error monitoring on and alerting someone; backups on; who to call and how to roll back a bad deploy (Vercel's instant rollback) written down.

## Phase 8: Launch and after

**Status:** Not started. **Who:** mostly [You]. **Depends on:** Phase 7.

- [ ] [You] Waits for the area decision: choose the first areas (Windhoek and the Western Cape are planned; the Western Cape areas aren't chosen yet).
- [ ] [You] Before opening to customers: sign up and approve businesses by hand in those areas (advice from 2026-10-26: about 30 to 50 businesses across about 5 services in one area), helped by the "For businesses" page.
- [ ] [You] Then customers: local word of mouth, community groups and the businesses themselves sharing their LekkerFix page.
- [ ] [You] Support: answer `hello@lekkerfix.com` and complaints in `/admin/complaints` within 2 working days, as the site promises.
- [ ] [Claude + You] Watch errors, emails and payments weekly; fix bugs in small PRs; keep this roadmap current.
- [ ] Apps launch when Phase 6 is done; more areas and markets after the first area works.

## Decision log

Newest first. Only decisions rikus made or confirmed.

- **2026-11-05:** Roadmap added to CLAUDE.md as the source of truth for progress (rikus's request).
- **2026-11-05:** Business subscriptions: Solo R 80, Team R 120, per business, PayFast; a plan can only be chosen after LekkerFix approves the business; the apps only show status and never sell plans (PR #29).
- **2026-11-05:** Premium Marketplace approved as the identity, replacing Workbench; no header account link, About page, Help menu or check filters without separate approval (PR #28).
- **2026-11-03:** Launch markets Windhoek and the Western Cape (Cape Town isn't the only one); Android and iOS; accepted job separate from confirmed appointment (PR #23); ask before adding maps to results.
- **2026-10-27:** No quotes: customers choose a business; messages, reviews and complaints added.
- **2026-10-18:** Optional customer accounts; requesting without an account stays.
- **2026-10-17:** Name LekkerFix; `lekkerfix.com` bought at Porkbun; Android ID `com.lekkerfix.app`.
- **2026-10-14:** Native Expo app rather than a wrapped website; keep Supabase.
- **2026-10-12:** Supabase as the database; customers pay businesses directly.
