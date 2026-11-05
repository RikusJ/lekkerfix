// The subscription lifecycle as pure functions: given a subscription and a
// verified PayFast notification (or the time of day), what changes. The
// database code (store.ts) applies the result in one transaction and the
// tests (tests/) check every path. No database, no network, no clock: the
// caller passes `now`.
//
// Not marked server-only so the tests can import it.
import type { PlanCode, SubscriptionProvider, SubscriptionStatus } from "../../subscriptions";

// A business_subscriptions row (supabase/migrations/20261105090000_business_subscriptions.sql).
export type SubscriptionRow = {
  id: string;
  business_id: string | null;
  plan_code: PlanCode;
  amount_cents: number;
  provider: SubscriptionProvider;
  status: SubscriptionStatus;
  checkout_ref: string;
  provider_ref: string | null;
  pending_plan_code: PlanCode | null;
  current_period_start: string | null;
  current_period_end: string | null;
  next_billing_date: string | null;
  failed_payments: number;
  last_failed_at: string | null;
  grace_until: string | null;
  suspended_at: string | null;
  cancel_at_period_end: boolean;
  cancel_requested_at: string | null;
  cancelled_at: string | null;
  cancelled_by: "business" | "admin" | "provider" | "system" | null;
  cancel_reason: string;
  activated_at: string | null;
  version: number;
  created_at: string;
};

export type SubscriptionPatch = Partial<
  Pick<
    SubscriptionRow,
    | "plan_code"
    | "amount_cents"
    | "status"
    | "provider_ref"
    | "pending_plan_code"
    | "current_period_start"
    | "current_period_end"
    | "next_billing_date"
    | "failed_payments"
    | "last_failed_at"
    | "grace_until"
    | "suspended_at"
    | "cancel_at_period_end"
    | "cancel_requested_at"
    | "cancelled_at"
    | "cancelled_by"
    | "cancel_reason"
    | "activated_at"
  >
>;

// A subscription_payments row to add.
export type PaymentInsert = {
  subscription_id: string;
  business_id: string | null;
  provider: SubscriptionProvider;
  provider_payment_id: string;
  status: "complete" | "failed";
  plan_code: PlanCode | null;
  amount_cents: number;
  fee_cents: number | null;
  net_cents: number | null;
  period_start: string | null;
  period_end: string | null;
  occurred_at: string;
};

export type BillingSettings = {
  // Days a business keeps its paid features after a payment fails or its
  // month runs out unpaid. PayFast itself tries a failed card again (5
  // tries over 5 days), so this should be longer than that.
  graceDays: number;
  // Hours after the paid month ends before an unpaid subscription counts as
  // overdue: PayFast takes the payment on the day and tells us shortly
  // after, so this leaves room for a slow notification.
  overdueAfterHours: number;
  // Hours a checkout can wait for its first payment before it's dropped.
  pendingExpiryHours: number;
  // Days a subscription stays paused for non-payment before LekkerFix
  // cancels it at PayFast (so PayFast stops trying the card). 0: never.
  cancelSuspendedAfterDays: number;
};

export const defaultSettings: BillingSettings = {
  graceDays: 7,
  overdueAfterHours: 48,
  pendingExpiryHours: 24,
  cancelSuspendedAfterDays: 30,
};

// The notification fields the lifecycle needs (see payfast.ts readItn).
export type PaymentNotice = {
  status: string; // COMPLETE, FAILED, CANCELLED, PENDING
  paymentId: string;
  amountCents: number;
  feeCents: number;
  netCents: number;
  token: string;
};

export type Decision =
  | { action: "apply"; patch: SubscriptionPatch; payment: PaymentInsert | null; note: string }
  | { action: "ignore"; payment: PaymentInsert | null; note: string };

const DAY = 86_400_000;

// One calendar month later, keeping the time; the 31st becomes the last day
// of a shorter month.
export function addMonths(iso: string, months = 1) {
  const d = new Date(iso);
  const day = d.getUTCDate();
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return target.toISOString();
}

function addDays(iso: string, days: number) {
  return new Date(Date.parse(iso) + days * DAY).toISOString();
}

// The South African date of a moment (UTC+2), as YYYY-MM-DD.
export function sastDate(iso: string) {
  return new Date(Date.parse(iso) + 2 * 3600_000).toISOString().slice(0, 10);
}

function later(a: string | null, b: string) {
  return a && Date.parse(a) > Date.parse(b) ? a : b;
}

