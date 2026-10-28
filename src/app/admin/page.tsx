import type { ReactNode } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import {
  Ban,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronRight,
  CircleAlert,
  Clock,
  Flag,
  Hourglass,
  Inbox,
  MapPin,
  Shapes,
  Users,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { DashboardHeading } from "@/components/dashboard-shell";
import { ButtonLink, EmptyState, cardLinkClass, tappableCardClass } from "@/components/ui";
import { site } from "@/lib/config";
import { formatDate } from "@/lib/jobs";
import { getAllServices, getOverview } from "@/lib/server/admin";
import { openComplaintCount } from "@/lib/server/complaints";
import { requireAdmin } from "@/lib/server/auth";
import { setBusinessStatus } from "./actions";
import { ActionForm, FormButton } from "./forms";
import { RequestList, ServiceName } from "./rows";

export const metadata: Metadata = { title: "Admin overview" };

export default async function AdminOverviewPage() {
  const me = await requireAdmin("/admin");
  const [{ counts, waiting, latest }, services, complaints] = await Promise.all([
    getOverview(),
    getAllServices(),
    openComplaintCount(),
  ]);
  const bySlug = new Map(services.map((s) => [s.slug, s]));
  const firstName = me.name.trim().split(/\s+/)[0];

  return (
    <>
      <DashboardHeading
        title="Overview"
        subtitle={`${firstName ? `Hi ${firstName}. ` : ""}Here's what's happening on ${site.name}.`}
      />

      <h2 className="sr-only">At a glance</h2>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat
          href="/admin/businesses?status=pending"
          icon={<Hourglass />}
          label="Waiting for approval"
          value={counts.pending}
          attention={counts.pending > 0 ? "Needs your review" : undefined}
        />
        <Stat href="/admin/businesses?status=approved" icon={<BadgeCheck />} label="Approved businesses" value={counts.approved} />
        <Stat href="/admin/businesses?status=suspended" icon={<Ban />} label="Suspended businesses" value={counts.suspended} />
        <Stat
          href="/admin/complaints"
          icon={<Flag />}
          label="Open complaints"
          value={complaints}
          attention={complaints > 0 ? "Answer within 2 working days" : undefined}
        />
        <Stat href="/admin/requests?status=open" icon={<Clock />} label="Requests waiting for a business" value={counts.open} />
        <Stat href="/admin/requests" icon={<CalendarDays />} label="Requests in the last 7 days" value={counts.week} />
        <Stat href="/admin/accounts" icon={<Users />} label="Accounts" value={counts.accounts} />
        <Stat href="/admin/services" icon={<Shapes />} label="Services on the site" value={counts.services} />
      </ul>

      <section aria-labelledby="waiting-title" className="mt-10">
        <SectionTitle id="waiting-title" href="/admin/businesses?status=pending" more="See all waiting">
          Waiting for approval
        </SectionTitle>
        {waiting.length ? (
          <>
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {waiting.map((b) => (
                <li key={b.id} className={`${tappableCardClass} flex flex-col p-4 sm:p-5`}>
                  <div className="flex items-start gap-3">
                    <Avatar name={b.name} color={b.color} size="size-11 text-base" />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/admin/businesses/${b.id}`}
                        data-card-link
                        className={`${cardLinkClass} heading-3 block [overflow-wrap:anywhere]`}
                      >
                        {b.name}
                      </Link>
                      <p className="mt-1 text-ink-soft">
                        <ServiceName services={bySlug} slug={b.service} />
                      </p>
                      {b.base && (
                        <p className="flex items-center gap-1.5 text-ink-soft">
                          <MapPin className="size-5 shrink-0" aria-hidden />
                          <span className="min-w-0 [overflow-wrap:anywhere]">{b.base}</span>
                        </p>
                      )}
                      <p className="text-ink-soft [overflow-wrap:anywhere]">
                        {b.ownerEmail || b.email} · Joined <span className="price">{formatDate(b.createdAt)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <ActionForm action={setBusinessStatus} className="relative z-10 min-w-0">
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="status" value="approved" />
                      <FormButton icon={<Check aria-hidden />} pendingText="Approving…">
                        Approve
                      </FormButton>
                    </ActionForm>
                    <span className="inline-flex items-center gap-1 font-bold text-brand-700" aria-hidden>
                      Review first
                      <ChevronRight className="size-5 shrink-0" strokeWidth={2.5} />
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            {counts.pending > waiting.length && (
              <p className="mt-3 text-ink-soft">
                Showing the {waiting.length} that have waited longest, of {counts.pending}.
              </p>
            )}
          </>
        ) : (
          <EmptyState icon={<BadgeCheck />} title="No businesses waiting" headingLevel={3}>
            You&apos;re all caught up. New businesses show up here when they sign up.
          </EmptyState>
        )}
      </section>

      <section aria-labelledby="latest-title" className="mt-10">
        <SectionTitle id="latest-title" href="/admin/requests" more="See all requests">
          Latest requests
        </SectionTitle>
        {latest.length ? (
          <RequestList requests={latest} services={bySlug} label="Latest requests" />
        ) : (
          <EmptyState icon={<Inbox />} title="No requests yet" headingLevel={3}>
            Requests show up here as soon as a customer asks for help.
          </EmptyState>
        )}
      </section>
    </>
  );
}

// A headline number that opens the list behind it.
function Stat({
  href,
  icon,
  label,
  value,
  attention,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  value: number;
  attention?: string; // a reason to look now, shown with an icon
}) {
  return (
    <li className="min-w-0">
      <Link
        href={href}
        className={`group flex h-full flex-col gap-1 rounded-card border-2 p-4 text-ink transition hover:border-ink hover:shadow-panel sm:p-5 ${
          attention ? "border-brand-600 bg-brand-50" : "border-control bg-white"
        }`}
      >
        <span className="flex items-start gap-2 text-ink-soft [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0">
          <span aria-hidden>{icon}</span>
          <span className="min-w-0 font-semibold">{label}</span>
        </span>
        {attention && (
          <span className="flex items-center gap-1.5 font-bold text-brand-700">
            <CircleAlert className="size-5 shrink-0" aria-hidden />
            {attention}
          </span>
        )}
        <span className="mt-auto flex items-end justify-between gap-2 pt-1">
          <span className="text-[2.25rem] leading-none font-extrabold">{value}</span>
          <ChevronRight className="size-6 shrink-0 text-ink" strokeWidth={2.5} aria-hidden />
        </span>
      </Link>
    </li>
  );
}

function SectionTitle({ id, href, more, children }: { id: string; href: string; more: string; children: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2 id={id} className="heading-3">
        {children}
      </h2>
      <ButtonLink href={href} variant="tertiary" icon={<ChevronRight aria-hidden />} className="-mr-3">
        {more}
      </ButtonLink>
    </div>
  );
}
