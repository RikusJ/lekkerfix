import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Ban, ChevronRight, Circle, CircleCheck, CreditCard, Hourglass, Inbox, PartyPopper } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { Badge, ButtonLink, Card, EmptyState, Notice } from "@/components/ui";
import { site } from "@/lib/config";
import { getService } from "@/lib/data";
import { requireBusinessAccount } from "@/lib/server/auth";
import { canTakeNewWork } from "@/lib/server/billing/entitlements";
import { getCatalog } from "@/lib/server/catalog";
import { leadsFor } from "@/lib/server/jobs";
import { ownListings } from "@/lib/server/listings";
import { ownPhotos } from "@/lib/server/photos";
import { createUserClient } from "@/lib/supabase/server";
import type { OwnBusiness, OwnListing } from "@/lib/types";
import { LeadList, hasNewMessage } from "./lead-card";
import { SetupBusiness } from "./setup-business";
import { ForgetParam } from "./ui";

export const metadata: Metadata = { title: "Your business" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function BusinessOverviewPage({ searchParams }: Props) {
  const account = await requireBusinessAccount("/business");
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;

  const [params, catalog, listings, leads, photos, paidUp] = await Promise.all([
    searchParams,
    getCatalog(),
    ownListings(await createUserClient(), business.id),
    business.status === "approved" ? leadsFor(business) : null,
    ownPhotos(business.id),
    canTakeNewWork(business.id),
  ]);
  const photoCount = (photos.cover ? 1 : 0) + photos.work.length;
  const service = getService(catalog, business.service);
  const services = new Map(catalog.services.map((s) => [s.slug, s]));
  const firstName = business.contactName.split(" ")[0];
  const area = `within ${business.radiusKm} km of ${business.base || "your base"}`;

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <DashboardHeading
          title={business.name}
          subtitle={[service?.name, business.base].filter(Boolean).join(" · ")}
        />

        {params.welcome === "1" && (
          <Notice tone="leaf" role="status" icon={<PartyPopper />} title={`Welcome to LekkerFix, ${firstName}`}>
            <ForgetParam name="welcome" />
            Your business account is ready. Next, add the services you offer and what you charge, so customers know what
            to expect.
          </Notice>
        )}

        <StatusCard business={business} listings={listings} paidUp={paidUp} />
      </div>

      <Checklist business={business} listings={listings} photoCount={photoCount} />

      {leads && (
        <>
          <section aria-labelledby="counts-heading">
            <h2 id="counts-heading" className="heading-3">
              Your requests
            </h2>
            <ul className="mt-4 grid overflow-hidden rounded-card border border-line bg-white md:grid-cols-2">
              <Count
                href="/business/requests"
                value={leads.open.length}
                label="New requests"
                detail="Waiting for your answer"
              />
              <Count
                href="/business/requests?tab=accepted"
                value={leads.booked.filter((l) => l.status === "booked" && !l.appointment).length}
                label="Accepted"
                detail="Agree a time, then set it"
              />
              <Count
                href="/business/requests"
                value={[...leads.open, ...leads.booked].filter(hasNewMessage).length}
                label="New messages"
                detail="From your customers"
              />
              <Count
                href="/business/schedule"
                value={leads.booked.filter((l) => l.status === "booked" && l.appointment).length}
                label="Appointments"
                detail="Confirmed, in your schedule"
              />
            </ul>
          </section>

          <section aria-labelledby="latest-heading">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <h2 id="latest-heading" className="heading-3">
                Latest new requests
              </h2>
              {leads.open.length > 3 && (
                <ButtonLink href="/business/requests" variant="tertiary" className="-mr-3">
                  See all {leads.open.length} new requests
                </ButtonLink>
              )}
            </div>
            <div className="mt-4">
              {leads.open.length ? (
                <LeadList leads={leads.open.slice(0, 3)} services={services} />
              ) : (
                <EmptyState
                  icon={<Inbox />}
                  title="No new requests right now"
                  headingLevel={3}
                  actions={
                    <ButtonLink href="/business/services" variant="secondary">
                      {listings.length ? "Add more services" : "Add your services"}
                    </ButtonLink>
                  }
                >
                  They show up here when customers {area} ask for a service you offer. The more services you list, the
                  more requests you get.
                </EmptyState>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

// Where the business stands with LekkerFix, and what to do about it.
function StatusCard({ business, listings, paidUp }: { business: OwnBusiness; listings: OwnListing[]; paidUp: boolean }) {
  // Approved, but its plan isn't paid up (once plans are required): hidden
  // from search until it is.
  if (business.status === "approved" && !paidUp) {
    return (
      <Card tone="sand" className="border-2 border-brand-600">
        <StatusTitle icon={<CreditCard className="text-brand-700" />}>Choose a plan to go live</StatusTitle>
        <p className="mt-2">
          Your business is approved. Customers can find you and send you requests once you have a LekkerFix plan. Your
          details, services and photos are kept either way.
        </p>
        <ButtonLink href="/business/subscription" className="mt-4">
          See the plans
        </ButtonLink>
      </Card>
    );
  }
  if (business.status === "approved") {
    return (
      <Card tone="leaf" className="text-leaf-ink">
        <StatusTitle icon={<CircleCheck />}>Your business is live on LekkerFix</StatusTitle>
        <p className="mt-2">
          Customers near you can compare your prices, photos and reviews, and choose you. Their requests show up under
          Requests, and we email you.
        </p>
        <ButtonLink
          href={`/pros/${business.slug}`}
          variant="secondary"
          icon={<ArrowUpRight aria-hidden />}
          className="mt-4"
        >
          See your public page
        </ButtonLink>
      </Card>
    );
  }
  if (business.status === "suspended") {
    return (
      <Card tone="sand" className="border-2 border-alarm">
        <StatusTitle icon={<Ban className="text-alarm" />}>Your business is paused</StatusTitle>
        <p className="mt-2">
          It&apos;s hidden from LekkerFix for now and won&apos;t get new requests. Your details and services are kept.
        </p>
        <TeamNote note={business.note} />
        <p className="mt-3">
          Questions? Email{" "}
          <a href={`mailto:${site.supportEmail}`} className="link">
            {site.supportEmail}
          </a>
          .
        </p>
      </Card>
    );
  }
  return (
    <Card tone="sand">
      <StatusTitle icon={<Hourglass />}>Waiting for approval</StatusTitle>
      <p className="mt-2 max-w-[40em]">
        Our team checks every business by hand before customers can see it. This page says so as soon as your business
        is live. You can set up your services while you wait.
      </p>
      <TeamNote note={business.note} />
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <ButtonLink href={listings.length ? "/business/services" : "/business/services/new"}>
          {listings.length ? "See your services" : "Add your services"}
        </ButtonLink>
        <p>
          Questions? Email{" "}
          <a href={`mailto:${site.supportEmail}`} className="link">
            {site.supportEmail}
          </a>
        </p>
      </div>
    </Card>
  );
}

function StatusTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2.5 text-xl font-bold [&_svg]:size-7 [&_svg]:shrink-0">
      <span aria-hidden>{icon}</span>
      {children}
    </h2>
  );
}

function TeamNote({ note }: { note: string }) {
  if (!note) return null;
  return (
    <div className="mt-4 rounded-input bg-white p-4">
      <p className="font-bold">A note from the LekkerFix team</p>
      <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{note}</p>
    </div>
  );
}

type Step = { label: string; detail: string; href: string; done: boolean; optional?: boolean };

// What's left to make the public page useful. Hidden once the essentials are done.
function Checklist({ business, listings, photoCount }: { business: OwnBusiness; listings: OwnListing[]; photoCount: number }) {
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
      detail: "With a fixed price, a starting price, an hourly rate or no set price. Customers choose by price.",
      href: shown > 0 ? "/business/services" : "/business/services/new",
      done: shown > 0,
    },
    {
      label: "Add photos of your work",
      detail: "A cover photo and a few jobs you're proud of. Businesses with photos get chosen more.",
      href: "/business/photos",
      done: photoCount >= 2,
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
    <section aria-labelledby="checklist-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="checklist-heading" className="heading-3">
          Get your page ready
        </h2>
        <p className="font-semibold text-ink-soft">
          <span className="tabular-nums">
            {done} of {required.length}
          </span>{" "}
          done
        </p>
      </div>
      <p className="mt-1 text-ink-soft">Customers are more likely to choose a business that tells them more.</p>
      <div
        className="mt-3 h-3 overflow-hidden rounded-badge bg-sand"
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuemax={required.length}
        aria-valuenow={done}
        aria-valuetext={`${done} of ${required.length} done`}
      >
        <div className="h-full bg-leaf" style={{ width: `${(done / required.length) * 100}%` }} />
      </div>
      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-card border border-line bg-white">
        {steps.map((step) => (
          <li key={step.label} className="min-w-0">
            <Link
              href={step.href}
              className="group flex items-center gap-4 px-4 py-4 hover:bg-chalk focus-visible:outline-offset-[-3px] sm:px-5"
            >
              <span className="min-w-0 flex-1">
                {step.done ? (
                  <Badge tone="leaf" icon={<CircleCheck aria-hidden />}>
                    Done
                  </Badge>
                ) : (
                  <Badge tone="sand" icon={<Circle aria-hidden />}>
                    To do
                  </Badge>
                )}
                <span className="mt-2 block font-bold group-hover:underline">
                  {step.label}
                  {step.optional && <span className="font-medium text-ink-soft"> (if it applies)</span>}
                </span>
                <span className="mt-0.5 block text-ink-soft">{step.detail}</span>
              </span>
              <ChevronRight className="size-6 shrink-0 text-ink-soft" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// One line of the counts: the number in a fixed column so they line up,
// what it is, and where it goes. Two columns on wider screens.
function Count({ href, value, label, detail }: { href: string; value: number; label: string; detail: string }) {
  return (
    <li className="min-w-0 border-t border-line first:border-t-0 md:odd:border-r md:[&:nth-child(2)]:border-t-0">
      <Link
        href={href}
        className="group flex min-h-20 items-center gap-4 px-4 py-3 hover:bg-chalk focus-visible:outline-offset-[-3px] sm:px-5"
      >
        <span className={`price w-12 shrink-0 text-right text-[2rem] font-extrabold leading-none ${value ? "text-ink" : "text-ink-soft"}`}>
          {value}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold group-hover:underline">{label}</span>
          <span className="block text-ink-soft">{detail}</span>
        </span>
        <ChevronRight className="size-6 shrink-0 text-ink-soft" aria-hidden />
      </Link>
    </li>
  );
}
