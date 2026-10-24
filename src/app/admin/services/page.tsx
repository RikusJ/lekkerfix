import { connection } from "next/server";
import type { Metadata } from "next";
import { Plus, Shapes, Siren } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { ServiceIcon } from "@/components/service-icon";
import { ButtonLink, Notice } from "@/components/ui";
import { groups } from "@/lib/data";
import { getServiceList, type AdminServiceUse } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { ActiveBadge, one, RowLink, RowList, type SearchParams } from "../ui";
import { bookingLabels } from "./options";

export const metadata: Metadata = { title: "Services · Admin" };

const serviceCols = "xl:grid-cols-[minmax(0,1fr)_8rem_minmax(0,11rem)_9.5rem]";

export default async function AdminServicesPage({ searchParams }: { searchParams: SearchParams }) {
  // The session read uses the clock, so render at request time first.
  await connection();
  await requireAdmin("/admin/services");
  const [services, params] = await Promise.all([getServiceList(), searchParams]);
  const active = services.filter((s) => s.active).length;

  return (
    <>
      <DashboardHeading
        title="Services"
        subtitle={`The kinds of work businesses offer and customers search for. ${active} of ${services.length} are on the site.`}
        action={
          <ButtonLink href="/admin/services/new" icon={<Plus aria-hidden />}>
            Add a service
          </ButtonLink>
        }
      />
      {one(params.notice) === "deleted" && (
        <Notice tone="leaf" role="status" className="mb-6">
          The service is deleted.
        </Notice>
      )}

      <div className="space-y-10">
        {groups.map((g) => {
          const list = services.filter((s) => s.group === g.slug);
          return (
            <section key={g.slug} aria-labelledby={`group-${g.slug}`}>
              <div className="mb-3">
                <h2 id={`group-${g.slug}`} className="heading-3">
                  {g.name}
                </h2>
                <p className="text-ink-soft">
                  {g.blurb} · {list.length} {list.length === 1 ? "service" : "services"}
                </p>
              </div>
              {list.length ? (
                <RowList
                  label={g.name}
                  columns={["Service", "Booked as", "Used by", "Shown"]}
                  cols={serviceCols}
                >
                  {list.map((s) => (
                    <ServiceRow key={s.slug} service={s} />
                  ))}
                </RowList>
              ) : (
                <p className="flex items-center gap-2 rounded-input bg-sand px-4 py-3.5 text-ink-soft">
                  <Shapes className="size-5 shrink-0" aria-hidden /> No services in this group yet.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

function ServiceRow({ service: s }: { service: AdminServiceUse }) {
  return (
    <RowLink href={`/admin/services/${s.slug}`} cols={serviceCols}>
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-input ${s.active ? "bg-brand-100 text-brand-700" : "bg-oat text-ink-soft"}`}
          aria-hidden
        >
          <ServiceIcon icon={s.icon} className="size-6" />
        </span>
        <div className="min-w-0">
          <p className="font-bold [overflow-wrap:anywhere]">{s.name}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-ink-soft">
            <span>{s.pro}</span>
            {s.emergency && (
              <>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1">
                  <Siren className="size-5 shrink-0" aria-hidden /> Emergencies
                </span>
              </>
            )}
          </p>
        </div>
      </div>
      <p className="text-ink-soft">
        <span className="xl:sr-only">Booked as: </span>
        {bookingLabels[s.booking]}
      </p>
      <p className="text-ink-soft">
        <span className="price">{s.businesses}</span> {s.businesses === 1 ? "business" : "businesses"} ·{" "}
        <span className="price">{s.listings}</span> {s.listings === 1 ? "listing" : "listings"}
      </p>
      <div>
        <ActiveBadge active={s.active} />
      </div>
    </RowLink>
  );
}
