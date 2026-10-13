import type { Metadata } from "next";
import { DashboardHeading } from "@/components/dashboard-shell";
import { cleanSearch, getAllServices, listBusinesses, type BusinessFilter } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { BusinessRow } from "../rows";
import { Empty, FilterTabs, ListFooter, ListPanel, Notice, one, SearchBox, type SearchParams } from "../ui";

export const metadata: Metadata = { title: "Businesses · Admin" };

const filters: { value: BusinessFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "suspended", label: "Suspended" },
];

function href(status: BusinessFilter, q: string) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/admin/businesses?${qs}` : "/admin/businesses";
}

export default async function AdminBusinessesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin("/admin/businesses");
  const params = await searchParams;
  const status = filters.find((f) => f.value === one(params.status))?.value ?? "all";
  const q = cleanSearch(one(params.q));
  const [{ businesses, matching, counts }, services] = await Promise.all([
    listBusinesses({ status, q }),
    getAllServices(),
  ]);
  const bySlug = new Map(services.map((s) => [s.slug, s]));

  return (
    <>
      <DashboardHeading
        title="Businesses"
        subtitle="Approve new businesses, confirm their checks and keep an eye on the ones listed."
      />
      {one(params.notice) === "deleted" && <Notice>The business is deleted.</Notice>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          tabs={filters.map((f) => ({
            href: href(f.value, q),
            label: f.label,
            count: counts[f.value],
            active: f.value === status,
          }))}
        />
        <SearchBox
          action="/admin/businesses"
          q={q}
          placeholder="Search by business name"
          keep={status === "all" ? {} : { status }}
        />
      </div>

      <ListPanel>
        {businesses.length ? (
          <ul className="divide-y divide-line">
            {businesses.map((b) => (
              <li key={b.id}>
                <BusinessRow business={b} services={bySlug} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-4 sm:p-5">
            <Empty>{q ? `No businesses match "${q}".` : "No businesses here yet."}</Empty>
          </div>
        )}
      </ListPanel>
      <ListFooter shown={businesses.length} matching={matching} what="businesses" />
    </>
  );
}
