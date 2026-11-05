// The subscription lifecycle (src/lib/server/billing/lifecycle.ts) and who
// may use the paid features (src/lib/subscriptions.ts). Run with `npm test`.
// Repeated notifications are refused by the database itself; see
// tests/database/subscriptions.test.sql.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addMonths,
  decideCancel,
  decideNotice,
  decidePlanChange,
  defaultSettings,
  sweep,
  type Decision,
  type PaymentNotice,
  type SubscriptionPatch,
  type SubscriptionRow,
} from "../src/lib/server/billing/lifecycle.ts";
import { formatRand, getPlan, isEntitled, planFits, planFor, plans, type PlanCode } from "../src/lib/subscriptions.ts";

const settings = defaultSettings;
const amount = (p: PlanCode) => getPlan(p)?.amountCents;
const DAY = 86_400_000;
const at = (iso: string) => new Date(iso);

function row(over: Partial<SubscriptionRow> = {}): SubscriptionRow {
  return {
    id: "sub-1",
    business_id: "biz-1",
    plan_code: "solo",
    amount_cents: 8000,
    provider: "payfast",
    status: "pending",
    checkout_ref: "ref-1",
    provider_ref: null,
    pending_plan_code: null,
    current_period_start: null,
    current_period_end: null,
    next_billing_date: null,
    failed_payments: 0,
    last_failed_at: null,
    grace_until: null,
    suspended_at: null,
    cancel_at_period_end: false,
    cancel_requested_at: null,
    cancelled_at: null,
    cancelled_by: null,
    cancel_reason: "",
    activated_at: null,
    version: 0,
    created_at: "2026-11-05T08:00:00.000Z",
    ...over,
  };
}

function notice(over: Partial<PaymentNotice> = {}): PaymentNotice {
  return { status: "COMPLETE", paymentId: "pf-1", amountCents: 8000, feeCents: -230, netCents: 7770, token: "tok-1", ...over };
}

// Applies a decision the way the database does, for following a story.
function apply(sub: SubscriptionRow, d: Decision | { patch: SubscriptionPatch }): SubscriptionRow {
  return "action" in d && d.action === "ignore" ? sub : { ...sub, ...(d as { patch: SubscriptionPatch }).patch, version: sub.version + 1 };
}

const summary = (r: SubscriptionRow) => ({
  status: r.status,
  paidUntil: r.current_period_end,
  graceUntil: r.grace_until,
  cancelAtPeriodEnd: r.cancel_at_period_end,
});

test("plans: Solo R 80 for one person, Team R 120 for two or more", () => {
  assert.deepEqual(
    plans.map((p) => [p.code, p.amountCents, p.maxPeople]),
    [
      ["solo", 8000, 1],
      ["team", 12000, null],
    ],
  );
  assert.equal(planFor(1).code, "solo");
  assert.equal(planFor(2).code, "team");
  assert.equal(planFor(12).code, "team");
  assert.equal(planFits(getPlan("solo")!, 2), false);
  assert.equal(formatRand(8000), "R 80");
  assert.equal(formatRand(12000), "R 120");
  assert.equal(formatRand(8050), "R 80.50");
});

test("a month later keeps the day, or the month's last day", () => {
  assert.equal(addMonths("2026-11-05T10:00:00.000Z"), "2026-12-05T10:00:00.000Z");
  assert.equal(addMonths("2027-01-31T10:00:00.000Z"), "2027-02-28T10:00:00.000Z");
  assert.equal(addMonths("2026-12-15T10:00:00.000Z"), "2027-01-15T10:00:00.000Z");
});

test("the first verified payment activates the plan for one month", () => {
  const now = at("2026-11-05T10:00:00Z");
  const d = decideNotice(row(), notice(), now, settings, amount);
  assert.equal(d.action, "apply");
  if (d.action !== "apply") return;
  assert.equal(d.patch.status, "active");
  assert.equal(d.patch.provider_ref, "tok-1");
  assert.equal(d.patch.activated_at, now.toISOString());
  assert.equal(d.patch.current_period_end, "2026-12-05T10:00:00.000Z");
  assert.equal(d.patch.next_billing_date, "2026-12-05");
  assert.equal(d.payment?.provider_payment_id, "pf-1");
  assert.equal(d.payment?.status, "complete");
  assert.equal(d.payment?.amount_cents, 8000);
  assert.equal(isEntitled(summary(apply(row(), d)), now), true);
});

test("a pending checkout never counts as paid", () => {
  assert.equal(isEntitled(summary(row()), at("2026-11-05T10:00:00Z")), false);
  assert.equal(isEntitled(null), false);
});

test("a payment of the wrong amount is kept for the team but activates nothing", () => {
  const d = decideNotice(row(), notice({ amountCents: 100 }), at("2026-11-05T10:00:00Z"), settings, amount);
  assert.equal(d.action, "ignore");
  assert.equal(d.payment?.status, "complete");
  assert.match(d.note, /amount/);
});

