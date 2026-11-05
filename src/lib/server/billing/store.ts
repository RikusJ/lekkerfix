import "server-only";
import { revalidateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSecretClient } from "@/lib/supabase/server";
import {
  getPlan,
  isEntitled,
  liveStatuses,
  planFits,
  type Plan,
  type PlanCode,
  type SubscriptionPayment,
  type SubscriptionSummary,
} from "@/lib/subscriptions";
import type { OwnBusiness } from "@/lib/types";
import { CATALOG_TAG } from "../catalog";
import * as notify from "../notify";
import {
  decideCancel,
  decideNotice,
  decidePlanChange,
  sweep,
  type PaymentInsert,
  type SubscriptionPatch,
  type SubscriptionRow,
} from "./lifecycle";
import {
  cancelSubscription,
  confirmWithPayfast,
  fetchSubscription,
  isPayfastAddress,
  itnParamString,
  itnSignatureValid,
  processUrl,
  readFetchedSubscription,
  readItn,
  subscriptionCheckoutFields,
  updateCardUrl,
  updateSubscriptionAmount,
  type ItnEvent,
} from "./payfast";
import { billingProblem, billingSettings, payfastConfig, siteUrl, subscriptionsRequired } from "./settings";

// Business subscriptions in the database: reading them for the dashboard,
// starting a PayFast checkout, handling PayFast's notifications, cancelling,
// changing plan and the daily check. Every change goes through
// apply_subscription_change (supabase/migrations, part 9), which writes the
// subscription and its payment together and refuses a change made from an
// out-of-date read. docs/subscriptions.md explains the whole flow.

const SUB_COLUMNS =
  "id, business_id, plan_code, amount_cents, provider, status, checkout_ref, provider_ref, pending_plan_code, current_period_start, current_period_end, next_billing_date, failed_payments, last_failed_at, grace_until, suspended_at, cancel_at_period_end, cancel_requested_at, cancelled_at, cancelled_by, cancel_reason, activated_at, version, created_at";

function fail(what: string, error: { message: string }): never {
  throw new Error(`${what}: ${error.message}`);
}

export function toSummary(row: SubscriptionRow): SubscriptionSummary {
  return {
    id: row.id,
    plan: row.plan_code,
    amountCents: row.amount_cents,
    status: row.status,
    provider: row.provider,
    paidUntil: row.current_period_end,
    nextBillingDate: row.status === "cancelled" || row.cancel_at_period_end ? null : row.next_billing_date,
    graceUntil: row.grace_until,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    cancelledAt: row.cancelled_at,
    nextPlan: row.pending_plan_code,
    failedPayments: row.failed_payments,
    createdAt: row.created_at,
  };
}

// The business's subscription: its live one, or else its latest ended one.
// Read with the caller's client, so row level security applies.
async function currentRow(db: SupabaseClient, businessId: string): Promise<SubscriptionRow | null> {
  const { data, error } = await db
    .from("business_subscriptions")
    .select(SUB_COLUMNS)
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) fail("Couldn't load the subscription", error);
  const rows = (data ?? []) as SubscriptionRow[];
  return rows.find((r) => liveStatuses.includes(r.status)) ?? rows[0] ?? null;
}

async function rowById(id: string) {
  const { data, error } = await createSecretClient().from("business_subscriptions").select(SUB_COLUMNS).eq("id", id).maybeSingle();
  if (error) fail("Couldn't load the subscription", error);
  return data as SubscriptionRow | null;
}

export type BillingOverview = {
  subscription: SubscriptionSummary | null;
  payments: SubscriptionPayment[];
  people: Person[];
  // People working in the business, the owner included.
  activePeople: number;
  // Whether the paid features work now.
  entitled: boolean;
  // Whether a subscription is needed at all yet (SUBSCRIPTIONS_REQUIRED).
  required: boolean;
  // Why checkout can't start now, if it can't (PayFast not set up).
  unavailable: string | null;
};

export type Person = { id: string; name: string; role: string; active: boolean };

