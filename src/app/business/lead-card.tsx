import type { ReactNode } from "react";
import { CalendarCheck, CalendarClock, CircleCheck, CircleX, Clock, MapPin, Send, Siren, Undo2, UserRound, UserX } from "lucide-react";
import { ServiceIcon } from "@/components/service-icon";
import { Badge, CardLink, type BadgeTone } from "@/components/ui";
import { appointmentText } from "@/lib/appointments";
import { formatDateTime, whenText } from "@/lib/jobs";
import { listingPrice, quotePrice, quoteTypeLabels } from "@/lib/prices";
import type { Lead, Quote, Service } from "@/lib/types";

// How a request stands for this business, as a badge with an icon and words.
export function leadState(lead: Lead): { label: string; tone: BadgeTone; icon: ReactNode } | null {
  const quote = lead.myQuote;
  if (lead.contact) {
    return lead.status === "done"
      ? { label: "Done", tone: "outline", icon: <CircleCheck aria-hidden /> }
      : { label: "Booked with you", tone: "leaf", icon: <CalendarCheck aria-hidden /> };
  }
  if (lead.status === "cancelled") {
    return {
      label: lead.cancelledBy === "business" ? "You cancelled" : "Customer cancelled",
      tone: "oat",
      icon: <CircleX aria-hidden />,
    };
  }
  if (quote?.status === "declined" || lead.status !== "open") {
    return { label: "Customer chose someone else", tone: "oat", icon: <UserX aria-hidden /> };
  }
  if (quote?.status === "withdrawn") return { label: "You withdrew your quote", tone: "oat", icon: <Undo2 aria-hidden /> };
  if (quote?.status === "sent") return { label: "Quote sent", tone: "peach", icon: <Send aria-hidden /> };
  return null;
}

export function kmText(km: number) {
  if (km < 1) return "under 1 km away";
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km away`;
}

// "R 450, call-out fee". Hourly rates already say "an hour".
export function quoteLine(quote: Quote) {
  const price = quotePrice(quote);
  return quote.priceType === "hourly" ? price : `${price}, ${quoteTypeLabels[quote.priceType].toLowerCase()}`;
}

export function quotesSoFar(count: number) {
  if (count === 0) return "No quotes yet";
  return `${count} ${count === 1 ? "quote" : "quotes"} so far`;
}

// Emergency, asked directly and where the request stands. Nothing when none
// applies.
export function LeadBadges({ lead }: { lead: Lead }) {
  const state = leadState(lead);
  if (lead.urgency !== "emergency" && !lead.direct && !state) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {lead.urgency === "emergency" && (
        <Badge tone="alarm" icon={<Siren aria-hidden />}>
          Emergency
        </Badge>
      )}
      {lead.direct && (
        <Badge tone="peach" icon={<UserRound aria-hidden />}>
          Asked you directly
        </Badge>
      )}
      {state && (
        <Badge tone={state.tone} icon={state.icon}>
          {state.label}
        </Badge>
      )}
    </div>
  );
}

// One request in a list. The whole card opens it.
export function LeadCard({ lead, service }: { lead: Lead; service?: Service }) {
  return (
    <CardLink href={`/business/requests/${lead.id}`} padding="sm">
      <p className="flex min-w-0 items-center gap-2 font-semibold text-ink-soft">
        {service && <ServiceIcon icon={service.icon} className="size-5 shrink-0" aria-hidden />}
        <span className="min-w-0 [overflow-wrap:anywhere]">{service?.name ?? "Home service"}</span>
      </p>
      <h3 className="heading-3 mt-1 [overflow-wrap:anywhere]">{lead.title}</h3>
      <div className="mt-2 empty:hidden">
        <LeadBadges lead={lead} />
      </div>
      {lead.listing && (
        <p className="mt-2 [overflow-wrap:anywhere]">
          {lead.direct ? "Booked from your services" : "First booked with another business"}:{" "}
          <span className="font-semibold">{lead.listing.name}</span>,{" "}
          <span className="price font-semibold">{listingPrice(lead.listing)}</span>
        </p>
      )}
      <ul className="mt-3 space-y-1.5 text-ink-soft">
        <li className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="sr-only">Where: </span>
            {lead.location.label}
            {lead.km !== undefined && `, ${kmText(lead.km)}`}
          </span>
        </li>
        {lead.appointment?.startsAt ? (
          <li className="flex items-start gap-2 font-semibold text-ink">
            <CalendarCheck className="mt-0.5 size-5 shrink-0 text-leaf" aria-hidden />
            <span className="min-w-0">
              <span className="sr-only">Appointment: </span>
              {appointmentText(lead.appointment.startsAt, lead.appointment.hours)}
              {lead.appointment.move && " (new time asked)"}
            </span>
          </li>
        ) : (
          <li className="flex items-start gap-2">
            <CalendarClock className="mt-0.5 size-5 shrink-0" aria-hidden />
            <span className="min-w-0">
              <span className="sr-only">When: </span>
              {whenText(lead, service?.booking ?? "quote")}
            </span>
          </li>
        )}
        <li className="flex items-start gap-2">
          <Clock className="mt-0.5 size-5 shrink-0" aria-hidden />
          <span className="min-w-0">Sent {formatDateTime(lead.createdAt)}</span>
        </li>
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-3">
        <span className="text-ink-soft">{quotesSoFar(lead.quoteCount)}</span>
        {lead.myQuote && (
          <span>
            Your quote: <span className="font-bold tabular-nums">{quoteLine(lead.myQuote)}</span>
          </span>
        )}
      </div>
    </CardLink>
  );
}

export function LeadList({ leads, services }: { leads: Lead[]; services: Map<string, Service> }) {
  return (
    <ul className="grid grid-cols-1 gap-4">
      {leads.map((lead) => (
        <li key={lead.id} className="min-w-0">
          <LeadCard lead={lead} service={services.get(lead.service)} />
        </li>
      ))}
    </ul>
  );
}
