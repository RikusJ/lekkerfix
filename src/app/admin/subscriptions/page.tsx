import type { Metadata } from "next";
import { CreditCard } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { Badge, EmptyState, Notice } from "@/components/ui";
import { requireAdmin } from "@/lib/server/auth";
import { billingProblem, subscriptionsRequired } from "@/lib/server/billing/settings";
import { adminPaymentEvents, adminSubscriptions } from "@/lib/server/billing/store";
import { formatRand, getPlan, subscriptionLabel } from "@/lib/subscriptions";
import { createUserClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Subscriptions · Admin" };

function when(iso: string | null) {
  if (!iso) return "–";
  return new Date(Date.parse(iso) + 2 * 3600_000).toISOString().slice(0, 16).replace("T", " ");
}

// Every business's plan, and PayFast's latest notifications, read as the
// admin (row level security lets admins read them). Changes happen only
// through PayFast and the business's own page; refunds and reinstating a
// plan are done in the PayFast dashboard.
export default async function AdminSubscriptionsPage() {
  await requireAdmin("/admin/subscriptions");
  const db = await createUserClient();
  const [subs, events] = await Promise.all([adminSubscriptions(db), adminPaymentEvents(db)]);
  const problem = billingProblem();

  return (
    <div className="space-y-8">
      <DashboardHeading title="Subscriptions" subtitle="Business plans paid through PayFast, and PayFast's notifications." />
      {problem && <Notice tone="alarm">{problem}</Notice>}
      <Notice tone="sand">
        {subscriptionsRequired()
          ? "Plans are required: businesses without a paid-up plan are hidden from search and can't accept new requests."
          : "Plans aren't required yet (SUBSCRIPTIONS_REQUIRED is off): every approved business is listed."}
      </Notice>

      <section aria-labelledby="subs-heading" className="space-y-3">
        <h2 id="subs-heading" className="heading-3">
          Plans
        </h2>
        {subs.length === 0 ? (
          <EmptyState icon={<CreditCard />} title="No plans yet" headingLevel={3}>
            They show up here when a business chooses a plan.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
            {subs.map((s) => (
              <li key={s.id} className="flex flex-wrap items-start justify-between gap-3 p-4 sm:px-5">
                <div className="min-w-0">
                  <p className="font-bold [overflow-wrap:anywhere]">{s.businessName || "Deleted business"}</p>
                  <p className="text-body-sm text-ink-soft">
                    {getPlan(s.plan)?.name}, <span className="price">{formatRand(s.amountCents)}</span> a month; paid until{" "}
                    {when(s.paidUntil)}
                    {s.failedPayments ? `; ${s.failedPayments} failed` : ""}
                    {s.nextPlan ? `; moving to ${getPlan(s.nextPlan)?.name}` : ""}
                  </p>
                </div>
                <Badge tone={s.status === "active" && !s.cancelAtPeriodEnd ? "leaf" : s.status === "cancelled" ? "oat" : "wait"}>
                  {subscriptionLabel(s)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="events-heading" className="space-y-3">
        <h2 id="events-heading" className="heading-3">
          Latest PayFast notifications
        </h2>
        <p className="text-ink-soft">
          Rejected ones failed a check (signature, sender or PayFast&apos;s confirmation) and changed nothing. Ignored ones
          needed no change or need a look, such as a payment after cancelling.
        </p>
        {events.length === 0 ? (
          <p className="text-ink-soft">None yet.</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-3 p-4 text-body-sm sm:px-5">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="font-bold">{e.kind || "Unknown"}</span> {e.detail}
                </span>
                <span className="text-ink-soft">
                  {e.status}, {when(e.receivedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
