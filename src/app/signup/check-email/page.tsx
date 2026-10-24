import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { Notice } from "@/components/ui";

export const metadata: Metadata = { title: "Check your email" };

// After a sign-up that needs the email confirmed first. ?kind=customer
// comes from the customer sign-up; anything else is a business.
export default function CheckEmailPage(props: PageProps<"/signup/check-email">) {
  return (
    <AuthShell title="Check your email">
      <span className="grid size-16 place-items-center rounded-full bg-brand-100 text-brand-700" aria-hidden>
        <MailCheck className="size-8" />
      </span>
      <p className="mt-5">
        <Suspense fallback="We've sent you a link. Open it to confirm your address.">
          <Sent searchParams={props.searchParams} />
        </Suspense>
      </p>
      <Notice tone="sand" className="mt-6">
        Nothing there after a few minutes? Check your spam or junk folder.
      </Notice>
      <p className="mt-5 flex flex-wrap items-center gap-x-1 text-ink-soft">
        Already confirmed?
        <Link href="/login" className="link inline-flex min-h-12 items-center px-1.5">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}

async function Sent({ searchParams }: Pick<PageProps<"/signup/check-email">, "searchParams">) {
  const { email, kind } = await searchParams;
  return (
    <>
      We&apos;ve sent a link to{" "}
      <strong className="break-all">{typeof email === "string" && email ? email : "your email address"}</strong>. Open it to
      confirm your address and you&apos;ll go straight to {kind === "customer" ? "your requests" : "your business dashboard"}.
    </>
  );
}