// What a verified PayFast notification does to its subscription.
// `planAmount` gives a plan's monthly price, for checking amounts.
export function decideNotice(
  sub: SubscriptionRow,
  notice: PaymentNotice,
  now: Date,
  settings: BillingSettings,
  planAmount: (plan: PlanCode) => number | undefined,
): Decision {
  const at = now.toISOString();
  const status = notice.status.toUpperCase();

  // A notification for another PayFast subscription than the one this row
  // already has. Never move a subscription between tokens.
  if (notice.token && sub.provider_ref && notice.token !== sub.provider_ref) {
    return { action: "ignore", payment: null, note: "token does not match this subscription" };
  }
  if (sub.provider !== "payfast") return { action: "ignore", payment: null, note: "not a PayFast subscription" };

  const payment = (kind: "complete" | "failed", periodStart: string | null, periodEnd: string | null, plan: PlanCode | null): PaymentInsert | null =>
    notice.paymentId
      ? {
          subscription_id: sub.id,
          business_id: sub.business_id,
          provider: "payfast",
          provider_payment_id: notice.paymentId,
          status: kind,
          plan_code: plan,
          amount_cents: Number.isFinite(notice.amountCents) ? notice.amountCents : 0,
          fee_cents: Number.isFinite(notice.feeCents) ? notice.feeCents : null,
          net_cents: Number.isFinite(notice.netCents) ? notice.netCents : null,
          period_start: periodStart,
          period_end: periodEnd,
          occurred_at: at,
        }
      : null;

  if (status === "COMPLETE") {
    if (!notice.paymentId) return { action: "ignore", payment: null, note: "payment without a PayFast payment id" };
    // The amount must be this plan's price, or the price of the plan it's
    // moving to (PayFast charges the new price from the next payment on).
    const allowed = new Set([sub.amount_cents]);
    if (sub.pending_plan_code) allowed.add(planAmount(sub.pending_plan_code) ?? -1);
    if (!allowed.has(notice.amountCents)) {
      return {
        action: "ignore",
        payment: payment("complete", null, null, null),
        note: `amount ${notice.amountCents} does not match the plan (${[...allowed].join(" or ")}); left for the LekkerFix team`,
      };
    }

    // Money PayFast took after the subscription ended: keep the record for
    // the LekkerFix team to refund or reinstate, without restarting it.
    if (sub.status === "cancelled") {
      return { action: "ignore", payment: payment("complete", null, null, sub.plan_code), note: "paid after cancellation; left for the LekkerFix team" };
    }

    // Each payment buys one month, following on from the last paid month,
    // so late or out-of-order notifications still add up. After a long
    // unpaid gap the month starts now.
    const end = sub.current_period_end;
    const start = end && Date.parse(end) >= now.getTime() - (settings.graceDays + 31) * DAY ? end : at;
    const periodEnd = addMonths(start);
    const first = sub.status === "pending";

    // A move to Solo waits for the next payment.
    const moving = !first && sub.pending_plan_code && notice.amountCents === planAmount(sub.pending_plan_code);
    const plan = moving ? sub.pending_plan_code! : sub.plan_code;

    const patch: SubscriptionPatch = {
      status: "active",
      current_period_start: start,
      current_period_end: later(end, periodEnd),
      next_billing_date: sub.cancel_at_period_end ? null : sastDate(later(end, periodEnd)),
      failed_payments: 0,
      grace_until: null,
      suspended_at: null,
    };
    if (notice.token && !sub.provider_ref) patch.provider_ref = notice.token;
    if (first) patch.activated_at = at;
    if (moving) {
      patch.plan_code = plan;
      patch.amount_cents = notice.amountCents;
      patch.pending_plan_code = null;
    }
    return { action: "apply", patch, payment: payment("complete", start, periodEnd, plan), note: first ? "first payment" : "monthly payment" };
  }

  if (status === "FAILED") {
    const failed = payment("failed", null, null, sub.plan_code);
    if (sub.status === "pending") {
      // The first payment didn't go through: still waiting; they can try
      // again from the dashboard.
      return {
        action: "apply",
        patch: { failed_payments: sub.failed_payments + 1, last_failed_at: at },
        payment: failed,
        note: "first payment failed",
      };
    }
    if (sub.status === "cancelled") return { action: "ignore", payment: failed, note: "failed after cancellation" };
    // A failure reported after the month was already paid well ahead (an
    // old notification arriving late): keep the record, change nothing.
    if (sub.current_period_end && Date.parse(sub.current_period_end) - now.getTime() > 7 * DAY) {
      return { action: "ignore", payment: failed, note: "stale failure: the month is already paid" };
    }
    const patch: SubscriptionPatch = {
      failed_payments: sub.failed_payments + 1,
      last_failed_at: at,
    };
    if (sub.status !== "suspended") {
      patch.status = "payment_failed";
      patch.grace_until = sub.grace_until ?? addDays(later(sub.current_period_end, at), settings.graceDays);
    }
    return { action: "apply", patch, payment: failed, note: "monthly payment failed" };
  }

  if (status === "CANCELLED") {
    if (sub.status === "cancelled") return { action: "ignore", payment: null, note: "already cancelled" };
    const paidAhead = sub.current_period_end !== null && Date.parse(sub.current_period_end) > now.getTime();
    const patch: SubscriptionPatch = {
      cancel_at_period_end: true,
      cancel_requested_at: sub.cancel_requested_at ?? at,
      cancelled_by: sub.cancelled_by ?? "provider",
      next_billing_date: null,
      pending_plan_code: null,
    };
    if (!paidAhead || sub.status === "pending") {
      patch.status = "cancelled";
      patch.cancelled_at = at;
    }
    return { action: "apply", patch, payment: null, note: paidAhead ? "cancelled at PayFast; runs to the end of the paid month" : "cancelled at PayFast" };
  }

  return { action: "ignore", payment: null, note: `payment status ${status || "(none)"} needs no change` };
}

