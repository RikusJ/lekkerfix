import Link from "next/link";
import type { Metadata } from "next";
import { Flag, Phone } from "lucide-react";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { EmptyState } from "@/components/ui";
import { complaintReasonLabel } from "@/lib/complaints";
import { formatDateTime } from "@/lib/jobs";
import { formatPhone, telHref } from "@/lib/phone";
import { requireAdmin } from "@/lib/server/auth";
import { adminComplaints, type AdminComplaint } from "@/lib/server/complaints";
import { ComplaintStatusBadge, Detail, linkClass } from "../ui";
import { ResolveForm } from "./resolve-form";

export const metadata: Metadata = { title: "Complaints · Admin" };

// Customers' complaints about businesses: open ones first, oldest first, so
// none waits longer than 2 working days.
export default async function AdminComplaintsPage() {
  await requireAdmin("/admin/complaints");
  const complaints = await adminComplaints();
  const open = complaints.filter((c) => c.status === "open");
  const resolved = complaints.filter((c) => c.status === "resolved");

  return (
    <>
      <DashboardHeading
        title="Complaints"
        subtitle="When a business didn't do what it should. Contact the customer within 2 working days, then resolve it with a note they see."
      />
      {complaints.length === 0 ? (
        <EmptyState icon={<Flag />} title="No complaints">
          Complaints customers log from their request page show up here.
        </EmptyState>
      ) : (
        <div className="space-y-10">
          <section aria-labelledby="open-heading" className="space-y-4">
            <h2 id="open-heading" className="heading-3">
              Open <span className="price text-ink-soft">({open.length})</span>
            </h2>
            {open.length ? (
              open.map((c) => <ComplaintCard key={c.id} complaint={c} />)
            ) : (
              <p className="text-ink-soft">Nothing open. Well done.</p>
            )}
          </section>
          {resolved.length > 0 && (
            <section aria-labelledby="resolved-heading" className="space-y-4">
              <h2 id="resolved-heading" className="heading-3">
                Resolved lately
              </h2>
              {resolved.map((c) => (
                <ComplaintCard key={c.id} complaint={c} />
              ))}
            </section>
          )}
        </div>
      )}
    </>
  );
}

function ComplaintCard({ complaint: c }: { complaint: AdminComplaint }) {
  return (
    <Panel>
      <article id={`complaint-${c.number}`} className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-bold text-ink-soft">
              Complaint <span className="price">#{c.number}</span> · <span className="price">{formatDateTime(c.createdAt)}</span>
            </p>
            <h3 className="heading-3 mt-1 [overflow-wrap:anywhere]">{complaintReasonLabel(c.reason)}</h3>
          </div>
          <ComplaintStatusBadge status={c.status} />
        </div>
        <p className="whitespace-pre-line [overflow-wrap:anywhere]">{c.details}</p>
        {c.photos.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {c.photos.map((src, i) => (
              <li key={i}>
                <a href={src} target="_blank" rel="noreferrer" className="block rounded-input">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Photo ${i + 1}`} className="size-28 rounded-input border border-line object-cover" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
          <Detail label="Customer">
            {c.customerName}
            {c.customerPhone && (
              <a href={telHref(c.customerPhone)} className={`${linkClass} mt-0.5 flex items-center gap-1.5`}>
                <Phone className="size-4" aria-hidden /> {c.customerPhone}
              </a>
            )}
          </Detail>
          <Detail label="Business">
            {c.business ? (
              <Link href={`/admin/businesses/${c.business.id}`} className={linkClass}>
                {c.business.name}
              </Link>
            ) : (
              <>{c.businessName} (deleted)</>
            )}
            {c.business?.phone && (
              <a href={telHref(c.business.phone)} className={`${linkClass} mt-0.5 flex items-center gap-1.5`}>
                <Phone className="size-4" aria-hidden /> {formatPhone(c.business.phone)}
              </a>
            )}
          </Detail>
          <Detail label="Request">
            <Link href={`/admin/requests/${c.jobId}`} className={linkClass}>
              #{c.jobNumber} {c.jobTitle}
            </Link>
          </Detail>
        </dl>
        {c.status === "open" ? (
          <ResolveForm id={c.id} />
        ) : (
          <div className="rounded-input bg-leaf-tint p-4 text-leaf-ink">
            <p className="font-bold">
              Resolved{c.resolvedAt && <> · <span className="price">{formatDateTime(c.resolvedAt)}</span></>}
            </p>
            <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{c.note}</p>
          </div>
        )}
      </article>
    </Panel>
  );
}
