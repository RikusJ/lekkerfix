import { connection } from "next/server";
import type { Metadata } from "next";
import { Inbox, SearchX } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { ButtonLink, EmptyState } from "@/components/ui";
import { jobStatusLabels } from "@/lib/jobs";
import { cleanSearch, getAllServices, listRequests, type JobFilter } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { RequestList } from "../rows";
import { FilterChips, ListFooter, ListTools, one, SearchBox, type SearchParams } from "../ui";

export const metadata: Metadata = { title: "Requests · Admin" };

// The same words as the status badges.
const filters: { value: JobFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "open", label: jobStatusLabels.open },
  { value: "booked", label: jobStatusLabels.booked },
  { value: "done", label: jobStatusLabels.done },
  { value: "cancelled", label: jobStatusLabels.cancelled },
];

function href(status: JobFilter, q: string) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/admin/requests?${qs}` : "/admin/requests";
}

export default async function AdminRequestsPage({ searchParams }: { searchParams: SearchParams }) {
  // The session read uses the clock, so render at request time first.
  await connection();
  await requireAdmin("/admin/requests");
  const params = await searchParams;
  const filter = filters.find((f) => f.value === one(params.status)) ?? filters[0];
  const status = filter.value;
  const q = cleanSearch(one(params.q));
  const [{ requests, matching, counts }, services] = await Promise.all([listRequests({ status, q }), getAllServices()]);
  const bySlug = new Map(services.map((s) => [s.slug, s]));

  return (
    <>
      <DashboardHeading title="Requests" subtitle="Every request customers have sent, with the quotes they got." />

      <ListTools
        q={q}
        clearHref={href(status, "")}
        found={matching}
        filters={
          <FilterChips
            label="Show requests"
            chips={filters.map((f) => ({
              href: href(f.value, q),
              label: f.label,
              count: counts[f.value],
              active: f.value === status,
            }))}
          />
        }
        search={
          <SearchBox
            action="/admin/requests"
            q={q}
            label="Search by request number or title"
            placeholder="For example: 1042"
            keep={status === "all" ? {} : { status }}
          />
        }
      />

      {requests.length ? (
        <RequestList requests={requests} services={bySlug} label={`Requests: ${filter.label}`} />
      ) : q ? (
        <EmptyState
          icon={<SearchX />}
          title={`No requests match “${q}”`}
          actions={
            <ButtonLink href={href(status, "")} variant="secondary">
              Clear search
            </ButtonLink>
          }
        >
          Try the request&apos;s number, like 1042, or one word from its title.
        </EmptyState>
      ) : (
        <EmptyState icon={<Inbox />} title={status === "all" ? "No requests yet" : `No requests here: ${filter.label.toLowerCase()}`}>
          Requests show up here as soon as a customer asks for help.
        </EmptyState>
      )}
      <ListFooter shown={requests.length} matching={matching} what="requests" />
    </>
  );
}
