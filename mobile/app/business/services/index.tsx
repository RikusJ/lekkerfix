// The business's price list (the website's /business/services): each
// service with its price, shown or hidden, moved up and down, or edited
// (deleting is on the edit screen), and a button to add one, up to the
// API's maximum.
import { useState, type SetStateAction } from "react";
import { Switch, View } from "react-native";
import { Stack, router } from "expo-router";
import { ArrowDown, ArrowUp, EyeOff, Pencil, Plus, Tag, TriangleAlert } from "lucide-react-native";
import type { ListingsResponse } from "@shared/api/contract";
import { getService } from "@shared/data";
import { listingPrice, priceTypeOptions } from "@shared/prices";
import type { OwnBusiness, OwnListing, Service } from "@shared/types";
import { listingExamples } from "@/components/business/examples";
import { useFlash } from "@/components/business/flash";
import { OnOff, switchColors } from "@/components/business/form-bits";
import { RequireBusiness } from "@/components/business/require-business";
import { useResource } from "@/components/business/use-resource";
import { Badge, Button, Card, ErrorView, Heading, LoadingView, Notice, Screen, Text } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { businessHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

const title = "My services";

export default function ServicesScreen() {
  return <RequireBusiness>{(business) => <Services business={business} />}</RequireBusiness>;
}

function Services({ business }: { business: OwnBusiness }) {
  const catalog = useCatalog();
  const { refresh: refreshCatalog } = useCatalogState();
  const res = useResource(api.getListings);
  const [flash, clearFlash] = useFlash("services");
  const [error, setError] = useState<string | null>(null);
  // The action running, as "<listing id>:<action>", so its row shows it.
  // One at a time: the others wait until it's done.
  const [busy, setBusy] = useState<string | null>(null);

  if (res.loading) {
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ title }} />
        <LoadingView />
      </Screen>
    );
  }
  if (!res.data) {
    return (
      <Screen scroll={false}>
        <Stack.Screen options={{ title }} />
        <ErrorView error={res.error} onRetry={res.retry} />
      </Screen>
    );
  }

  const { listings, max } = res.data;
  const services = new Map(catalog.services.map((s) => [s.slug, s]));
  const full = listings.length >= max;

  // `change` answers with the new list, or how to change the list as it is
  // by then (not as it was when the button was pressed).
  async function run(key: string, change: () => Promise<SetStateAction<ListingsResponse | null>>) {
    setError(null);
    clearFlash();
    setBusy(key);
    try {
      res.setData(await change());
      void refreshCatalog();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const replace = (listing: OwnListing) => (now: ListingsResponse | null) =>
    now && { ...now, listings: now.listings.map((l) => (l.id === listing.id ? listing : l)) };

  const actions: RowActions = {
    busy,
    setActive: (l, active) => run(`${l.id}:active`, async () => replace((await api.setListingActive(l.id, active)).listing)),
    move: (l, direction) => run(`${l.id}:${direction}`, () => api.moveListing(l.id, direction)),
  };

  return (
    <Screen
      refreshing={res.refreshing}
      onRefresh={res.refresh}
      gap={20}
      testID="services"
      footer={
        listings.length > 0 && !full ? (
          <Button size="lg" icon={Plus} onPress={() => router.push(businessHref.newService)} fullWidth testID="add-service">
            Add a service
          </Button>
        ) : undefined
      }
    >
      <Stack.Screen options={{ title }} />
      <Text color="inkSoft">
        Your price list. Customers see these on your page and can request them. Switch one off to hide it for a while.
      </Text>

      {flash ? <Notice tone={flash.tone}>{flash.text}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {res.refreshError && !res.refreshing ? <Notice tone="error">{res.refreshError}</Notice> : null}

      {business.status !== "approved" ? (
        <Notice>
          {business.status === "suspended"
            ? "Your business is paused, so your services are hidden from customers for now."
            : "Your services show on LekkerFix once your business is approved. Set them up now so you're ready."}
        </Notice>
      ) : null}

      {listings.length === 0 ? (
        <FirstService service={getService(catalog, business.service)} />
      ) : (
        <View style={{ gap: 12 }}>
          <Text weight="bold">{`${listings.length} of ${max} services`}</Text>
          {listings.map((listing, i) => (
            <ListingRow
              key={listing.id}
              listing={listing}
              service={services.get(listing.service)}
              catalogLoaded={catalog.services.length > 0}
              first={i === 0}
              last={i === listings.length - 1}
              actions={actions}
            />
          ))}
        </View>
      )}

      {full ? (
        <Notice testID="services-full">
          {`You've listed ${max} services, the most a business can have. Delete one you no longer offer to add another: open it with Edit.`}
        </Notice>
      ) : null}
    </Screen>
  );
}

type RowActions = {
  busy: string | null;
  setActive: (listing: OwnListing, active: boolean) => void;
  move: (listing: OwnListing, direction: "up" | "down") => void;
};

function ListingRow({
  listing,
  service,
  catalogLoaded,
  first,
  last,
  actions,
}: {
  listing: OwnListing;
  service?: Service;
  catalogLoaded: boolean;
  first: boolean;
  last: boolean;
  actions: RowActions;
}) {
  const { busy } = actions;
  const anyBusy = busy !== null;
  return (
    <Card style={{ gap: 12 }} testID={`listing-${listing.id}`}>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 12 }}>
          <Text size="lg" weight="bold" style={{ flexShrink: 1 }}>
            {listing.name}
          </Text>
          <Text size="lg" weight="bold" tabular>
            {listingPrice(listing)}
          </Text>
        </View>
        <Text color="inkSoft">
          {service?.name ?? (catalogLoaded ? "Unknown service" : "Service")}
          {listing.duration ? ` · ${listing.duration}` : ""}
        </Text>
        {!listing.active ? (
          <Badge icon={EyeOff} style={{ marginTop: 4 }}>
            Hidden from customers
          </Badge>
        ) : null}
      </View>
      {listing.description ? <Text color="inkSoft">{listing.description}</Text> : null}
      {!service && catalogLoaded ? (
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
          <TriangleAlert size={20} color={colors.brand700} style={{ marginTop: 3 }} />
          <Text style={{ flex: 1 }}>This kind of service is no longer on LekkerFix, so customers can't see it. Edit it to choose another.</Text>
        </View>
      ) : null}

      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line }}>
        <Text weight="bold" style={{ flex: 1 }}>
          Show on my page
        </Text>
        <OnOff value={listing.active} />
        <Switch
          value={listing.active}
          onValueChange={(active) => actions.setActive(listing, active)}
          disabled={anyBusy}
          accessibilityLabel={`Show ${listing.name} on your page`}
          {...switchColors}
          testID={`active-${listing.id}`}
        />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        {/* Edit, then Up and Down as a pair: on a narrow phone the pair moves to its own row together. */}
        <Button
          size="sm"
          variant="secondary"
          icon={Pencil}
          onPress={() => router.push(businessHref.service(listing.id))}
          accessibilityLabel={`Edit ${listing.name}`}
          style={{ flexGrow: 1 }}
          testID={`edit-${listing.id}`}
        >
          Edit
        </Button>
        <View style={{ flexDirection: "row", gap: 8, flexGrow: 1 }}>
          <Button
            size="sm"
            variant="secondary"
            style={{ flexGrow: 1 }}
            icon={ArrowUp}
            onPress={() => actions.move(listing, "up")}
            disabled={first || (anyBusy && busy !== `${listing.id}:up`)}
            loading={busy === `${listing.id}:up`}
            accessibilityLabel={`Move ${listing.name} up`}
            testID={`up-${listing.id}`}
          >
            Up
          </Button>
          <Button
            size="sm"
            variant="secondary"
            style={{ flexGrow: 1 }}
            icon={ArrowDown}
            onPress={() => actions.move(listing, "down")}
            disabled={last || (anyBusy && busy !== `${listing.id}:down`)}
            loading={busy === `${listing.id}:down`}
            accessibilityLabel={`Move ${listing.name} down`}
            testID={`down-${listing.id}`}
          >
            Down
          </Button>
        </View>
      </View>
    </Card>
  );
}

