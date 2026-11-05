import type { ReactNode } from "react";
import {
  CalendarClock,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  CreditCard,
  Hourglass,
  PauseCircle,
  ShieldCheck,
  Users,
} from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { Badge, Card, Notice, type BadgeTone } from "@/components/ui";
import { site } from "@/lib/config";
import type { BillingOverview } from "@/lib/server/billing/store";
import {
  formatRand,
  getPlan,
  planFits,
  planFor,
  plans,
  subscriptionLabel,
  subscriptionTone,
  type Plan,
  type SubscriptionSummary,
  type SubscriptionTone,
} from "@/lib/subscriptions";
import type { OwnBusiness } from "@/lib/types";
import { ForgetParam } from "../ui";
import { AddPersonForm, CancelPlan, ChangePlanButton, ChoosePlanButton, PersonActions, RefreshWhileWaiting } from "./forms";

// The subscription page's content: the business's LekkerFix plan, the
// people it covers, its payments, and choosing, changing or cancelling a
// plan. page.tsx loads the data. Payments happen on PayFast's own page;
// nothing here is trusted as proof of payment.
export function SubscriptionView({
  business,
  overview,
  cardLink,
  checkout,
}: {
  business: OwnBusiness;
  overview: BillingOverview;
  cardLink: string | null;
  checkout: string;
}) {
  const sub = overview.subscription;
  const live = sub && sub.status !== "cancelled" ? sub : null;

  return (
    <div className="space-y-10">
      <div className="space-y-5">
        <DashboardHeading
          title="Subscription"
          subtitle="Your LekkerFix plan, the people it covers and your payments. You pay LekkerFix by card through PayFast."
        />
        {checkout && <ForgetParam name="checkout" />}
        {checkout === "done" && live?.status === "pending" && (
          <>
            <RefreshWhileWaiting />
            <Notice tone="info" role="status" icon={<Hourglass />} title="Waiting for PayFast to confirm your payment">
              This usually takes a few seconds, and this page updates by itself. Your plan starts as soon as PayFast
              confirms it. We email you too.
            </Notice>
          </>
        )}
        {checkout === "cancelled" && live?.status === "pending" && (
          <Notice tone="sand" role="status">
            You left PayFast without paying, so nothing was charged. Choose a plan again whenever you&apos;re ready.
          </Notice>
        )}
        <Situation business={business} overview={overview} cardLink={cardLink} />
      </div>

      <PlanPanel overview={overview} />

      <PlanChoices business={business} overview={overview} />

      <People overview={overview} />

      <Payments overview={overview} />

      {live && live.status !== "pending" && !live.cancelAtPeriodEnd && (
        <section aria-labelledby="cancel-heading" className="space-y-3 border-t border-line pt-8">
          <h2 id="cancel-heading" className="heading-3">
            Cancel your plan
          </h2>
          <p className="max-w-prose text-ink-soft">
            You can cancel at any time, with no fee. PayFast stops taking payments, and your plan keeps working to the end
            of the month you&apos;ve paid for.
          </p>
          <CancelPlan until={live.paidUntil ? day(live.paidUntil) : null} />
        </section>
      )}

      <p className="text-body-sm text-ink-soft">
        Questions about your plan or a payment? Email{" "}
        <a href={`mailto:${site.supportEmail}`} className="link">
          {site.supportEmail}
        </a>
        . LekkerFix never sees or keeps your card details: PayFast handles them.
      </p>
    </div>
  );
}

