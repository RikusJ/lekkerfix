import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ComponentType, ReactNode } from "react";
import { CalendarClock, CalendarPlus, Clock, MapPin, Navigation, Star, UserRound } from "lucide-react";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { ServiceIcon } from "@/components/service-icon";
import { SubmitButton } from "@/components/form";
import { Badge, ButtonLink, Card, Notice, cardClass } from "@/components/ui";
import { ContactButtons } from "@/components/conversation";
import { Stars } from "@/components/rating";
import { getService } from "@/lib/data";
import { appointmentText, directionsUrl, googleCalendarUrl, hourOptions, localDay, wazeUrl } from "@/lib/appointments";
import { estimatePartFor, estimateText, formatDateTime, whenText } from "@/lib/jobs";
import { listingPrice } from "@/lib/prices";
import { requireBusinessAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { leadFor } from "@/lib/server/jobs";
import type { Appointment, Lead } from "@/lib/types";
import { answerNewTime, markJobDone } from "../../actions";
import { BackLink } from "../../back-link";
import { kmText, LeadBadges, leadState } from "../../lead-card";
import { SetupBusiness } from "../../setup-business";
import { ConfirmAction } from "../../ui";
import { AcceptedActions } from "./accepted-actions";
import { BookingActions } from "./booking-actions";
import { AcceptPanel, LeadConversation } from "./accept-panel";
import { formatPhone } from "@/lib/phone";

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

  return (
    <>
      <BackLink href="/business/requests">Back to requests</BackLink>
      <DashboardHeading
        title={lead.title}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-x-2">
            <span className="inline-flex items-center gap-1.5">
              {service && <ServiceIcon icon={service.icon} className="size-5 shrink-0" aria-hidden />}
              {service?.name ?? "Home service"}
            </span>
            <span aria-hidden>·</span>
            <span className="tabular-nums">Request #{lead.number}</span>
          </span>
        }
      />

      <div className="space-y-6">
        <div className="empty:hidden">
          <LeadBadges lead={lead} />
        </div>

        <Panel>
          <h2 className="heading-3">What {customer} needs</h2>
          {lead.problem && lead.problem !== lead.title && (
            <p className="mt-2 font-bold [overflow-wrap:anywhere]">{lead.problem}</p>
          )}
          {lead.description && (
            <p className="mt-2 max-w-[40em] whitespace-pre-line text-body [overflow-wrap:anywhere]">{lead.description}</p>
          )}

          {lead.listing && (
            <Card tone="peach" padding="sm" className="mt-4">
              <p className="font-bold text-brand-700">{capitalise(customer)} chose one of your services</p>
              <p className="mt-1 font-semibold [overflow-wrap:anywhere]">{lead.listing.name}</p>
              <p>
                <span className="price font-bold">{listingPrice(lead.listing)}</span>
                {lead.listing.duration && ` · ${lead.listing.duration}`}
              </p>
            </Card>
          )}

          <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
            <Detail icon={CalendarClock} label="When">
              {whenText(lead, booking)}
            </Detail>
            <Detail icon={MapPin} label="Where">
              {lead.location.label}
              {lead.km !== undefined && `, ${kmText(lead.km)}`}
            </Detail>
            <Detail icon={UserRound} label="Customer">
              {lead.customerFirstName || "Not given"}
            </Detail>
            <Detail icon={Clock} label="Sent">
              {formatDateTime(lead.createdAt)}
            </Detail>
          </dl>

          {lead.photos.length > 0 && (
            <div className="mt-6">
              <h3 className="font-bold">Photos from {customer}</h3>
              <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {lead.photos.map((src, i) => (
                  <li key={i}>
                    {/* Small data URLs saved with the request. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Photo ${i + 1} from ${customer}`}
                      className="aspect-square w-full rounded-input border border-line bg-sand object-cover"
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>

        {lead.status === "open" && lead.contact && (
          <>
            <Contact lead={lead} contact={lead.contact} />
            <AcceptPanel
              leadId={lead.id}
              customer={customer}
              initial={acceptDefaults(lead)}
              priceNote={
                lead.listing
                  ? `${capitalise(customer)} chose "${lead.listing.name}" (${listingPrice(lead.listing)}). If the job needs a different price, agree it with ${customer} before you start.`
                  : `There's no set price for this. Agree the price with ${customer} before you start, by phone or a message here.`
              }
            />
          </>
        )}
        {(lead.status === "booked" || lead.status === "done") && lead.contact && <Booked lead={lead} contact={lead.contact} />}
        {lead.status === "cancelled" && <Closed lead={lead} />}
        {lead.review && <ReviewCard review={lead.review} customer={customer} />}
        <LeadConversation
          leadId={lead.id}
          customer={capitalise(customer)}
          messages={lead.messages}
          closed={lead.status === "cancelled"}
        />
      </div>
    </>
  );
}

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// The accept form's estimate starts from the day and time of day the
// customer asked for. A day that has passed is left for the business to
// choose.
function acceptDefaults(lead: Lead): Record<string, string> {
  const today = localDay(new Date());
  const start = lead.preferredDate && lead.preferredDate >= today ? lead.preferredDate : "";
  return { start, end: "", part: lead.urgency === "emergency" ? "any" : estimatePartFor(lead.timeWindow), message: "" };
}

// The appointment form starts from the estimate's first day and the
// length the customer asked for.
function appointmentDefaults(lead: Lead) {
  return {
    date: lead.estimate?.start ?? lead.preferredDate ?? "",
    hours: lead.visit && hourOptions.includes(lead.visit.hours) ? String(lead.visit.hours) : "",
  };
}

// Who asked, and how to reach them before accepting.
function Contact({ lead, contact }: { lead: Lead; contact: NonNullable<Lead["contact"]> }) {
  const first = contact.name.split(" ")[0] || "the customer";
  return (
    <section className={cardClass()} aria-labelledby="contact-heading">
      <h2 id="contact-heading" className="heading-3">
        {capitalise(first)} chose you
      </h2>
      <p className="mt-1 text-ink-soft">
        Only you can see these details. Call or WhatsApp {first} if you have questions before you accept.
      </p>
      <div className="mt-4">
        <ContactButtons phone={contact.phone} name={first} whatsappText={`Hi ${first}, it's about your LekkerFix request #${lead.number}: ${lead.title}`} />
      </div>
      <dl className="mt-5 divide-y divide-line border-y border-line">
        <ContactRow label="Name">{contact.name}</ContactRow>
        <ContactRow label="Mobile number">{formatPhone(contact.phone)}</ContactRow>
        <ContactRow label="Address">{[contact.address, lead.location.label].filter(Boolean).join(", ")}</ContactRow>
        {contact.accessNotes && (
          <ContactRow label="Getting in">
            <span className="whitespace-pre-line">{contact.accessNotes}</span>
          </ContactRow>
        )}
      </dl>
    </section>
  );
}

function ReviewCard({ review, customer }: { review: NonNullable<Lead["review"]>; customer: string }) {
  return (
    <section className={cardClass()} aria-labelledby="review-heading">
      <h2 id="review-heading" className="heading-3 flex items-center gap-2">
        <Star className="size-6 fill-star text-star-edge" aria-hidden />
        {capitalise(customer)}&apos;s review
      </h2>
      <div className="mt-2">
        <Stars value={review.rating} className="size-6" />
      </div>
      {review.body && <p className="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">&ldquo;{review.body}&rdquo;</p>}
      <p className="mt-2 text-body-sm text-ink-soft">It shows on your public page.</p>
    </section>
  );
}

function Booked({ lead, contact }: { lead: Lead; contact: NonNullable<Lead["contact"]> }) {
  const done = lead.status === "done";
  // Accepted, but the exact time isn't agreed yet.
  const accepted = lead.status === "booked" && !lead.appointment;
  const first = contact.name.split(" ")[0] || "the customer";
  const state = leadState(lead);
  const appointment = lead.appointment;
  const startsAt = appointment?.startsAt ?? null;
  const move = appointment?.move ?? null;
  const address = [contact.address, lead.location.label].filter(Boolean).join(", ");
  const at = "lat" in lead.location ? lead.location : undefined;
  return (
    <section className={cardClass({ className: "border-2 border-leaf" })} aria-labelledby="booked-heading">
      {state && (
        <Badge tone={state.tone} icon={state.icon}>
          {state.label}
        </Badge>
      )}
      <h2 id="booked-heading" className="heading-3 mt-3">
        {done
          ? "You marked this job as completed"
          : startsAt
            ? `Appointment confirmed: ${appointmentText(startsAt, appointment?.hours)}`
            : `Agree the exact time with ${first}`}
      </h2>
      {accepted && lead.estimate && (
        <p className="mt-2">
          Your estimate: <span className="font-bold">{estimateText(lead.estimate)}</span>
          {lead.estimate.updatedAt && (
            <span className="block text-body-sm text-ink-soft">Updated {formatDateTime(lead.estimate.updatedAt)}</span>
          )}
        </p>
      )}
      <p className="mt-1 text-ink-soft">
        {done
          ? lead.completionConfirmedAt
            ? `${capitalise(first)} confirmed the job is done. Thanks for using LekkerFix.`
            : `Waiting for ${first} to confirm it's done. They can also tell the LekkerFix team if something isn't right.`
          : accepted
            ? `You accepted ${first}'s request. Call, WhatsApp or message ${first} to agree the day and start time, then set the appointment. Only you can see these details.`
            : `Only you can see ${first}'s details.`}
      </p>

      {move && !done && <MoveNotice lead={lead} move={move} customer={first} />}

      <div className="mt-5">
        <ContactButtons phone={contact.phone} name={first} />
      </div>

      {!done && (
        <div className="mt-3 flex flex-wrap gap-3">
          <ButtonLink href={directionsUrl(address, at)} target="_blank" rel="noreferrer" variant="secondary" icon={<Navigation aria-hidden />}>
            Directions
          </ButtonLink>
          <ButtonLink href={wazeUrl(address, at)} target="_blank" rel="noreferrer" variant="secondary">
            Waze
          </ButtonLink>
          {startsAt && <CalendarLinks lead={lead} address={address} customer={contact.name} />}
        </div>
      )}

      <dl className="mt-6 divide-y divide-line border-y border-line">
        {startsAt && <ContactRow label="When">{appointmentText(startsAt, appointment?.hours)}</ContactRow>}
        <ContactRow label="Name">{contact.name}</ContactRow>
        <ContactRow label="Mobile number">{formatPhone(contact.phone)}</ContactRow>
        <ContactRow label="Address">{address}</ContactRow>
        {contact.accessNotes && (
          <ContactRow label="Getting in">
            <span className="whitespace-pre-line">{contact.accessNotes}</span>
          </ContactRow>
        )}
        {lead.listing && (
          <ContactRow label="Service">
            {lead.listing.name}, <span className="tabular-nums">{listingPrice(lead.listing)}</span>
          </ContactRow>
        )}
      </dl>

      {accepted && (
        <div className="mt-6">
          <AcceptedActions
            leadId={lead.id}
            customer={capitalise(first)}
            estimate={{ start: lead.estimate?.start ?? "", end: lead.estimate?.end ?? "", part: lead.estimate?.part ?? "" }}
            appointmentDefaults={appointmentDefaults(lead)}
          />
        </div>
      )}

      {!done && !accepted && (
        <div className="mt-6 space-y-5">
          <ConfirmAction
            action={markJobDone}
            fields={{ leadId: lead.id }}
            label="Mark as completed"
            question="Is the job finished?"
            detail={`${capitalise(first)} is asked to confirm it's done, and can then leave a review.`}
            confirmLabel="Yes, mark it completed"
            cancelLabel="Not yet"
            tone="sand"
          />
          <BookingActions leadId={lead.id} customer={first} moving={move?.by === "business"} />
        </div>
      )}
    </section>
  );
}

// A new time one side asked for. The customer's: accept it or keep the
// time agreed. The business's own: waiting, with a way to take it back.
function MoveNotice({ lead, move, customer }: { lead: Lead; move: NonNullable<Appointment["move"]>; customer: string }) {
  const newTime = appointmentText(move.startsAt, lead.appointment?.hours);
  const fields = (accept: boolean) => (
    <>
      <input type="hidden" name="leadId" value={lead.id} />
      <input type="hidden" name="startsAt" value={move.startsAt} />
      <input type="hidden" name="accept" value={accept ? "true" : "false"} />
    </>
  );
  if (move.by === "business") {
    return (
      <Notice tone="sand" className="mt-5" title={`You asked to move it to ${newTime}`}>
        <p>Waiting for {customer} to accept. Until then, the time above stays.</p>
        <form action={answerNewTime} className="mt-3">
          {fields(false)}
          <SubmitButton variant="secondary" size="md" pendingText="Saving…">
            Take back my request
          </SubmitButton>
        </form>
      </Notice>
    );
  }
  return (
    <Notice tone="peach" className="mt-5" title={`${customer} asked to move it to ${newTime}`}>
      {move.note && <p className="[overflow-wrap:anywhere]">&ldquo;{move.note}&rdquo;</p>}
      <div className="mt-3 flex flex-wrap gap-3">
        <form action={answerNewTime}>
          {fields(true)}
          <SubmitButton size="md" pendingText="Saving…">
            Accept the new time
          </SubmitButton>
        </form>
        <form action={answerNewTime}>
          {fields(false)}
          <SubmitButton variant="secondary" size="md" pendingText="Saving…">
            Keep the time we agreed
          </SubmitButton>
        </form>
      </div>
    </Notice>
  );
}

// Add to calendar: an .ics file (Apple, Outlook and most phones) and Google
// Calendar.
function CalendarLinks({ lead, address, customer }: { lead: Lead; address: string; customer: string }) {
  const startsAt = lead.appointment?.startsAt;
  if (!startsAt) return null;
  const google = googleCalendarUrl({
    uid: lead.id,
    title: `LekkerFix: ${lead.title}`,
    startsAt,
    hours: lead.appointment?.hours ?? null,
    details: `${customer}, ${lead.contact ? formatPhone(lead.contact.phone) : ""}. Request #${lead.number}.`,
    location: address,
  });
  return (
    <>
      <ButtonLink href={`/business/requests/${lead.id}/calendar`} variant="secondary" icon={<CalendarPlus aria-hidden />}>
        Add to calendar
      </ButtonLink>
      <ButtonLink href={google} target="_blank" rel="noreferrer" variant="tertiary">
        Google Calendar
      </ButtonLink>
    </>
  );
}

function Closed({ lead }: { lead: Lead }) {
  const state = leadState(lead);
  return (
    <Panel>
      {state && (
        <Badge tone={state.tone} icon={state.icon}>
          {state.label}
        </Badge>
      )}
      {lead.cancelledBy ? (
        <>
          <h2 className="heading-3 mt-3">
            {lead.cancelledBy === "business"
              ? "You cancelled this appointment"
              : `${capitalise(lead.customerFirstName || "The customer")} cancelled this job`}
          </h2>
          {lead.cancelReason && <p className="mt-1 [overflow-wrap:anywhere]">Reason: &ldquo;{lead.cancelReason}&rdquo;</p>}
        </>
      ) : (
        <>
          <h2 className="heading-3 mt-3">This request is closed</h2>
          <p className="mt-1 text-ink-soft">There&apos;s nothing more to do here.</p>
        </>
      )}
      <ButtonLink href="/business/requests" variant="secondary" className="mt-5">
        See your other requests
      </ButtonLink>
    </Panel>
  );
}

function ContactRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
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
    // The icon sits inside the <dt>, so the list stays a valid <dl>.
    <div className="relative min-w-0 pl-13">
      <dt className="text-ink-soft">
        <span className="absolute top-0 left-0 grid size-10 place-items-center rounded-card bg-sand" aria-hidden>
          <Icon className="size-5" />
        </span>
        {label}
      </dt>
      <dd className="font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
