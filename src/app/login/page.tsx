import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, FormSkeleton } from "@/components/auth-shell";
import { SetupNotice } from "@/components/setup-notice";
import { SignupChoice, type NoticeTone } from "@/components/ui";
import { getAccount, homeFor, safeNext } from "@/lib/server/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { GoogleButton, OrDivider } from "@/components/google-button";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

const notices: Record<string, { text: string; tone: NoticeTone }> = {
  link: {
    text: "That link has expired or was opened in another browser. If you just confirmed your email, log in below.",
    tone: "peach",
  },
  "reset-expired": { text: "That password link has expired. Ask for a new one below.", tone: "peach" },
  confirmed: { text: "Your email is confirmed. Log in to continue.", tone: "leaf" },
  google: { text: "We couldn't open Google just now. Try again, or log in with your email.", tone: "peach" },
  "google-failed": { text: "Signing in with Google didn't finish. Try again, or log in with your email.", tone: "peach" },
};

// One log in for everyone. Where it lands depends on the account (homeFor):
// customers on their requests, businesses on their dashboard, the admin on
// /admin, unless a page sent them here with ?next.
export default function LoginPage(props: PageProps<"/login">) {
  return (
    <AuthShell
      title="Log in to LekkerFix"
      subtitle="For customers, contractors and businesses."
      footer={
        <section aria-labelledby="login-signup-title">
          <h2 id="login-signup-title" className="mb-3 text-lg font-bold">
            New to LekkerFix?
          </h2>
          <SignupChoice variant="compact" showLogin={false} showNote />
        </section>
      }
    >
      <Suspense fallback={<FormSkeleton rows={2} />}>
        <Login searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function Login({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const account = await getAccount();
  if (account) redirect(safeNext(next, homeFor(account)));
  const found = typeof params.notice === "string" ? notices[params.notice] : undefined;
  // What Supabase or Google said, to help put a Google sign-in right.
  const reason = params.notice === "google-failed" && typeof params.reason === "string" ? params.reason.slice(0, 200) : "";
  const notice = found && reason ? { ...found, text: `${found.text} (${reason})` } : found;
  return (
    <>
      {!isSupabaseConfigured() && <SetupNotice className="mb-5" />}
      <div className="mb-6 grid gap-5">
        <GoogleButton next={next} />
        <OrDivider />
      </div>
      <LoginForm next={next} notice={notice} />
    </>
  );
}
