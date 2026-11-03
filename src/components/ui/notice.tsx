import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { CircleAlert, CircleCheck, Info } from "lucide-react";

// A short note in a tinted box, always with an icon:
//   leaf  "You don't need an account to ask for help." (and other good news)
//   peach "Requests you made on this phone will be saved to your account."
//         (information to act on; blue since Workbench, "info" is the same)
//   sand  "Requests you send are saved on this phone." (plain information)
//   alarm problems; pass role="alert" when it appears after an action.
// Other props (id, data-testid, aria-*) go on the box.

export type NoticeTone = "leaf" | "info" | "peach" | "sand" | "alarm";

const tones: Record<NoticeTone, { box: string; icon: string; Icon: typeof Info }> = {
  leaf: { box: "bg-leaf-tint text-leaf-ink", icon: "text-leaf", Icon: CircleCheck },
  info: { box: "bg-info-tint text-ink", icon: "text-info", Icon: Info },
  peach: { box: "bg-info-tint text-ink", icon: "text-info", Icon: Info },
  sand: { box: "bg-sand text-ink", icon: "text-ink-soft", Icon: Info },
  alarm: { box: "bg-alarm-tint text-alarm-ink", icon: "text-alarm", Icon: CircleAlert },
};

export function Notice({
  tone = "sand",
  icon,
  title,
  role,
  className = "",
  children,
  ...rest
}: Omit<ComponentPropsWithoutRef<"div">, "title" | "role"> & {
  tone?: NoticeTone;
  icon?: ReactNode | false; // false for none
  title?: ReactNode;
  role?: "alert" | "status";
  className?: string;
  children?: ReactNode;
}) {
  const { box, icon: iconColor, Icon } = tones[tone];
  return (
    <div {...rest} role={role} className={`flex items-start gap-3 rounded-input px-4 py-3.5 text-body-sm font-medium ${box} ${className}`}>
      {icon !== false && (
        <span className={`mt-px shrink-0 [&_svg]:size-[1.375rem] ${iconColor}`} aria-hidden>
          {icon ?? <Icon />}
        </span>
      )}
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {title && <p className="font-bold">{title}</p>}
        {children}
      </div>
    </div>
  );
}
