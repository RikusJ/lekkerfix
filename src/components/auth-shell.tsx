import type { ReactNode } from "react";

// The frame around the log in, sign up and password pages.
export function AuthShell({
  title,
  subtitle,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className={`mx-auto px-4 py-10 sm:py-16 ${wide ? "max-w-2xl" : "max-w-md"}`}>
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-soft">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function FormSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-canvas" />
      ))}
      <div className="h-12 animate-pulse rounded-full bg-canvas" />
    </div>
  );
}
