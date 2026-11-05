// Business subscriptions: the plans, what each status means and whether a
// business may use the paid features. Shared with the app (@shared/*), so no
// packages and no server code here. The server side (PayFast, the database,
// the webhook) is in src/lib/server/billing/; how it all fits is in
// docs/subscriptions.md.
//
// Subscriptions are billed in rand whatever the market, because PayFast
// charges in rand (the Namibian dollar is pegged to it one to one).

export type PlanCode = "solo" | "team";

export type Plan = {
  code: PlanCode;
  name: string;
  amountCents: number; // a month, in rand cents
  // People who work in the business, the owner included. Null: no limit.
  maxPeople: number | null;
  summary: string;
  features: string[];
};

// Prices and limits. The database keeps the same values in
// subscription_plans (supabase/migrations/20261105090000_business_subscriptions.sql):
// change both together.
export const plans: Plan[] = [
  {
    code: "solo",
    name: "Solo",
    amountCents: 8000,
    maxPeople: 1,
    summary: "For a business run by one person.",
    features: [
      "Your business page, services and prices",
      "Customer requests, estimates and appointments",
      "Messages with your customers",
      "Your business dashboard",
    ],
  },
  {
    code: "team",
    name: "Team",
    amountCents: 12000,
    maxPeople: null,
    summary: "For a business with two or more people doing the work.",
    features: [
      "Everything in Solo",
      "Two or more people in your business",
      "One shared business page for the whole team",
      "Keep track of who works with you",
    ],
  },
];

export function getPlan(code: unknown): Plan | undefined {
  return plans.find((p) => p.code === code);
}

export function isPlanCode(value: unknown): value is PlanCode {
  return plans.some((p) => p.code === value);
}

// "R 80", "R 120", "R 80.50". Plans are always in rand.
export function formatRand(cents: number) {
  const rand = Math.round(cents) / 100;
  const whole = Math.trunc(rand);
  const digits = String(Math.abs(whole)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const fraction = Math.round(Math.abs(rand - whole) * 100);
  return `${rand < 0 ? "-" : ""}R ${digits}${fraction ? `.${String(fraction).padStart(2, "0")}` : ""}`;
}

// Whether a plan covers this many people (the owner counts as one).
export function planFits(plan: Pick<Plan, "maxPeople">, people: number) {
  return plan.maxPeople === null || people <= plan.maxPeople;
}

// The cheapest plan that covers this many people.
export function planFor(people: number): Plan {
  return plans.find((p) => planFits(p, people)) ?? plans[plans.length - 1];
}

// --- Status ------------------------------------------------------------------

// pending:        checkout started, no payment confirmed by PayFast yet.
// active:         paid; the plan runs to current_period_end.
// payment_failed: a monthly payment failed; PayFast tries again. Still usable
//                 until grace_until.
// past_due:       the paid month ended without a new payment. Still usable
//                 until grace_until.
// suspended:      the grace period ended without payment. Paid features stop;
//                 nothing is deleted, and a payment makes it active again.
// cancelled:      ended (by the business, LekkerFix, PayFast, or an
//                 abandoned checkout). Nothing is deleted.
export type SubscriptionStatus = "pending" | "active" | "payment_failed" | "past_due" | "suspended" | "cancelled";

export const subscriptionStatuses: SubscriptionStatus[] = [
  "pending",
  "active",
  "payment_failed",
  "past_due",
  "suspended",
  "cancelled",
];

export function isSubscriptionStatus(value: unknown): value is SubscriptionStatus {
  return subscriptionStatuses.includes(value as SubscriptionStatus);
}

// The statuses that still count as the business's subscription (at most one
// per business, enforced by the database). Cancelled ones are history.
export const liveStatuses: SubscriptionStatus[] = ["pending", "active", "payment_failed", "past_due", "suspended"];

export type SubscriptionProvider = "payfast" | "apple" | "google" | "manual";

// What the business and its dashboard need to know. The same shape on the
// website and in the app (GET /api/v1/business). Never has card details:
// LekkerFix never sees them.
export type SubscriptionSummary = {
  id: string;
  plan: PlanCode;
  amountCents: number;
  status: SubscriptionStatus;
  provider: SubscriptionProvider;
  // Paid up to (ISO). Null until the first payment.
  paidUntil: string | null;
  // When the next monthly payment is due (YYYY-MM-DD). Null once cancelled.
  nextBillingDate: string | null;
  // Paid features keep working until then while a payment is late (ISO).
  graceUntil: string | null;
  // The business cancelled: the plan ends at paidUntil and isn't renewed.
  cancelAtPeriodEnd: boolean;
  cancelledAt: string | null;
  // A plan change waiting for the next billing date (a move to Solo).
  nextPlan: PlanCode | null;
  failedPayments: number;
  createdAt: string;
};

// Whether the subscription lets the business use the paid features now.
// Payment problems keep it usable during the grace period, so one failed
// card never takes a business offline at once.
export function isEntitled(
  sub: Pick<SubscriptionSummary, "status" | "paidUntil" | "graceUntil" | "cancelAtPeriodEnd"> | null | undefined,
  now: Date = new Date(),
) {
  if (!sub) return false;
  const t = now.getTime();
  const before = (iso: string | null) => iso !== null && t < Date.parse(iso);
  switch (sub.status) {
    case "active":
      // A cancelled plan runs to the end of its paid month. An active plan
      // whose month has passed waits for the daily check (or the payment)
      // and stays usable meanwhile.
      return sub.cancelAtPeriodEnd ? before(sub.paidUntil) : true;
    case "payment_failed":
    case "past_due":
      return before(sub.graceUntil) || before(sub.paidUntil);
    default:
      return false;
  }
}

// How a status reads to the business. Status always shows with an icon and
// these words, never by colour alone.
export const subscriptionStatusLabels: Record<SubscriptionStatus, string> = {
  pending: "Waiting for payment",
  active: "Active",
  payment_failed: "Payment failed",
  past_due: "Payment overdue",
  suspended: "Paused: not paid",
  cancelled: "Cancelled",
};

export type SubscriptionTone = "waiting" | "good" | "warning" | "stopped" | "ended";

export function subscriptionTone(sub: Pick<SubscriptionSummary, "status" | "cancelAtPeriodEnd">): SubscriptionTone {
  if (sub.status === "active") return sub.cancelAtPeriodEnd ? "warning" : "good";
  if (sub.status === "pending") return "waiting";
  if (sub.status === "payment_failed" || sub.status === "past_due") return "warning";
  if (sub.status === "suspended") return "stopped";
  return "ended";
}

export function subscriptionLabel(sub: Pick<SubscriptionSummary, "status" | "cancelAtPeriodEnd">) {
  if (sub.status === "active" && sub.cancelAtPeriodEnd) return "Cancelled: ends soon";
  return subscriptionStatusLabels[sub.status];
}

// A payment in the business's history.
export type SubscriptionPayment = {
  id: string;
  status: "complete" | "failed";
  amountCents: number;
  plan: PlanCode | null;
  // The month it paid for (ISO), when known.
  periodStart: string | null;
  periodEnd: string | null;
  at: string; // when PayFast reported it (ISO)
};