export async function billingOverview(db: SupabaseClient, business: OwnBusiness): Promise<BillingOverview> {
  const [row, payments, people] = await Promise.all([
    currentRow(db, business.id),
    db
      .from("subscription_payments")
      .select("id, status, amount_cents, plan_code, period_start, period_end, occurred_at")
      .eq("business_id", business.id)
      .order("occurred_at", { ascending: false })
      .limit(24),
    peopleOf(db, business.id),
  ]);
  if (payments.error) fail("Couldn't load the payments", payments.error);
  const subscription = row ? toSummary(row) : null;
  return {
    subscription,
    payments: (
      (payments.data ?? []) as {
        id: string;
        status: "complete" | "failed";
        amount_cents: number;
        plan_code: PlanCode | null;
        period_start: string | null;
        period_end: string | null;
        occurred_at: string;
      }[]
    ).map((p) => ({
      id: p.id,
      status: p.status,
      amountCents: p.amount_cents,
      plan: p.plan_code,
      periodStart: p.period_start,
      periodEnd: p.period_end,
      at: p.occurred_at,
    })),
    people,
    activePeople: 1 + people.filter((p) => p.active).length,
    entitled: isEntitled(subscription),
    required: subscriptionsRequired(),
    unavailable: billingProblem(),
  };
}

function catalogChanged() {
  try {
    revalidateTag(CATALOG_TAG, { expire: 0 });
  } catch (error) {
    console.error("Couldn't refresh the catalog:", error);
  }
}

// --- People ------------------------------------------------------------------

export async function peopleOf(db: SupabaseClient, businessId: string): Promise<Person[]> {
  const { data, error } = await db
    .from("business_members")
    .select("id, name, role, active")
    .eq("business_id", businessId)
    .order("created_at");
  if (error) fail("Couldn't load the people in the business", error);
  return (data ?? []) as Person[];
}

// The database refuses a person the plan doesn't cover, with this message.
const PLAN_LIMIT = /Your plan covers .*/;

export async function addPerson(db: SupabaseClient, businessId: string, name: string, role: string) {
  const { error } = await db.from("business_members").insert({ business_id: businessId, name, role });
  if (!error) return null;
  const limit = PLAN_LIMIT.exec(error.message)?.[0];
  if (limit || /up to 50 people/.test(error.message)) return limit ?? "A business can list up to 50 people.";
  fail("Couldn't add the person", error);
}

export async function setPersonActive(db: SupabaseClient, businessId: string, id: string, active: boolean) {
  const { data, error } = await db
    .from("business_members")
    .update({ active })
    .eq("id", id)
    .eq("business_id", businessId)
    .select("id");
  if (error) {
    const limit = PLAN_LIMIT.exec(error.message)?.[0];
    if (limit) return limit;
    fail("Couldn't change the person", error);
  }
  return (data ?? []).length ? null : "We can't find that person. Reload the page.";
}

export async function removePerson(db: SupabaseClient, businessId: string, id: string) {
  const { error } = await db.from("business_members").delete().eq("id", id).eq("business_id", businessId);
  if (error) fail("Couldn't remove the person", error);
}

// --- Applying changes ----------------------------------------------------------

type Change = { patch: SubscriptionPatch; payment: PaymentInsert | null } | null;

// Reads the subscription, works out the change and applies it, trying again
// if something else changed it in between. Returns the row before and
// after, or null when there was nothing to do.
async function change(id: string, decide: (row: SubscriptionRow) => Change) {
  const db = createSecretClient();
  for (let attempt = 0; attempt < 5; attempt++) {
    const before = await rowById(id);
    if (!before) return null;
    const next = decide(before);
    if (!next) return { before, after: before, result: "none" as const };
    const { data, error } = await db.rpc("apply_subscription_change", {
      p_id: id,
      p_version: before.version,
      p_patch: next.patch,
      p_payment: next.payment,
    });
    if (error) fail("Couldn't save the subscription", error);
    if (data === "stale") continue;
    const after = (await rowById(id)) ?? before;
    return { before, after, result: data as "applied" | "duplicate" };
  }
  throw new Error(`Subscription ${id} kept changing; try again.`);
}