// What the daily check does to a subscription: expire abandoned checkouts,
// end cancelled plans at the end of their month, mark unpaid ones overdue,
// pause them when the grace period ends, and finally cancel long-paused
// ones at PayFast. Null when nothing changes.
export type SweepResult = { patch: SubscriptionPatch; cancelAtProvider: boolean; note: string } | null;

export function sweep(sub: SubscriptionRow, now: Date, settings: BillingSettings): SweepResult {
  const t = now.getTime();
  const at = now.toISOString();
  const passed = (iso: string | null) => iso !== null && Date.parse(iso) <= t;

  if (sub.status === "pending") {
    if (Date.parse(sub.created_at) + settings.pendingExpiryHours * 3600_000 <= t) {
      return {
        patch: { status: "cancelled", cancelled_at: at, cancelled_by: "system", cancel_reason: "Checkout not completed" },
        cancelAtProvider: Boolean(sub.provider_ref),
        note: "checkout not completed",
      };
    }
    return null;
  }

  if (sub.status === "cancelled") return null;

  if (sub.cancel_at_period_end && (sub.current_period_end === null || passed(sub.current_period_end))) {
    return { patch: { status: "cancelled", cancelled_at: at, next_billing_date: null }, cancelAtProvider: false, note: "cancelled plan reached the end of its month" };
  }

  if (sub.status === "active") {
    if (sub.current_period_end && Date.parse(sub.current_period_end) + settings.overdueAfterHours * 3600_000 <= t) {
      return {
        patch: { status: "past_due", grace_until: sub.grace_until ?? addDays(sub.current_period_end, settings.graceDays) },
        cancelAtProvider: false,
        note: "no payment for the new month yet",
      };
    }
    return null;
  }

  if (sub.status === "payment_failed" || sub.status === "past_due") {
    const graceEnd = sub.grace_until ?? (sub.current_period_end ? addDays(sub.current_period_end, settings.graceDays) : null);
    if (graceEnd === null || passed(graceEnd)) {
      return { patch: { status: "suspended", suspended_at: at, grace_until: graceEnd }, cancelAtProvider: false, note: "grace period ended unpaid" };
    }
    return null;
  }

  if (sub.status === "suspended" && settings.cancelSuspendedAfterDays > 0) {
    const since = sub.suspended_at ?? sub.grace_until;
    if (since && Date.parse(since) + settings.cancelSuspendedAfterDays * DAY <= t) {
      return {
        patch: {
          status: "cancelled",
          cancelled_at: at,
          cancelled_by: "system",
          cancel_reason: "Not paid",
          next_billing_date: null,
          cancel_at_period_end: true,
        },
        cancelAtProvider: Boolean(sub.provider_ref),
        note: "paused unpaid for too long",
      };
    }
  }
  return null;
}

// --- Business actions ----------------------------------------------------------

// The business cancels. PayFast is told first (store.ts); then the plan runs
// to the end of the paid month. A checkout that was never paid ends now.
export function decideCancel(sub: SubscriptionRow, now: Date, reason: string, by: "business" | "admin"): SubscriptionPatch {
  const at = now.toISOString();
  const paidAhead = sub.current_period_end !== null && Date.parse(sub.current_period_end) > now.getTime();
  const base: SubscriptionPatch = {
    cancel_at_period_end: true,
    cancel_requested_at: at,
    cancelled_by: by,
    cancel_reason: reason.slice(0, 300),
    next_billing_date: null,
    pending_plan_code: null,
  };
  return paidAhead && sub.status !== "pending" ? base : { ...base, status: "cancelled", cancelled_at: at };
}

// A plan change. Moving up (to Team) applies now; the new price is charged
// from the next payment. Moving down (to Solo) waits for the next payment,
// so the business keeps what it paid for. No fees either way.
export function decidePlanChange(
  sub: SubscriptionRow,
  to: PlanCode,
  toAmount: number,
): { patch: SubscriptionPatch; when: "now" | "next_payment" } | { error: string } {
  if (sub.status === "cancelled" || sub.cancel_at_period_end) return { error: "This plan is cancelled. Subscribe again to choose a plan." };
  if (sub.status === "pending") return { error: "Finish paying for your plan first, or cancel it and start again." };
  if (sub.plan_code === to) {
    return sub.pending_plan_code ? { patch: { pending_plan_code: null }, when: "now" } : { error: "You're already on this plan." };
  }
  if (toAmount > sub.amount_cents) {
    return { patch: { plan_code: to, amount_cents: toAmount, pending_plan_code: null }, when: "now" };
  }
  return { patch: { pending_plan_code: to }, when: "next_payment" };
}
