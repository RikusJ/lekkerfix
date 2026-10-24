import type { ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink, Store, Trash2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Panel } from "@/components/dashboard-shell";
import { ButtonLink, Notice } from "@/components/ui";
import { formatDate } from "@/lib/jobs";
import { listingPrice, quotePrice } from "@/lib/prices";
import { getAllServices, getBusinessDetail } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import type { BusinessStatus } from "@/lib/types";
import { deleteBusiness, setListingActive } from "../../actions";
import { ActionForm, ChecksForm, ConfirmForm, FormButton, NoteForm, SlugForm, StatusForm } from "../../forms";
import { ServiceName } from "../../rows";
import {
  ActiveBadge,
  BackLink,
  BusinessStatusBadge,
  Detail,
  linkClass,
  Missing,
  PanelTitle,
  QuoteStatusBadge,
} from "../../ui";

export const metadata: Metadata = { title: "Business · Admin" };

const statusText: Record<BusinessStatus, string> = {
  pending: "Waiting for approval. Not on the site yet, and can't send quotes.",
  approved: "On the site and receiving requests.",
  suspended: "Suspended. Hidden from the site and can't send quotes.",
};

export default async function AdminBusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The session read uses the clock, so render at request time first.
  await connection();
  await requireAdmin(`/admin/businesses/${id}`);
  const [detail, services] = await Promise.all([getBusinessDetail(id), getAllServices()]);
  if (!detail) notFound();
  const { business: b, owner, listings, counts, quotes } = detail;
  const bySlug = new Map(services.map((s) => [s.slug, s]));
  const main = bySlug.get(b.service);

  return (
    <>
      <BackLink href="/admin/businesses">Back to all businesses</BackLink>

      <header className="mb-6 flex items-start gap-4">
        <Avatar name={b.name} color={b.color} size="size-14 text-lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[1.75rem] leading-tight font-extrabold [overflow-wrap:anywhere] sm:text-[2rem]">{b.name}</h1>
          <div className="mt-2">
            <BusinessStatusBadge status={b.status} />
          </div>
          <p className="mt-2 text-ink-soft">
            {main?.pro ?? b.service} · {b.contactName} · Joined <span className="price">{formatDate(b.createdAt)}</span>
            {b.approvedAt && (
              <>
                {" "}
                · Approved <span className="price">{formatDate(b.approvedAt)}</span>
              </>
            )}
          </p>
          {b.status === "approved" && (
            <ButtonLink
              href={`/pros/${b.slug}`}
              target="_blank"
              variant="tertiary"
              icon={<ExternalLink aria-hidden />}
              className="mt-1 -ml-3"
            >
              See their public page
            </ButtonLink>
          )}
        </div>
      </header>

      <Panel className="mb-6">
        <PanelTitle>Status</PanelTitle>
        <p className="mb-4 text-ink-soft">{statusText[b.status]}</p>
        <StatusForm id={b.id} name={b.name} status={b.status} />
      </Panel>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Panel>
            <PanelTitle>Details</PanelTitle>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Detail label="Contact person">{b.contactName}</Detail>
              <Detail label="Phone">
                {b.phone ? (
                  <a href={`tel:${b.phone.replace(/\s+/g, "")}`} className={linkClass}>
                    {b.phone}
                  </a>
                ) : (
                  <Missing />
                )}
              </Detail>
              <Detail label="Business email">
                {b.email ? (
                  <a href={`mailto:${b.email}`} className={linkClass}>
                    {b.email}
                  </a>
                ) : (
                  <Missing />
                )}
              </Detail>
              <Detail label="Logs in with">
                {owner ? (
                  <Link href={`/admin/accounts?q=${encodeURIComponent(owner.email)}`} className={linkClass}>
                    {owner.email}
                  </Link>
                ) : (
                  <Missing />
                )}
              </Detail>
              <Detail label="Main service">
                <ServiceName services={bySlug} slug={b.service} />
                {main && !main.active && <span className="text-ink-soft"> (hidden service)</span>}
              </Detail>
              <Detail label="Works from">
                {b.base || <Missing />}
                {b.base && (b.lat === null || b.lng === null) && (
                  <Notice tone="alarm" className="mt-2">
                    Not on the map, so nearby requests can&apos;t be matched.
                  </Notice>
                )}
              </Detail>
              <Detail label="Travels">Up to {b.radiusKm} km</Detail>
              <Detail label="Experience">
                {b.yearsExperience !== null ? `${b.yearsExperience} ${b.yearsExperience === 1 ? "year" : "years"}` : <Missing />}
              </Detail>
              <Detail label="Languages">{b.languages.length ? b.languages.join(", ") : <Missing />}</Detail>
              <Detail label="Emergency call-outs">{b.emergency ? "Yes" : "No"}</Detail>
              <Detail label="Licence or registration">{b.licence || <Missing />}</Detail>
              <Detail label="Insured for">{b.insuredFor || <Missing />}</Detail>
              <Detail label="About" wide>
                {b.bio ? <span className="whitespace-pre-line">{b.bio}</span> : <Missing />}
              </Detail>
            </dl>
          </Panel>

          <Panel>
            <PanelTitle>Services and prices</PanelTitle>
            {listings.length ? (
              <ul className="divide-y divide-line">
                {listings.map((l) => {
                  const service = bySlug.get(l.service);
                  return (
                    <li key={l.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                        <p className="min-w-0 font-bold [overflow-wrap:anywhere]">{l.name}</p>
                        <ActiveBadge active={l.active} />
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-ink-soft">
                        <ServiceName services={bySlug} slug={l.service} />
                        <span aria-hidden>·</span>
                        <span className="price font-bold text-ink">{listingPrice(l)}</span>
                        {l.duration && (
                          <>
                            <span aria-hidden>·</span>
                            <span>{l.duration}</span>
                          </>
                        )}
                      </p>
                      {l.description && <p className="mt-1 text-ink-soft [overflow-wrap:anywhere]">{l.description}</p>}
                      {service && !service.active && (
                        <Notice className="mt-2">Its service is hidden, so this doesn&apos;t show either.</Notice>
                      )}
                      <ActionForm action={setListingActive} className="mt-3">
                        <input type="hidden" name="id" value={l.id} />
                        <input type="hidden" name="active" value={l.active ? "0" : "1"} />
                        <FormButton pendingText="Saving…">{l.active ? "Hide from the site" : "Show on the site"}</FormButton>
                      </ActionForm>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-ink-soft">
                <Store className="size-5 shrink-0" aria-hidden /> No services listed yet.
              </p>
            )}
          </Panel>

          <Panel>
            <PanelTitle>Activity</PanelTitle>
            <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
              <Count label="Quotes sent" value={counts.quotes} />
              <Count label="Jobs booked" value={counts.booked} />
              <Count label="Asked for directly" value={counts.direct} />
            </ul>
            {quotes.length > 0 && (
              <>
                <h3 className="mt-6 font-bold">Latest quotes</h3>
                <ul className="mt-2 divide-y divide-line">
                  {quotes.map((q) => (
                    <li key={q.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 py-3">
                      <div className="min-w-0 flex-1">
                        {q.job ? (
                          <Link href={`/admin/requests/${q.job.id}`} className={linkClass}>
                            #{q.job.number} {q.job.title}
                          </Link>
                        ) : (
                          <span className="text-ink-soft">Request removed</span>
                        )}
                        <p className="text-ink-soft">
                          <span className="price">{quotePrice(q)}</span> · <span className="price">{formatDate(q.createdAt)}</span>
                        </p>
                      </div>
                      <QuoteStatusBadge status={q.status} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel>
            <PanelTitle>Checks</PanelTitle>
            <ChecksForm id={b.id} checks={b.checks} />
          </Panel>
          <Panel>
            <NoteForm id={b.id} note={b.note} />
          </Panel>
          <Panel>
            <SlugForm id={b.id} slug={b.slug} />
          </Panel>
          <Panel>
            <PanelTitle>Delete business</PanelTitle>
            <p className="mb-4 text-ink-soft">
              Removes the business with its services and quotes. Suspending is usually enough.
            </p>
            <ConfirmForm
              action={deleteBusiness}
              fields={{ id: b.id }}
              label="Delete business"
              icon={<Trash2 aria-hidden />}
              title={`Delete ${b.name} for good?`}
              confirmLabel="Yes, delete it"
              pendingText="Deleting…"
              warning={
                <p>
                  Its services and quotes go too. Requests it was booked for stay, without the quote. The owner&apos;s
                  account stays; delete it under Accounts to remove that as well. This can&apos;t be undone.
                </p>
              }
            />
          </Panel>
        </div>
      </div>
    </>
  );
}

function Count({ label, value }: { label: string; value: ReactNode }) {
  return (
    <li className="rounded-input bg-sand p-3 sm:p-4">
      <span className="block text-[1.75rem] leading-tight font-extrabold">{value}</span>
      <span className="mt-1 block text-ink-soft">{label}</span>
    </li>
  );
}
