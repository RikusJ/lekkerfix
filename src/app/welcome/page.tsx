import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { chooseKind } from "@/app/auth/actions";
import { AuthShell, FormSkeleton } from "@/components/auth-shell";
import { SignupDisc, signupPaths } from "@/components/ui";
import { getAccount, homeFor } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Welcome", robots: { index: false } };

// A new login made with Google, not from a sign-up page, says once whether
// it's a customer or a business. Everyone else goes to their own area.
export default function WelcomePage() {
  return (
    <AuthShell title="Welcome to LekkerFix" subtitle="One question, and you're in. How will you use LekkerFix?">
      <Suspense fallback={<FormSkeleton rows={2} />}>
        <Choose />
      </Suspense>
    </AuthShell>
  );
}

async function Choose() {
  const account = await getAccount();
  if (!account) redirect("/login?next=/welcome");
  if (!account.chooseKind) redirect(homeFor(account));
  const first = account.name.trim().split(/\s+/)[0];
  return (
    <div className="grid gap-4">
      {first && <p className="text-lg">Hi {first}, you&apos;re signed in with Google.</p>}
      {(["customer", "business"] as const).map((kind) => (
        <form key={kind} action={chooseKind}>
          <input type="hidden" name="kind" value={kind} />
          <button
            type="submit"
            data-testid={`welcome-${kind}`}
            className={`flex min-h-24 w-full items-center gap-3 rounded-card border-2 border-control py-4 pl-3.5 pr-3 text-left text-ink transition hover:border-brand-600 hover:shadow-card sm:gap-4 sm:pl-[18px] sm:pr-4 ${
              kind === "customer" ? "bg-brand-50" : "bg-white"
            }`}
          >
            <SignupDisc kind={kind} />
            <span className="min-w-0 flex-1">
              <span className="block text-[1.1875rem] font-extrabold leading-tight sm:text-xl">
                {kind === "customer" ? "I'm a Customer" : "I'm a Contractor or Business"}
              </span>
              <span className="mt-1 block text-body-sm text-ink-soft">{signupPaths[kind].line}</span>
            </span>
            <ChevronRight className="size-[1.375rem] shrink-0" strokeWidth={2.5} aria-hidden />
          </button>
        </form>
      ))}
      <p className="text-body-sm text-ink-soft">You choose this once. To change it later, contact us.</p>
    </div>
  );
}
