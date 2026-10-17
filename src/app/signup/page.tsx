import { Suspense } from "react";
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
  title: "List your business",
  description: `Join ${site.name} and get booked by homeowners in ${site.city}.`,
};

export default async function SignupPage() {
  const catalog = await getCatalog();
  return (
    <AuthShell
      wide
      title="List your business on LekkerFix"
      subtitle="Free to join. Tell us the basics now; you can add your services and prices once you're in."
    >
      <Suspense>
        <AlreadySignedIn />
      </Suspense>
      {!catalog.configured && <SetupNotice className="mb-6" />}
      <SignupForm services={catalog.services} />
      <p className="mt-6 text-center text-sm text-ink-soft">
        Already listed?{" "}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}

// Someone already signed in goes straight to their dashboard.
async function AlreadySignedIn() {
  const account = await getAccount();
  if (account) redirect("/dashboard");
  return null;
}