test("a notification for another PayFast subscription is ignored", () => {
  const sub = row({ status: "active", provider_ref: "tok-1", current_period_end: "2026-12-05T10:00:00.000Z" });
  const d = decideNotice(sub, notice({ token: "tok-other" }), at("2026-12-05T10:00:00Z"), settings, amount);
  assert.equal(d.action, "ignore");
  assert.equal(d.payment, null);
});

test("each monthly payment adds a month after the last paid one, even when late or out of order", () => {
  let sub = row();
  sub = apply(sub, decideNotice(sub, notice({ paymentId: "pf-1" }), at("2026-11-05T10:00:00Z"), settings, amount));
  // December's payment arrives two days late: the cycle stays on the 5th.
  sub = apply(sub, decideNotice(sub, notice({ paymentId: "pf-2" }), at("2026-12-07T09:00:00Z"), settings, amount));
  assert.equal(sub.current_period_end, "2027-01-05T10:00:00.000Z");
  // January's arrives, then a slow repeat of an older one with a new id
  // would also add exactly one month: payments add up, never overlap.
  sub = apply(sub, decideNotice(sub, notice({ paymentId: "pf-3" }), at("2027-01-05T10:05:00Z"), settings, amount));
  assert.equal(sub.current_period_end, "2027-02-05T10:00:00.000Z");
  assert.equal(sub.status, "active");
});

test("a failed monthly payment keeps the business working through the grace period", () => {
  const paid = row({ status: "active", provider_ref: "tok-1", current_period_end: "2026-12-05T10:00:00.000Z" });
  const now = at("2026-12-05T11:00:00Z");
  const d = decideNotice(paid, notice({ status: "FAILED", paymentId: "pf-f1" }), now, settings, amount);
  assert.equal(d.action, "apply");
  const failed = apply(paid, d);
  assert.equal(failed.status, "payment_failed");
  assert.equal(failed.failed_payments, 1);
  assert.equal(failed.grace_until, new Date(Date.parse("2026-12-05T11:00:00Z") + 7 * DAY).toISOString());
  assert.equal(d.payment?.status, "failed");
  assert.equal(isEntitled(summary(failed), at("2026-12-10T10:00:00Z")), true);
  assert.equal(isEntitled(summary(failed), at("2026-12-13T10:00:00Z")), false);

  // PayFast retries: another failure doesn't move the grace period.
  const again = apply(failed, decideNotice(failed, notice({ status: "FAILED", paymentId: "pf-f2" }), at("2026-12-06T11:00:00Z"), settings, amount));
  assert.equal(again.failed_payments, 2);
  assert.equal(again.grace_until, failed.grace_until);

  // Then the card works: back to active, the grace period cleared.
  const recovered = apply(again, decideNotice(again, notice({ paymentId: "pf-ok" }), at("2026-12-08T09:00:00Z"), settings, amount));
  assert.equal(recovered.status, "active");
  assert.equal(recovered.failed_payments, 0);
  assert.equal(recovered.grace_until, null);
  assert.equal(recovered.current_period_end, "2027-01-05T10:00:00.000Z");
});

test("a late, old failure doesn't undo a month that's already paid", () => {
  const paid = row({ status: "active", provider_ref: "tok-1", current_period_end: "2027-01-05T10:00:00.000Z" });
  const d = decideNotice(paid, notice({ status: "FAILED", paymentId: "pf-old" }), at("2026-12-06T10:00:00Z"), settings, amount);
  assert.equal(d.action, "ignore");
  assert.equal(d.payment?.status, "failed");
});

test("a failed first payment leaves the checkout waiting", () => {
  const d = decideNotice(row(), notice({ status: "FAILED" }), at("2026-11-05T10:00:00Z"), settings, amount);
  assert.equal(d.action, "apply");
  if (d.action === "apply") assert.equal(d.patch.status, undefined);
});

test("cancelled at PayFast: runs to the end of the paid month, then ends", () => {
  const paid = row({ status: "active", provider_ref: "tok-1", current_period_end: "2026-12-05T10:00:00.000Z" });
  const now = at("2026-11-20T10:00:00Z");
  const cancelling = apply(paid, decideNotice(paid, notice({ status: "CANCELLED", paymentId: "" }), now, settings, amount));
  assert.equal(cancelling.status, "active");
  assert.equal(cancelling.cancel_at_period_end, true);
  assert.equal(cancelling.cancelled_by, "provider");
  assert.equal(isEntitled(summary(cancelling), now), true);
  assert.equal(isEntitled(summary(cancelling), at("2026-12-05T10:00:01Z")), false);

  const ended = sweep(cancelling, at("2026-12-05T10:00:01Z"), settings);
  assert.equal(ended?.patch.status, "cancelled");

  // Nothing paid ahead: it ends now.
  const unpaid = row({ status: "suspended", provider_ref: "tok-1", current_period_end: "2026-11-01T10:00:00.000Z" });
  const d = decideNotice(unpaid, notice({ status: "CANCELLED", paymentId: "" }), now, settings, amount);
  assert.equal(d.action === "apply" && d.patch.status, "cancelled");
});

