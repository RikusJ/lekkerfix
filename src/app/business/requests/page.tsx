import type { Metadata } from "next";
import { Ban, CalendarCheck, CircleX, Inbox, Send } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { ButtonLink, EmptyState } from "@/components/ui";
import { requireBusinessAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { leadsFor } from "@/lib/server/jobs";
import type { OwnBusiness } from "@/lib/types";
import { FormMessage } from "@/components/form";
import { LeadList } from "../lead-card";
import { ForgetParam } from "../ui";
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
      <DashboardHeading
        title="Requests"
        subtitle={`Jobs from customers ${area}. Open a request to read it and send your quote.`}
      />
      {params.done === "declined" && (
        <div className="mb-6">
          <FormMessage ok="Done. The customer is told you can't take it, and the request has gone to other businesses near them." />
          <ForgetParam name="done" />
        </div>
      )}
      <LeadTabs
        initial={typeof params.tab === "string" ? params.tab : "new"}
        tabs={[
          {
            id: "new",
            label: "New",
            count: leads.open.length,
            intro: "Requests you haven't quoted on yet. Open one to send your quote.",
            content: leads.open.length ? (
              <LeadList leads={leads.open} services={services} />
            ) : (
              <EmptyState
                icon={<Inbox />}
                title="No new requests right now"
                actions={
                  <ButtonLink href="/business/services" variant="secondary">
                    Add more services
                  </ButtonLink>
                }
              >
                Requests for the services you offer, from customers {area}, show up here. The more services you list,
                the more requests you get.
              </EmptyState>
            ),
          },
          {
            id: "quoted",
            label: "Quoted",
            count: leads.quoted.length,
            intro: "Quotes you've sent. Each one waits here until the customer decides.",
            content: leads.quoted.length ? (
              <LeadList leads={leads.quoted} services={services} />
            ) : (
              <EmptyState icon={<Send />} title="No quotes waiting">
                When you send a quote, it waits here until the customer decides.
              </EmptyState>
            ),
          },
          {
            id: "booked",
            label: "Booked",
            count: toDo.length,
            intro: "Customers who accepted your quote and time. Your Schedule shows them day by day.",
            content: leads.booked.length ? (
              <div className="space-y-8">
                {toDo.length > 0 && <LeadList leads={toDo} services={services} />}
                {done.length > 0 && (
                  <section aria-labelledby="done-heading">
                    <h2 id="done-heading" className="mb-3 text-xl font-bold">
                      Finished jobs
                    </h2>
                    <LeadList leads={done} services={services} />
                  </section>
                )}
              </div>
            ) : (
              <EmptyState icon={<CalendarCheck />} title="No bookings yet">
                When a customer accepts your quote, the job and their contact details show here.
              </EmptyState>
            ),
          },
          {
            id: "closed",
            label: "Closed",
            count: leads.closed.length,
            intro: "Requests you quoted on that were cancelled, went to someone else, or that you withdrew from.",
            content: leads.closed.length ? (
              <LeadList leads={leads.closed} services={services} />
            ) : (
              <EmptyState icon={<CircleX />} title="Nothing closed">
                Requests you quoted on that were cancelled, went to someone else, or that you withdrew from show here.
              </EmptyState>
            ),
          },
        ]}
      />
    </>
  );
}

function NotApproved({ business }: { business: OwnBusiness }) {
  const paused = business.status === "suspended";
  return (
    <>
      <DashboardHeading title="Requests" />
      <EmptyState
        icon={paused ? <Ban /> : <Inbox />}
        title={paused ? "Your business is paused" : "Requests appear here once you're approved"}
        actions={
          paused ? (
            <ButtonLink href="/business">Go to your overview</ButtonLink>
          ) : (
            <ButtonLink href="/business/services">Set up your services</ButtonLink>
          )
        }
      >
        {paused
          ? "You won't get new requests while your business is paused. Your overview has the details."
          : `We're checking your details. Once your business is approved, requests from customers within ${business.radiusKm} km of ${business.base || "your base"} show up here and you can send them quotes.`}
      </EmptyState>
    </>
  );
}