// "5 December 2026", in South African time.
function day(iso: string) {
  return new Date(Date.parse(iso.length === 10 ? `${iso}T12:00:00Z` : iso) + 2 * 3600_000).toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const toneLook: Record<SubscriptionTone, { tone: BadgeTone; icon: ReactNode }> = {
  waiting: { tone: "wait", icon: <Clock aria-hidden /> },
  good: { tone: "leaf", icon: <CircleCheck aria-hidden /> },
  warning: { tone: "wait", icon: <CircleAlert aria-hidden /> },
  stopped: { tone: "alarm", icon: <PauseCircle aria-hidden /> },
  ended: { tone: "oat", icon: <CircleX aria-hidden /> },
};

function StatusBadge({ sub }: { sub: SubscriptionSummary }) {
  const look = toneLook[subscriptionTone(sub)];
  return (
    <Badge tone={look.tone} icon={look.icon}>
      {subscriptionLabel(sub)}
    </Badge>
  );
}

// What the business needs to know or do right now, if anything.
function Situation({ business, overview, cardLink }: { business: OwnBusiness; overview: BillingOverview; cardLink: string | null }) {
  const sub = overview.subscription;
  if (business.status !== "approved") {
    return (
      <Notice tone="sand" icon={<Hourglass />} title="Choose a plan once you're approved">
        The LekkerFix team checks every business first. You can look at the plans now, and choose one as soon as
        we&apos;ve approved you. We email you then.
      </Notice>
    );
  }
  if (sub?.status === "payment_failed" || sub?.status === "past_due") {
    const until = sub.graceUntil ? day(sub.graceUntil) : null;
    return (
      <Notice tone="alarm" role="alert" title={sub.status === "payment_failed" ? "Your last payment didn't go through" : "This month's payment hasn't come through yet"}>
        <p>
          PayFast tries your card again over the next few days, so make sure there&apos;s money available
          {cardLink ? ", or give PayFast another card" : ""}.
          {until && overview.required
            ? ` Everything keeps working until ${until}. If it's still unpaid then, your business is hidden from search until it's paid. Nothing is deleted.`
            : " Nothing is deleted."}
        </p>
        {cardLink && (
          <a href={cardLink} className="link mt-2 inline-block font-bold">
            Use another card on PayFast
          </a>
        )}
      </Notice>
    );
  }
  if (sub?.status === "suspended") {
    return (
      <Notice tone="alarm" role="alert" icon={<PauseCircle />} title="Your plan is paused because it wasn't paid">
        {overview.required
          ? "Your business is hidden from search and can't accept new requests. You can still finish jobs you've accepted. Choose a plan below to switch everything back on; nothing was deleted."
          : "Choose a plan below to start paying again. Nothing was deleted."}
      </Notice>
    );
  }
  if (!overview.entitled && overview.required && sub?.status !== "pending") {
    return (
      <Notice tone="info" title="Choose a plan to go live">
        Businesses need a LekkerFix plan to show in search and accept new requests. Your details, services and photos are
        ready and waiting.
      </Notice>
    );
  }
  if (overview.unavailable && (!sub || sub.status === "cancelled")) {
    return (
      <Notice tone="sand" title="Plans open soon">
        You can see the plans below. Paying for one opens soon; until then, everything works as it does now.
      </Notice>
    );
  }
  return null;
}

// The current plan: a navy panel, like the dashboard's header, with the
// price as the main thing and the dates beside it.
function PlanPanel({ overview }: { overview: BillingOverview }) {
  const sub = overview.subscription;
  const plan = sub ? getPlan(sub.plan) : undefined;
  const people = overview.activePeople;
  const facts: { label: string; value: string }[] = [];
  if (sub && sub.status !== "cancelled") {
    const late = sub.status === "payment_failed" || sub.status === "past_due" || sub.status === "suspended";
    if (sub.cancelAtPeriodEnd) facts.push({ label: "Works until", value: sub.paidUntil ? day(sub.paidUntil) : "today" });
    else if (late) {
      if (sub.paidUntil) facts.push({ label: "Paid until", value: day(sub.paidUntil) });
      if (sub.status !== "suspended" && sub.graceUntil && overview.required) facts.push({ label: "Works until", value: day(sub.graceUntil) });
    } else if (sub.nextBillingDate) facts.push({ label: "Next payment", value: day(sub.nextBillingDate) });
    if (sub.nextPlan) facts.push({ label: "From your next payment", value: `${getPlan(sub.nextPlan)?.name} plan` });
  }
  facts.push({ label: "People in your business", value: people === 1 ? "1 (you)" : `${people}, you included` });

  return (
    <section aria-labelledby="plan-heading" className="rounded-panel bg-navy p-5 text-on-dark shadow-panel sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-6">
        <div className="min-w-0">
          <h2 id="plan-heading" className="text-body-sm font-semibold text-on-dark-soft">
            Your plan
          </h2>
          {sub && plan && sub.status !== "cancelled" ? (
            <>
              <p className="mt-1 text-[2.25rem] font-extrabold leading-tight tracking-tight sm:text-[2.75rem]">{plan.name}</p>
              <p className="mt-1 text-lg">
                <span className="price font-bold">{formatRand(sub.amountCents)}</span>
                <span className="text-on-dark-soft"> a month</span>
              </p>
              <div className="mt-4">
                <StatusBadge sub={sub} />
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 text-[2.25rem] font-extrabold leading-tight tracking-tight sm:text-[2.75rem]">No plan yet</p>
              <p className="mt-1 max-w-md text-on-dark-soft">
                {sub?.status === "cancelled"
                  ? "Your last plan has ended. Choose one below to start again."
                  : `With ${people === 1 ? "just you" : `${people} people`} in your business, ${planFor(people).name} fits you: ${formatRand(planFor(people).amountCents)} a month.`}
              </p>
            </>
          )}
        </div>
        <dl className="grid min-w-0 gap-4 sm:min-w-64">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-body-sm text-on-dark-soft">{f.label}</dt>
              <dd className="font-bold">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

// Solo and Team side by side. The one that fits the business's people gets
// the blue button; the other is there to compare.
function PlanChoices({ business, overview }: { business: OwnBusiness; overview: BillingOverview }) {
  const sub = overview.subscription;
  const live = sub && sub.status !== "cancelled" && sub.status !== "suspended" ? sub : null;
  const people = overview.activePeople;
  const fit = planFor(people);
  const canBuy = business.status === "approved" && !overview.unavailable;
  const changeable = live && ["active", "payment_failed", "past_due"].includes(live.status) && !live.cancelAtPeriodEnd;

  return (
    <section aria-labelledby="plans-heading" className="space-y-4">
      <div>
        <h2 id="plans-heading" className="heading-3">
          {live ? "Plans" : "Choose your plan"}
        </h2>
        <p className="mt-1 max-w-prose text-ink-soft">
          One price for the whole business, paid monthly by card, with no fee to cancel. Solo is for one person; Team is
          for two or more.
        </p>
      </div>
      <ul className="grid gap-4 md:grid-cols-2">
        {plans.map((plan) => (
          <PlanCard
            key={plan.code}
            plan={plan}
            current={live?.plan === plan.code}
            next={live?.nextPlan === plan.code}
            fits={planFits(plan, people)}
            recommended={!live && plan.code === fit.code}
            action={
              !canBuy || (live?.plan === plan.code && !live.nextPlan) || live?.status === "pending" ? null : changeable ? (
                planFits(plan, people) && (live.plan !== plan.code || live.nextPlan) ? (
                  <ChangePlanButton
                    plan={plan.code}
                    variant="secondary"
                    label={live.plan === plan.code ? `Stay on ${plan.name}` : `Move to ${plan.name}`}
                  />
                ) : null
              ) : !live && planFits(plan, people) ? (
                <ChoosePlanButton
                  plan={plan.code}
                  variant={plan.code === fit.code ? "primary" : "secondary"}
                  label={`Choose ${plan.name} and pay`}
                />
              ) : null
            }
            people={people}
          />
        ))}
      </ul>
      {live?.status === "pending" && (
        <div className="space-y-3">
          <Notice tone="sand" icon={<Hourglass />}>
            You started paying for {getPlan(live.plan)?.name} on PayFast. If you didn&apos;t finish, you can go to
            PayFast again.
          </Notice>
          {canBuy && <ChoosePlanButton plan={live.plan} variant="primary" label="Go to PayFast again" />}
        </div>
      )}
      {changeable && (
        <p className="text-body-sm text-ink-soft">
          Moving to Team takes effect straight away, and the new price is taken from your next payment. Moving to Solo
          happens at your next payment. There&apos;s never a fee for changing.
        </p>
      )}
    </section>
  );
}

function PlanCard({
  plan,
  current,
  next,
  fits,
  recommended,
  action,
  people,
}: {
  plan: Plan;
  current: boolean;
  next: boolean;
  fits: boolean;
  recommended: boolean;
  action: ReactNode;
  people: number;
}) {
  return (
    <Card
      as="li"
      padding="lg"
      className={`flex flex-col ${current || recommended ? "border-2! border-brand-600!" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="heading-3">{plan.name}</h3>
        {current ? (
          <Badge tone="info" icon={<CircleCheck aria-hidden />}>
            Your plan
          </Badge>
        ) : next ? (
          <Badge tone="info" icon={<CalendarClock aria-hidden />}>
            From your next payment
          </Badge>
        ) : recommended ? (
          <Badge tone="seal" icon={<Users aria-hidden />}>
            Fits your business
          </Badge>
        ) : null}
      </div>
      <p className="mt-2">
        <span className="price text-[2rem] font-extrabold leading-none text-heading">{formatRand(plan.amountCents)}</span>
        <span className="text-ink-soft"> a month</span>
      </p>
      <p className="mt-2 text-ink-soft">{plan.summary}</p>
      <ul className="mt-4 space-y-2">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-2.5">
            <CircleCheck className="mt-0.5 size-[1.375rem] shrink-0 text-leaf" aria-hidden />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      {!fits && (
        <p className="mt-4 flex gap-2.5 text-body-sm text-ink-soft">
          <Users className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span>
            You have {people} people in your business. Solo covers one, so it fits once the others are marked as no longer
            working with you.
          </span>
        </p>
      )}
      {action && <div className="mt-auto pt-6">{action}</div>}
    </Card>
  );
}

function People({ overview }: { overview: BillingOverview }) {
  const { people, activePeople, subscription } = overview;
  const plan = subscription && subscription.status !== "cancelled" ? getPlan(subscription.nextPlan ?? subscription.plan) : undefined;
  const full = plan?.maxPeople !== null && plan?.maxPeople !== undefined && activePeople >= plan.maxPeople;
  return (
    <section aria-labelledby="people-heading" className="space-y-4">
      <div>
        <h2 id="people-heading" className="heading-3">
          People in your business
        </h2>
        <p className="mt-1 max-w-prose text-ink-soft">
          Everyone who does the work, so your plan fits. They don&apos;t get their own login, and customers don&apos;t see
          this list.
        </p>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
        <li className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
          <div className="min-w-0">
            <p className="font-bold">You</p>
            <p className="text-body-sm text-ink-soft">Owner</p>
          </div>
          <Badge tone="leaf" icon={<CircleCheck aria-hidden />}>
            Works here
          </Badge>
        </li>
        {people.map((p) => (
          <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 p-4 sm:px-5">
            <div className="min-w-0">
              <p className="font-bold [overflow-wrap:anywhere]">{p.name}</p>
              {p.role && <p className="text-body-sm text-ink-soft [overflow-wrap:anywhere]">{p.role}</p>}
              <div className="mt-2">
                {p.active ? (
                  <Badge tone="leaf" icon={<CircleCheck aria-hidden />}>
                    Works here
                  </Badge>
                ) : (
                  <Badge tone="oat" icon={<CircleX aria-hidden />}>
                    No longer works here
                  </Badge>
                )}
              </div>
            </div>
            <PersonActions id={p.id} name={p.name} active={p.active} />
          </li>
        ))}
      </ul>
      {full ? (
        <Notice tone="sand" icon={<Users />}>
          The {plan?.name} plan covers {plan?.maxPeople === 1 ? "one person" : `${plan?.maxPeople} people`}. Move to Team to
          add more people.
        </Notice>
      ) : (
        <Card tone="sand" padding="md">
          <h3 className="mb-3 font-bold">Add someone who works with you</h3>
          <AddPersonForm />
        </Card>
      )}
    </section>
  );
}

function Payments({ overview }: { overview: BillingOverview }) {
  const { payments } = overview;
  return (
    <section aria-labelledby="payments-heading" className="space-y-4">
      <h2 id="payments-heading" className="heading-3">
        Payments
      </h2>
      {payments.length === 0 ? (
        <p className="flex gap-2.5 text-ink-soft">
          <CreditCard className="mt-0.5 size-[1.375rem] shrink-0" aria-hidden />
          <span>No payments yet. Each monthly payment shows here once PayFast confirms it.</span>
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
          {payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4 sm:px-5">
              <div className="min-w-0">
                <p className="font-bold">{day(p.at)}</p>
                <p className="text-body-sm text-ink-soft">
                  {p.plan ? `${getPlan(p.plan)?.name} plan` : "LekkerFix plan"}
                  {p.periodStart && p.periodEnd ? `, ${day(p.periodStart)} to ${day(p.periodEnd)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="price font-bold">{formatRand(p.amountCents)}</span>
                {p.status === "complete" ? (
                  <Badge tone="leaf" icon={<ShieldCheck aria-hidden />}>
                    Paid
                  </Badge>
                ) : (
                  <Badge tone="alarm" icon={<CircleAlert aria-hidden />}>
                    Failed
                  </Badge>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
