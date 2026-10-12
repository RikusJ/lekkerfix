import { DatabaseZap } from "lucide-react";

// Shown where accounts or data are needed but Supabase isn't connected yet.
export function SetupNotice({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ${className}`}>
      <DatabaseZap className="mt-0.5 size-5 shrink-0" />
      <p>
        <span className="font-semibold">Supabase isn&apos;t connected yet.</span> Add the project&apos;s URL and keys to{" "}
        <code className="rounded bg-white/70 px-1">.env.local</code> and restart the site. The steps are in README.md.
      </p>
    </div>
  );
}
