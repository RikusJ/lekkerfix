import type { Metadata } from "next";
import { Ban, CalendarCheck, CircleX, Handshake, Inbox } from "lucide-react";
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
  // Accepted: the business will do it, but the exact time isn't agreed
  // yet. Appointments: the time is agreed (and finished jobs after them).
  const accepted = leads.booked.filter((l) => l.status === "booked" && !l.appointment);
  const toDo = leads.booked.filter((l) => l.status === "booked" && l.appointment);
  const done = leads.booked.filter((l) => l.status === "done");
  const area = `within ${business.radiusKm} km of ${business.base || "your base"}`;

  return (
    <>
      <DashboardHeading
        title="Requests"
        subtitle="Customers who chose you. Open a request to accept it with an estimated day, or say you can't take it."
      />
      {params.done === "declined" && (
        <div className="mb-6">
          <FormMessage ok="Done. The customer is told you can't take it, and can choose another business." />
          <ForgetParam name="done" />
        </div>
      )}
      {params.done === "handed-back" && (
        <div className="mb-6">
          <FormMessage ok="Done. You handed the job back. The customer is told why, and can choose another business." />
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
            intro:
              "Customers who chose you and are waiting for your answer. Accept with an estimated day, or let them know you can't.",
            content: leads.open.length ? (
              <LeadList leads={leads.open} services={services} />
            ) : (
              <EmptyState
                icon={<Inbox />}
                title="No new requests right now"
                actions={
                  <>
                    <ButtonLink href="/business/services" variant="secondary">
                      Check your prices
                    </ButtonLink>
                    <ButtonLink href="/business/photos" variant="secondary">
                      Add photos
                    </ButtonLink>
                  </>
                }
              >
                When a customer {area} chooses you, their request shows up here and we email you. Clear prices and good
                photos help customers choose you.
              </EmptyState>
            ),
          },
          {
            id: "accepted",
            label: "Accepted",
            count: accepted.length,
            intro:
              "Jobs you accepted with an estimate. Agree the exact time with the customer by message or phone, then set the appointment.",
            content: accepted.length ? (
              <LeadList leads={accepted} services={services} />
            ) : (
              <EmptyState icon={<Handshake />} title="No accepted jobs waiting for a time">
                When you accept a request, it shows here until you set the appointment you agreed with the customer.
              </EmptyState>
            ),
          },
          {
            id: "booked",
            label: "Appointments",
            count: toDo.length,
            intro: "Jobs with an agreed time. Your Schedule shows them day by day.",
            content: toDo.length || done.length ? (
              <div className="space-y-8">
                {toDo.length > 0 && <LeadList leads={toDo} services={services} />}
                {done.length > 0 && (
                  <section aria-labelledby="done-heading">
                    <h2 id="done-heading" className="mb-3 text-xl font-bold">
                      Completed jobs
                    </h2>
                    <LeadList leads={done} services={services} />
                  </section>
                )}
              </div>
            ) : (
              <EmptyState icon={<CalendarCheck />} title="No appointments yet">
                When you set the time you agreed with a customer, the job shows here.
              </EmptyState>
            ),
          },
          {
            id: "closed",
            label: "Closed",
            count: leads.closed.length,
            intro: "Requests and appointments that were cancelled.",
            content: leads.closed.length ? (
              <LeadList leads={leads.closed} services={services} />
            ) : (
              <EmptyState icon={<CircleX />} title="Nothing closed">
                Requests and appointments that were cancelled show here.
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
          : `We're checking your details. Once your business is approved, customers within ${business.radiusKm} km of ${business.base || "your base"} can choose you, and their requests show up here.`}
      </EmptyState>
    </>
  );
}