test("money taken after cancelling is recorded for the team, not used to restart the plan", () => {
  const cancelled = row({ status: "cancelled", provider_ref: "tok-1", current_period_end: "2026-12-05T10:00:00.000Z" });
  const d = decideNotice(cancelled, notice({ paymentId: "pf-late" }), at("2026-12-05T10:00:00Z"), settings, amount);
  assert.equal(d.action, "ignore");
  assert.equal(d.payment?.status, "complete");
});

test("the daily check: overdue, then paused, then cancelled at PayFast, never deleted", () => {
  let sub = row({ status: "active", provider_ref: "tok-1", current_period_end: "2026-12-05T10:00:00.000Z" });
  // Within the overdue window: nothing yet.
  assert.equal(sweep(sub, at("2026-12-06T10:00:00Z"), settings), null);
  const overdue = sweep(sub, at("2026-12-07T10:00:01Z"), settings);
  assert.equal(overdue?.patch.status, "past_due");
  sub = apply(sub, overdue!);
  assert.equal(sub.grace_until, "2026-12-12T10:00:00.000Z");
  assert.equal(isEntitled(summary(sub), at("2026-12-10T10:00:00Z")), true);
  assert.equal(sweep(sub, at("2026-12-11T10:00:00Z"), settings), null);

  const paused = sweep(sub, at("2026-12-12T10:00:01Z"), settings);
  assert.equal(paused?.patch.status, "suspended");
  assert.equal(paused?.cancelAtProvider, false);
  sub = apply(sub, paused!);
  assert.equal(isEntitled(summary(sub), at("2026-12-13T10:00:00Z")), false);

  // A payment while paused switches everything back on.
  const back = apply(sub, decideNotice(sub, notice({ paymentId: "pf-back" }), at("2026-12-20T10:00:00Z"), settings, amount));
  assert.equal(back.status, "active");
  assert.equal(isEntitled(summary(back), at("2026-12-20T10:00:00Z")), true);

  // Left paused for 30 days: cancelled at PayFast so the card isn't tried
  // again. The business's data is never touched by any of this.
  assert.equal(sweep(sub, at("2027-01-10T10:00:00Z"), settings), null);
  const stop = sweep(sub, at("2027-01-11T10:00:02Z"), settings);
  assert.equal(stop?.patch.status, "cancelled");
  assert.equal(stop?.cancelAtProvider, true);
  assert.equal(sweep(sub, at("2027-06-01T00:00:00Z"), { ...settings, cancelSuspendedAfterDays: 0 }), null);
});

test("an abandoned checkout is dropped after a day", () => {
  const pending = row();
  assert.equal(sweep(pending, at("2026-11-05T20:00:00Z"), settings), null);
  assert.equal(sweep(pending, at("2026-11-06T08:00:01Z"), settings)?.patch.status, "cancelled");
});

test("the business cancels: no fee, works to the end of the paid month", () => {
  const paid = row({ status: "active", provider_ref: "tok-1", current_period_end: "2026-12-05T10:00:00.000Z" });
  const patch = decideCancel(paid, at("2026-11-20T10:00:00Z"), "Too quiet", "business");
  assert.equal(patch.status, undefined, "stays active until the month ends");
  assert.equal(patch.cancel_at_period_end, true);
  assert.equal(patch.next_billing_date, null);
  assert.equal(patch.cancel_reason, "Too quiet");
  assert.equal(decideCancel(row(), at("2026-11-05T10:00:00Z"), "", "business").status, "cancelled");
});

test("plan changes: Team now, Solo from the next payment, no fees", () => {
  const solo = row({ status: "active", provider_ref: "tok-1", current_period_end: "2026-12-05T10:00:00.000Z" });
  const up = decidePlanChange(solo, "team", 12000);
  assert.ok(!("error" in up));
  if ("error" in up) return;
  assert.equal(up.when, "now");
  assert.deepEqual(up.patch, { plan_code: "team", amount_cents: 12000, pending_plan_code: null });

  const team = apply(solo, up);
  const down = decidePlanChange(team, "solo", 8000);
  assert.ok(!("error" in down) && down.when === "next_payment");
  if ("error" in down) return;
  const moving = apply(team, down);
  assert.equal(moving.plan_code, "team");
  assert.equal(moving.pending_plan_code, "solo");

  // The next payment is at the Solo price and completes the move.
  const renewed = apply(moving, decideNotice(moving, notice({ paymentId: "pf-2", amountCents: 8000 }), at("2026-12-05T10:00:00Z"), settings, amount));
  assert.equal(renewed.plan_code, "solo");
  assert.equal(renewed.amount_cents, 8000);
  assert.equal(renewed.pending_plan_code, null);

  assert.ok("error" in decidePlanChange(row(), "team", 12000), "a checkout that isn't paid can't change plan");
  assert.ok("error" in decidePlanChange({ ...solo, cancel_at_period_end: true }, "team", 12000));
  assert.ok("error" in decidePlanChange(solo, "solo", 8000));
});
