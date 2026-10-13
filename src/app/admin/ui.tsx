import type { ReactNode } from "react";
import Form from "next/form";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Search } from "lucide-react";
import { jobStatusLabels } from "@/lib/jobs";
import type { BusinessStatus, JobStatus, QuoteStatus, Role } from "@/lib/types";

// Small pieces shared by the admin pages.

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function Badge({ children, className }: { children: ReactNode; className: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}>
      {children}
    </span>
  );
}

export const businessStatusLabels: Record<BusinessStatus, string> = {
  pending: "Waiting",
  approved: "Approved",
  suspended: "Suspended",
};

const businessStatusStyles: Record<BusinessStatus, string> = {
  pending: "bg-amber-100 text-amber-900",
  approved: "bg-emerald-100 text-emerald-800",
  suspended: "bg-red-100 text-red-800",
};

export function BusinessStatusBadge({ status }: { status: BusinessStatus }) {
  return <Badge className={businessStatusStyles[status]}>{businessStatusLabels[status]}</Badge>;
}

const jobStatusStyles: Record<JobStatus, string> = {
  open: "bg-sky-100 text-sky-900",
  booked: "bg-emerald-100 text-emerald-800",
  done: "bg-canvas text-ink ring-1 ring-line",
  cancelled: "bg-red-100 text-red-800",
};

export function JobStatusBadge({ status }: { status: JobStatus }) {
  return <Badge className={jobStatusStyles[status]}>{jobStatusLabels[status]}</Badge>;
}

const quoteStatusLabels: Record<QuoteStatus, string> = {
  sent: "Sent",
  accepted: "Booked",
  declined: "Not chosen",
  withdrawn: "Withdrawn",
};

const quoteStatusStyles: Record<QuoteStatus, string> = {
  sent: "bg-sky-100 text-sky-900",
  accepted: "bg-emerald-100 text-emerald-800",
  declined: "bg-canvas text-ink-soft ring-1 ring-line",
  withdrawn: "bg-canvas text-ink-soft ring-1 ring-line",
};

export function QuoteStatusBadge({ status }: { status: QuoteStatus }) {
  return <Badge className={quoteStatusStyles[status]}>{quoteStatusLabels[status]}</Badge>;
}

export function RoleBadge({ role }: { role: Role }) {
  return role === "admin" ? (
    <Badge className="bg-violet-100 text-violet-800">Admin</Badge>
  ) : (
    <Badge className="bg-canvas text-ink-soft ring-1 ring-line">User</Badge>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge className="bg-emerald-100 text-emerald-800">On the site</Badge>
  ) : (
    <Badge className="bg-canvas text-ink-soft ring-1 ring-line">Hidden</Badge>
  );
}

// A row of filter links, such as All / Waiting / Approved.
export function FilterTabs({ tabs }: { tabs: { href: string; label: string; count?: number; active: boolean }[] }) {
  return (
    <nav aria-label="Filter" className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
            tab.active ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-line hover:ring-ink/30"
          }`}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className={tab.active ? "text-white/70" : "text-ink-soft"}>{tab.count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}

// A search box that updates the page's query string. Hidden fields keep
// the current filter.
export function SearchBox({
  action,
  q,
  placeholder,
  keep = {},
}: {
  action: string;
  q: string;
  placeholder: string;
  keep?: Record<string, string>;
}) {
  return (
    <Form action={action} className="flex w-full gap-2 sm:w-auto" role="search">
      {Object.entries(keep).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <label className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
        <span className="sr-only">Search</span>
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft" />
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder={placeholder}
          className="w-full rounded-full border border-line bg-white py-2 pr-4 pl-10 text-base outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 sm:text-sm"
        />
      </label>
      <button
        type="submit"
        className="shrink-0 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/85"
      >
        Search
      </button>
    </Form>
  );
}

// A one-line confirmation after something was added or deleted.
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="mb-6 flex items-start gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink"
    >
      <ArrowLeft className="size-4" /> {children}
    </Link>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-canvas px-4 py-6 text-center text-sm text-ink-soft">{children}</p>;
}

// "Showing the newest 200 of 512."
export function ListFooter({ shown, matching, what }: { shown: number; matching: number; what: string }) {
  if (matching <= shown) return null;
  return (
    <p className="mt-3 text-center text-sm text-ink-soft">
      Showing the newest {shown} of {matching} {what}. Search to find older ones.
    </p>
  );
}

// A label and value pair in a details list.
export function Detail({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{label}</dt>
      <dd className="mt-1 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

// A white card holding a list whose rows run edge to edge.
export function ListPanel({ title, action, children }: { title?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-3xl bg-white ring-1 ring-line">
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-4 sm:px-5">
          <h2 className="text-lg font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PanelTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold">{children}</h2>
      {action}
    </div>
  );
}
