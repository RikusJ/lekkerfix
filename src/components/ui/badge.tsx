import type { ReactNode } from "react";
import { CalendarCheck, CircleCheck, CircleX, Clock, Store } from "lucide-react";
import { jobStatusLabels } from "@/lib/jobs";
import type { JobStatus } from "@/lib/types";

// Labels you can't tap: no border, small corners, 16px with an icon. Status
// is never shown by colour alone, so give every status badge an icon.

export type BadgeTone = "leaf" | "peach" | "sand" | "alarm" | "outline" | "oat" | "example";

const tones: Record<BadgeTone, string> = {
  leaf: "bg-leaf-tint text-leaf-ink", // checks: Licence checked, Insured, Booked
  peach: "bg-brand-100 text-brand-700", // something to do, counts
  sand: "bg-sand text-ink-soft", // waiting
  alarm: "bg-alarm-tint text-alarm-ink", // emergency
  outline: "bg-white text-ink shadow-[inset_0_0_0_1.5px_var(--color-control)]", // done
  oat: "bg-oat text-ink-soft", // cancelled, withdrawn
  example: "border-[1.5px] border-dashed border-control bg-sand text-ink-soft", // not real data
};

export function Badge({
  tone = "sand",
  icon,
  className = "",
  children,
}: {
  tone?: BadgeTone;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-badge px-2.5 py-1 text-badge font-semibold [&_svg]:size-[1.125rem] [&_svg]:shrink-0 [&_svg]:stroke-[2.5] ${tones[tone]} ${className}`}
    >
      {icon}
      <span className="min-w-0">{children}</span>
    </span>
  );
}

// A request's status in words, the same everywhere. An open request that
// isn't with a business (it turned it down) asks the customer to choose one.
export function JobStatusBadge({
  status,
  needsBusiness = false,
  className,
}: {
  status: JobStatus;
  needsBusiness?: boolean;
  className?: string;
}) {
  if (status === "open" && needsBusiness) {
    return (
      <Badge tone="peach" icon={<Store aria-hidden />} className={className}>
        Choose a business
      </Badge>
    );
  }
  const look = {
    open: { tone: "sand", icon: <Clock aria-hidden /> },
    booked: { tone: "leaf", icon: <CalendarCheck aria-hidden /> },
    done: { tone: "outline", icon: <CircleCheck aria-hidden /> },
    cancelled: { tone: "oat", icon: <CircleX aria-hidden /> },
  } as const;
  return (
    <Badge tone={look[status].tone} icon={look[status].icon} className={className}>
      {jobStatusLabels[status]}
    </Badge>
  );
}
