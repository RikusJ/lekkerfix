import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ChevronRight, KeyRound, LogOut, Trash2 } from "lucide-react";
import { logOut } from "@/app/auth/actions";
import { CustomerShell } from "@/components/customer-shell";
import { DashboardHeading, DashboardLoading, Panel } from "@/components/dashboard-shell";
import { getAccount, isCustomer, requireCustomer } from "@/lib/server/auth";
import { DetailsForm } from "./details-form";

export const metadata: Metadata = { title: "My details", robots: { index: false } };

// A customer's saved details, which fill in their next request. A business
// account's details live on its profile page, and an admin has neither.
export default function AccountPage() {
  return (
    <CustomerShell>
      <DashboardHeading
        title="My details"
        subtitle="We fill these in for you when you ask for help. You can still change them for any request."
      />
      <Suspense fallback={<DashboardLoading />}>
        <Details />
      </Suspense>
    </CustomerShell>
  );
}

// Rows of the "Your login" list, like the phone menu's rows. The list clips
// its corners, so the focus ring is drawn inside each row.
const row =
  "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left font-semibold transition focus-visible:-outline-offset-4 sm:px-5 [&_svg]:size-[1.375rem] [&_svg]:shrink-0";

async function Details() {
  // The session read checks the token's expiry against the clock, so this
  // part waits for the request instead of being prerendered.
  await connection();
  const signedIn = await getAccount();
  if (signedIn && !isCustomer(signedIn) && signedIn.role !== "admin") redirect("/business/profile");
  const account = await requireCustomer("/account");
  const customer = account.customer ?? { phone: "", address: "", location: { label: "" } };

  return (
    <div className="space-y-6">
      <Panel>
        <DetailsForm
          details={{ name: account.name, phone: customer.phone, address: customer.address, location: customer.location }}
        />
      </Panel>

      <section aria-labelledby="login-title">
        <h2 id="login-title" className="heading-3">
          Your login
        </h2>
        <p className="mt-1 text-ink-soft">
          You log in with <strong className="break-all text-ink">{account.email}</strong>.
        </p>
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-card border border-line bg-white shadow-card">
          <li>
            <Link href="/account/password" className={`${row} text-ink hover:bg-brand-50`} data-testid="account-change-password">
              <KeyRound className="text-ink-soft" aria-hidden />
              <span className="min-w-0 flex-1">Change password</span>
              <ChevronRight className="text-ink" strokeWidth={2.5} aria-hidden />
            </Link>
          </li>
          <li>
            <form action={logOut}>
              <button type="submit" className={`${row} text-ink hover:bg-brand-50`} data-testid="account-log-out">
                <LogOut className="text-ink-soft" aria-hidden />
                <span className="min-w-0 flex-1">Log out</span>
              </button>
            </form>
          </li>
          <li>
            <Link href="/account/delete" className={`${row} text-alarm hover:bg-alarm-tint`} data-testid="account-delete">
              <Trash2 aria-hidden />
              <span className="min-w-0 flex-1">Delete account</span>
              <ChevronRight strokeWidth={2.5} aria-hidden />
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