// No services yet: what they are, the button to add one, and ideas for the
// business's main service to start from.
function FirstService({ service }: { service?: Service }) {
  const examples = listingExamples(service);
  return (
    <View style={{ gap: 24 }}>
      <Card panel style={{ gap: 12, alignItems: "flex-start" }} testID="first-service">
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ width: 56, height: 56, borderRadius: radii.card, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" }}
        >
          <Tag size={28} color={colors.brand700} />
        </View>
        <Heading size="xl">Add your first service</Heading>
        <Text color="inkSoft">
          Services are what customers book from your page. Fixed prices can be booked straight away; starting prices and hourly
          rates help customers compare. Choose No set price only for work you need to see first.
        </Text>
        <Button size="lg" icon={Plus} onPress={() => router.push(businessHref.newService)} fullWidth testID="add-first-service">
          Add a service
        </Button>
      </Card>

      <View style={{ gap: 12 }}>
        <Heading size="xl">{`Or start from an idea${service ? ` for ${service.name.toLowerCase()}` : ""}`}</Heading>
        <Text color="inkSoft">You set your own price on the next screen.</Text>
        {examples.map((example, i) => {
          const kind = priceTypeOptions.find((o) => o.value === example.priceType)?.label;
          return (
            <Card
              key={example.name}
              onPress={() => router.push(`${businessHref.newService}?example=${i}`)}
              chevron={false}
              accessibilityLabel={`Use ${example.name}`}
              accessibilityHint={`${kind}, ${example.duration}`}
              testID={`use-example-${i}`}
            >
              <View style={{ gap: 2 }}>
                <Text size="lg" weight="bold">
                  {example.name}
                </Text>
                <Text color="inkSoft">
                  {kind} · {example.duration}
                </Text>
                <Text weight="bold" color="brand700" style={{ marginTop: 4 }}>
                  Use this ›
                </Text>
              </View>
            </Card>
          );
        })}
      </View>
    </View>
  );
}
