import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CalendarClock, MapPin, Navigation, Phone, UserRound } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { ServiceIcon } from "@/components/service-icon";
import { Badge, ButtonLink, EmptyState, cardClass } from "@/components/ui";
import { appointmentText, directionsUrl, localDay, longDayLabel, timeRange } from "@/lib/appointments";
import { estimateText } from "@/lib/jobs";
import { requireBusinessAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { leadsFor } from "@/lib/server/jobs";
import type { Lead, Service } from "@/lib/types";
import { SetupBusiness } from "../setup-business";
import { formatPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Schedule" };

// The business's confirmed appointments, day by day: when, what, who and
// where, with directions and a call button on each. New times customers
// asked for come first, then anything past that isn't marked done.
export default async function SchedulePage() {
  const account = await requireBusinessAccount("/business/schedule");
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;

  const [catalog, leads] = await Promise.all([getCatalog(), leadsFor(business)]);
  const services = new Map(catalog.services.map((s) => [s.slug, s]));
  const now = new Date();
  const today = localDay(now);
  const booked = leads.booked.filter((l) => l.status === "booked");

  const toAnswer = booked.filter((l) => l.appointment?.move?.by === "customer");
  const noTime = booked.filter((l) => !l.appointment?.startsAt);
  const past = booked.filter((l) => l.appointment?.startsAt && localDay(l.appointment.startsAt) < today);
  const days = new Map<string, Lead[]>();
  for (const lead of booked) {
    const startsAt = lead.appointment?.startsAt;
    if (!startsAt || localDay(startsAt) < today) continue;
    const day = localDay(startsAt);
    days.set(day, [...(days.get(day) ?? []), lead]);
  }

  return (
    <>
      <DashboardHeading
        title="Schedule"
        subtitle="Your confirmed appointments, soonest first. Open one for the customer's details, to move it or to cancel it."
      />
      {!booked.length ? (
        <EmptyState
          icon={<CalendarDays />}
          title="No appointments yet"
          actions={
            <ButtonLink href="/business/requests" variant="secondary">
              See requests
            </ButtonLink>
          }
        >
          When you set the time you agreed with a customer, the appointment shows here on its day, with the address and
          their number. Accepted jobs without a time show here too.
        </EmptyState>
      ) : (
        <div className="space-y-10">
          {toAnswer.length > 0 && (
            <Group title="New times to answer" intro="These customers asked to move their appointment. Open one to accept or keep the time.">
              {toAnswer.map((lead) => (
                <Item key={lead.id} lead={lead} service={services.get(lead.service)} showDay />
              ))}
            </Group>
          )}
          {[...days.entries()].map(([day, list]) => (
            <Group key={day} title={longDayLabel(day, now)} today={day === today}>
              {list.map((lead) => (
                <Item key={lead.id} lead={lead} service={services.get(lead.service)} />
              ))}
            </Group>
          ))}
          {noTime.length > 0 && (
            <Group
              title="Accepted, time still to agree"
              intro="Not appointments yet. Agree the exact time with the customer, then open the job and set the appointment."
            >
              {noTime.map((lead) => (
                <Item key={lead.id} lead={lead} service={services.get(lead.service)} />
              ))}
            </Group>
          )}
          {past.length > 0 && (
            <Group title="Earlier, not marked completed" intro="Finished? Open the job and mark it as completed.">
              {past.map((lead) => (
                <Item key={lead.id} lead={lead} service={services.get(lead.service)} showDay />
              ))}
            </Group>
          )}
        </div>
      )}
    </>
  );
}

function Group({ title, intro, today, children }: { title: string; intro?: string; today?: boolean; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className={`heading-3 ${today ? "text-brand-700" : ""}`}>{title}</h2>
      {intro && <p className="mt-1 text-ink-soft">{intro}</p>}
      <ul className="mt-3 grid grid-cols-1 gap-4">{children}</ul>
    </section>
  );
}

function Item({ lead, service, showDay = false }: { lead: Lead; service?: Service; showDay?: boolean }) {
  const contact = lead.contact;
  const appointment = lead.appointment;
  const startsAt = appointment?.startsAt;
  const address = [contact?.address, lead.location.label].filter(Boolean).join(", ");
  const at = "lat" in lead.location ? lead.location : undefined;
  const move = appointment?.move;
  return (
    <li className={cardClass({ padding: "sm" })}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <p className="shrink-0 text-[1.5rem] leading-8 font-extrabold tabular-nums sm:w-40">
          {startsAt
            ? showDay
              ? appointmentText(startsAt, appointment?.hours)
              : timeRange(startsAt, appointment?.hours)
            : lead.estimate
              ? `Estimated ${estimateText(lead.estimate)}`
              : "Time to agree"}
        </p>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="flex items-center gap-2 font-semibold text-ink-soft">
            {service && <ServiceIcon icon={service.icon} className="size-5 shrink-0" aria-hidden />}
            {service?.name ?? "Home service"}
          </p>
          <h3 className="heading-3 [overflow-wrap:anywhere]">
            <Link href={`/business/requests/${lead.id}`} className="underline decoration-control decoration-2 underline-offset-4 hover:decoration-ink">
              {lead.title}
            </Link>
          </h3>
          {move && (
            <Badge tone="peach" icon={<CalendarClock aria-hidden />}>
              {move.by === "customer" ? "Asked to move to " : "You asked to move to "}
              {appointmentText(move.startsAt, appointment?.hours)}
            </Badge>
          )}
          {contact && (
            <p className="flex items-start gap-2">
              <UserRound className="mt-0.5 size-5 shrink-0 text-ink-soft" aria-hidden />
              <span>
                {contact.name}, <span className="tabular-nums">{formatPhone(contact.phone)}</span>
              </span>
            </p>
          )}
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-5 shrink-0 text-ink-soft" aria-hidden />
            <span className="[overflow-wrap:anywhere]">{address}</span>
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-4">
        <ButtonLink href={`/business/requests/${lead.id}`} size="md">
          Open
        </ButtonLink>
        <ButtonLink href={directionsUrl(address, at)} target="_blank" rel="noreferrer" variant="secondary" size="md" icon={<Navigation aria-hidden />}>
          Directions
        </ButtonLink>
        {contact && (
          <ButtonLink href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} variant="secondary" size="md" icon={<Phone aria-hidden />}>
            Call
          </ButtonLink>
        )}
      </div>
    </li>
  );
}
