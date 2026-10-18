import Link from "next/link";
import type { Metadata } from "next";
import { ArrowDown, ArrowUp, CircleAlert, Eye, EyeOff, Info, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { FormMessage } from "@/components/form";
import { getService } from "@/lib/data";
import { listingPrice, priceTypeOptions } from "@/lib/prices";
import { requireBusinessAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { MAX_LISTINGS, ownListings } from "@/lib/server/listings";
import { createUserClient } from "@/lib/supabase/server";
import type { OwnListing, Service } from "@/lib/types";
import { deleteListing, moveListing, setListingActive } from "../actions";
import { SetupBusiness } from "../setup-business";
import { buttonTones, smallButton } from "../styles";
import { ActionButton, ConfirmAction, ForgetParam } from "../ui";
import { listingExamples } from "./examples";

export const metadata: Metadata = { title: "Services" };

const doneMessages: Record<string, string> = {
  added: "Your new service is saved.",
  saved: "Your changes are saved.",
  deleted: "The service is deleted.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ServicesPage({ searchParams }: Props) {
  const account = await requireBusinessAccount("/business/services");
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;

  const [params, catalog, listings] = await Promise.all([
    searchParams,
    getCatalog(),
    ownListings(await createUserClient(), business.id),
  ]);
  const services = new Map(catalog.services.map((s) => [s.slug, s]));
  const done =
    typeof params.done === "string" && Object.hasOwn(doneMessages, params.done) ? doneMessages[params.done] : undefined;
  const full = listings.length >= MAX_LISTINGS;

  return (
    <>
      <DashboardHeading
        title="Services"
        subtitle="Your price list. Customers see these on your page and can book them."
        action={
          listings.length > 0 &&
          !full && (
            <Link
              href="/business/services/new"
              className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-5 py-2.5 font-semibold text-white hover:bg-brand-600"
            >
              <Plus className="size-4" /> Add a service
            </Link>
          )
        }
      />

      <div className="space-y-4">
        {done && (
          <>
            <FormMessage ok={done} />
            <ForgetParam name="done" />
          </>
        )}
        {business.status !== "approved" && (
          <p className="flex items-start gap-2 rounded-2xl bg-canvas px-4 py-3 text-sm ring-1 ring-line">
            <Info className="mt-0.5 size-4 shrink-0 text-ink-soft" />
            <span>
              {business.status === "suspended"
                ? "Your business is paused, so your services are hidden from customers for now."
                : "Your services show on LekkerFix once your business is approved. Set them up now so you're ready."}
            </span>
          </p>
        )}

        {listings.length === 0 ? (
          <EmptyState service={getService(catalog, business.service)} />
        ) : (
          <ul className="grid gap-3">
            {listings.map((listing, i) => (
              <ListingRow
                key={listing.id}
                listing={listing}
                service={services.get(listing.service)}
                first={i === 0}
                last={i === listings.length - 1}
              />
            ))}
          </ul>
        )}

        {full && (
          <p className="text-sm text-ink-soft">
            You&apos;ve listed {MAX_LISTINGS} services, the most a business can have. Delete one you no longer offer to add
            another.
          </p>
        )}
      </div>
    </>
  );
}

function ListingRow({
  listing,
  service,
  first,
  last,
}: {
  listing: OwnListing;
  service?: Service;
  first: boolean;
  last: boolean;
}) {
  return (
    <li className={`rounded-2xl p-4 ring-1 ring-line sm:p-5 ${listing.active ? "bg-white" : "bg-white/60"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={`font-semibold [overflow-wrap:anywhere] ${listing.active ? "" : "text-ink-soft"}`}>
            {listing.name}
          </h2>
          <p className="text-sm text-ink-soft [overflow-wrap:anywhere]">
            {service?.name ?? "Unknown service"}
            {listing.duration && ` · ${listing.duration}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold">{listingPrice(listing)}</p>
          {!listing.active && (
            <span className="mt-1 inline-block rounded-full bg-canvas px-2 py-0.5 text-xs font-medium text-ink-soft ring-1 ring-line">
              Hidden
            </span>
          )}
        </div>
      </div>
      {listing.description && (
        <p className="mt-2 line-clamp-2 text-sm text-ink-soft [overflow-wrap:anywhere]">{listing.description}</p>
      )}
      {!service && (
        <p className="mt-2 flex items-start gap-1.5 text-sm text-amber-800">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          This kind of service is no longer on LekkerFix, so customers can&apos;t see it. Edit it to choose another.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <form action={setListingActive}>
          <input type="hidden" name="id" value={listing.id} />
          <input type="hidden" name="active" value={listing.active ? "0" : "1"} />
          <ActionButton icon={listing.active ? <EyeOff /> : <Eye />}>{listing.active ? "Hide" : "Show"}</ActionButton>
        </form>
        <Link href={`/business/services/${listing.id}`} className={`${smallButton} ${buttonTones.plain}`}>
          <Pencil /> Edit
        </Link>
        <form action={moveListing}>
          <input type="hidden" name="id" value={listing.id} />
          <input type="hidden" name="direction" value="up" />
          <ActionButton icon={<ArrowUp />} label={`Move ${listing.name} up`} disabled={first} />
        </form>
        <form action={moveListing}>
          <input type="hidden" name="id" value={listing.id} />
          <input type="hidden" name="direction" value="down" />
          <ActionButton icon={<ArrowDown />} label={`Move ${listing.name} down`} disabled={last} />
        </form>
        <ConfirmAction
          action={deleteListing}
          fields={{ id: listing.id }}
          label="Delete"
          icon={<Trash2 />}
          question={`Delete "${listing.name}"? Customers won't be able to book it any more. This can't be undone.`}
          confirmLabel="Yes, delete it"
        />
      </div>
    </li>
  );
}

function EmptyState({ service }: { service?: Service }) {
  const examples = listingExamples(service);
  return (
    <Panel>
      <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Tag className="size-6" />
      </span>
      <h2 className="mt-4 text-xl font-semibold">Add your first service</h2>
      <p className="mt-2 text-ink-soft">
        Services are what customers book from your page. Fixed prices can be booked straight away; starting prices and
        hourly rates help customers compare. Choose quote only for work you need to see first.
      </p>

      <h3 className="mt-6 font-semibold">Ideas{service ? ` for ${service.name.toLowerCase()}` : ""}</h3>
      <ul className="mt-2 divide-y divide-line rounded-2xl ring-1 ring-line">
        {examples.map((example, i) => (
          <li key={example.name} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4">
            <div className="min-w-0">
              <p className="font-medium [overflow-wrap:anywhere]">{example.name}</p>
              <p className="text-sm text-ink-soft">
                {priceTypeOptions.find((o) => o.value === example.priceType)?.label} · {example.duration}
              </p>
            </div>
            <Link href={`/business/services/new?example=${i}`} className={`${smallButton} ${buttonTones.plain}`}>
              Use this
            </Link>
          </li>
        ))}
      </ul>

      <Link
        href="/business/services/new"
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-500 px-6 py-3 font-semibold text-white hover:bg-brand-600"
      >
        <Plus className="size-4" /> Add a service
      </Link>
    </Panel>
  );
}
