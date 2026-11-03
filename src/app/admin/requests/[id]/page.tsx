import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink, LockKeyhole, MessageCircle, XCircle } from "lucide-react";
import { Panel } from "@/components/dashboard-shell";
import { ButtonLink, Notice } from "@/components/ui";
import { appointmentText } from "@/lib/appointments";
import { estimateText, formatDateTime, whenText } from "@/lib/jobs";
import { listingPrice } from "@/lib/prices";
import { Stars } from "@/components/rating";
import { getAllServices, getRequestDetail, type BusinessLink } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { cancelRequest, setReviewHidden } from "../../actions";
import { ActionForm, ConfirmForm, FormButton } from "../../forms";
import { ServiceName } from "../../rows";
import {
  BackLink,
  BusinessStatusBadge,
  ComplaintStatusBadge,
  Detail,
  JobStatusBadge,
  linkClass,
  Missing,
  PanelTitle,
} from "../../ui";

export const metadata: Metadata = { title: "Request · Admin" };

export default async function AdminRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/requests/${id}`);
  const [job, services] = await Promise.all([getRequestDetail(id), getAllServices()]);
  if (!job) notFound();
  const bySlug = new Map(services.map((s) => [s.slug, s]));
  const service = bySlug.get(job.service);
  const canCancel = job.status === "open" || job.status === "booked";
  const history = [
    { label: "Sent", at: job.createdAt },
    { label: "Accepted", at: job.bookedAt },
    { label: "Marked completed by the business", at: job.doneAt },
    { label: "Completion confirmed by the customer", at: job.completionConfirmedAt },
    { label: "Cancelled", at: job.cancelledAt },
  ].filter((step): step is { label: string; at: string } => step.at !== null);

  return (
    <>
      <BackLink href="/admin/requests">Back to all requests</BackLink>
      <header className="mb-6">
        <p className="font-bold text-ink-soft">
          Request <span className="price">#{job.number}</span>
        </p>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-extrabold [overflow-wrap:anywhere] sm:text-[2rem]">
          {job.title}
        </h1>
        <div className="mt-2">
          <JobStatusBadge status={job.status} hasAppointment={job.appointment !== null} />
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-ink-soft">
          <ServiceName services={bySlug} slug={job.service} />
          <span aria-hidden>·</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{job.location.label}</span>
          <span aria-hidden>·</span>
          <span>
            Sent <span className="price">{formatDateTime(job.createdAt)}</span>
          </span>
        </p>
      </header>

      {job.status === "cancelled" && job.cancelledAt && (
        <Notice icon={<XCircle />} className="mb-6">
          Cancelled on <span className="price">{formatDateTime(job.cancelledAt)}</span>
          {job.cancelledBy && ` by the ${job.cancelledBy}`}. Businesses no longer see it.
          {job.cancelReason && <> Reason: &ldquo;{job.cancelReason}&rdquo;</>}
        </Notice>
      )}

      {job.status === "booked" && !job.appointment && (
        <Notice tone="leaf" className="mb-6">
          Accepted, no appointment yet.
          {job.estimate && <> Estimate: {estimateText(job.estimate)}.</>}
        </Notice>
      )}

      {job.appointment?.startsAt && (
        <Notice tone="leaf" className="mb-6">
          Appointment: {appointmentText(job.appointment.startsAt, job.appointment.hours)}
          {job.appointment.move &&
            `. The ${job.appointment.move.by} asked to move it to ${appointmentText(job.appointment.move.startsAt, job.appointment.hours)}.`}
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Panel>
            <PanelTitle>What they need</PanelTitle>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Detail label="Service">
                <ServiceName services={bySlug} slug={job.service} />
              </Detail>
              <Detail label="Problem">{job.problem || <Missing />}</Detail>
              <Detail label="When">{whenText(job, service?.booking ?? "callout")}</Detail>
              <Detail label="Area">
                {job.location.label}
                {job.location.lat === undefined && (
                  <Notice className="mt-2">Not on the map, so only matched by service.</Notice>
                )}
              </Detail>
              {job.listing && (
                <Detail label="Booked from a listing" wide>
                  {job.listing.name} · <span className="price font-bold">{listingPrice(job.listing)}</span>
                  {job.listing.duration && ` · ${job.listing.duration}`}
                </Detail>
              )}
              <Detail label="Details" wide>
                {job.description ? <span className="whitespace-pre-line">{job.description}</span> : <Missing />}
              </Detail>
            </dl>
          </Panel>

          {job.photos.length > 0 && (
            <Panel>
              <PanelTitle>Photos</PanelTitle>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {job.photos.map((src, i) => (
                  <li key={i}>
                    <a href={src} target="_blank" rel="noreferrer" className="block rounded-input">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Photo ${i + 1} of ${job.photos.length}`}
                        className="aspect-square w-full rounded-input border border-line object-cover"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel>
            <PanelTitle>
              Messages <span className="price font-semibold text-ink-soft">({job.messages.length})</span>
            </PanelTitle>
            {job.messages.length ? (
              <ul className="divide-y divide-line">
                {job.messages.map((m) => (
                  <li key={m.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="flex flex-wrap items-center gap-x-2 text-ink-soft">
                      <span className="font-bold text-ink">
                        {m.from === "customer" ? job.customerName : (m.business?.name ?? "A deleted business")}
                      </span>
                      <span aria-hidden>·</span>
                      <span className="price">{formatDateTime(m.createdAt)}</span>
                    </p>
                    <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{m.body}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-ink-soft">
                <MessageCircle className="size-5 shrink-0" aria-hidden /> No messages.
              </p>
            )}
          </Panel>

          {job.review && (
            <Panel>
              <PanelTitle>Review</PanelTitle>
              <Stars value={job.review.rating} />
              {job.review.body && <p className="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">&ldquo;{job.review.body}&rdquo;</p>}
              <p className="mt-2 text-ink-soft">
                By {job.review.author || "the customer"} · <span className="price">{formatDateTime(job.review.createdAt)}</span>
                {job.review.hidden && " · Hidden from the site"}
              </p>
              <ActionForm action={setReviewHidden} className="mt-3">
                <input type="hidden" name="id" value={job.review.id} />
                <input type="hidden" name="hidden" value={job.review.hidden ? "0" : "1"} />
                <FormButton pendingText="Saving…">{job.review.hidden ? "Show it again" : "Hide this review"}</FormButton>
              </ActionForm>
            </Panel>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <Panel>
            <PanelTitle>Customer</PanelTitle>
            <Notice tone="peach" icon={<LockKeyhole />} className="mb-4">
              Private. Only the business they chose sees these.
            </Notice>
            <dl className="space-y-4">
              <Detail label="Name">{job.customerName}</Detail>
              <Detail label="Phone">
                <a href={`tel:${job.customerPhone.replace(/\s+/g, "")}`} className={linkClass}>
                  {job.customerPhone}
                </a>
              </Detail>
              <Detail label="Address">{job.address || <Missing />}</Detail>
              {job.customerEmail && (
                <Detail label="Email">
                  <a href={`mailto:${job.customerEmail}`} className={linkClass}>
                    {job.customerEmail}
                  </a>
                </Detail>
              )}
              <Detail label="Access notes">
                {job.accessNotes ? <span className="whitespace-pre-line">{job.accessNotes}</span> : <Missing />}
              </Detail>
            </dl>
            <ButtonLink
              href={`/jobs/${job.id}`}
              target="_blank"
              variant="tertiary"
              icon={<ExternalLink aria-hidden />}
              className="mt-3 -ml-3"
            >
              Their request page
            </ButtonLink>
          </Panel>

          <Panel>
            <PanelTitle>Business</PanelTitle>
            {job.business ? (
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <BusinessName business={job.business} />
                <BusinessStatusBadge status={job.business.status} />
              </div>
            ) : (
              <p className="text-ink-soft">None yet: the customer is choosing one.</p>
            )}
            {job.declined.length > 0 && (
              <>
                <h3 className="mt-4 font-bold">Turned it down</h3>
                <ul className="mt-1 space-y-2">
                  {job.declined.map((d, i) => (
                    <li key={i}>
                      <BusinessName business={d.business} />
                      {d.reason && <p className="text-ink-soft [overflow-wrap:anywhere]">&ldquo;{d.reason}&rdquo;</p>}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>

          {job.complaint && (
            <Panel>
              <PanelTitle>Complaint</PanelTitle>
              <div className="flex flex-wrap items-center gap-3">
                <Link href={`/admin/complaints#complaint-${job.complaint.number}`} className={linkClass}>
                  Complaint <span className="price">#{job.complaint.number}</span>
                </Link>
                <ComplaintStatusBadge status={job.complaint.status} />
              </div>
            </Panel>
          )}

          <Panel>
            <PanelTitle>History</PanelTitle>
            <ol className="space-y-2">
              {history.map((step) => (
                <li key={step.label} className="flex flex-wrap justify-between gap-x-3">
                  <span className="font-bold">{step.label}</span>
                  <span className="price text-ink-soft">{formatDateTime(step.at)}</span>
                </li>
              ))}
            </ol>
          </Panel>

          {canCancel && (
            <Panel>
              <PanelTitle>Cancel request</PanelTitle>
              <p className="mb-4 text-ink-soft">For spam, duplicates or when the customer asks you to.</p>
              <ConfirmForm
                action={cancelRequest}
                fields={{ id: job.id }}
                label="Cancel request"
                icon={<XCircle aria-hidden />}
                title={`Cancel request #${job.number}?`}
                confirmLabel="Yes, cancel it"
                pendingText="Cancelling…"
                warning={
                  <p>
                    Businesses stop seeing it, and the customer&apos;s page shows it as cancelled.
                    {job.status === "booked" && " The booked business sees it as cancelled too."} This can&apos;t be
                    undone.
                  </p>
                }
              />
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function BusinessName({ business }: { business: BusinessLink | null }) {
  if (!business) return <p className="text-ink-soft">A deleted business</p>;
  return (
    <Link href={`/admin/businesses/${business.id}`} className={`${linkClass} min-w-0`}>
      {business.name}
    </Link>
  );
}
