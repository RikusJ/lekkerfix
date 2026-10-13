import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { ServiceIcon } from "@/components/service-icon";
import { formatDate, formatDateTime } from "@/lib/jobs";
import type { AdminBusiness, AdminJobRow, AdminService } from "@/lib/server/admin";
import { BusinessStatusBadge, JobStatusBadge } from "./ui";

// List rows shared by the overview and the list pages. They stack the same
// way on a phone and a desktop, so nothing scrolls sideways.

export function ServiceName({ services, slug }: { services: Map<string, AdminService>; slug: string }) {
  const service = services.get(slug);
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {service && <ServiceIcon icon={service.icon} className="size-4 shrink-0 text-ink-soft" />}
      {service?.name ?? slug}
    </span>
  );
}

export function BusinessRow({ business: b, services }: { business: AdminBusiness; services: Map<string, AdminService> }) {
  return (
    <Link href={`/admin/businesses/${b.id}`} className="flex items-start gap-3 px-4 py-4 transition hover:bg-canvas/70 sm:px-5">
      <Avatar name={b.name} color={b.color} size="size-10 text-sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">{b.name}</p>
          <BusinessStatusBadge status={b.status} />
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
          <ServiceName services={services} slug={b.service} />
          {b.base && (
            <>
              <span aria-hidden>·</span>
              <span className="min-w-0 [overflow-wrap:anywhere]">{b.base}</span>
            </>
          )}
        </p>
        <p className="mt-0.5 text-sm text-ink-soft [overflow-wrap:anywhere]">
          {b.ownerEmail || "No owner email"} · Joined {formatDate(b.createdAt)}
        </p>
      </div>
    </Link>
  );
}

export function RequestRow({ job, services }: { job: AdminJobRow; services: Map<string, AdminService> }) {
  return (
    <Link href={`/admin/requests/${job.id}`} className="block px-4 py-4 transition hover:bg-canvas/70 sm:px-5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">
          <span className="font-medium text-ink-soft">#{job.number}</span> {job.title}
        </p>
        <JobStatusBadge status={job.status} />
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-ink-soft">
        <ServiceName services={services} slug={job.service} />
        <span aria-hidden>·</span>
        <span className="min-w-0 [overflow-wrap:anywhere]">{job.area}</span>
        <span aria-hidden>·</span>
        <span>
          {job.quotes} {job.quotes === 1 ? "quote" : "quotes"}
        </span>
        {job.direct && (
          <>
            <span aria-hidden>·</span>
            <span>Asked one business</span>
          </>
        )}
      </p>
      <p className="mt-0.5 text-sm text-ink-soft">{formatDateTime(job.createdAt)}</p>
    </Link>
  );
}
