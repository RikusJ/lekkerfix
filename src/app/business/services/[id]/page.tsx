import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { getService } from "@/lib/data";
import { requireBusinessAccount } from "@/lib/server/auth";
import { listingValues } from "@/lib/server/business-dashboard";
import { getCatalog } from "@/lib/server/catalog";
import { isUuid } from "@/lib/server/jobs";
import { ownListing } from "@/lib/server/listings";
import { createUserClient } from "@/lib/supabase/server";
import { deleteListing } from "../../actions";
import { BackLink } from "../../back-link";
import { SetupBusiness } from "../../setup-business";
import { ConfirmAction } from "../../ui";
import { listingExamples } from "../examples";
import { ListingForm } from "../listing-form";

export const metadata: Metadata = { title: "Edit service" };

type Props = { params: Promise<{ id: string }> };

export default async function EditServicePage({ params }: Props) {
  const { id } = await params;
  const account = await requireBusinessAccount(`/business/services/${id}`);
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;
  if (!isUuid(id)) notFound();

  const [catalog, listing] = await Promise.all([getCatalog(), ownListing(await createUserClient(), business.id, id)]);
  if (!listing) notFound();
  const examples = listingExamples(getService(catalog, business.service));

  return (
    <>
      <BackLink href="/business/services">Services</BackLink>
      <DashboardHeading title="Edit service" subtitle={<span className="[overflow-wrap:anywhere]">{listing.name}</span>} />
      <div className="space-y-6">
        <Panel>
          <ListingForm
            id={listing.id}
            services={catalog.services}
            namePlaceholder={examples[0]?.name ?? "Fix a dripping tap"}
            initial={listingValues(listing)}
          />
        </Panel>
        <Panel>
          <h2 className="font-semibold">No longer offer it?</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Untick &ldquo;Show it on my page&rdquo; above to hide it for now, or delete it for good. Requests that already
            booked it keep their details.
          </p>
          <div className="mt-3">
            <ConfirmAction
              action={deleteListing}
              fields={{ id: listing.id }}
              label="Delete this service"
              icon={<Trash2 />}
              question={`Delete "${listing.name}"? Customers won't be able to book it any more. This can't be undone.`}
              confirmLabel="Yes, delete it"
            />
          </div>
        </Panel>
      </div>
    </>
  );
}
