import { CalendarDays, MapPin } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ServiceIcon } from "@/components/service-icon";
import { formatDate, formatDateTime } from "@/lib/jobs";
import type { AdminBusiness, AdminJobRow, AdminService } from "@/lib/server/admin";
import { BusinessStatusBadge, JobStatusBadge, RowList, RowLink } from "./ui";

// The business and request lists, shared by the overview and the list
// pages: a table on a laptop, a stack of cards on a phone.

export function ServiceName({ services, slug }: { services: Map<string, AdminService>; slug: string }) {
  const service = services.get(slug);
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {service && <ServiceIcon icon={service.icon} className="size-5 shrink-0 text-ink-soft" aria-hidden />}
      <span className="min-w-0 [overflow-wrap:anywhere]">{service?.name ?? slug}</span>
    </span>
  );
}

// Each grid template is written out in full so Tailwind keeps it.
const businessCols = "xl:grid-cols-[minmax(0,1.25fr)_13rem_minmax(0,1fr)_7.5rem]";

export function BusinessList({
  businesses,
  services,
  label,
}: {
  businesses: AdminBusiness[];
  services: Map<string, AdminService>;
  label: string;
}) {
  return (
    <RowList label={label} columns={["Business", "Status", "Service and area", "Joined"]} cols={businessCols}>
      {businesses.map((b) => (
        <BusinessRow key={b.id} business={b} services={services} />
      ))}
    </RowList>
  );
}

function BusinessRow({ business: b, services }: { business: AdminBusiness; services: Map<string, AdminService> }) {
  return (
    <RowLink href={`/admin/businesses/${b.id}`} cols={businessCols}>
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={b.name} color={b.color} size="size-11 text-base" />
        <div className="min-w-0">
          <p className="font-bold [overflow-wrap:anywhere]">{b.name}</p>
          <p className="text-ink-soft [overflow-wrap:anywhere]">{b.ownerEmail || "No owner email"}</p>
        </div>
      </div>
      <div>
        <BusinessStatusBadge status={b.status} />
      </div>
      <div className="min-w-0 text-ink-soft">
        <ServiceName services={services} slug={b.service} />
        {b.base && (
          <p className="flex min-w-0 items-center gap-1.5">
            <MapPin className="size-5 shrink-0" aria-hidden />
            <span className="min-w-0 [overflow-wrap:anywhere]">{b.base}</span>
          </p>
        )}
      </div>
      <p className="text-ink-soft">
        <span className="xl:sr-only">Joined </span>
        <span className="price">{formatDate(b.createdAt)}</span>
      </p>
    </RowLink>
  );
}

const requestCols = "xl:grid-cols-[minmax(0,1fr)_12.5rem_5.5rem_10.5rem]";

export function RequestList({
  requests,
  services,
  label,
}: {
  requests: AdminJobRow[];
  services: Map<string, AdminService>;
  label: string;
}) {
  return (
    <RowList label={label} columns={["Request", "Status", "Quotes", "Sent"]} cols={requestCols}>
      {requests.map((job) => (
        <RequestRow key={job.id} job={job} services={services} />
      ))}
    </RowList>
  );
}

function RequestRow({ job, services }: { job: AdminJobRow; services: Map<string, AdminService> }) {
  return (
    <RowLink href={`/admin/requests/${job.id}`} cols={requestCols}>
      <div className="min-w-0">
        <p className="font-bold [overflow-wrap:anywhere]">{job.title}</p>
        <p className="flex flex-wrap items-center gap-x-2 text-ink-soft">
          <span className="price">#{job.number}</span>
          <span aria-hidden>·</span>
          <ServiceName services={services} slug={job.service} />
          <span aria-hidden>·</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{job.area}</span>
        </p>
        {job.direct && <p className="text-ink-soft">Asked one business</p>}
      </div>
      <div>
        <JobStatusBadge status={job.status} />
      </div>
      <p className="text-ink-soft">
        <span className="price">{job.quotes}</span> {job.quotes === 1 ? "quote" : "quotes"}
      </p>
      <p className="flex items-center gap-1.5 text-ink-soft">
        <CalendarDays className="size-5 shrink-0 xl:hidden" aria-hidden />
        <span className="xl:sr-only">Sent </span>
        <span className="price">{formatDateTime(job.createdAt)}</span>
      </p>
    </RowLink>
  );
}
