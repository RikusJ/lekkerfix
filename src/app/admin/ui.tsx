import type { ReactNode } from "react";
import Form from "next/form";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  BadgeCheck,
  CalendarCheck,
  ChevronRight,
  CircleMinus,
  Eye,
  EyeOff,
  Hourglass,
  House,
  Search,
  Send,
  ShieldCheck,
  Store,
  Undo2,
} from "lucide-react";
import { Badge, ButtonLink, ChipLink, buttonClass, type BadgeTone } from "@/components/ui";
import type { AccountKind, BusinessStatus, QuoteStatus, Role } from "@/lib/types";

// Small pieces shared by the admin pages. Statuses always show an icon and
// words, never colour alone.

export { JobStatusBadge } from "@/components/ui";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

type Look = { tone: BadgeTone; icon: ReactNode; label: string };

export const businessStatusLabels: Record<BusinessStatus, string> = {
  pending: "Waiting for approval",
  approved: "Approved",
  suspended: "Suspended",
};

const businessLooks: Record<BusinessStatus, Omit<Look, "label">> = {
  pending: { tone: "peach", icon: <Hourglass aria-hidden /> },
  approved: { tone: "leaf", icon: <BadgeCheck aria-hidden /> },
  suspended: { tone: "alarm", icon: <Ban aria-hidden /> },
};

export function BusinessStatusBadge({ status }: { status: BusinessStatus }) {
  const { tone, icon } = businessLooks[status];
  return (
    <Badge tone={tone} icon={icon}>
      {businessStatusLabels[status]}
    </Badge>
  );
}

const quoteLooks: Record<QuoteStatus, Look> = {
  sent: { tone: "sand", icon: <Send aria-hidden />, label: "Sent" },
  accepted: { tone: "leaf", icon: <CalendarCheck aria-hidden />, label: "Booked" },
  declined: { tone: "oat", icon: <CircleMinus aria-hidden />, label: "Not chosen" },
  withdrawn: { tone: "oat", icon: <Undo2 aria-hidden />, label: "Withdrawn" },
};

export function QuoteStatusBadge({ status }: { status: QuoteStatus }) {
  const { tone, icon, label } = quoteLooks[status];
  return (
    <Badge tone={tone} icon={icon}>
      {label}
    </Badge>
  );
}

// What kind of login an account is. Admins are business-kind accounts with
// the admin role, so the role wins.
export function AccountBadge({ role, kind }: { role: Role; kind: AccountKind }) {
  if (role === "admin") {
    return (
      <Badge tone="outline" icon={<ShieldCheck aria-hidden />}>
        Admin
      </Badge>
    );
  }
  return kind === "customer" ? (
    <Badge tone="peach" icon={<House aria-hidden />}>
      Customer
    </Badge>
  ) : (
    <Badge tone="sand" icon={<Store aria-hidden />}>
      Business
    </Badge>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge tone="leaf" icon={<Eye aria-hidden />}>
      On the site
    </Badge>
  ) : (
    <Badge tone="oat" icon={<EyeOff aria-hidden />}>
      Hidden
    </Badge>
  );
}

