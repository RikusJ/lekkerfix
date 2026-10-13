import Link from "next/link";
import { CalendarClock, ChevronRight, Clock, MapPin, Siren, UserRound } from "lucide-react";
import { ServiceIcon } from "@/components/service-icon";
import { formatDateTime, whenText } from "@/lib/jobs";
import { listingPrice, quotePrice, quoteTypeLabels } from "@/lib/prices";
import type { Lead, Quote, Service } from "@/lib/types";

// How a request stands for this business, as a short badge.
export function leadState(lead: Lead): { label: string; tone: string } | null {
  const quote = lead.myQuote;
  if (lead.contact) {
    return lead.status === "done"
      ? { label: "Done", tone: "bg-canvas text-ink-soft" }
      : { label: "Booked with you", tone: "bg-emerald-50 text-emerald-800" };
  }
  if (lead.status === "cancelled") return { label: "Customer cancelled", tone: "bg-canvas text-ink-soft" };
  if (quote?.status === "declined" || lead.status !== "open") {
    return { label: "Customer chose someone else", tone: "bg-canvas text-ink-soft" };
  }
  if (quote?.status === "withdrawn") return { label: "You withdrew your quote", tone: "bg-canvas text-ink-soft" };
  if (quote?.status === "sent") return { label: "Quote sent", tone: "bg-sky-50 text-sky-800" };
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

export function LeadBadges({ lead }: { lead: Lead }) {
  const state = leadState(lead);
  return (
    <>
      {lead.urgency === "emergency" && (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
          <Siren className="size-3.5" /> Emergency
        </span>
      )}
      {lead.direct && (
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-200">
          <UserRound className="size-3.5" /> Asked you directly
        </span>
      )}
      {state && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${state.tone}`}>{state.label}</span>}
    </>
  );
}

// One request in a list. The whole card opens it.
export function LeadCard({ lead, service }: { lead: Lead; service?: Service }) {
  return (
    <Link
      href={`/business/requests/${lead.id}`}
      className="group block rounded-2xl bg-white p-4 ring-1 ring-line transition hover:ring-brand-500 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          {service && <ServiceIcon icon={service.icon} className="size-4 shrink-0" />}
          <span className="truncate">{service?.name ?? "Home service"}</span>
        </span>
        <LeadBadges lead={lead} />
      </div>
      <div className="mt-2 flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-semibold [overflow-wrap:anywhere]">{lead.title}</h3>
        <ChevronRight className="mt-0.5 size-5 shrink-0 text-ink-soft transition group-hover:translate-x-0.5" />
      </div>
      {lead.listing && (
        <p className="mt-1 text-sm [overflow-wrap:anywhere]">
          {lead.direct ? "Booked from your services" : "First booked with another business"}:{" "}
          <span className="font-medium">{lead.listing.name}</span>, {listingPrice(lead.listing)}
        </p>
      )}
      <ul className="mt-3 space-y-1 text-sm text-ink-soft">
        <li className="flex items-start gap-1.5">
          <MapPin className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {lead.location.label}
            {lead.km !== undefined && `, ${kmText(lead.km)}`}
          </span>
        </li>
        <li className="flex items-start gap-1.5">
          <CalendarClock className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0">{whenText(lead, service?.booking ?? "quote")}</span>
        </li>
        <li className="flex items-start gap-1.5">
          <Clock className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0">Posted {formatDateTime(lead.createdAt)}</span>
        </li>
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
        <span className="text-ink-soft">{quotesSoFar(lead.quoteCount)}</span>
        {lead.myQuote && (
          <span>
            Your quote: <span className="font-semibold">{quoteLine(lead.myQuote)}</span>
          </span>
        )}
      </div>
    </Link>
  );
}

export function LeadList({ leads, services }: { leads: Lead[]; services: Map<string, Service> }) {
  return (
    <ul className="grid gap-3">
      {leads.map((lead) => (
        <li key={lead.id}>
          <LeadCard lead={lead} service={services.get(lead.service)} />
        </li>
      ))}
    </ul>
  );
}
