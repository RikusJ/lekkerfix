import { DatabaseZap } from "lucide-react";
import { Notice } from "./ui/notice";

// Shown where accounts or data are needed but Supabase isn't connected yet.
export function SetupNotice({ className = "" }: { className?: string }) {
  return (
    <Notice tone="sand" icon={<DatabaseZap />} className={className}>
      <p>
        <span className="font-bold">Supabase isn&apos;t connected yet.</span> Add the project&apos;s URL and keys to{" "}
        <code className="rounded bg-white/70 px-1">.env.local</code> and restart the site. The steps are in README.md.
      </p>
    </Notice>
  );
}
