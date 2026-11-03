// Booking a business (the website's /request). Params: service, listing,
// pro, q, urgency, when, loc, lat, lng; build links with requestHref() from
// @/lib/routes.
import { Stack, useLocalSearchParams } from "expo-router";
import { useCatalogGate } from "@/components/customer/parts";
import { RequestWizard } from "@/components/customer/request-wizard";
import { Screen } from "@/components/ui";
import { searchParams } from "@/lib/routes";

export default function RequestScreen() {
  const params = useLocalSearchParams();
  const gate = useCatalogGate();
  const title = <Stack.Screen options={{ title: "Request" }} />;
  // The form starts from the catalog, so it waits for it on the first open.
  if (gate) {
    return (
      <Screen scroll={false}>
        {title}
        {gate}
      </Screen>
    );
  }
  return (
    <>
      {title}
      <RequestWizard key={JSON.stringify(params)} params={searchParams(params)} />
    </>
  );
}
