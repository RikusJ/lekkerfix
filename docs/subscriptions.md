# Business subscriptions

Businesses pay LekkerFix a monthly plan. This is separate from customers paying businesses, which still happens directly between them, outside LekkerFix.

| Plan | Price | Who it's for |
| --- | --- | --- |
| Solo | R 80 a month | One person: the owner. |
| Team | R 120 a month | Two or more people doing the work. |

Pricing is per business, never per person. Billing is monthly by card through [PayFast](https://payfast.io)'s hosted checkout, until cancelled. There are no annual plans, free trials or fees for cancelling or changing plan.

## What's built

- **Choosing and paying** (`/business/subscription`): the business sees both plans, which one fits the people in its business, and pays on PayFast's own page. LekkerFix never sees or stores card details.
- **People in a business** (same page): the owner counts as one; the owner adds the others by name (no logins). Solo covers one person. The database refuses more people than the plan covers.
- **Verified payments only**: a plan becomes active only when PayFast's server tells our server (the ITN webhook at `/api/payfast/notify`) and every check passes. Coming back from PayFast to the website proves nothing and changes nothing.
- **Monthly renewals, failures, grace period, pausing and cancellation**, driven by PayFast's notifications and a daily check (`/api/cron/subscriptions`).
- **Changing plan**: Team applies at once, with the new price from the next payment; Solo applies from the next payment. PayFast is told the new amount through its API.
- **Cancelling**: PayFast stops taking payments at once; the plan keeps working to the end of the month already paid.
- **Payment history** and failed payments on the business's page; all plans and PayFast's notifications for admins at `/admin/subscriptions`.
- **Emails** to the business: plan active, payment failed, plan paused, cancelled, ended (through Resend, like the other emails). PayFast sends its own receipts and card notices too.
- **The app** shows the plan's status only (see "The apps" below).
- **Enforcement** (`SUBSCRIPTIONS_REQUIRED=true`): businesses without a paid-up plan are hidden from search and their page, can't be chosen for new requests and can't accept new requests. They keep their data and can finish jobs already accepted. Off by default.
- **Account deletion** stops the PayFast subscription first (business owner, admin deleting a business or an account), so a deleted business is never charged again.

## Statuses

| Status | Meaning | Paid features |
| --- | --- | --- |
| `pending` | Checkout started; no payment confirmed by PayFast yet. Dropped after 24 hours. | No |
| `active` | Paid up to `current_period_end`. With `cancel_at_period_end`, it ends then. | Yes |
| `payment_failed` | A monthly payment failed; PayFast tries the card again (5 tries over 5 days, per PayFast's help centre). | Yes, until `grace_until` |
| `past_due` | The paid month ended 48 hours ago without a payment. | Yes, until `grace_until` |
| `suspended` | The grace period ended unpaid. A payment makes it active again. After 30 days it's cancelled at PayFast. | No |
| `cancelled` | Ended. Kept as history. | No |

Nothing is ever deleted because of a payment problem. The grace period, overdue window and the rest are settings (below). The rules are in `src/lib/server/billing/lifecycle.ts` and `isEntitled()` in `src/lib/subscriptions.ts`; every path has a test in `tests/lifecycle.test.ts`.

## How a payment is checked

`/api/payfast/notify` → `handlePayfastNotification()` in `src/lib/server/billing/store.ts`, following PayFast's documented ITN checks (and its PHP SDK):

1. **Signature**: MD5 of every posted field in the order received, plus the passphrase. A forged or altered notification fails (tested with a real PayFast-signed notification).
2. **Sender**: the caller's address must be one of PayFast's servers (`www`, `sandbox`, `w1w`, `w2w.payfast.co.za`, looked up each time).
3. **Merchant**: `merchant_id` must be ours.
4. **PayFast confirms it**: the notification is posted back to PayFast's `/eng/query/validate`, which must answer `VALID`.
5. **Amount**: a payment must match the plan's price (or the price of the plan it's moving to); otherwise it's recorded for the team and changes nothing.
6. **Once only**: each notification is stored in `payment_events` under a unique key (PayFast payment id + status). Repeats are answered "already handled". Each payment is stored once in `subscription_payments` (unique PayFast payment id). The subscription and its payment are written together by `apply_subscription_change()`, which refuses a change made from an out-of-date read (`version`), so two notifications at once can't overwrite each other.
7. **Out of order**: each payment adds one month after the last paid month, so late or out-of-order payments still add up; a failure that arrives after the month was paid changes nothing; money taken after cancelling is recorded for the team, not used to restart the plan.

Answers: 200 when done, already done or nothing to do; 400/403 when a check fails (logged in `payment_events` as `rejected`, at most 200 an hour); 5xx when something on our side failed, so PayFast tries again.

On Vercel's production deployment, sandbox mode switches billing off (checkout refused, notifications refused), so free sandbox payments can never unlock anything on the live site.

## Database (migration 9)

`supabase/migrations/20261105090000_business_subscriptions.sql` adds tables only; no existing table or column changes.

- `subscription_plans`: Solo and Team with price and people limit (the same values as `plans` in `src/lib/subscriptions.ts`: change both together).
- `business_subscriptions`: one row per subscription; at most one live one per business (a partial unique index), so double checkouts can't create two. Holds the provider (`payfast`, later `apple`, `google`, or `manual`), the provider's reference (PayFast token, unique), paid-up date, next billing date, grace period, failed count, plan change waiting, and cancellation details (who, when, why). Kept, without the business, if the business is deleted.
- `subscription_payments`: each payment PayFast reported, paid or failed: amounts, PayFast's fee, the month it paid for. Never card details.
- `payment_events`: every notification, with its fields (names and emails, no card details); admins only.
- `business_members`: people in a business besides the owner, with a trigger enforcing the plan's limit.
- `apply_subscription_change()`: the only way the server changes a subscription (service role only).

Access (row level security): owners read their own business's subscriptions, payments and team, and manage their team; admins read everything; nobody but the server (secret key) writes subscriptions, payments or events; customers and signed-out visitors see nothing but the plan list. A trigger keeps subscriptions on business accounts only. `tests/database/subscriptions.test.sql` checks all of this.

## Settings

All server-only. Never put `NEXT_PUBLIC_` in front of them.

| Variable | What it does | Default |
| --- | --- | --- |
| `PAYFAST_MERCHANT_ID` | From PayFast: Settings > Integration (or the sandbox dashboard). | none: billing off |
| `PAYFAST_MERCHANT_KEY` | Same place. | none: billing off |
| `PAYFAST_PASSPHRASE` | The "Salt Passphrase" you set in PayFast's Integration settings. Required for subscriptions. Use letters and digits only. | none: billing off |
| `PAYFAST_MODE` | `sandbox` or `live`. Anything but `live` uses the sandbox. | `sandbox` |
| `SUBSCRIPTIONS_REQUIRED` | `true`: businesses need a paid-up plan to be listed and accept new requests. | off |
| `SUBSCRIPTION_GRACE_DAYS` | Days a business keeps working after a failed or missing payment. | 7 |
| `SUBSCRIPTION_OVERDUE_AFTER_HOURS` | Hours after the paid month ends before it counts as overdue. | 48 |
| `SUBSCRIPTION_PENDING_EXPIRY_HOURS` | Hours an unpaid checkout waits before it's dropped. | 24 |
| `SUBSCRIPTION_CANCEL_SUSPENDED_AFTER_DAYS` | Days paused before it's cancelled at PayFast. 0: never. | 30 |
| `CRON_SECRET` | Already used by the reminders; also protects `/api/cron/subscriptions`. | none |
| `NEXT_PUBLIC_SITE_URL` | Already used; PayFast's return, cancel and notify addresses are built from it, so it must be the public `https://` address. | |

## Setting up PayFast

1. **Sandbox first.** Create a sandbox account at https://sandbox.payfast.co.za. In its Settings > Integration (or developer settings), set a passphrase. Put the sandbox merchant id, key and passphrase in `.env.local` (or a Vercel Preview environment) with `PAYFAST_MODE=sandbox`.
2. **A public address for notifications.** PayFast must reach `https://<your site>/api/payfast/notify`. `localhost` won't work: use a Vercel preview deployment (set `NEXT_PUBLIC_SITE_URL` to it) or a tunnel.
3. **Run migration 9** in the Supabase SQL Editor (see README).
4. **Test** with PayFast's sandbox wallet/test card: choose a plan, pay, and check the plan turns active (the page updates by itself) and the payment shows. Then cancel, and check the plan says "Cancelled: ends soon" and `/admin/subscriptions` lists the notifications. See "Sandbox test plan" below.
5. **Live.** On the live PayFast account: verify the business, enable **Recurring Billing** (Settings > Recurring Billing, per PayFast's help centre), set the passphrase, and copy the live merchant id and key. In Vercel's Production environment set the three `PAYFAST_*` values and `PAYFAST_MODE=live`. Make one real R 80 payment with your own card, check it, then cancel it (PayFast refunds are done in its dashboard).
6. **Switch enforcement on** (`SUBSCRIPTIONS_REQUIRED=true`) only once you've told existing businesses and they've had time to subscribe.

The daily check runs from `vercel.json` at 04:00 UTC (06:00 in South Africa).

### Sandbox test plan

| Case | How | Expect |
| --- | --- | --- |
| Successful payment | Choose Solo, pay in the sandbox | Plan active, one payment, `payment_events` shows `processed` |
| Duplicate notification | Re-send the ITN from PayFast's sandbox (or replay the same POST) | Second one `ignored`/"Already handled"; still one payment |
| Forged notification | POST to `/api/payfast/notify` with a changed amount | 400, `rejected`, nothing changes |
| Failed payment | Use the sandbox's failing card option, if offered | `payment_failed`, grace date shown, email sent |
| Renewal | Sandbox subscriptions can be charged from the sandbox dashboard | Paid-until moves one month |
| Cancellation | Cancel on the page | PayFast subscription cancelled; plan runs to the end of the month |
| Plan change | Add a person, move to Team; then back to Solo | Amount updated at PayFast; Solo applies at the next payment |

Not tested yet against the real sandbox (the build environment couldn't reach PayFast): exactly which fields PayFast's subscription notifications carry for failed and cancelled payments, and the shape of its API's fetch answer. The code reads them defensively; check them during sandbox testing.

## The apps

The app shows the plan's name and status and, when the plan isn't active, says so with the support email. It has **no prices, buy buttons, or links or directions to where plans are sold**:

- **Google Play** allows "consumption-only" apps: a user can log in and use what they paid for elsewhere, provided nothing can be bought in the app (Payments policy FAQ, answer 10281818).
- **Apple** requires in-app purchase for unlocking features (3.1.1). The closest exception is 3.1.3(f), free stand-alone companion apps to paid web-based tools, which can't contain purchasing or calls to action to buy outside the app. 3.1.3(b) (multiplatform) would also need the plan on sale as an in-app purchase; 3.1.3(c) (enterprise) is for sales to organisations for their employees, not this. If Apple's reviewer objects, the answer is to add Apple's in-app purchase for the same plans.

The backend is ready for that: a subscription has a `provider`, and `isEntitled()` doesn't care which one. Apple or Google purchases would add a verification endpoint (App Store Server Notifications / Google Real-time developer notifications) that writes the same `business_subscriptions` row with `provider` `apple` or `google`. That needs a development build (in-app purchase libraries don't run in Expo Go) and store products, so it waits for a decision.

## Code map

- `src/lib/subscriptions.ts`: plans, statuses, labels, `isEntitled()` (shared with the app).
- `src/lib/server/billing/payfast.ts`: checkout form and signature, ITN checks, PayFast's API (cancel, update amount, fetch).
- `src/lib/server/billing/lifecycle.ts`: what each notification, cancellation, plan change and day does (pure functions).
- `src/lib/server/billing/store.ts`: the database side, the webhook handler, checkout, cancel, plan change, daily check.
- `src/lib/server/billing/entitlements.ts`: `canTakeNewWork()` (accepting requests) and `listableBusinessIds()` (the catalog).
- `src/lib/server/billing/settings.ts`: the settings above.
- `src/app/business/subscription/`: the page. `src/app/admin/subscriptions/`: the admin page.
- `src/app/api/payfast/notify/route.ts`, `src/app/api/cron/subscriptions/route.ts`, `src/app/api/v1/business/subscription/route.ts`.
- Tests: `tests/payfast.test.ts`, `tests/lifecycle.test.ts` (`npm test`), `tests/database/` (`npm run test:db`).
