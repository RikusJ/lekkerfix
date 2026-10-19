import type { ReactNode } from "react";

// The frame around the log in, sign up and password pages: a white card on
// the cream page, and the slim footer (data-slim-footer) instead of the
// full one. `footer` sits under the card, for "Already have an account?"
// lines and the sign-up choice.
export function AuthShell({
  title,
  subtitle,
  children,
  wide = false,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
}) {
  return (
    <div data-slim-footer className="px-4 py-8 sm:px-6 sm:py-14">
      <div className={`mx-auto ${wide ? "max-w-2xl" : "max-w-lg"}`}>
        <div className="rounded-panel border border-line bg-white p-5 shadow-panel sm:p-9">
          <h1 className="heading-panel">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-soft">{subtitle}</p>}
          <div className="mt-6 sm:mt-7">{children}</div>
        </div>
        {footer && <div className="mt-6 sm:mt-8">{footer}</div>}
      </div>
    </div>
  );
}

export function FormSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-5" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-5 w-32 animate-pulse rounded-badge bg-sand" />
          <div className="h-14 animate-pulse rounded-input bg-sand" />
        </div>
      ))}
      <div className="h-14 animate-pulse rounded-full bg-sand" />
    </div>
  );
}
