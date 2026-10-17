// The business's price list (the website's /business/services): each
// service with its price, shown or hidden, moved up and down, edited or
// deleted, and a button to add one, up to the API's maximum.
import { useState, type SetStateAction } from "react";
import { Switch, View } from "react-native";
import { router } from "expo-router";
import { ArrowDown, ArrowUp, CircleAlert, Pencil, Plus, Tag, Trash2 } from "lucide-react-native";
import type { ListingsResponse } from "@shared/api/contract";
import { getService } from "@shared/data";
import { listingPrice, priceTypeOptions } from "@shared/prices";
import type { OwnBusiness, OwnListing, Service } from "@shared/types";
import { listingExamples } from "@/components/business/examples";
import { setFlash, useFlash } from "@/components/business/flash";
import { CanvasNotice, IconButton } from "@/components/business/form-bits";
import { RequireBusiness } from "@/components/business/require-business";
import { useResource } from "@/components/business/use-resource";
import { Badge, Button, Card, ErrorView, LoadingView, Notice, Screen, Text, confirm } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { businessHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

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
      <Screen scroll={false} background="canvas">
        <LoadingView />
      </Screen>
    );
  }
  if (!res.data) {
    return (
      <Screen scroll={false} background="canvas">
        <ErrorView error={res.error} onRetry={res.retry} />
      </Screen>
    );
  }

  const { listings, max } = res.data;
  const services = new Map(catalog.services.map((s) => [s.slug, s]));
  const full = listings.length >= max;

  // `change` answers with the new list, or how to change the list as it is
  // by then (not as it was when the button was pressed).
  async function run(key: string, change: () => Promise<SetStateAction<ListingsResponse | null>>, done?: string) {
    setError(null);
    clearFlash();
    setBusy(key);
    try {
      res.setData(await change());
      if (done) setFlash("services", { tone: "success", text: done });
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
    remove: async (l) => {
      const sure = await confirm({
        title: `Delete “${l.name}”?`,
        message: "Customers won't be able to book it any more. This can't be undone.",
        confirmText: "Yes, delete it",
        destructive: true,
      });
      if (!sure) return;
      await run(
        `${l.id}:delete`,
        async () => {
          await api.deleteListing(l.id);
          return (now: ListingsResponse | null) => now && { ...now, listings: now.listings.filter((x) => x.id !== l.id) };
        },
        "The service is deleted.",
      );
    },
  };

  return (
    <Screen
      background="canvas"
      refreshing={res.refreshing}
      onRefresh={res.refresh}
      gap={16}
      testID="services"
      footer={
        listings.length > 0 && !full ? (
          <Button variant="brand" icon={Plus} onPress={() => router.push(businessHref.newService)} fullWidth testID="add-service">
            Add a service
          </Button>
        ) : undefined
      }
    >
      <Text color="inkSoft">Your price list. Customers see these on your page and can book them.</Text>

      {flash ? <Notice tone={flash.tone}>{flash.text}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {res.refreshError && !res.refreshing ? <Notice tone="error">{res.refreshError}</Notice> : null}

      {business.status !== "approved" ? (
        <CanvasNotice>
          {business.status === "suspended"
            ? "Your business is paused, so your services are hidden from customers for now."
            : "Your services show on LekkerFix once your business is approved. Set them up now so you're ready."}
        </CanvasNotice>
      ) : null}

      {listings.length === 0 ? (
        <FirstService service={getService(catalog, business.service)} />
      ) : (
        <View style={{ gap: 12 }}>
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
        <Text size="sm" color="inkSoft">
          You've listed {max} services, the most a business can have. Delete one you no longer offer to add another.
        </Text>
      ) : null}
    </Screen>
  );
}

type RowActions = {
  busy: string | null;
  setActive: (listing: OwnListing, active: boolean) => void;
  move: (listing: OwnListing, direction: "up" | "down") => void;
  remove: (listing: OwnListing) => void;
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
    <Card style={{ opacity: listing.active ? 1 : 0.85, gap: 8 }} testID={`listing-${listing.id}`}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text weight="semibold" color={listing.active ? "ink" : "inkSoft"}>
            {listing.name}
          </Text>
          <Text size="sm" color="inkSoft">
            {service?.name ?? (catalogLoaded ? "Unknown service" : "Service")}
            {listing.duration ? ` · ${listing.duration}` : ""}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <Text weight="semibold">{listingPrice(listing)}</Text>
          {!listing.active ? <Badge style={{ alignSelf: "flex-end" }}>Hidden</Badge> : null}
        </View>
      </View>
      {listing.description ? (
        <Text size="sm" color="inkSoft" numberOfLines={2}>
          {listing.description}
        </Text>
      ) : null}
      {!service && catalogLoaded ? (
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 6 }}>
          <CircleAlert size={16} color={colors.amber800} style={{ marginTop: 2 }} />
          <Text size="sm" color="amber800" style={{ flex: 1 }}>
            This kind of service is no longer on LekkerFix, so customers can't see it. Edit it to choose another.
          </Text>
        </View>
      ) : null}

      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8, marginTop: 4, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}>
          <Text size="sm" weight="medium" style={{ flex: 1 }}>
            {listing.active ? "Shown on your page" : "Hidden from customers"}
          </Text>
          <Switch
            value={listing.active}
            onValueChange={(active) => actions.setActive(listing, active)}
            disabled={anyBusy}
            accessibilityLabel={`Show ${listing.name} on your page`}
            trackColor={{ false: colors.slate200, true: colors.brand500 }}
            thumbColor={colors.white}
            ios_backgroundColor={colors.slate200}
            testID={`active-${listing.id}`}
          />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <Button size="sm" variant="secondary" icon={Pencil} onPress={() => router.push(businessHref.service(listing.id))} testID={`edit-${listing.id}`}>
            Edit
          </Button>
          <IconButton
            icon={ArrowUp}
            label={`Move ${listing.name} up`}
            onPress={() => actions.move(listing, "up")}
            disabled={first || (anyBusy && busy !== `${listing.id}:up`)}
            busy={busy === `${listing.id}:up`}
            testID={`up-${listing.id}`}
          />
          <IconButton
            icon={ArrowDown}
            label={`Move ${listing.name} down`}
            onPress={() => actions.move(listing, "down")}
            disabled={last || (anyBusy && busy !== `${listing.id}:down`)}
            busy={busy === `${listing.id}:down`}
            testID={`down-${listing.id}`}
          />
          <View style={{ flex: 1 }} />
          <IconButton
            icon={Trash2}
            label={`Delete ${listing.name}`}
            tone="danger"
            onPress={() => actions.remove(listing)}
            disabled={anyBusy && busy !== `${listing.id}:delete`}
            busy={busy === `${listing.id}:delete`}
            testID={`delete-${listing.id}`}
          />
        </View>
      </View>
    </Card>
  );
}