// What a change means for the business: refresh the catalog when it can
// (or can't any more) be listed, and email them.
function afterChange(before: SubscriptionRow, after: SubscriptionRow) {
  const wasEntitled = isEntitled(toSummary(before));
  const nowEntitled = isEntitled(toSummary(after));
  if (wasEntitled !== nowEntitled && subscriptionsRequired()) catalogChanged();
  if (!after.business_id) return;
  if (before.status === "pending" && after.status === "active") notify.subscriptionStarted(after.business_id, after.plan_code);
  else if (after.status === "payment_failed" && after.failed_payments > before.failed_payments)
    notify.subscriptionPaymentFailed(after.business_id, after.grace_until);
  else if (before.status !== "suspended" && after.status === "suspended") notify.subscriptionSuspended(after.business_id);
  else if (before.status !== "cancelled" && after.status === "cancelled" && before.status !== "pending")
    notify.subscriptionEnded(after.business_id);
}

// --- Checkout ------------------------------------------------------------------

export type CheckoutForm = { action: string; fields: [string, string][] };

// Starts (or restarts) a checkout for the business's chosen plan. The
// subscription waits as pending until PayFast confirms the first payment to
// the webhook; the browser coming back from PayFast proves nothing.
export async function startCheckout(
  business: OwnBusiness,
  owner: { name: string; email: string },
  planCode: PlanCode,
  activePeople: number,
): Promise<{ form: CheckoutForm } | { error: string }> {
  const problem = billingProblem();
  const config = payfastConfig();
  if (problem || !config) return { error: "Payments aren't switched on yet. Please try again later." };
  const plan = getPlan(planCode);
  if (!plan) return { error: "Choose Solo or Team." };
  if (business.status !== "approved") {
    return { error: "You can choose a plan once LekkerFix has approved your business." };
  }
  if (!planFits(plan, activePeople)) {
    return {
      error: `Solo is for one person and you have ${activePeople} people in your business. Choose Team, or mark people who no longer work with you as inactive.`,
    };
  }

  const db = createSecretClient();
  let row = await currentRow(db, business.id);
  if (row && ["active", "payment_failed", "past_due"].includes(row.status)) {
    return { error: "You already have a plan. Change or cancel it below." };
  }
  // A plan paused for non-payment is replaced: stop it at PayFast first so
  // the old card isn't tried again.
  if (row && row.status === "suspended") {
    const stopped = await stopAtProvider(row);
    if (!stopped) return { error: "We couldn't stop your old plan at PayFast. Please try again in a moment." };
    const at = new Date();
    await change(row.id, (r) => ({
      patch: { ...decideCancel(r, at, "Replaced by a new plan", "business"), status: "cancelled", cancelled_at: at.toISOString() },
      payment: null,
    }));
    row = null;
  }

  if (row?.status === "pending") {
    // Same checkout, possibly another plan: one pending subscription only.
    if (row.plan_code !== plan.code) {
      await change(row.id, () => ({ patch: { plan_code: plan.code, amount_cents: plan.amountCents }, payment: null }));
    }
  } else {
    const { error } = await db.from("business_subscriptions").insert({
      business_id: business.id,
      business_name: business.name,
      plan_code: plan.code,
      amount_cents: plan.amountCents,
      provider: "payfast",
      status: "pending",
    });
    // Another tab started one at the same moment: use that.
    if (error && error.code !== "23505") fail("Couldn't start the subscription", error);
  }
  row = await currentRow(db, business.id);
  if (!row || row.status !== "pending") return { error: "Something changed. Reload the page and try again." };

  const [firstName, ...rest] = (owner.name || business.contactName).trim().split(/\s+/);
  const base = siteUrl();
  return {
    form: {
      action: processUrl(config),
      fields: subscriptionCheckoutFields(config, {
        returnUrl: `${base}/business/subscription?checkout=done`,
        cancelUrl: `${base}/business/subscription?checkout=cancelled`,
        notifyUrl: `${base}/api/payfast/notify`,
        firstName: firstName || business.name,
        lastName: rest.join(" ") || business.name,
        email: owner.email || business.email,
        reference: row.checkout_ref,
        amountCents: plan.amountCents,
        itemName: `LekkerFix ${plan.name} plan`,
        itemDescription: `${business.name}: LekkerFix ${plan.name}, monthly until cancelled`,
        subscriptionId: row.id,
        plan: plan.code,
        billingDate: new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 10),
      }),
    },
  };
}

