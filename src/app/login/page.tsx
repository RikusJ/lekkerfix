import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, FormSkeleton } from "@/components/auth-shell";
import { SetupNotice } from "@/components/setup-notice";
import { getAccount, homeFor, safeNext } from "@/lib/server/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

const notices: Record<string, string> = {
  link: "That link has expired or was opened in another browser. If you just confirmed your email, log in below.",
  "reset-expired": "That password link has expired. Ask for a new one below.",
  confirmed: "Your email is confirmed. Log in to continue.",
};

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <AuthShell title="Log in" subtitle="For businesses listed on LekkerFix and the LekkerFix team.">
      <Suspense fallback={<FormSkeleton rows={2} />}>
        <Login searchParams={props.searchParams} />
      </Suspense>
      <p className="mt-6 text-center text-sm text-ink-soft">
        New to LekkerFix?{" "}
        <Link href="/signup" className="font-semibold text-brand-700 hover:underline">
          List your business
        </Link>
      </p>
    </AuthShell>
  );
}

async function Login({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const account = await getAccount();
  if (account) redirect(safeNext(next, homeFor(account)));
  const notice = typeof params.notice === "string" ? notices[params.notice] : undefined;
  return (
    <>
      {!isSupabaseConfigured() && <SetupNotice className="mb-5" />}
      <LoginForm next={next} notice={notice} />
    </>
  );
}
