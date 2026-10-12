import type { ReactNode } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Ban, BadgeCheck, CalendarDays, Hourglass, Inbox, Shapes, Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { site } from "@/lib/config";
import { formatDate } from "@/lib/jobs";
import { getAllServices, getOverview } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { setBusinessStatus } from "./actions";
import { ActionForm, SmallButton } from "./forms";
import { RequestRow, ServiceName } from "./rows";
import { Empty, ListPanel, PanelTitle } from "./ui";

export const metadata: Metadata = { title: "Admin overview" };

export default async function AdminOverviewPage() {
  const me = await requireAdmin("/admin");
  const [{ counts, waiting, latest }, services] = await Promise.all([getOverview(), getAllServices()]);
  const bySlug = new Map(services.map((s) => [s.slug, s]));
  const firstName = me.name.trim().split(/\s+/)[0];

  return (
    <>
      <DashboardHeading
        title="Overview"
        subtitle={`${firstName ? `Hi ${firstName}. ` : ""}Here's what's happening on ${site.name}.`}
      />

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        <Stat
          href="/admin/businesses?status=pending"
          icon={<Hourglass />}
          label="Waiting for approval"
          value={counts.pending}
          highlight={counts.pending > 0}
        />
        <Stat href="/admin/businesses?status=approved" icon={<BadgeCheck />} label="Approved businesses" value={counts.approved} />
        <Stat href="/admin/businesses?status=suspended" icon={<Ban />} label="Suspended" value={counts.suspended} />
        <Stat href="/admin/requests?status=open" icon={<Inbox />} label="Open requests" value={counts.open} />
        <Stat href="/admin/requests" icon={<CalendarDays />} label="Requests this week" value={counts.week} />
        <Stat href="/admin/accounts" icon={<Users />} label="Accounts" value={counts.accounts} />
        <Stat href="/admin/services" icon={<Shapes />} label="Services on the site" value={counts.services} />
      </ul>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel>
          <PanelTitle action={<MoreLink href="/admin/businesses?status=pending">See all</MoreLink>}>
            Waiting for approval
          </PanelTitle>
          {waiting.length ? (
            <ul className="divide-y divide-line">
              {waiting.map((b) => (
                <li key={b.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start gap-3">
                    <Avatar name={b.name} color={b.color} size="size-10 text-sm" />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/admin/businesses/${b.id}`}
                        className="font-semibold [overflow-wrap:anywhere] hover:underline"
                      >
                        {b.name}
                      </Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
                        <ServiceName services={bySlug} slug={b.service} />
                        {b.base && (
                          <>
                            <span aria-hidden>·</span>
                            <span className="min-w-0 [overflow-wrap:anywhere]">{b.base}</span>
                          </>
                        )}
                      </p>
                      <p className="mt-0.5 text-sm text-ink-soft [overflow-wrap:anywhere]">
                        {b.ownerEmail || b.email} · Joined {formatDate(b.createdAt)}
                      </p>
                      <ActionForm action={setBusinessStatus} className="mt-3 flex flex-wrap items-center gap-2">
                        <input type="hidden" name="id" value={b.id} />
                        <input type="hidden" name="status" value="approved" />
                        <SmallButton tone="brand">Approve</SmallButton>
                        <Link
                          href={`/admin/businesses/${b.id}`}
                          className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-line hover:ring-ink/30"
                        >
                          Review first
                        </Link>
                      </ActionForm>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No businesses waiting. You&apos;re all caught up.</Empty>
          )}
          {counts.pending > waiting.length && (
            <p className="mt-4 text-sm text-ink-soft">
              Showing the {waiting.length} that have waited longest of {counts.pending}.
            </p>
          )}
        </Panel>

        <ListPanel title="Latest requests" action={<MoreLink href="/admin/requests">See all</MoreLink>}>
          {latest.length ? (
            <ul className="divide-y divide-line">
              {latest.map((job) => (
                <li key={job.id}>
                  <RequestRow job={job} services={bySlug} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-4 sm:p-5">
              <Empty>No requests yet.</Empty>
            </div>
          )}
        </ListPanel>
      </div>
    </>
  );
}

function Stat({
  href,
  icon,
  label,
  value,
  highlight = false,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        className={`block h-full rounded-2xl p-4 ring-1 transition hover:ring-ink/25 ${
          highlight ? "bg-amber-50 ring-amber-200" : "bg-white ring-line"
        }`}
      >
        <span className="flex items-center gap-2 text-sm text-ink-soft [&_svg]:size-4 [&_svg]:shrink-0">
          {icon}
          {label}
        </span>
        <span className="mt-2 block text-3xl font-semibold tracking-tight">{value}</span>
      </Link>
    </li>
  );
}

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
      {children} <ArrowRight className="size-4" />
    </Link>
  );
}
