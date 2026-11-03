import { Suspense } from "react";
import { GoogleButton, OrDivider } from "@/components/google-button";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { SetupNotice } from "@/components/setup-notice";
import { site } from "@/lib/config";
import { getAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = {
  title: "Sign up as a Contractor or Business",
  description: `Join ${site.name} free and get requests from people nearby. Starting in ${site.launchAreas}.`,
};

export default async function BusinessSignupPage() {
  const catalog = await getCatalog();
  return (
    <AuthShell
      title="Sign up as a Contractor or Business"
      subtitle="Free to join. Tell us the basics now; you can add your services and prices once you're in."
      footer={
        <div className="grid gap-1 text-center text-ink-soft">
          <p className="flex flex-wrap items-center justify-center gap-x-1">
            Already have an account?
            <Link href="/login" className="link inline-flex min-h-12 items-center px-1.5">
              Log in
            </Link>
          </p>
          <p className="flex flex-wrap items-center justify-center gap-x-1">
            Need help at home instead?
            <Link href="/signup/customer" className="link inline-flex min-h-12 items-center px-1.5">
              Sign up as a Customer
            </Link>
          </p>
        </div>
      }
    >
      <Suspense>
        <AlreadySignedIn />
      </Suspense>
      {!catalog.configured && <SetupNotice className="mb-6" />}
      <div className="mb-6 grid gap-5">
        <GoogleButton kind="business" next="/business" label="Sign up with Google" />
        <OrDivider />
      </div>
      <SignupForm services={catalog.services} />
    </AuthShell>
  );
}

// Someone already signed in goes straight to their dashboard.
async function AlreadySignedIn() {
  const account = await getAccount();
  if (account) redirect("/dashboard");
  return null;
}
