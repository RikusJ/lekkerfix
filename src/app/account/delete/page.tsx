import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell, FormSkeleton } from "@/components/auth-shell";
import { FormMessage } from "@/components/form";
import { site } from "@/lib/config";
import { ADMIN_NOT_DELETABLE, getAccount } from "@/lib/server/auth";
import { DeleteForm } from "./delete-form";

export const metadata: Metadata = { title: "Delete your account" };

// Linked from the business profile page, and from the app's store listing:
// accounts can be deleted here as well as in the app.
export default function DeleteAccountPage() {
  return (
    <AuthShell title="Delete your account" subtitle="For businesses on LekkerFix, from the website or the app.">
      <div className="space-y-3 text-sm">
        <p className="font-semibold">Deleting your account removes for good:</p>
        <ul className="list-disc space-y-1 pl-5 text-ink-soft">
          <li>your login, so you can no longer log in with this email</li>
          <li>your business profile and its page on LekkerFix</li>
          <li>your services and prices</li>
          <li>the quotes you&apos;ve sent, including ones customers accepted</li>
        </ul>
        <p className="text-ink-soft">
          Customers keep the requests they made. Asked for help as a customer? You don&apos;t have an account: email{" "}
          <a href={`mailto:${site.supportEmail}`} className="font-semibold text-brand-700 hover:underline">
            {site.supportEmail}
          </a>{" "}
          with your request&apos;s link and we&apos;ll delete it.
        </p>
      </div>
      <div className="mt-6 border-t border-line pt-6">
        <Suspense fallback={<FormSkeleton rows={1} />}>
          <Delete />
        </Suspense>
      </div>
    </AuthShell>
  );
}

async function Delete() {
  const account = await getAccount();
  if (!account) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-ink-soft">Log in first, so we know the account is yours.</p>
        <Link
          href="/login?next=/account/delete"
          className="block rounded-full bg-ink px-6 py-3 text-center font-semibold text-white hover:bg-ink/85"
        >
          Log in to delete your account
        </Link>
        <p className="text-sm text-ink-soft">
          Can&apos;t log in?{" "}
          <Link href="/forgot-password" className="font-semibold text-brand-700 hover:underline">
            Choose a new password
          </Link>{" "}
          or email {site.supportEmail} from your account&apos;s email address.
        </p>
      </div>
    );
  }
  if (account.role === "admin") return <FormMessage error={ADMIN_NOT_DELETABLE} />;
  return <DeleteForm email={account.email} business={account.business?.name} />;
}
