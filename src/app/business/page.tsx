import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight, Ban, ChevronRight, Circle, CircleCheck, Hourglass, PartyPopper } from "lucide-react";
import { Panel } from "@/components/dashboard-shell";
import { site } from "@/lib/config";
import { getService } from "@/lib/data";
import { requireBusinessAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { leadsFor } from "@/lib/server/jobs";
import { ownListings } from "@/lib/server/listings";
import { createUserClient } from "@/lib/supabase/server";
import type { OwnBusiness, OwnListing } from "@/lib/types";
import { LeadList } from "./lead-card";
import { SetupBusiness } from "./setup-business";
import { ForgetParam } from "./ui";

export const metadata: Metadata = { title: "Your business" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function BusinessOverviewPage({ searchParams }: Props) {
  const account = await requireBusinessAccount("/business");
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;

  const [params, catalog, listings, leads] = await Promise.all([
    searchParams,
    getCatalog(),
    ownListings(await createUserClient(), business.id),
    business.status === "approved" ? leadsFor(business) : null,
  ]);
  const service = getService(catalog, business.service);
  const services = new Map(catalog.services.map((s) => [s.slug, s]));
  const firstName = business.contactName.split(" ")[0];

  return (
    <div className="space-y-6">
      {/* Like <DashboardHeading>, but a long business name can wrap. */}
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">{business.name}</h1>
        <p className="mt-1 text-ink-soft [overflow-wrap:anywhere]">
          {[service?.name, business.base].filter(Boolean).join(" · ")}
        </p>
      </div>

      {params.welcome === "1" && (
        <section className="flex items-start gap-3 rounded-3xl bg-brand-50 p-5 ring-1 ring-brand-100 sm:p-6">
          <ForgetParam name="welcome" />
          <PartyPopper className="mt-0.5 size-6 shrink-0 text-brand-600" />
          <div className="min-w-0">
            <h2 className="font-semibold">Welcome to LekkerFix, {firstName}!</h2>
            <p className="mt-1 text-ink-soft">
              Your business account is ready. Start by adding the services you offer and what you charge, so customers know
              what to expect.
            </p>
          </div>
        </section>
      )}

      <StatusBanner business={business} />

      <Checklist business={business} listings={listings} />

      {leads && (
        <>
          <ul className="grid grid-cols-3 gap-3">
            <Stat label="New requests" value={leads.open.length} href="/business/requests" />
            <Stat label="Quoted" value={leads.quoted.length} href="/business/requests?tab=quoted" />
            <Stat
              label="Booked"
              value={leads.booked.filter((l) => l.status === "booked").length}
              href="/business/requests?tab=booked"
            />
          </ul>

          <Panel>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">Latest new requests</h2>
              {leads.open.length > 0 && (
                <Link href="/business/requests" className="text-sm font-semibold text-brand-700 hover:underline">
                  See all {leads.open.length}
                </Link>
              )}
            </div>
            {leads.open.length ? (
              <LeadList leads={leads.open.slice(0, 3)} services={services} />
            ) : (
              <p className="rounded-2xl bg-canvas p-4 text-sm text-ink-soft">
                No new requests right now. They show up here when customers within {business.radiusKm} km of{" "}
                {business.base || "your base"} ask for a service you offer.
              </p>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}

function StatusBanner({ business }: { business: OwnBusiness }) {
  if (business.status === "approved") {
    return (
      <section className="flex items-start gap-3 rounded-3xl bg-emerald-50 p-5 text-emerald-900 sm:p-6">
        <CircleCheck className="mt-0.5 size-6 shrink-0" />
        <div className="min-w-0">
          <h2 className="font-semibold">Your business is live on LekkerFix</h2>
          <p className="mt-1">
            Customers can find you and book your services. New requests in your area show up under Requests.
          </p>
          <Link
            href={`/pros/${business.slug}`}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink ring-1 ring-emerald-200 hover:ring-emerald-400"
          >
            See your public page <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </section>
    );
  }
  if (business.status === "suspended") {
    return (
      <section className="flex items-start gap-3 rounded-3xl bg-red-50 p-5 text-red-900 sm:p-6">
        <Ban className="mt-0.5 size-6 shrink-0" />
        <div className="min-w-0">
          <h2 className="font-semibold">Your business is paused</h2>
          <p className="mt-1">
            It&apos;s hidden from LekkerFix for now and won&apos;t get new requests. Your details and services are kept.
          </p>
          {business.note && (
            <div className="mt-3 rounded-2xl bg-white/70 p-4">
              <p className="text-sm font-semibold">A note from the LekkerFix team</p>
              <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{business.note}</p>
            </div>
          )}
          <p className="mt-3 text-sm">
            Questions? Email{" "}
            <a href={`mailto:${site.supportEmail}`} className="font-semibold underline">
              {site.supportEmail}
            </a>
            .
          </p>
        </div>
      </section>
    );
  }
  return (
    <section className="flex items-start gap-3 rounded-3xl bg-amber-50 p-5 text-amber-950 sm:p-6">
      <Hourglass className="mt-0.5 size-6 shrink-0" />
      <div className="min-w-0">
        <h2 className="font-semibold">Waiting for approval</h2>
        <p className="mt-1">
          We&apos;re checking your details. Your business appears on LekkerFix once approved; you can add services meanwhile.
        </p>
        {business.note && (
          <div className="mt-3 rounded-2xl bg-white/70 p-4">
            <p className="text-sm font-semibold">A note from the LekkerFix team</p>
            <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{business.note}</p>
          </div>
        )}
      </div>
    </section>
  );
}

type Step = { label: string; detail: string; href: string; done: boolean; optional?: boolean };

// What's left to make the public page useful. Hidden once the essentials are done.
function Checklist({ business, listings }: { business: OwnBusiness; listings: OwnListing[] }) {
  const shown = listings.filter((l) => l.active).length;
  const steps: Step[] = [
    {
      label: "Describe your business",
      detail: "A few lines about what you do and how you work.",
      href: "/business/profile",
      done: business.bio.trim().length > 0,
    },
    {
      label: "Add at least one service",
      detail: "With a fixed price, starting price, hourly rate or quote only.",
      href: "/business/services",
      done: shown > 0,
    },
    {
      label: "Add your experience and languages",
      detail: "Years in the trade and the languages you speak.",
      href: "/business/profile",
      done: business.yearsExperience !== null && business.languages.length > 0,
    },
    {
      label: "Add your licence or insurance",
      detail: "If your trade has a licence or registration, or you have insurance.",
      href: "/business/profile",
      done: Boolean(business.licence || business.insuredFor),
      optional: true,
    },
  ];
  const required = steps.filter((s) => !s.optional);
  const done = required.filter((s) => s.done).length;
  if (done === required.length) return null;

  return (
    <Panel>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Get your page ready</h2>
        <p className="text-sm text-ink-soft">
          {done} of {required.length} done
        </p>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-canvas"
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuemax={required.length}
        aria-valuenow={done}
      >
        <div className="h-full rounded-full bg-brand-500" style={{ width: `${(done / required.length) * 100}%` }} />
      </div>
      <ul className="mt-4 divide-y divide-line">
        {steps.map((step) => (
          <li key={step.label}>
            <Link href={step.href} className="group flex items-start gap-3 py-3">
              {step.done ? (
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-label="Done" />
              ) : (
                <Circle className="mt-0.5 size-5 shrink-0 text-ink-soft/40" aria-label="Not done yet" />
              )}
              <span className="min-w-0 flex-1">
                <span className={`block font-medium ${step.done ? "text-ink-soft" : ""}`}>
                  {step.label}
                  {step.optional && <span className="ml-1.5 text-xs font-normal text-ink-soft">(if it applies)</span>}
                </span>
                <span className="block text-sm text-ink-soft">{step.detail}</span>
              </span>
              <ChevronRight className="mt-0.5 size-5 shrink-0 text-ink-soft transition group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <li>
      <Link href={href} className="flex h-full flex-col rounded-2xl bg-white p-4 ring-1 ring-line transition hover:ring-brand-500">
        <span className="text-2xl font-semibold">{value}</span>
        <span className="text-xs text-ink-soft sm:text-sm">{label}</span>
      </Link>
    </li>
  );
}