// --- PayFast notifications (ITN) -------------------------------------------------

type NotifyResult = { status: number; body: string };

// Kept for the LekkerFix team to see, up to 200 an hour, so junk posted to
// the webhook can't fill the database.
async function recordRejected(pairs: [string, string][], detail: string) {
  console.warn(`PayFast notification rejected: ${detail}`);
  const db = createSecretClient();
  const allowed = await db.rpc("take_rate_limit", { p_key: "payfast:rejected", p_limit: 200, p_window_seconds: 3600 });
  if (allowed.data === false) return;
  const { error } = await db
    .from("payment_events")
    .insert({
      provider: "payfast",
      event_key: null,
      kind: (pairs.find(([k]) => k === "payment_status")?.[1] ?? "").slice(0, 40),
      status: "rejected",
      detail: detail.slice(0, 500),
      payload: Object.fromEntries(pairs.map(([k, v]) => [k.slice(0, 60), v.slice(0, 500)]).slice(0, 60)),
      processed_at: new Date().toISOString(),
    });
  if (error) console.error("Couldn't record a rejected PayFast notification:", error.message);
}

function eventKey(event: ItnEvent) {
  return event.paymentId ? `${event.paymentId}:${event.status}` : event.token ? `token:${event.token}:${event.status}` : "";
}

