import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Ban, Circle, CircleCheck, Hourglass, Mail } from "lucide-react";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { SetupNotice } from "@/components/setup-notice";
import { Badge, ButtonLink, type BadgeTone } from "@/components/ui";
import { site } from "@/lib/config";
import { requireBusinessAccount } from "@/lib/server/auth";
import { businessValues } from "@/lib/server/business-dashboard";
import { getCatalog } from "@/lib/server/catalog";
import type { BusinessChecks, OwnBusiness } from "@/lib/types";
import { BusinessForm } from "../business-form";
import { SetupBusiness } from "../setup-business";

export const metadata: Metadata = { title: "Business profile" };

const statusText: Record<OwnBusiness["status"], { label: string; tone: BadgeTone; icon: ReactNode }> = {
  pending: { label: "Waiting for approval", tone: "sand", icon: <Hourglass aria-hidden /> },
  approved: { label: "Live on LekkerFix", tone: "leaf", icon: <CircleCheck aria-hidden /> },
  suspended: { label: "Paused", tone: "alarm", icon: <Ban aria-hidden /> },
};

const checkList: { key: keyof BusinessChecks; label: string }[] = [
  { key: "id", label: "ID verified" },
  { key: "background", label: "Background checked" },
  { key: "licence", label: "Licence checked" },
  { key: "insurance", label: "Insurance checked" },
];

export default async function BusinessProfilePage() {
  const account = await requireBusinessAccount("/business/profile");
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;
  const catalog = await getCatalog();
  const status = statusText[business.status];

  return (
    <>
      <DashboardHeading
        title="Business profile"
        subtitle="What customers see on your public page, and how we reach you. Change what you need, then press Save changes at the bottom."
      />
      {!catalog.configured && <SetupNotice className="mb-6" />}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_18rem] xl:items-start">
        <Panel>
          <BusinessForm mode="profile" services={catalog.services} initial={businessValues(business)} />
        </Panel>

        <aside className="space-y-6 xl:sticky xl:top-24" aria-labelledby="set-by-heading">
          <Panel>
            <h2 id="set-by-heading" className="text-xl font-bold">
              Set by LekkerFix
            </h2>
            <p className="mt-1 text-ink-soft">Our team looks after these. Email us if something needs changing.</p>
            <dl className="mt-5 space-y-5">
              <div>
                <dt className="font-bold">Status</dt>
                <dd className="mt-1.5">
                  <Badge tone={status.tone} icon={status.icon}>
                    {status.label}
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="font-bold">Your public page</dt>
                <dd className="mt-1 break-all">
                  {business.status === "approved" ? (
                    <a href={`/pros/${business.slug}`} className="link">
                      /pros/{business.slug}
                    </a>
                  ) : (
                    <span className="text-ink-soft">/pros/{business.slug} (once you&apos;re approved)</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-bold">Checks we&apos;ve confirmed</dt>
                <dd>
                  <ul className="mt-2 space-y-2.5">
                    {checkList.map(({ key, label }) => {
                      const ok = business.checks[key];
                      return (
                        <li key={key} className="flex items-start gap-2.5">
                          {ok ? (
                            <CircleCheck className="mt-0.5 size-5 shrink-0 text-leaf" aria-hidden />
                          ) : (
                            <Circle className="mt-0.5 size-5 shrink-0 text-control" aria-hidden />
                          )}
                          <span className="min-w-0">
                            <span className="block font-semibold">{label}</span>
                            <span className="block text-ink-soft">{ok ? "Confirmed" : "Not confirmed yet"}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-3 text-ink-soft">Confirmed checks show as badges on your public page.</p>
                </dd>
              </div>
            </dl>
            <ButtonLink
              href={`mailto:${site.supportEmail}?subject=${encodeURIComponent(`Business details: ${business.name}`)}`}
              variant="secondary"
              icon={<Mail aria-hidden />}
              block
              className="mt-6"
            >
              Email the LekkerFix team
            </ButtonLink>
          </Panel>
        </aside>
      </div>

      <Panel className="mt-6">
        <h2 className="heading-3">Delete my account</h2>
        <p className="mt-1 max-w-[40em] text-ink-soft">
          Removes your login, this business, its services and your quotes. It can&apos;t be undone. You&apos;ll be asked
          to confirm on the next page.
        </p>
        <ButtonLink href="/account/delete" variant="secondary" className="mt-4">
          Delete my account
        </ButtonLink>
      </Panel>
    </>
  );
}
