import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { SetupNotice } from "@/components/setup-notice";
import { Card, Notice } from "@/components/ui";
import { getCatalog } from "@/lib/server/catalog";
import type { Account } from "@/lib/types";
import { BusinessForm } from "./business-form";

const nextSteps = [
  "Fill in this form about your business.",
  "Our team checks your details. You can add your services and prices while you wait.",
  "Once you're approved, customers near you can find you and choose you for their jobs.",
];

// Shown on every business page while the account has no business yet, for
// example when saving it failed at sign-up.
export async function SetupBusiness({ account }: { account: Account }) {
  const catalog = await getCatalog();
  return (
    <>
      <DashboardHeading
        title="Set up your business"
        subtitle="Tell us the basics about your business. We check every business before it appears on LekkerFix."
      />
      <div className="space-y-6">
        {account.role === "admin" && (
          <Notice tone="sand">
            You&apos;re signed in as a LekkerFix admin. Looking for the{" "}
            <a href="/admin" className="link">
              admin area
            </a>
            ? You only need this form if you also run a business yourself.
          </Notice>
        )}
        {!catalog.configured && <SetupNotice />}
        <Card tone="sand" as="section" aria-labelledby="next-steps-heading">
          <h2 id="next-steps-heading" className="text-xl font-bold">
            What happens next
          </h2>
          <ol className="mt-3 space-y-3">
            {nextSteps.map((step, i) => (
              <li key={step} className="flex items-start gap-3">
                <span
                  className="grid size-8 shrink-0 place-items-center rounded-input bg-white font-bold tabular-nums text-brand-700"
                  aria-hidden
                >
                  {i + 1}
                </span>
                <span className="min-w-0 pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Panel>
          <BusinessForm
            mode="setup"
            services={catalog.services}
            initial={{ contactName: account.name, email: account.email, radiusKm: "20" }}
          />
        </Panel>
      </div>
    </>
  );
}