// Handles a notification PayFast posted to /api/payfast/notify. Every check
// in PayFast's docs, in order: the signature (with the passphrase), that it
// came from PayFast's servers, that it's for our merchant account, and
// PayFast's own confirmation that it sent it. Only then is anything
// changed, once per notification however often it arrives.
//
// Answers 200 when done (or already done, or nothing to do), 400/403 for
// notifications that fail the checks (PayFast gives up on those), and 5xx
// when something on our side failed, so PayFast sends it again later.
export async function handlePayfastNotification(rawBody: string, ip: string): Promise<NotifyResult> {
  const problem = billingProblem();
  const config = payfastConfig();
  if (problem || !config) {
    console.error(`PayFast notification refused: ${problem}`);
    return { status: 503, body: "Billing is not configured" };
  }

  const pairs = [...new URLSearchParams(rawBody).entries()] as [string, string][];
  if (!pairs.length) return { status: 400, body: "Empty notification" };

  if (!itnSignatureValid(pairs, config.passphrase)) {
    await recordRejected(pairs, "signature does not match");
    return { status: 400, body: "Invalid signature" };
  }
  if (!(await isPayfastAddress(ip))) {
    await recordRejected(pairs, `not from a PayFast address (${ip || "unknown"})`);
    return { status: 403, body: "Unknown sender" };
  }
  const event = readItn(pairs);
  if (event.merchantId !== config.merchantId) {
    await recordRejected(pairs, "for another merchant account");
    return { status: 400, body: "Wrong merchant" };
  }
  let confirmed: boolean;
  try {
    confirmed = await confirmWithPayfast(config, itnParamString(pairs));
  } catch (error) {
    console.error("Couldn't confirm a PayFast notification:", error);
    return { status: 503, body: "Could not confirm with PayFast" };
  }
  if (!confirmed) {
    await recordRejected(pairs, "PayFast did not confirm it");
    return { status: 400, body: "Not confirmed" };
  }

  const key = eventKey(event);
  if (!key) {
    await recordRejected(pairs, "no payment id or token");
    return { status: 400, body: "Nothing to identify" };
  }
  const db = createSecretClient();
  const payload = Object.fromEntries(pairs.filter(([k]) => k !== "signature"));

  // Claim the notification. A repeat of one already handled is answered
  // straight away; one another request is handling now is answered with an
  // error, so PayFast sends it again later.
  const inserted = await db
    .from("payment_events")
    .insert({ provider: "payfast", event_key: key, kind: event.status.slice(0, 40), payload, status: "received" })
    .select("id")
    .maybeSingle();
  let eventId = (inserted.data as { id: string } | null)?.id ?? null;
  if (inserted.error && inserted.error.code !== "23505") fail("Couldn't record the notification", inserted.error);
  if (!eventId) {
    const stuckBefore = new Date(Date.now() - 2 * 60_000).toISOString();
    const retaken = await db
      .from("payment_events")
      .update({ status: "received", received_at: new Date().toISOString(), payload })
      .eq("provider", "payfast")
      .eq("event_key", key)
      .or(`status.eq.failed,and(status.eq.received,received_at.lt."${stuckBefore}")`)
      .select("id, attempts")
      .maybeSingle();
    if (retaken.error) fail("Couldn't record the notification", retaken.error);
    const again = retaken.data as { id: string; attempts: number } | null;
    if (!again) {
      const existing = await db.from("payment_events").select("status").eq("provider", "payfast").eq("event_key", key).maybeSingle();
      const status = (existing.data as { status: string } | null)?.status;
      return status === "received"
        ? { status: 409, body: "Being handled" }
        : { status: 200, body: "Already handled" };
    }
    eventId = again.id;
    await db.from("payment_events").update({ attempts: again.attempts + 1 }).eq("id", eventId);
  }

  const finish = async (status: "processed" | "ignored" | "failed", detail: string, subscriptionId: string | null) => {
    const { error } = await db
      .from("payment_events")
      .update({ status, detail: detail.slice(0, 500), subscription_id: subscriptionId, processed_at: new Date().toISOString() })
      .eq("id", eventId);
    if (error) console.error("Couldn't update the notification record:", error.message);
  };

  try {
    const row = await findSubscription(event);
    if (!row) {
      await finish("ignored", "no matching subscription", null);
      return { status: 200, body: "No matching subscription" };
    }
    const settings = billingSettings();
    let note = "";
    let ignored = false;
    const done = await change(row.id, (current) => {
      const decision = decideNotice(current, event, new Date(), settings, (p) => getPlan(p)?.amountCents);
      note = decision.note;
      ignored = decision.action === "ignore";
      if (decision.action === "ignore") return decision.payment ? { patch: {}, payment: decision.payment } : null;
      return { patch: decision.patch, payment: decision.payment };
    });
    if (done?.result === "duplicate") {
      await finish("ignored", `payment already recorded (${note})`, row.id);
      return { status: 200, body: "Already recorded" };
    }
    await finish(ignored ? "ignored" : "processed", note, row.id);
    if (done && done.result === "applied") afterChange(done.before, done.after);
    return { status: 200, body: "OK" };
  } catch (error) {
    console.error("Couldn't process a PayFast notification:", error);
    await finish("failed", error instanceof Error ? error.message : "error", null);
    return { status: 500, body: "Error" };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Our reference first (m_payment_id), then PayFast's token, then the id in
// custom_str1. All three were signed, so any of them is trustworthy.
async function findSubscription(event: ItnEvent) {
  const db = createSecretClient();
  const tries: [string, string][] = [];
  if (UUID.test(event.reference)) tries.push(["checkout_ref", event.reference]);
  if (event.token) tries.push(["provider_ref", event.token]);
  if (UUID.test(event.subscriptionId)) tries.push(["id", event.subscriptionId]);
  for (const [column, value] of tries) {
    const { data, error } = await db.from("business_subscriptions").select(SUB_COLUMNS).eq(column, value).maybeSingle();
    if (error) fail("Couldn't find the subscription", error);
    if (data) return data as SubscriptionRow;
  }
  return null;
}

// --- The business's own changes ---------------------------------------------------

// Stops payments at PayFast. True when PayFast confirmed, or when there's
// nothing at PayFast to stop.
async function stopAtProvider(row: SubscriptionRow) {
  if (row.provider !== "payfast" || !row.provider_ref) return true;
  const config = payfastConfig();
  if (!config) return false;
  try {
    const result = await cancelSubscription(config, row.provider_ref);
    // Already cancelled at PayFast counts as stopped.
    return result.ok || /cancel/i.test(JSON.stringify(result.body));
  } catch (error) {
    console.error("Couldn't cancel at PayFast:", error);
    return false;
  }
}

// The business cancels. No fees: PayFast stops taking payments now, and the
// plan keeps working to the end of the month already paid.
export async function cancelOwnSubscription(business: OwnBusiness, reason: string) {
  const row = await currentRow(createSecretClient(), business.id);
  if (!row || !liveStatuses.includes(row.status) || row.cancel_at_period_end) return "You don't have a plan to cancel.";
  if (!(await stopAtProvider(row))) return "We couldn't reach PayFast to stop your payments. Please try again in a few minutes.";
  const done = await change(row.id, (r) => ({ patch: decideCancel(r, new Date(), reason, "business"), payment: null }));
  if (done?.result === "applied") afterChange(done.before, done.after);
  if (done && done.after.status !== "cancelled" && done.after.business_id) {
    notify.subscriptionCancelling(done.after.business_id, done.after.current_period_end);
  }
  return null;
}

// Moves to the other plan. Team applies at once; Solo from the next payment.
// PayFast is told the new monthly amount first.
export async function changeOwnPlan(business: OwnBusiness, to: PlanCode, activePeople: number) {
  const plan: Plan | undefined = getPlan(to);
  if (!plan) return { error: "Choose Solo or Team." };
  if (!planFits(plan, activePeople)) {
    return {
      error: `Solo is for one person. Mark the other ${activePeople - 1 === 1 ? "person" : "people"} in your business as no longer working with you first.`,
    };
  }
  const row = await currentRow(createSecretClient(), business.id);
  if (!row || !["active", "payment_failed", "past_due"].includes(row.status)) return { error: "You don't have an active plan to change." };
  const decided = decidePlanChange(row, plan.code, plan.amountCents);
  if ("error" in decided) return decided;

  // The amount PayFast should charge next: the new plan's, or the current
  // one's when a waiting move to Solo is undone.
  const nextAmount = decided.patch.pending_plan_code ? plan.amountCents : (decided.patch.amount_cents ?? row.amount_cents);
  if (row.provider === "payfast" && row.provider_ref) {
    const config = payfastConfig();
    if (!config) return { error: "Payments aren't switched on yet. Please try again later." };
    const result = await updateSubscriptionAmount(config, row.provider_ref, nextAmount).catch((error) => {
      console.error("Couldn't update the amount at PayFast:", error);
      return null;
    });
    if (!result?.ok) return { error: "We couldn't reach PayFast to change your plan. Please try again in a few minutes." };
  }
  const done = await change(row.id, () => ({ patch: decided.patch, payment: null }));
  if (done?.result === "applied") afterChange(done.before, done.after);
  return { when: decided.when };
}

// The page where the business gives PayFast a new card (live only).
export async function updateCardLink(business: OwnBusiness) {
  const config = payfastConfig();
  const row = await currentRow(createSecretClient(), business.id);
  if (!config || config.sandbox || !row?.provider_ref || row.provider !== "payfast") return null;
  return updateCardUrl(config, row.provider_ref, `${siteUrl()}/business/subscription`);
}

// Before a business account is deleted: stop its payments at PayFast, so a
// deleted business is never charged again. False when PayFast couldn't be
// reached (the deletion then waits).
export async function stopBillingForDeletion(businessId: string) {
  const row = await currentRow(createSecretClient(), businessId);
  if (!row || !liveStatuses.includes(row.status)) return true;
  if (!(await stopAtProvider(row))) return false;
  await change(row.id, (r) =>
    r.status === "cancelled"
      ? null
      : { patch: { ...decideCancel(r, new Date(), "Account deleted", "business"), status: "cancelled", cancelled_at: new Date().toISOString() }, payment: null },
  );
  return true;
}

// --- The daily check ------------------------------------------------------------

// Run once a day (vercel.json -> /api/cron/subscriptions): moves
// subscriptions along when time passes without news from PayFast, and asks
// PayFast about overdue ones in case a cancellation was missed.
export async function runDailyBillingCheck(now = new Date()) {
  const db = createSecretClient();
  const settings = billingSettings();
  const config = payfastConfig();
  const counts = { checked: 0, changed: 0, synced: 0, errors: 0 };
  for (let from = 0; ; from += 500) {
    const { data, error } = await db
      .from("business_subscriptions")
      .select("id")
      .neq("status", "cancelled")
      .order("id")
      .range(from, from + 499);
    if (error) fail("Couldn't load subscriptions", error);
    const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
    for (const id of ids) {
      counts.checked++;
      try {
        let cancelAtProvider = false;
        let current = await rowById(id);
        // Overdue at PayFast's side too? Ask, once a day.
        if (current && config && current.provider === "payfast" && current.provider_ref && ["past_due", "payment_failed"].includes(current.status)) {
          const fetched = await fetchSubscription(config, current.provider_ref).catch(() => null);
          if (fetched?.ok) {
            counts.synced++;
            const info = readFetchedSubscription(fetched.body);
            if (info.statusText.includes("CANCEL")) {
              const done = await change(id, (r) => {
                const d = decideNotice(r, { status: "CANCELLED", paymentId: "", amountCents: NaN, feeCents: NaN, netCents: NaN, token: r.provider_ref ?? "" }, now, settings, (p) => getPlan(p)?.amountCents);
                return d.action === "apply" ? { patch: d.patch, payment: null } : null;
              });
              if (done?.result === "applied") {
                counts.changed++;
                afterChange(done.before, done.after);
                current = done.after;
              }
            }
          }
        }
        const done = await change(id, (r) => {
          const s = sweep(r, now, settings);
          cancelAtProvider = Boolean(s?.cancelAtProvider);
          return s ? { patch: s.patch, payment: null } : null;
        });
        if (done?.result === "applied") {
          counts.changed++;
          if (cancelAtProvider) await stopAtProvider(done.before);
          afterChange(done.before, done.after);
        }
      } catch (err) {
        counts.errors++;
        console.error(`Daily billing check failed for subscription ${id}:`, err);
      }
    }
    if (ids.length < 500) break;
  }
  if (counts.changed && subscriptionsRequired()) catalogChanged();
  return counts;
}

// --- Admin -----------------------------------------------------------------------

export type AdminSubscription = SubscriptionSummary & { businessId: string | null; businessName: string };

export async function adminSubscriptions(db: SupabaseClient): Promise<AdminSubscription[]> {
  const { data, error } = await db
    .from("business_subscriptions")
    .select(`${SUB_COLUMNS}, business_name`)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) fail("Couldn't load subscriptions", error);
  return ((data ?? []) as (SubscriptionRow & { business_name: string })[]).map((row) => ({
    ...toSummary(row),
    businessId: row.business_id,
    businessName: row.business_name,
  }));
}

export type AdminPaymentEvent = { id: string; kind: string; status: string; detail: string; receivedAt: string };

export async function adminPaymentEvents(db: SupabaseClient): Promise<AdminPaymentEvent[]> {
  const { data, error } = await db
    .from("payment_events")
    .select("id, kind, status, detail, received_at")
    .order("received_at", { ascending: false })
    .limit(50);
  if (error) fail("Couldn't load payment notifications", error);
  return ((data ?? []) as { id: string; kind: string; status: string; detail: string; received_at: string }[]).map((e) => ({
    id: e.id,
    kind: e.kind,
    status: e.status,
    detail: e.detail,
    receivedAt: e.received_at,
  }));
}