// No services yet: what they are, ideas for the business's main service,
// and the button to add one.
function FirstService({ service }: { service?: Service }) {
  const examples = listingExamples(service);
  return (
    <Card style={{ padding: 20, borderRadius: radii["3xl"], gap: 12 }} testID="first-service">
      <View style={{ width: 48, height: 48, borderRadius: radii["2xl"], backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" }}>
        <Tag size={24} color={colors.brand600} />
      </View>
      <Text size="xl" weight="semibold" accessibilityRole="header">
        Add your first service
      </Text>
      <Text color="inkSoft">
        Services are what customers book from your page. Fixed prices can be booked straight away; starting prices and hourly
        rates help customers compare. Choose quote only for work you need to see first.
      </Text>
      <Text weight="semibold" style={{ marginTop: 8 }}>
        Ideas{service ? ` for ${service.name.toLowerCase()}` : ""}
      </Text>
      <View style={{ borderRadius: radii["2xl"], borderWidth: 1, borderColor: colors.line }}>
        {examples.map((example, i) => (
          <View
            key={example.name}
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              columnGap: 16,
              rowGap: 8,
              padding: 16,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: colors.line,
            }}
          >
            <View style={{ flexShrink: 1, minWidth: 0 }}>
              <Text weight="medium">{example.name}</Text>
              <Text size="sm" color="inkSoft">
                {priceTypeOptions.find((o) => o.value === example.priceType)?.label} · {example.duration}
              </Text>
            </View>
            <Button
              size="sm"
              variant="secondary"
              onPress={() => router.push(`${businessHref.newService}?example=${i}`)}
              accessibilityLabel={`Use ${example.name}`}
              testID={`use-example-${i}`}
            >
              Use this
            </Button>
          </View>
        ))}
      </View>
      <Button variant="brand" icon={Plus} onPress={() => router.push(businessHref.newService)} style={{ marginTop: 8 }} testID="add-first-service">
        Add a service
      </Button>
    </Card>
  );
}
