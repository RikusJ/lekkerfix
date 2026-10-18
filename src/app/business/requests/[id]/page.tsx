import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ComponentType, ReactNode } from "react";
import { CalendarClock, CircleCheck, Clock, MapPin, MessageSquare, Phone, UserRound } from "lucide-react";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { SubmitButton } from "@/components/form";
import { ServiceIcon } from "@/components/service-icon";
import { getService } from "@/lib/data";
import { formatDateTime, whenText } from "@/lib/jobs";
import { defaultQuoteType, listingPrice } from "@/lib/prices";
import { requireBusinessAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { leadFor } from "@/lib/server/jobs";
import type { BookingType, Lead, QuoteType } from "@/lib/types";
import { markJobDone } from "../../actions";
import { BackLink } from "../../back-link";
import { kmText, LeadBadges, leadState, quoteLine, quotesSoFar } from "../../lead-card";
import { SetupBusiness } from "../../setup-business";
import { QuotePanel } from "./quote-panel";

export const metadata: Metadata = { title: "Request" };

type Props = { params: Promise<{ id: string }> };

export default async function RequestPage({ params }: Props) {
  const { id } = await params;
  const account = await requireBusinessAccount(`/business/requests/${id}`);
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;

  // Null when the request isn't this business's to see, or it isn't approved.
  const [lead, catalog] = await Promise.all([leadFor(business, id), getCatalog()]);
  if (!lead) notFound();
  const service = getService(catalog, lead.service);
  const booking = service?.booking ?? "quote";
  const customer = lead.customerFirstName || "the customer";
  const canQuote =
    !lead.contact &&
    lead.status === "open" &&
    (!lead.myQuote || lead.myQuote.status === "sent" || lead.myQuote.status === "withdrawn");

  return (
    <>
      <BackLink href="/business/requests">Requests</BackLink>
      <DashboardHeading
        title={`Request #${lead.number}`}
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            {service && <ServiceIcon icon={service.icon} className="size-4 shrink-0" />}
            {service?.name ?? "Home service"}
          </span>
        }
      />

      <div className="space-y-6">
        <Panel>
          <div className="flex flex-wrap items-center gap-2">
            <LeadBadges lead={lead} />
          </div>
          <h2 className="mt-2 text-xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">{lead.title}</h2>
          {lead.problem && lead.problem !== lead.title && (
            <p className="mt-1 font-medium [overflow-wrap:anywhere]">{lead.problem}</p>
          )}
          {lead.description && (
            <p className="mt-3 whitespace-pre-line text-ink-soft [overflow-wrap:anywhere]">{lead.description}</p>
          )}

          {lead.listing && (
            <div className="mt-4 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-100">
              <p className="text-sm font-semibold text-brand-700">
                {lead.direct ? "Booked from your services" : "First booked with another business"}
              </p>
              <p className="mt-1 font-medium [overflow-wrap:anywhere]">{lead.listing.name}</p>
              <p className="text-sm">
                {listingPrice(lead.listing)}
                {lead.listing.duration && ` · ${lead.listing.duration}`}
              </p>
            </div>
          )}

          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <Detail icon={CalendarClock} label="When">
              {whenText(lead, booking)}
            </Detail>
            <Detail icon={MapPin} label="Area">
              {lead.location.label}
              {lead.km !== undefined && `, ${kmText(lead.km)}`}
            </Detail>
            <Detail icon={UserRound} label="Customer">
              {lead.customerFirstName || "Not given"}
            </Detail>
            <Detail icon={Clock} label="Posted">
              {formatDateTime(lead.createdAt)}
            </Detail>
            <Detail icon={MessageSquare} label="Quotes">
              {quotesSoFar(lead.quoteCount)}
            </Detail>
          </dl>

          {lead.photos.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold">Photos</h3>
              <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {lead.photos.map((src, i) => (
                  <li key={i}>
                    {/* Small data URLs saved with the request. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Photo ${i + 1} from ${customer}`}
                      className="aspect-square w-full rounded-xl bg-canvas object-cover"
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>

        {lead.contact ? (
          <Booked lead={lead} contact={lead.contact} />
        ) : canQuote ? (
          <QuotePanel
            leadId={lead.id}
            quote={lead.myQuote}
            customer={customer}
            initial={quoteDefaults(lead, booking)}
            note={
              lead.listing && lead.listing.price !== null
                ? `${customer} chose "${lead.listing.name}" at ${listingPrice(lead.listing)}. Quote a different price if the job needs it.`
                : undefined
            }
          />
        ) : (
          <Panel>
            <h2 className="text-lg font-semibold">This request is closed</h2>
            <p className="mt-1 text-ink-soft">{leadState(lead)?.label ?? "It's no longer open for quotes"}.</p>
            {lead.myQuote && (
              <p className="mt-3 text-sm">
                You quoted <span className="font-semibold">{quoteLine(lead.myQuote)}</span>.
              </p>
            )}
          </Panel>
        )}
      </div>
    </>
  );
}

// The quote form starts from the quote already sent, or from the listing the
// customer picked.
function quoteDefaults(lead: Lead, booking: BookingType): Record<string, string> {
  const quote = lead.myQuote;
  if (quote) {
    return {
      priceType: quote.priceType,
      price: String(quote.price),
      priceMax: quote.priceMax === null ? "" : String(quote.priceMax),
      message: quote.message,
      available: quote.available,
    };
  }
  const listing = lead.listing;
  const priceType: QuoteType = defaultQuoteType(booking, listing?.priceType);
  return {
    priceType,
    price: listing?.price != null ? String(listing.price) : "",
    priceMax: "",
    message: "",
    available: "",
  };
}

function Booked({ lead, contact }: { lead: Lead; contact: NonNullable<Lead["contact"]> }) {
  const done = lead.status === "done";
  const tel = contact.phone.replace(/[^\d+]/g, "");
  const whatsapp = whatsappNumber(contact.phone);
  return (
    <section className="rounded-3xl bg-white p-5 ring-2 ring-emerald-200 sm:p-6" aria-labelledby="booked-heading">
      <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
        <CircleCheck className="size-4" /> {done ? "Done" : "Booked with you"}
      </p>
      <h2 id="booked-heading" className="mt-1 text-lg font-semibold">
        Customer details
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        {done
          ? "You marked this job as done. Thanks for using LekkerFix."
          : "Contact them to confirm the time. Only you can see these details."}
      </p>
      <dl className="mt-4 space-y-3">
        <div>
          <dt className="text-sm text-ink-soft">Name</dt>
          <dd className="font-medium [overflow-wrap:anywhere]">{contact.name}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Phone</dt>
          <dd className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a href={`tel:${tel}`} className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline">
              <Phone className="size-4" /> {contact.phone}
            </a>
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-semibold text-emerald-700 hover:underline"
              >
                WhatsApp
              </a>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Address</dt>
          <dd className="[overflow-wrap:anywhere]">
            {[contact.address, lead.location.label].filter(Boolean).join(", ")}
          </dd>
        </div>
        {contact.accessNotes && (
          <div>
            <dt className="text-sm text-ink-soft">Access notes</dt>
            <dd className="whitespace-pre-line [overflow-wrap:anywhere]">{contact.accessNotes}</dd>
          </div>
        )}
        {lead.myQuote && (
          <div>
            <dt className="text-sm text-ink-soft">Your quote</dt>
            <dd className="font-medium">{quoteLine(lead.myQuote)}</dd>
          </div>
        )}
      </dl>
      {!done && (
        <form action={markJobDone} className="mt-5">
          <input type="hidden" name="leadId" value={lead.id} />
          <SubmitButton pendingText="Saving…">Mark as done</SubmitButton>
        </form>
      )}
    </section>
  );
}

// "082 123 4567" -> "27821234567" for a wa.me link; other formats get none.
function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (/^0\d{9}$/.test(digits)) return `27${digits.slice(1)}`;
  if (/^27\d{9}$/.test(digits)) return digits;
  return null;
}

function Detail({
  icon: Icon,
  label,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="relative min-w-0 pl-8">
      <dt className="text-sm text-ink-soft">
        <Icon className="absolute top-0.5 left-0 size-5 text-ink-soft" />
        {label}
      </dt>
      <dd className="[overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
