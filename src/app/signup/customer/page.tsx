import { Suspense } from "react";
import { GoogleButton, OrDivider } from "@/components/google-button";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, FormSkeleton } from "@/components/auth-shell";
import { SetupNotice } from "@/components/setup-notice";
import { site } from "@/lib/config";
import { getAccount } from "@/lib/server/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { CustomerSignupForm } from "./customer-signup-form";

export const metadata: Metadata = {
  title: "Sign up as a Customer",
  description: `A free ${site.name} account keeps your requests, messages and bookings in one place, on any device.`,
};

// /signup/customer?job=<id> comes from a request's page: the request is
// saved to the new account (the server checks the id again).
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CustomerSignupPage(props: PageProps<"/signup/customer">) {
  return (
    <AuthShell
      title="Sign up as a Customer"
      subtitle="Keep all your requests, messages and bookings in one place, on any device."
      footer={
        <div className="grid gap-1 text-center text-ink-soft">
          <p className="flex flex-wrap items-center justify-center gap-x-1">
            Already have an account?
            <Link href="/login" className="link inline-flex min-h-12 items-center px-1.5" data-testid="signup-login">
              Log in
            </Link>
          </p>
          <p className="flex flex-wrap items-center justify-center gap-x-1">
            Run a home service business?
            <Link href="/signup/business" className="link inline-flex min-h-12 items-center px-1.5">
              Sign up as a Contractor or Business
            </Link>
          </p>
        </div>
      }
    >
      <Suspense fallback={<FormSkeleton rows={4} />}>
        <Signup searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function Signup({ searchParams }: Pick<PageProps<"/signup/customer">, "searchParams">) {
  const [account, { job }] = await Promise.all([getAccount(), searchParams]);
  // Someone already signed in goes straight to their own area.
  if (account) redirect("/dashboard");
  return (
    <>
      {!isSupabaseConfigured() && <SetupNotice className="mb-6" />}
      <div className="mb-6 grid gap-5">
        {/* A request to save waits on its own page, with "Save to my account". */}
        <GoogleButton
          kind="customer"
          next={typeof job === "string" && REQUEST_ID.test(job) ? `/jobs/${job}` : "/my-requests?welcome=1"}
          label="Sign up with Google"
        />
        <OrDivider />
      </div>
      <CustomerSignupForm job={typeof job === "string" && REQUEST_ID.test(job) ? job : undefined} />
    </>
  );
}
