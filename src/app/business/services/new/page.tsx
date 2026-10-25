import type { Metadata } from "next";
import { DashboardHeading, Panel } from "@/components/dashboard-shell";
import { ButtonLink, Notice } from "@/components/ui";
import { getService } from "@/lib/data";
import { requireBusinessAccount } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/catalog";
import { MAX_LISTINGS, ownListings } from "@/lib/server/listings";
import { createUserClient } from "@/lib/supabase/server";
import { BackLink } from "../../back-link";
import { SetupBusiness } from "../../setup-business";
import { defaultPriceType, listingExamples } from "../examples";
import { ListingForm } from "../listing-form";

export const metadata: Metadata = { title: "Add a service" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function NewServicePage({ searchParams }: Props) {
  const account = await requireBusinessAccount("/business/services/new");
  const business = account.business;
  if (!business) return <SetupBusiness account={account} />;

  const [params, catalog, listings] = await Promise.all([
    searchParams,
    getCatalog(),
    ownListings(await createUserClient(), business.id),
  ]);
  const main = getService(catalog, business.service);
  const examples = listingExamples(main);
  // ?example=1 starts from one of the ideas on the empty services page.
  const example = typeof params.example === "string" ? examples[Number(params.example)] : undefined;

  return (
    <>
      <BackLink href="/business/services">Back to services</BackLink>
      <DashboardHeading
        title="Add a service"
        subtitle="Something you offer, with your price. You can change it any time."
      />
      {listings.length >= MAX_LISTINGS ? (
        <Panel>
          <Notice tone="sand">
            You&apos;ve listed {MAX_LISTINGS} services, the most a business can have. Delete one you no longer offer to add
            another.
          </Notice>
          <ButtonLink href="/business/services" variant="secondary" className="mt-5">
            Go to your services
          </ButtonLink>
        </Panel>
      ) : (
        <Panel>
          <ListingForm
            services={catalog.services}
            namePlaceholder={examples[0]?.name ?? "Fix a dripping tap"}
            initial={{
              service: main ? main.slug : "",
              name: example?.name ?? "",
              description: "",
              priceType: example?.priceType ?? defaultPriceType(main),
              price: "",
              duration: example?.duration ?? "",
              active: "on",
            }}
          />
        </Panel>
      )}
    </>
  );
}
