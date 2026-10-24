import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { AuthShell, FormSkeleton } from "@/components/auth-shell";
import { FormMessage } from "@/components/form";
import { ButtonLink } from "@/components/ui";
import { site } from "@/lib/config";
import { ADMIN_NOT_DELETABLE, getAccount, isCustomer } from "@/lib/server/auth";
import { DeleteForm } from "./delete-form";

export const metadata: Metadata = { title: "Delete your account" };

// Linked from the customer's details, the business profile page, and the
// app's store listing: accounts can be deleted here as well as in the app.
// What goes depends on the kind of account; signed out, both are explained.
export default function DeleteAccountPage() {
  return (
    <AuthShell title="Delete your account" subtitle="From the website or the app.">
      <Suspense fallback={<FormSkeleton rows={2} />}>
        <Delete />
      </Suspense>
    </AuthShell>
  );
}

function SupportEmail() {
  return (
    <a href={`mailto:${site.supportEmail}`} className="link [overflow-wrap:anywhere]">
      {site.supportEmail}
    </a>
  );
}

function Removes({ children }: { children: ReactNode }) {
  return <ul className="mt-2 list-disc space-y-1.5 pl-6 text-ink-soft marker:text-ink-soft">{children}</ul>;
}

// A customer's requests aren't deleted with the account: the database
// cancels the ones not booked yet and unlinks the rest (DECISIONS.md D1).
function CustomerCopy() {
  return (
    <>
      <p className="font-bold">Deleting your account removes for good:</p>
      <Removes>
        <li>your login, so you can no longer log in with this email</li>
        <li>your saved name, number and address</li>
      </Removes>
      <p className="mt-5 font-bold">What happens to your requests:</p>
      <Removes>
        <li>Requests that aren&apos;t booked yet are cancelled, so businesses stop sending quotes.</li>
        <li>
          Booked and finished requests stay, without your account, so the business you booked still has what it needs. They still
          open with their links.
        </li>
      </Removes>
      <p className="mt-4 text-ink-soft">
        Want a request deleted too? Email <SupportEmail /> with its link.
      </p>
    </>
  );
}

function BusinessCopy() {
  return (
    <>
      <p className="font-bold">Deleting your account removes for good:</p>
      <Removes>
        <li>your login, so you can no longer log in with this email</li>
        <li>your business profile and its page on LekkerFix</li>
        <li>your services and prices</li>
        <li>the quotes you&apos;ve sent, including ones customers accepted</li>
      </Removes>
      <p className="mt-4 text-ink-soft">
        Customers keep the requests they made. Sent requests without an account? Email <SupportEmail /> with the request&apos;s
        link and we&apos;ll delete it.
      </p>
    </>
  );
}

async function Delete() {
  // The session read checks the token's expiry against the clock, so this
  // part waits for the request instead of being prerendered.
  await connection();
  const account = await getAccount();
  if (!account) {
    return (
      <div className="grid gap-6">
        <section aria-labelledby="delete-customer">
          <h2 id="delete-customer" className="heading-3 mb-3">
            A customer account
          </h2>
          <CustomerCopy />
        </section>
        <section aria-labelledby="delete-business" className="border-t border-line pt-6">
          <h2 id="delete-business" className="heading-3 mb-3">
            A contractor or business account
          </h2>
          <BusinessCopy />
        </section>
        <div className="grid gap-4 border-t border-line pt-6">
          <p>Log in first, so we know the account is yours.</p>
          <ButtonLink href="/login?next=/account/delete" size="lg" block>
            Log in to delete your account
          </ButtonLink>
          <p className="text-ink-soft">
            Can&apos;t log in?{" "}
            <Link href="/forgot-password" className="link inline-flex min-h-11 items-center">
              Choose a new password
            </Link>{" "}
            or email <SupportEmail /> from your account&apos;s email address.
          </p>
        </div>
      </div>
    );
  }
  if (account.role === "admin") return <FormMessage error={ADMIN_NOT_DELETABLE} />;
  return (
    <div className="grid gap-6">
      <div>{isCustomer(account) ? <CustomerCopy /> : <BusinessCopy />}</div>
      <div className="border-t border-line pt-6">
        <DeleteForm email={account.email} business={account.business?.name} />
      </div>
    </div>
  );
}
