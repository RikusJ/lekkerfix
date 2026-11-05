import type { ReactNode } from "react";
import { CalendarCheck, CircleCheck, CircleX, Clock, Handshake, Store } from "lucide-react";
import { jobStage, stageLabels } from "@/lib/jobs";
import type { JobStage, JobStatus } from "@/lib/types";

// Labels you can't tap: no border, small corners, 16px with an icon. Status
// is never shown by colour alone, so give every status badge an icon.

export type BadgeTone = "leaf" | "info" | "wait" | "seal" | "navy" | "peach" | "sand" | "alarm" | "outline" | "oat" | "example";

const tones: Record<BadgeTone, string> = {
  leaf: "bg-leaf-tint text-leaf-ink", // done well: Completed, Visible
  info: "bg-info-tint text-info", // Accepted, and plain facts worth a badge
  wait: "bg-wait-tint text-wait", // waiting on someone: Waiting for business
  // A check the LekkerFix team made (Licence checked, Insured): a blue seal
  // on pale blue, the same on every card and profile.
  seal: "bg-seal-tint text-seal-ink [&_svg]:text-seal",
  // Appointment confirmed: the one fixed date, navy with a yellow icon.
  navy: "bg-navy text-on-dark [&_svg]:text-sun",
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

// A request's stage in words, the same everywhere: Waiting for business,
// Accepted, Appointment confirmed, Completed or Cancelled. A booked request
// is "Accepted" until the exact time is agreed (hasAppointment). An open
// request that isn't with a business (it turned it down or handed it back)
// asks the customer to choose one.
const stageLook: Record<JobStage, { tone: BadgeTone; icon: ReactNode }> = {
  waiting: { tone: "wait", icon: <Clock aria-hidden /> },
  accepted: { tone: "info", icon: <Handshake aria-hidden /> },
  appointment: { tone: "navy", icon: <CalendarCheck aria-hidden /> },
  completed: { tone: "leaf", icon: <CircleCheck aria-hidden /> },
  cancelled: { tone: "oat", icon: <CircleX aria-hidden /> },
};

export function JobStatusBadge({
  status,
  hasAppointment = false,
  needsBusiness = false,
  className,
}: {
  status: JobStatus;
  hasAppointment?: boolean;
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
  const stage = jobStage({ status, appointment: hasAppointment || null });
  return (
    <Badge tone={stageLook[stage].tone} icon={stageLook[stage].icon} className={className}>
      {stageLabels[stage]}
    </Badge>
  );
}
