import { connection } from "next/server";
import type { Metadata } from "next";
import { Building2, SearchX } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { ButtonLink, EmptyState, Notice } from "@/components/ui";
import { cleanSearch, getAllServices, listBusinesses, type BusinessFilter } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { BusinessList } from "../rows";
import { FilterChips, ListFooter, ListTools, one, SearchBox, type SearchParams } from "../ui";

export const metadata: Metadata = { title: "Businesses · Admin" };

const filters: { value: BusinessFilter; label: string; empty: string }[] = [
  { value: "all", label: "All", empty: "No businesses yet" },
  { value: "pending", label: "Waiting for approval", empty: "No businesses waiting for approval" },
  { value: "approved", label: "Approved", empty: "No approved businesses yet" },
  { value: "suspended", label: "Suspended", empty: "No suspended businesses" },
];

function href(status: BusinessFilter, q: string) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/admin/businesses?${qs}` : "/admin/businesses";
}

export default async function AdminBusinessesPage({ searchParams }: { searchParams: SearchParams }) {
  // The session read uses the clock, so render at request time first.
  await connection();
  await requireAdmin("/admin/businesses");
  const params = await searchParams;
  const filter = filters.find((f) => f.value === one(params.status)) ?? filters[0];
  const status = filter.value;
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
      {one(params.notice) === "deleted" && (
        <Notice tone="leaf" role="status" className="mb-6">
          The business is deleted.
        </Notice>
      )}

      <ListTools
        q={q}
        clearHref={href(status, "")}
        found={matching}
        filters={
          <FilterChips
            label="Show businesses"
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
            action="/admin/businesses"
            q={q}
            label="Search by business name"
            placeholder="For example: Mokoena"
            keep={status === "all" ? {} : { status }}
          />
        }
      />

      {businesses.length ? (
        <BusinessList businesses={businesses} services={bySlug} label={`Businesses: ${filter.label}`} />
      ) : q ? (
        <EmptyState
          icon={<SearchX />}
          title={`No businesses match “${q}”`}
          actions={
            <ButtonLink href={href(status, "")} variant="secondary">
              Clear search
            </ButtonLink>
          }
        >
          Check the spelling, or search for one word of the name.
        </EmptyState>
      ) : (
        <EmptyState icon={<Building2 />} title={filter.empty}>
          {status === "pending"
            ? "You're all caught up. New businesses show up here when they sign up."
            : "Businesses show up here when they sign up as a Contractor or Business."}
        </EmptyState>
      )}
      <ListFooter shown={businesses.length} matching={matching} what="businesses" />
    </>
  );
}
