import type { ReactNode } from "react";
import {
  CalendarCheck,
  CalendarClock,
  CalendarRange,
  CircleCheck,
  CircleX,
  Clock,
  Handshake,
  Hourglass,
  MapPin,
  MessageCircle,
  Siren,
  UserRound,
} from "lucide-react";
import { ServiceIcon } from "@/components/service-icon";
import { Badge, CardLink, type BadgeTone } from "@/components/ui";
import { appointmentText } from "@/lib/appointments";
import { estimateText, formatDateTime, whenText } from "@/lib/jobs";
import { listingPrice } from "@/lib/prices";
import type { Lead, Service } from "@/lib/types";

// How a request stands for this business, as a badge with an icon and words.
export function leadState(lead: Lead): { label: string; tone: BadgeTone; icon: ReactNode } | null {
  if (lead.status === "done") {
    return lead.completionConfirmedAt
      ? { label: "Completed", tone: "outline", icon: <CircleCheck aria-hidden /> }
      : { label: "Completed, waiting for the customer", tone: "outline", icon: <CircleCheck aria-hidden /> };
  }
  if (lead.status === "booked" && lead.appointment) {
    return { label: "Appointment confirmed", tone: "leaf", icon: <CalendarCheck aria-hidden /> };
  }
  if (lead.status === "booked") return { label: "Accepted, set a time", tone: "leaf", icon: <Handshake aria-hidden /> };
  if (lead.status === "cancelled") {
    return {
      label: lead.cancelledBy === "business" ? "You cancelled" : "Customer cancelled",
      tone: "oat",
      icon: <CircleX aria-hidden />,
    };
  }
  return { label: "Waiting for your answer", tone: "peach", icon: <Hourglass aria-hidden /> };
}

export function kmText(km: number) {
  if (km < 1) return "under 1 km away";
  return `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km away`;
}

// A message from the customer the business hasn't answered yet.
export function hasNewMessage(lead: Lead) {
  return lead.lastMessage?.from === "customer" && lead.status !== "cancelled";
}

// Emergency, a new message and where the request stands.
export function LeadBadges({ lead }: { lead: Lead }) {
  const state = leadState(lead);
  return (
    <div className="flex flex-wrap gap-2">
      {lead.urgency === "emergency" && (
        <Badge tone="alarm" icon={<Siren aria-hidden />}>
          Emergency
        </Badge>
      )}
      {hasNewMessage(lead) && (
        <Badge tone="peach" icon={<MessageCircle aria-hidden />}>
          New message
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
          Chosen from your services:{" "}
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
        ) : lead.status === "booked" && lead.estimate ? (
          <li className="flex items-start gap-2 font-semibold text-ink">
            <CalendarRange className="mt-0.5 size-5 shrink-0" aria-hidden />
            <span className="min-w-0">
              <span className="sr-only">Your estimate: </span>
              Estimated {estimateText(lead.estimate)}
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
      {lead.customerFirstName && (
        <p className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-ink-soft">
          <UserRound className="size-5 shrink-0" aria-hidden />
          {lead.customerFirstName}
        </p>
      )}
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
