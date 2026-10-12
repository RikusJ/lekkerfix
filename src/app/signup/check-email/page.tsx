import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Check your email" };

export default function CheckEmailPage(props: PageProps<"/signup/check-email">) {
  return (
    <AuthShell title="Check your email">
      <MailCheck className="size-10 text-brand-600" />
      <p className="mt-4 text-ink-soft">
        We&apos;ve sent a link to{" "}
        <Suspense fallback="your email address">
          <Email searchParams={props.searchParams} />
        </Suspense>
        . Open it to confirm your address and you&apos;ll go straight to your business dashboard.
      </p>
      <p className="mt-4 text-sm text-ink-soft">
        Nothing there? Check your spam folder, or{" "}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          log in
        </Link>{" "}
        once you&apos;ve confirmed.
      </p>
    </AuthShell>
  );
}

async function Email({ searchParams }: { searchParams: PageProps<"/signup/check-email">["searchParams"] }) {
  const { email } = await searchParams;
  return <strong className="break-all text-ink">{typeof email === "string" && email ? email : "your email address"}</strong>;
}
