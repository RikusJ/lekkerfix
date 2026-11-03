# LekkerFix

LekkerFix is "Fresha for home services": homeowners find and book checked local businesses for everything a home needs, from plumbers and electricians to domestic workers, nannies, cleaners, builders, gardeners, pool technicians, security installers and movers.

Real businesses sign up, are approved by the LekkerFix team, and list their own services and prices. Customers search for what they need, where and when, compare businesses by price, photos and reviews, book one of a business's services for a day, and talk to it directly. There are no quotes. Everything is stored in [Supabase](https://supabase.com) (Postgres and Supabase Auth).

## How it works

1. **A business signs up** at `/signup/business` with its name, main service, where it works from and how far it travels. It starts as *pending* and isn't shown on the site yet.
2. **An admin reviews it** at `/admin/businesses`, ticks the checks they've confirmed (ID, background, licence, insurance) and approves it. Only confirmed checks are shown to customers.
3. **The business adds its services, prices and photos** at `/business/services` and `/business/photos`: a fixed price, a starting price, an hourly rate or no set price, plus a logo, a cover photo and up to 12 photos of its work. Approved businesses appear in search, on the home page and on their profile at `/pros/[slug]`, with their photos and star rating.
4. **A customer books a business**, like on Fresha: they search for what they need, where and when (the home page), see the businesses that do it there with their photos and prices (`/pros`), open one (`/pros/[slug]`) and press Book on one of its services. Booking (`/request`) has three steps: the service, the day and time of day (the business confirms the exact time), then the details to confirm (the problem, photos, the address and how to reach them). `/request` without a business sends them to `/pros`. Customers don't need an account: their request gets a private link (`/jobs/[id]`). Customers who want one can sign up at `/signup/customer` (with an email or with Google): their requests are then saved to it, so they see them on any device, and their details are filled in next time.
5. **The business accepts or turns it down** from `/business/requests`. It sees the customer's name, number and address straight away, so it can call or WhatsApp them first, then accept with a day and time (the appointment) or say why it can't (the customer then chooses another). The two can also send messages on the request. The customer pays the business directly; online payments aren't built yet.
6. **Afterwards** the customer marks the job done and leaves a star review, which shows on the business's profile. If the business didn't do what it should, the customer logs a complaint; the LekkerFix team sees it at `/admin/complaints` and answers within 2 working days.

## Pages

| Who | What | Path |
| --- | --- | --- |
| Everyone | Home: search, services by group, listed services, newest businesses | `/` |
| Everyone | Find a pro: any service, near any suburb or address | `/pros` |
| Everyone | Business profile: photos, services and prices, reviews, checks, areas covered | `/pros/[slug]` |
| Customers | Search what, where and when, compare businesses, then book: service, day and time, confirm | `/`, `/pros`, `/pros/[slug]`, `/request` |
| Customers | Your request: call, WhatsApp or message the business, choose another, mark it done, review, complain, save to my account | `/jobs/[id]` |
| Customers | Optional account: sign up, my requests, my details | `/signup/customer`, `/my-requests`, `/account` |
| Everyone | Sign up as a customer or a business (email or Google), log in, reset password | `/signup`, `/login`, `/forgot-password`, `/welcome` |
| Businesses | Sign up | `/signup/business` |
| Businesses | Requests (accept, turn down, messages), schedule, services and prices, photos, business profile | `/business` |
| Customers and businesses | Delete their account (also in the app) | `/account/delete` |
| Everyone | Privacy policy (also linked in the app and for Google Play) | `/privacy` |
| Admin | Approve and check businesses, edit service categories, see requests and accounts, answer complaints, hide reviews | `/admin` |

## Set up (Windows PowerShell)

You need Node.js 20 or newer and a free Supabase account.

### 1. Create the Supabase project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and create a new project. Pick the region closest to your customers and save the database password somewhere safe.
2. In the project, open **SQL Editor**, click **New query**, and run the seven files in `supabase/migrations` in order. From the project folder in PowerShell, this copies the first one so you can paste it:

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

   Then the sixth, which replaces quotes with choosing a business, and adds messages, reviews, complaints, business photos and Google sign-in:

   ```powershell
   Get-Content supabase\migrations\20261027090000_choose_a_business.sql -Raw | Set-Clipboard
   ```

   Then the seventh, which lets a business add its street address (shown on its page with directions):

   ```powershell
   Get-Content supabase\migrations\20261103090000_business_address.sql -Raw | Set-Clipboard
   ```

   All seven are safe to run again later. If you set up the project before a file existed, run just the newer ones, in order, **before** you deploy the code that needs them: the site reads the columns they add, so logging in and the app's signed-in screens fail until they have run.
3. Open **Authentication > URL Configuration**. Set **Site URL** to `http://localhost:3000` (your real domain once the site is live) and add these under **Redirect URLs**: `http://localhost:3000/**` (and `https://www.lekkerfix.com/**` once live), plus `lekkerfix://auth-callback` and `exp://**` for the app (see "Sign in with Google" below).
4. While you're testing, you can turn off **Confirm email** under **Authentication > Sign In / Providers > Email**, so a new account can log in straight away. Turn it back on before you launch, and set up your own email sender under **Authentication > Emails > SMTP Settings**, with `LekkerFix` as the **Sender name**: Supabase's built-in sender only sends a few emails an hour (and every customer and business sign-up sends one), and the sender name is what people see on their sign-up and password reset emails.

### 2. Connect the site to it

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Fill in the three values from **Project Settings > API Keys** and **Project Settings > Data API**, and save. `.env.local` is never committed. The secret key gives full access to the database, so keep it private.

### Sign in with Google (optional while testing)

Customers and businesses can sign up and log in with their Google (Gmail) account, on the website and in the app. A new Google login is asked once whether it's a customer or a business (`/welcome`).

