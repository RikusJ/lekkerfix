import Link from "next/link";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { SetupNotice } from "@/components/setup-notice";
import { getCatalog } from "@/lib/server/catalog";
import type { Account } from "@/lib/types";
import { BusinessForm } from "./business-form";

// Shown on every business page while the account has no business yet, for
// example when saving it failed at sign-up.
export async function SetupBusiness({ account }: { account: Account }) {
  const catalog = await getCatalog();
  return (
    <>
      <DashboardHeading
        title="Set up your business"
        subtitle="Tell us the basics. We check every business before it appears on LekkerFix, and you can add your services while you wait."
      />
      {account.role === "admin" && (
        <p className="mb-6 rounded-2xl bg-canvas px-4 py-3 text-sm ring-1 ring-line">
          You&apos;re signed in as a LekkerFix admin. Looking for the{" "}
          <Link href="/admin" className="font-semibold text-brand-700 hover:underline">
            admin area
          </Link>
          ? You only need this form if you also run a business yourself.
        </p>
      )}
      {!catalog.configured && <SetupNotice className="mb-6" />}
      <Panel>
        <BusinessForm
          mode="setup"
          services={catalog.services}
          initial={{ contactName: account.name, email: account.email, radiusKm: "20" }}
        />
      </Panel>
    </>
  );
}
