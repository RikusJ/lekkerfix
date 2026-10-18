import Link from "next/link";
import type { Metadata } from "next";
import { BadgeCheck, Circle, CircleCheck, IdCard, ShieldCheck, Trash2, UserCheck, type LucideIcon } from "lucide-react";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { SetupNotice } from "@/components/setup-notice";
import { site } from "@/lib/config";
import { requireBusinessAccount } from "@/lib/server/auth";
import { businessValues } from "@/lib/server/business-dashboard";
import { getCatalog } from "@/lib/server/catalog";
import type { BusinessChecks, OwnBusiness } from "@/lib/types";
import { BusinessForm } from "../business-form";
import { SetupBusiness } from "../setup-business";
import { smallButton } from "../styles";

export const metadata: Metadata = { title: "Business profile" };

const statusText: Record<OwnBusiness["status"], { label: string; tone: string }> = {
  pending: { label: "Waiting for approval", tone: "bg-amber-50 text-amber-900" },
  approved: { label: "Live on LekkerFix", tone: "bg-emerald-50 text-emerald-800" },
  suspended: { label: "Paused", tone: "bg-red-50 text-red-800" },
};

const checkList: { key: keyof BusinessChecks; label: string; icon: LucideIcon }[] = [
  { key: "id", label: "ID verified", icon: IdCard },
  { key: "background", label: "Background checked", icon: UserCheck },
  { key: "licence", label: "Licence checked", icon: BadgeCheck },
  { key: "insurance", label: "Insurance checked", icon: ShieldCheck },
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
        subtitle="What customers see on your page, and how we reach you."
      />
      {!catalog.configured && <SetupNotice className="mb-6" />}
      <div className="grid gap-6 xl:grid-cols-[1fr_17rem] xl:items-start">
        <Panel>
          <BusinessForm mode="profile" services={catalog.services} initial={businessValues(business)} />
        </Panel>

        <aside className="space-y-6 xl:sticky xl:top-24">
          <Panel>
            <h2 className="text-lg font-semibold">Set by LekkerFix</h2>
            <p className="mt-1 text-sm text-ink-soft">Our team manages these. Email us if something needs changing.</p>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="font-semibold">Status</dt>
                <dd className="mt-1">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${status.tone}`}>
                    {status.label}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Web address</dt>
                <dd className="mt-1 break-all text-ink-soft">
                  {business.status === "approved" ? (
                    <Link href={`/pros/${business.slug}`} className="font-medium text-brand-700 hover:underline">
                      /pros/{business.slug}
                    </Link>
                  ) : (
                    <>/pros/{business.slug}</>
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Checks confirmed</dt>
                <dd>
                  <ul className="mt-2 space-y-2">
                    {checkList.map(({ key, label, icon: Icon }) => {
                      const ok = business.checks[key];
                      return (
                        <li key={key} className={`flex items-center gap-2 ${ok ? "text-emerald-800" : "text-ink-soft"}`}>
                          {ok ? <CircleCheck className="size-4 shrink-0" /> : <Circle className="size-4 shrink-0" />}
                          <Icon className="size-4 shrink-0" />
                          <span className="min-w-0">
                            {label}
                            <span className="sr-only">{ok ? ": confirmed" : ": not confirmed yet"}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-3 text-ink-soft">Confirmed checks show as badges on your public page.</p>
                </dd>
              </div>
            </dl>
            <a
              href={`mailto:${site.supportEmail}?subject=${encodeURIComponent(`Business details: ${business.name}`)}`}
              className="mt-5 inline-block text-sm font-semibold text-brand-700 hover:underline"
            >
              Email {site.supportEmail}
            </a>
          </Panel>
        </aside>
      </div>

      <Panel className="mt-6">
        <h2 className="text-lg font-semibold">Delete my account</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Removes your login, this business, its services and your quotes. It can&apos;t be undone.
        </p>
        <Link href="/account/delete" className={`mt-4 ${smallButton} text-red-700 ring-1 ring-red-200 hover:bg-red-50`}>
          <Trash2 /> Delete my account
        </Link>
      </Panel>
    </>
  );
}
