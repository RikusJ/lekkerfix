import type { Metadata } from "next";
import { DashboardHeading } from "@/components/dashboard-shell";
import { cleanSearch, getAllServices, listRequests, type JobFilter } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { RequestRow } from "../rows";
import { Empty, FilterTabs, ListFooter, ListPanel, one, SearchBox, type SearchParams } from "../ui";

export const metadata: Metadata = { title: "Requests · Admin" };

const filters: { value: JobFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "booked", label: "Booked" },
  { value: "done", label: "Done" },
  { value: "cancelled", label: "Cancelled" },
];

function href(status: JobFilter, q: string) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/admin/requests?${qs}` : "/admin/requests";
}

export default async function AdminRequestsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin("/admin/requests");
  const params = await searchParams;
  const status = filters.find((f) => f.value === one(params.status))?.value ?? "all";
  const q = cleanSearch(one(params.q));
  const [{ requests, matching, counts }, services] = await Promise.all([listRequests({ status, q }), getAllServices()]);
  const bySlug = new Map(services.map((s) => [s.slug, s]));

  return (
    <>
      <DashboardHeading title="Requests" subtitle="Every request homeowners have sent, with the quotes they got." />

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
          action="/admin/requests"
          q={q}
          placeholder="Number or words in the title"
          keep={status === "all" ? {} : { status }}
        />
      </div>

      <ListPanel>
        {requests.length ? (
          <ul className="divide-y divide-line">
            {requests.map((job) => (
              <li key={job.id}>
                <RequestRow job={job} services={bySlug} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-4 sm:p-5">
            <Empty>{q ? `No requests match "${q}".` : "No requests here yet."}</Empty>
          </div>
        )}
      </ListPanel>
      <ListFooter shown={requests.length} matching={matching} what="requests" />
    </>
  );
}
