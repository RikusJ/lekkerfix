// Add a service (id "new", optionally ?example= one of the ideas on the
// empty list) or edit one (id is the listing's id), like the website's
// /business/services/new and /business/services/[id].
import { useState } from "react";
import { View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { SearchX, Trash2 } from "lucide-react-native";
import { getService } from "@shared/data";
import type { OwnBusiness } from "@shared/types";
import { listingExamples } from "@/components/business/examples";
import { setFlash } from "@/components/business/flash";
import { ListingForm, listingValues, newListingValues } from "@/components/business/listing-form";
import { RequireBusiness } from "@/components/business/require-business";
import { useResource } from "@/components/business/use-resource";
import { Button, Card, EmptyState, ErrorView, Heading, LoadingView, Notice, Screen, Text, Title, confirm } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { businessHref, param } from "@/lib/routes";

export default function ServiceScreen() {
  const params = useLocalSearchParams<{ id: string; example?: string }>();
  const id = param(params.id);
  return (
    <RequireBusiness>{(business) => <EditService id={id} example={param(params.example)} business={business} />}</RequireBusiness>
  );
}

function backToServices() {
  if (router.canGoBack()) router.back();
  else router.replace(businessHref.services);
}

function EditService({ id, example, business }: { id: string; example: string; business: OwnBusiness }) {
  const isNew = id === "new";
  const catalog = useCatalog();
  const catalogState = useCatalogState();
  // There's no endpoint for one listing: the list has it, and the maximum.
  const res = useResource(api.getListings, { reloadOnFocus: false });
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const title = isNew ? "Add a service" : "Edit service";

  if (res.loading || (catalogState.loading && !catalog.services.length)) {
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
  const main = getService(catalog, business.service);
  const examples = listingExamples(main);
  const namePlaceholder = examples[0]?.name ?? "Fix a dripping tap";

  function saved(message: string) {
    setFlash("services", { tone: "success", text: message });
    void catalogState.refresh();
    backToServices();
  }

  if (isNew) {
    if (listings.length >= max) {
      return (
        <Screen>
          <Stack.Screen options={{ title }} />
          <Notice>
            {`You've listed ${max} services, the most a business can have. Delete one you no longer offer to add another.`}
          </Notice>
          <Button variant="secondary" onPress={backToServices}>
            Back to your services
          </Button>
        </Screen>
      );
    }
    const picked = example !== "" ? examples[Number(example)] : undefined;
    return (
      <>
        <Stack.Screen options={{ title }} />
        <ListingForm
          initial={newListingValues(main, picked)}
          services={catalog.services}
          namePlaceholder={namePlaceholder}
          onSaved={() => saved("Your new service is saved.")}
          onCancel={backToServices}
          top={<Text color="inkSoft">Something you offer, with your price. You can change it any time.</Text>}
          testID="new-service"
        />
      </>
    );
  }

  const listing = listings.find((l) => l.id === id);
  if (!listing) {
    return (
      <Screen scroll={false} contentStyle={{ justifyContent: "center" }}>
        <Stack.Screen options={{ title }} />
        <EmptyState
          icon={SearchX}
          title="We can't find this service"
          message="It may have been deleted."
          action={
            <Button variant="secondary" onPress={backToServices}>
              Back to your services
            </Button>
          }
        />
      </Screen>
    );
  }

  async function remove(leave: () => void) {
    if (!listing) return;
    const sure = await confirm({
      title: `Delete “${listing.name}”?`,
      message: "Customers won't be able to request it any more. This can't be undone.",
      confirmText: "Yes, delete it",
      cancelText: "Keep it",
      destructive: true,
    });
    if (!sure) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await api.deleteListing(listing.id);
      leave();
      saved("The service is deleted.");
    } catch (e) {
      setDeleteError(errorMessage(e));
      setDeleting(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      <ListingForm
        id={listing.id}
        initial={listingValues(listing)}
        services={catalog.services}
        namePlaceholder={namePlaceholder}
        onSaved={() => saved("Your changes are saved.")}
        onCancel={backToServices}
        top={<Title size="2xl" subtitle="Change anything, then press Save changes.">{listing.name}</Title>}
        bottom={(leave) => (
          <Card tone="sand" style={{ gap: 8 }}>
            <Heading size="lg">No longer offer it?</Heading>
            <Text>
              Turn off “Show it on my page” above to hide it for now, or delete it for good. Requests that already booked it keep
              their details.
            </Text>
            {deleteError ? <Notice tone="error">{deleteError}</Notice> : null}
            <View style={{ marginTop: 4 }}>
              <Button variant="danger" icon={Trash2} onPress={() => void remove(leave)} loading={deleting} loadingText="Deleting…" testID="delete-service">
                Delete this service
              </Button>
            </View>
          </Card>
        )}
        testID="edit-service"
      />
    </>
  );
}
