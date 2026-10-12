import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Siren } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { ServiceIcon } from "@/components/service-icon";
import { groups } from "@/lib/data";
import { getServiceList, type AdminServiceUse } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { ActiveBadge, Empty, ListPanel, Notice, one, type SearchParams } from "../ui";
import { bookingLabels } from "./options";

export const metadata: Metadata = { title: "Services · Admin" };

export default async function AdminServicesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin("/admin/services");
  const [services, params] = await Promise.all([getServiceList(), searchParams]);
  const active = services.filter((s) => s.active).length;

  return (
    <>
      <DashboardHeading
        title="Services"
        subtitle={`The kinds of work businesses offer and customers search for. ${active} of ${services.length} are on the site.`}
        action={
          <Link
            href="/admin/services/new"
            className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
          >
            <Plus className="size-4" /> Add a service
          </Link>
        }
      />
      {one(params.notice) === "deleted" && <Notice>The service is deleted.</Notice>}

      <div className="space-y-8">
        {groups.map((g) => {
          const list = services.filter((s) => s.group === g.slug);
          return (
            <section key={g.slug}>
              <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="text-lg font-semibold">{g.name}</h2>
                <p className="text-sm text-ink-soft">
                  {g.blurb} · {list.length} {list.length === 1 ? "service" : "services"}
                </p>
              </div>
              <ListPanel>
                {list.length ? (
                  <ul className="divide-y divide-line">
                    {list.map((s) => (
                      <li key={s.slug}>
                        <ServiceRow service={s} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="p-4 sm:p-5">
                    <Empty>No services in this group yet.</Empty>
                  </div>
                )}
              </ListPanel>
            </section>
          );
        })}
      </div>
    </>
  );
}

function ServiceRow({ service: s }: { service: AdminServiceUse }) {
  return (
    <Link href={`/admin/services/${s.slug}`} className="flex items-start gap-3 px-4 py-4 transition hover:bg-canvas/70 sm:px-5">
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${s.active ? "bg-brand-50 text-brand-700" : "bg-canvas text-ink-soft"}`}
      >
        <ServiceIcon icon={s.icon} className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">{s.name}</p>
          <ActiveBadge active={s.active} />
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
          <span>{s.pro}</span>
          <span aria-hidden>·</span>
          <span>{bookingLabels[s.booking]}</span>
          {s.emergency && (
            <>
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1">
                <Siren className="size-3.5" /> Emergencies
              </span>
            </>
          )}
        </p>
        <p className="mt-0.5 text-sm text-ink-soft">
          {s.businesses} {s.businesses === 1 ? "business" : "businesses"} · {s.listings}{" "}
          {s.listings === 1 ? "listing" : "listings"} · Position {s.position}
        </p>
      </div>
    </Link>
  );
}
