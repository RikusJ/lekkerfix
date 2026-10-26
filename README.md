# LekkerFix

LekkerFix is "Fresha for home services": homeowners find and book checked local businesses for everything a home needs, from plumbers and electricians to domestic workers, nannies, cleaners, builders, gardeners, pool technicians, security installers and movers.

Real businesses sign up, are approved by the LekkerFix team, and list their own services and prices. Customers search, book a listed service or post a request, compare quotes and book. Everything is stored in [Supabase](https://supabase.com) (Postgres and Supabase Auth).

## How it works

1. **A business signs up** at `/signup/business` with its name, main service, where it works from and how far it travels. It starts as *pending* and isn't shown on the site yet.
2. **An admin reviews it** at `/admin/businesses`, ticks the checks they've confirmed (ID, background, licence, insurance) and approves it. Only confirmed checks are shown to customers.
3. **The business adds its services and prices** at `/business/services`: a fixed price, a starting price, an hourly rate or quote only. Approved businesses and their services appear in search, on the home page and on their profile at `/pros/[slug]`.
4. **A customer books or asks for quotes** at `/request`. Customers don't need an account: their request gets a private link (`/jobs/[id]`) where quotes appear. A request goes to every approved business that offers the service and travels to the customer's area, or only to the business they picked. Customers who want one can create a free account at `/signup/customer`: their requests are then saved to it, so they see them on any device, and their details are filled in next time.
5. **Businesses quote** from `/business`. When the customer accepts a quote, that business gets the customer's name, number and address, and the other quotes close. The customer pays the business directly; online payments aren't built yet.

## Pages

| Who | What | Path |
| --- | --- | --- |
| Everyone | Home: search, services by group, listed services, newest businesses | `/` |
| Everyone | Find a pro: any service, near any suburb or address | `/pros` |
| Everyone | Business profile: services and prices, checks, areas covered | `/pros/[slug]` |
| Customers | Ask for help: service, details and photos, when, where | `/request` |
| Customers | Your request: quotes, accept, cancel, ask more pros, save to my account | `/jobs/[id]` |
| Customers | Optional account: sign up, my requests, my details | `/signup/customer`, `/my-requests`, `/account` |
| Everyone | Sign up as a customer or a business, log in, reset password | `/signup`, `/login`, `/forgot-password` |
| Businesses | Sign up | `/signup/business` |
| Businesses | Requests and quotes, services and prices, business profile | `/business` |
| Customers and businesses | Delete their account (also in the app) | `/account/delete` |
| Everyone | Privacy policy (also linked in the app and for Google Play) | `/privacy` |
| Admin | Approve and check businesses, edit service categories, see requests and accounts | `/admin` |

## Set up (Windows PowerShell)

You need Node.js 20 or newer and a free Supabase account.

### 1. Create the Supabase project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and create a new project. Pick the region closest to your customers and save the database password somewhere safe.
2. In the project, open **SQL Editor**, click **New query**, and run the five files in `supabase/migrations` in order. From the project folder in PowerShell, this copies the first one so you can paste it:

   ```powershell
   Get-Content supabase\migrations\20261012150000_initial_schema.sql -Raw | Set-Clipboard
   ```

   Paste it into the SQL Editor and click **Run**. Then do the same with the second file, which adds the service categories:

   ```powershell
   Get-Content supabase\migrations\20261012150100_service_categories.sql -Raw | Set-Clipboard
   ```

   Then the third, which adds safeguards for the app (request ids for businesses, the 30-service limit, rate limits):

   ```powershell
   Get-Content supabase\migrations\20261015090000_app_safeguards.sql -Raw | Set-Clipboard
   ```

   Then the fourth, which adds optional customer accounts:

   ```powershell
   Get-Content supabase\migrations\20261018090000_customer_accounts.sql -Raw | Set-Clipboard
   ```

   Then the fifth, which adds confirmed appointment times, moving and cancelling them, and requests a business turns down:

   ```powershell
   Get-Content supabase\migrations\20261026090000_appointments.sql -Raw | Set-Clipboard
   ```

   All five are safe to run again later. If you set up the project before a file existed, run just the newer ones, in order, **before** you deploy the code that needs them: the site reads the columns they add, so logging in and the app's signed-in screens fail until they have run.
3. Open **Authentication > URL Configuration**. Set **Site URL** to `http://localhost:3000` (your real domain once the site is live) and add `http://localhost:3000/**` under **Redirect URLs**.
4. While you're testing, you can turn off **Confirm email** under **Authentication > Sign In / Providers > Email**, so a new account can log in straight away. Turn it back on before you launch, and set up your own email sender under **Authentication > Emails > SMTP Settings**, with `LekkerFix` as the **Sender name**: Supabase's built-in sender only sends a few emails an hour (and every customer and business sign-up sends one), and the sender name is what people see on their sign-up and password reset emails.

### 2. Connect the site to it

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Fill in the three values from **Project Settings > API Keys** and **Project Settings > Data API**, and save. `.env.local` is never committed. The secret key gives full access to the database, so keep it private.

### Emails and reminders (optional while testing)

LekkerFix emails people when something happens: a new request for a business, a quote for the customer, a confirmed, moved or cancelled appointment, and a reminder the day before. They go through [Resend](https://resend.com). Until `RESEND_API_KEY` is set, they're only written to the server log, so everything else works without it.

1. In Resend, add and verify the domain `notifications.lekkerfix.com` (it gives you DNS records to add at Porkbun), then create an API key.
2. Put the key in `RESEND_API_KEY` (in `.env.local`, and in Vercel's environment variables once live). `EMAIL_FROM` is optional.
3. The day-before reminders run once a day from `vercel.json` (17:00 in South Africa). Set `CRON_SECRET` in Vercel to a long random text; Vercel sends it with each run, and `/api/cron/reminders` turns away anything without it.

Customers who send a request without an account have no email address, so they see the news on their request's page instead (it updates by itself).

### 3. Install, create your admin account, and run

```powershell
npm install
npm run create-admin
npm run dev
```

`create-admin` asks for your email, name and a password, creates the account (or makes an existing account an admin) and confirms the email. Then open http://localhost:3000/login and log in: admins land on `/admin`.

To make someone else an admin later, run `npm run create-admin` again with their email. Use an email that isn't already a customer account: the admin area refuses to make customers admins.

## Who can see what

- Row-level security is on for every table. Signed-out visitors can't read or write anything directly.
- The public pages read approved businesses, active services and active categories on the server, with only public columns: never phone numbers, emails or admin notes.
- Business owners edit their own business and services through their own session. Database triggers stop them changing their status, checks, admin notes or profile link.
- Admins work through their own session, so the database itself checks they are an admin. Only cancelling a request and deleting an account use the secret key, after the site has checked.
- Customer requests, photos and quotes are only reached through server code, which decides who sees what: a business sees requests it can quote on, and a customer's contact details, address and exact location only once their quote is accepted. Businesses know a request by an id of its own (`jobs.lead_id`), never by the customer's private link.
- A request asked of one business stays with it. If that business leaves LekkerFix, the request goes to nobody until the customer chooses "Ask other pros too".
- Every account is a business account (admins too) or a customer account, chosen at sign-up and fixed after that (`profiles.account_type`); support can change it in the SQL Editor. A customer account can never own a business (a database trigger), and customers are kept out of the business area and the business endpoints.
- Customers with an account read their own requests through their own session (row level security); only the server links a request to an account (`jobs.customer_id`), when a signed-in customer sends it or saves it with its link. A request is never saved to a login whose email isn't confirmed yet: with **Confirm email** on, the request a customer signs up from (`/signup/customer?job=<id>`) waits in that browser (an httpOnly cookie, never in the email) and is saved when they open the confirmation link or log in there; in another browser, the request's page still offers *Save to my account*. Signing up with an email that already has a login, confirmed or not, answers that there's already an account (log in, or reset the password). Businesses never see which account a request belongs to. Deleting a customer account cancels their requests that aren't booked yet; the rest stay, without the account, and still open with their links.
- `SUPABASE_SECRET_KEY` is only used on the server and must never be put in a `NEXT_PUBLIC_` variable.

## The app's API

The Android app (`mobile/`) talks to the website through a JSON API under `/api/v1`. `src/lib/api/contract.ts` lists every endpoint with what it takes and returns. It runs the same checks and changes as the website's forms, from the same code in `src/lib/server/`.

- Customer accounts are optional, as on the website: a request's id is still its private link. A request sent with a signed-in customer's token is also saved to their account, and the app saves the requests made on the phone to the account when the customer signs up (only when that signs them in straight away) or logs in.
- Signed-in endpoints need `Authorization: Bearer <access token>` from the app's Supabase sign-in. They act as that person, so row level security applies. Business endpoints answer 403 for customer accounts, and customer endpoints (`/api/v1/me/requests`) for businesses. The API never reads cookies, so it allows calls from any origin (CORS).
- `DELETE /api/v1/me` deletes the signed-in account with its business, services and quotes, like `/account/delete` on the website. Google Play asks for both.
- Sending requests and signing up are rate limited, on the website and in the app (`src/lib/server/rate-limit.ts`): 30 requests an hour per internet address, 10 a day per mobile number, and 10 sign-ups an hour per address (customers and businesses together). The address comes from the `x-real-ip` or `x-forwarded-for` header, which Vercel sets; on a host that passes them on from the visitor unchecked, only the per-number limit really holds.

## Not built yet

- Online payments: customers pay businesses directly for now.
- Email and SMS notifications about new requests, quotes and bookings. Customers keep their request's link; businesses check `/business`.
- Reviews.
- Photos are stored in the database, shrunk in the browser to under 400 KB each. Move them to Supabase Storage before traffic grows.

## Search

The "What do you need?" box is free text, not a fixed list. As you type it suggests services, common problems ("geyser leaking"), businesses' own listed services and businesses by name, and you can always search for exactly what you typed. Matching forgives typos and half-typed words, so "electrictions", "plumer" or "mayd" still find the right service. A need that fits no service is posted under "Odd jobs and errands", so anything can be requested. See `src/lib/search.ts` and `src/lib/fuzzy.ts`, and the box itself in `src/components/service-search.tsx`.

Service categories (name, keywords people type, common problems, booking type) are edited by admins at `/admin/services`, and start from the list in `supabase/migrations/20261012150100_service_categories.sql`.

## Locations

The "Where?" box is free text too. It suggests:

- Suburbs from a local list of about 110 places in the launch area (`src/lib/places.ts`), closest names first, with typos forgiven ("rondebsch"), other names ("CBD", "Stellies") and postal codes ("7700").
- Street addresses from [Photon](https://photon.komoot.io) (OpenStreetMap), limited to the launch area. If Photon is unreachable, suburb suggestions still work.
- Your current location, from the browser.

A picked location carries coordinates, so businesses are sorted by real distance and filtered by how far each one travels. In production, swap Photon for Google Places; the geocoder settings are in `src/lib/config.ts`, and the box is `src/components/location-input.tsx`.

## Settings

The launch city, currency and geocoder are placeholders in `src/lib/config.ts` (Cape Town, rand, Photon). Change them there and the site follows; suburbs are in `src/lib/places.ts`.

The support address is `supportEmail` in `src/lib/config.ts`: `hello@lekkerfix.com`. The privacy policy, the app's Account screen and account deletion all send people there (the app picks it up from the same file), so before launch make sure that mailbox receives mail, or change the address there. Have the privacy policy at `src/app/privacy/page.tsx` checked against how you actually run LekkerFix, and add who runs it (the business's name and address), which POPIA asks for.

## Code map

- `supabase/migrations/`: tables, access rules, triggers and the starting service categories.
- `src/lib/server/`: everything that talks to Supabase (`catalog.ts` for the public catalog, `auth.ts`, `jobs.ts` for requests and quotes, plus the dashboards' data).
- `src/lib/supabase/`: the Supabase clients and environment settings. `src/proxy.ts` keeps sign-ins fresh.
- `src/app/`: pages. `business/` and `admin/` are the dashboards.
- `src/app/api/v1/`: the JSON API the Android app uses, described in `src/lib/api/contract.ts`.

## Stack

Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS 4, lucide-react icons, Supabase (Postgres and Auth).
