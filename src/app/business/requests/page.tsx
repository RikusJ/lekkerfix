import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Ban, Inbox } from "lucide-react";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { requireBusinessAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { leadsFor } from "@/lib/server/jobs";
import type { OwnBusiness } from "@/lib/types";
import { LeadList } from "../lead-card";
import { SetupBusiness } from "../setup-business";
import { LeadTabs } from "./lead-tabs";

export const metadata: Metadata = { title: "Requests" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function RequestsPage({ searchParams }: Props) {
  const account = await requireBusinessAccount("/business/requests");
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;
  if (business.status !== "approved") return <NotApproved business={business} />;

  const [params, catalog, leads] = await Promise.all([searchParams, getCatalog(), leadsFor(business)]);
  const services = new Map(catalog.services.map((s) => [s.slug, s]));
  const toDo = leads.booked.filter((l) => l.status !== "done");
  const done = leads.booked.filter((l) => l.status === "done");
  const area = `within ${business.radiusKm} km of ${business.base || "your base"}`;

  return (
    <>
      <DashboardHeading title="Requests" subtitle={`Jobs from customers ${area}.`} />
      <LeadTabs
        initial={typeof params.tab === "string" ? params.tab : "new"}
        tabs={[
          {
            id: "new",
            label: "New",
            count: leads.open.length,
            content: leads.open.length ? (
              <LeadList leads={leads.open} services={services} />
            ) : (
              <Empty>
                No new requests right now. Requests for the services you offer, {area}, show up here.{" "}
                <Link href="/business/services" className="font-semibold text-brand-700 hover:underline">
                  Adding more services
                </Link>{" "}
                brings in more requests.
              </Empty>
            ),
          },
          {
            id: "quoted",
            label: "Quoted",
            count: leads.quoted.length,
            content: leads.quoted.length ? (
              <LeadList leads={leads.quoted} services={services} />
            ) : (
              <Empty>No quotes waiting for an answer. Quotes you send show here until the customer decides.</Empty>
            ),
          },
          {
            id: "booked",
            label: "Booked",
            count: toDo.length,
            content: leads.booked.length ? (
              <div className="space-y-6">
                {toDo.length > 0 && <LeadList leads={toDo} services={services} />}
                {done.length > 0 && (
                  <section>
                    <h2 className="mb-3 text-sm font-semibold text-ink-soft">Done</h2>
                    <LeadList leads={done} services={services} />
                  </section>
                )}
              </div>
            ) : (
              <Empty>No bookings yet. When a customer accepts your quote, their contact details show here.</Empty>
            ),
          },
          {
            id: "closed",
            label: "Closed",
            count: leads.closed.length,
            content: leads.closed.length ? (
              <>
                <p className="mb-3 text-sm text-ink-soft">
                  Requests you quoted on that were cancelled, went to someone else, or that you withdrew from.
                </p>
                <LeadList leads={leads.closed} services={services} />
              </>
            ) : (
              <Empty>Nothing here yet.</Empty>
            ),
          },
        ]}
      />
    </>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-white p-5 text-ink-soft ring-1 ring-line">{children}</p>;
}

function NotApproved({ business }: { business: OwnBusiness }) {
  const paused = business.status === "suspended";
  return (
    <>
      <DashboardHeading title="Requests" />
      <Panel>
        <span className="grid size-12 place-items-center rounded-2xl bg-canvas text-ink-soft">
          {paused ? <Ban className="size-6" /> : <Inbox className="size-6" />}
        </span>
        <h2 className="mt-4 text-xl font-semibold">
          {paused ? "Your business is paused" : "Requests appear here once you're approved"}
        </h2>
        <p className="mt-2 text-ink-soft">
          {paused
            ? "You won't get new requests while your business is paused. Your overview has the details."
            : `We're checking your details. Once your business is approved, requests from customers within ${business.radiusKm} km of ${business.base || "your base"} show up here and you can send them quotes.`}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {paused ? (
            <Link href="/business" className="rounded-full bg-ink px-5 py-2.5 font-semibold text-white hover:bg-ink/85">
              Go to your overview
            </Link>
          ) : (
            <Link
              href="/business/services"
              className="rounded-full bg-ink px-5 py-2.5 font-semibold text-white hover:bg-ink/85"
            >
              Set up your services meanwhile
            </Link>
          )}
        </div>
      </Panel>
    </>
  );
}
