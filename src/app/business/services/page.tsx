import type { Metadata } from "next";
import { Eye, EyeOff, Plus, Tag } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { FormMessage, SubmitButton } from "@/components/form";
import { Badge, ButtonLink, CardLink, EmptyState, Notice, cardClass } from "@/components/ui";
import { getService } from "@/lib/data";
import { listingPrice, priceTypeOptions } from "@/lib/prices";
import { requireBusinessAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { MAX_LISTINGS, ownListings } from "@/lib/server/listings";
import { createUserClient } from "@/lib/supabase/server";
import type { OwnListing, Service } from "@/lib/types";
import { deleteListing, moveListing, setListingActive } from "../actions";
import { SetupBusiness } from "../setup-business";
import { ConfirmAction, ForgetParam } from "../ui";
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
        subtitle="Your price list. Customers compare these when they choose a business, and see them on your public page."
        action={
          listings.length > 0 &&
          !full && (
            <ButtonLink href="/business/services/new" icon={<Plus aria-hidden />}>
              Add a service
            </ButtonLink>
          )
        }
      />

      <div className="space-y-5">
        {done && (
          <>
            <FormMessage ok={done} />
            <ForgetParam name="done" />
          </>
        )}
        {business.status !== "approved" && (
          <Notice tone="sand">
            {business.status === "suspended"
              ? "Your business is paused, so your services are hidden from customers for now."
              : "Your services show on LekkerFix once your business is approved. Set them up now so you're ready."}
          </Notice>
        )}

        {listings.length === 0 ? (
          <FirstService service={getService(catalog, business.service)} />
        ) : (
          <ul className="grid grid-cols-1 gap-4">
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
          <Notice tone="sand">
            You&apos;ve listed {MAX_LISTINGS} services, the most a business can have. Delete one you no longer offer to add
            another.
          </Notice>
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
  // Each button says which service it is for, after the words you see.
  const which = <span className="sr-only">: {listing.name}</span>;
  return (
    <li className={cardClass({ padding: "sm", className: "min-w-0" })}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="heading-3 [overflow-wrap:anywhere]">{listing.name}</h2>
          <p className="text-ink-soft [overflow-wrap:anywhere]">
            {service?.name ?? "Unknown service"}
            {listing.duration && ` · ${listing.duration}`}
          </p>
        </div>
        <p className="price text-xl font-extrabold">
          {listing.priceType === "quote" ? "Quote only" : listingPrice(listing)}
        </p>
      </div>
      <div className="mt-3">
        {listing.active ? (
          <Badge tone="leaf" icon={<Eye aria-hidden />}>
            Shown on your page
          </Badge>
        ) : (
          <Badge tone="oat" icon={<EyeOff aria-hidden />}>
            Hidden from customers
          </Badge>
        )}
      </div>
      {listing.description && (
        <p className="mt-3 line-clamp-2 text-ink-soft [overflow-wrap:anywhere]">{listing.description}</p>
      )}
      {!service && (
        <Notice tone="alarm" className="mt-3">
          This kind of service is no longer on LekkerFix, so customers can&apos;t see it. Edit it to choose another.
        </Notice>
      )}

      <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-line pt-4">
        <ButtonLink href={`/business/services/${listing.id}`} variant="secondary">
          Edit{which}
        </ButtonLink>
        <form action={setListingActive}>
          <input type="hidden" name="id" value={listing.id} />
          <input type="hidden" name="active" value={listing.active ? "0" : "1"} />
          <SubmitButton variant="secondary" size="md" pendingText="Saving…">
            {listing.active ? "Hide" : "Show on my page"}
            {which}
          </SubmitButton>
        </form>
        {!first && (
          <form action={moveListing}>
            <input type="hidden" name="id" value={listing.id} />
            <input type="hidden" name="direction" value="up" />
            <SubmitButton variant="secondary" size="md" pendingText="Moving…">
              Move up{which}
            </SubmitButton>
          </form>
        )}
        {!last && (
          <form action={moveListing}>
            <input type="hidden" name="id" value={listing.id} />
            <input type="hidden" name="direction" value="down" />
            <SubmitButton variant="secondary" size="md" pendingText="Moving…">
              Move down{which}
            </SubmitButton>
          </form>
        )}
        <ConfirmAction
          action={deleteListing}
          fields={{ id: listing.id }}
          label={<>Delete{which}</>}
          question={`Delete "${listing.name}"?`}
          detail="Customers won't be able to request it any more. This can't be undone."
          confirmLabel="Yes, delete it"
          cancelLabel="Keep it"
        />
      </div>
    </li>
  );
}

// No services yet: what they are, and ideas to start from.
function FirstService({ service }: { service?: Service }) {
  const examples = listingExamples(service);
  return (
    <div className="space-y-8">
      <EmptyState
        icon={<Tag />}
        title="Add your first service"
        actions={
          <ButtonLink href="/business/services/new" size="lg" icon={<Plus aria-hidden />}>
            Add a service
          </ButtonLink>
        }
      >
        Services are what customers see on your page, with your prices. Fixed prices can be booked straight away.
        Starting prices and hourly rates help customers compare. Choose No set price only for work you need to see first.
      </EmptyState>

      <section aria-labelledby="ideas-heading">
        <h2 id="ideas-heading" className="heading-3">
          Or start from an idea{service ? ` for ${service.name.toLowerCase()}` : ""}
        </h2>
        <p className="mt-1 text-ink-soft">The form is filled in for you. You set your own price.</p>
        <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {examples.map((example, i) => (
            <li key={example.name} className="min-w-0">
              <CardLink href={`/business/services/new?example=${i}`} padding="sm" cue="Use this idea" className="h-full">
                <span className="block font-bold [overflow-wrap:anywhere]">{example.name}</span>
                <span className="block text-ink-soft">
                  {priceTypeOptions.find((o) => o.value === example.priceType)?.label} · {example.duration}
                </span>
              </CardLink>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