1. In the [Google Cloud console](https://console.cloud.google.com), create a project, then **APIs & Services > OAuth consent screen**: choose **External**, the app name `LekkerFix`, your support email, and add `lekkerfix.com` as an authorised domain. Publish it when you launch.
2. **APIs & Services > Credentials > Create credentials > OAuth client ID**, type **Web application**. Under **Authorised redirect URIs** add the callback Supabase shows in the next step (it looks like `https://<project>.supabase.co/auth/v1/callback`). Copy the client ID and secret.
3. In Supabase, **Authentication > Sign In / Providers > Google**: turn it on, paste the client ID and secret, and save.
4. Check the redirect URLs from step 3 of "Create the Supabase project": the website comes back to `/auth/callback`, and the app to `lekkerfix://auth-callback` (or an `exp://` address in Expo Go).

Until Google is turned on in Supabase, the Google buttons don't work; signing up with an email still does.

### Emails and reminders (optional while testing)

LekkerFix emails people when something happens: a new request for the business the customer chose, the business's answer for the customer, new messages, a confirmed, moved or cancelled appointment, a reminder the day before, and complaints for the LekkerFix team (everyone with admin access). They go through [Resend](https://resend.com). Until `RESEND_API_KEY` is set, they're only written to the server log, so everything else works without it.

1. In Resend, add and verify the domain `notifications.lekkerfix.com` (it gives you DNS records to add at Porkbun), then create an API key.
2. Put the key in `RESEND_API_KEY` (in `.env.local`, and in Vercel's environment variables once live). `EMAIL_FROM` is optional.
3. The day-before reminders run once a day from `vercel.json` (17:00 in South Africa). Set `CRON_SECRET` in Vercel to a long random text; Vercel sends it with each run, and `/api/cron/reminders` turns away anything without it.

Customers who send a request without an account can give an email address for news about it (it's optional); without one they see the news on their request's page instead (it updates by itself).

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
- Customer requests, photos, messages, reviews and complaints are only reached through server code, which decides who sees what: a business sees only the requests sent to it, with the customer's name, number and address so it can call them before accepting. Businesses know a request by an id of its own (`jobs.lead_id`), never by the customer's private link.
- A request goes to the one business the customer chose. If that business turns it down or leaves LekkerFix, it goes to nobody until the customer chooses another; a business that turned a request down can't be chosen for it again.
- Complaints go to the LekkerFix team only, never to the business. Admins can hide a review that breaks the rules; hidden reviews don't count in the rating.
- Every account is a business account (admins too) or a customer account, chosen at sign-up and fixed after that (`profiles.account_type`); support can change it in the SQL Editor. A customer account can never own a business (a database trigger), and customers are kept out of the business area and the business endpoints.
- Customers with an account read their own requests through their own session (row level security); only the server links a request to an account (`jobs.customer_id`), when a signed-in customer sends it or saves it with its link. A request is never saved to a login whose email isn't confirmed yet: with **Confirm email** on, the request a customer signs up from (`/signup/customer?job=<id>`) waits in that browser (an httpOnly cookie, never in the email) and is saved when they open the confirmation link or log in there; in another browser, the request's page still offers *Save to my account*. Signing up with an email that already has a login, confirmed or not, answers that there's already an account (log in, or reset the password). Businesses never see which account a request belongs to. Deleting a customer account cancels their requests that aren't booked yet; the rest stay, without the account, and still open with their links.
- `SUPABASE_SECRET_KEY` is only used on the server and must never be put in a `NEXT_PUBLIC_` variable.

## The app's API

The Android app (`mobile/`) talks to the website through a JSON API under `/api/v1`. `src/lib/api/contract.ts` lists every endpoint with what it takes and returns. It runs the same checks and changes as the website's forms, from the same code in `src/lib/server/`.

- Customer accounts are optional, as on the website: a request's id is still its private link. A request sent with a signed-in customer's token is also saved to their account, and the app saves the requests made on the phone to the account when the customer signs up (only when that signs them in straight away) or logs in.
- Signed-in endpoints need `Authorization: Bearer <access token>` from the app's Supabase sign-in. They act as that person, so row level security applies. Business endpoints answer 403 for customer accounts, and customer endpoints (`/api/v1/me/requests`) for businesses. The API never reads cookies, so it allows calls from any origin (CORS).
- `DELETE /api/v1/me` deletes the signed-in account with its business, services and photos, like `/account/delete` on the website. Google Play asks for both.
- Sending requests and signing up are rate limited, on the website and in the app (`src/lib/server/rate-limit.ts`): 30 requests an hour per internet address, 10 a day per mobile number, and 10 sign-ups an hour per address (customers and businesses together). The address comes from the `x-real-ip` or `x-forwarded-for` header, which Vercel sets; on a host that passes them on from the visitor unchecked, only the per-number limit really holds.

## Not built yet

- Online payments: customers pay businesses directly for now.
- SMS and WhatsApp notifications. Emails go through Resend; customers without an email keep their request's link.
- Photos are stored in the database, shrunk on the phone or in the browser before they're sent (under 400 KB for a request, 600 KB for a business photo). Move them to Supabase Storage before traffic grows.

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
- `src/lib/server/`: everything that talks to Supabase (`catalog.ts` for the public catalog, `auth.ts`, `jobs.ts` for requests, messages, reviews and complaints, plus the dashboards' data).
- `src/lib/supabase/`: the Supabase clients and environment settings. `src/proxy.ts` keeps sign-ins fresh.
- `src/app/`: pages. `business/` and `admin/` are the dashboards.
- `src/app/api/v1/`: the JSON API the Android app uses, described in `src/lib/api/contract.ts`.

## Stack

Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS 4, lucide-react icons, Supabase (Postgres and Auth).