// Filter links, such as All / Waiting for approval / Approved, each with
// how many there are.
export function FilterChips({
  label,
  chips,
}: {
  label: string;
  chips: { href: string; label: string; count?: number; active: boolean }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-2">
        {chips.map((chip) => (
          <li key={chip.href}>
            <ChipLink href={chip.href} selected={chip.active}>
              {chip.label}
              {chip.count !== undefined && (
                <span
                  className={`price rounded-badge px-2 text-badge font-bold ${chip.active ? "bg-white" : "bg-sand"}`}
                >
                  {chip.count}
                </span>
              )}
            </ChipLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// A search box that updates the page's query string. Hidden fields keep
// the current filter.
export function SearchBox({
  action,
  q,
  label,
  placeholder,
  keep = {},
}: {
  action: string;
  q: string;
  label: string;
  placeholder: string;
  keep?: Record<string, string>;
}) {
  return (
    <Form action={action} role="search" className="w-full max-w-xl">
      {Object.entries(keep).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <label htmlFor="admin-search" className="label">
        {label}
      </label>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-soft"
            aria-hidden
          />
          <input
            id="admin-search"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={placeholder}
            className="input pl-11"
          />
        </div>
        <button type="submit" className={buttonClass({ variant: "secondary", className: "shrink-0" })}>
          Search
        </button>
      </div>
    </Form>
  );
}

// The filters, the search box and, while searching, what was searched for.
export function ListTools({
  filters,
  search,
  q,
  clearHref,
  found,
}: {
  filters?: ReactNode;
  search: ReactNode;
  q: string;
  clearHref: string;
  found: number;
}) {
  return (
    <div className="mb-6 space-y-5">
      {filters}
      {search}
      {q && (
        <p className="flex flex-wrap items-center gap-x-2 text-ink-soft" role="status">
          <span className="[overflow-wrap:anywhere]">
            {found} {found === 1 ? "result" : "results"} for &ldquo;{q}&rdquo;.
          </span>
          <ButtonLink href={clearHref} variant="tertiary" className="-ml-1">
            Clear search
          </ButtonLink>
        </p>
      )}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <ButtonLink href={href} variant="tertiary" iconStart={<ArrowLeft aria-hidden />} className="mb-3 -ml-3">
      {children}
    </ButtonLink>
  );
}

// "Showing the newest 200 of 512 businesses."
export function ListFooter({ shown, matching, what }: { shown: number; matching: number; what: string }) {
  if (matching <= shown) return null;
  return (
    <p className="mt-4 text-center text-ink-soft">
      Showing the newest {shown} of {matching} {what}. Search to find older ones.
    </p>
  );
}

// A label and value pair in a details list.
export function Detail({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="text-badge font-bold text-ink-soft">{label}</dt>
      <dd className="mt-0.5 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

// A link inside a details list or a row, padded to a 44px target.
export const linkClass = "link inline-flex min-h-11 items-center [overflow-wrap:anywhere]";

export function Missing() {
  return <span className="text-ink-soft">Not given</span>;
}

// A section heading inside a panel, with an optional action on the right.
export function PanelTitle({ children, action, id }: { children: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2 id={id} className="heading-3">
        {children}
      </h2>
      {action}
    </div>
  );
}

// --- Lists that are tables on a wide screen ------------------------------------

// A list that reads like a table on a laptop (column headings over one row
// per item, in one white panel) and becomes a stack of cards on a phone or
// tablet, so nothing scrolls sideways. `cols` is the rows' grid template;
// each row lays its cells out with the same one.
export function RowList({
  label,
  columns,
  cols = "",
  links = true,
  children,
}: {
  label: string;
  columns?: string[];
  cols?: string;
  links?: boolean; // rows are links, with a chevron
  children: ReactNode;
}) {
  return (
    <div className="xl:overflow-hidden xl:rounded-card xl:border xl:border-line xl:bg-white xl:shadow-card">
      {columns && (
        <div
          aria-hidden
          className={`hidden gap-4 border-b border-line bg-sand px-5 py-2.5 text-badge font-bold text-ink-soft xl:grid ${cols} ${links ? "pr-[3.75rem]" : ""}`}
        >
          {columns.map((column) => (
            <span key={column}>{column}</span>
          ))}
        </div>
      )}
      <ul aria-label={label} className="grid grid-cols-1 gap-3 xl:gap-0 xl:divide-y xl:divide-line">
        {children}
      </ul>
    </div>
  );
}

// One row that opens something: a card with a 2px edge and a chevron on a
// phone, a table row with a hover wash on a laptop.
export function RowLink({ href, cols, children }: { href: string; cols: string; children: ReactNode }) {
  return (
    <li className="min-w-0">
      <Link
        href={href}
        className="flex items-center gap-3 rounded-card border-2 border-control bg-white p-4 text-ink transition hover:border-ink hover:shadow-panel sm:gap-4 sm:px-5 xl:rounded-none xl:border-0 xl:py-4 xl:hover:bg-brand-50 xl:hover:shadow-none xl:focus-visible:-outline-offset-3"
      >
        <div className={`grid min-w-0 flex-1 grid-cols-1 gap-2 xl:items-center xl:gap-4 ${cols}`}>{children}</div>
        <ChevronRight className="size-6 shrink-0 text-ink" strokeWidth={2.5} aria-hidden />
      </Link>
    </li>
  );
}

// One row with its own buttons: a static card on a phone, a table row on a
// laptop.
export const rowStaticClass =
  "min-w-0 rounded-card border border-line bg-white p-4 shadow-card sm:px-5 xl:rounded-none xl:border-0 xl:py-4 xl:shadow-none xl:not-first:border-t";
