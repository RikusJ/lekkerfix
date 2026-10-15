import { View } from "react-native";
import { Search } from "lucide-react-native";
import { locationFromText } from "@shared/places";
import type { LocationValue } from "@shared/types";
import { Button, LocationField, ServiceSearchField, type ServiceSearchValue } from "@/components/ui";
import { colors, radii, shadow } from "@/lib/theme";

// What you need and where, both free text with suggestions as you type,
// like the website's home and "Find a pro" search.
export function SearchBar({
  what,
  where,
  onWhatChange,
  onWhereChange,
  onSearch,
  submitOnPick = false,
  whereLabel = "Where?",
  testID = "search",
}: {
  what: ServiceSearchValue;
  where: LocationValue;
  onWhatChange: (value: ServiceSearchValue) => void;
  onWhereChange: (value: LocationValue) => void;
  // With the "what" to search for when it was just picked or submitted.
  onSearch: (what?: ServiceSearchValue) => void;
  submitOnPick?: boolean;
  whereLabel?: string;
  testID?: string;
}) {
  return (
    <View
      accessibilityRole="search"
      style={{
        gap: 12,
        padding: 12,
        borderRadius: radii["2xl"],
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.white,
        ...shadow,
      }}
    >
      <ServiceSearchField value={what} onChange={onWhatChange} onSubmit={onSearch} submitOnPick={submitOnPick} testID={`${testID}-what`} />
      <LocationField label={whereLabel} value={where} onChange={onWhereChange} onSubmit={() => onSearch()} testID={`${testID}-where`} />
      <Button icon={Search} onPress={() => onSearch()} fullWidth testID={`${testID}-go`}>
        Search
      </Button>
    </View>
  );
}

// The location to search with: a picked place, or typed text turned into
// one when it names a suburb.
export function locationToSend(where: LocationValue): LocationValue | undefined {
  const label = where.label.trim();
  if (!label) return undefined;
  if (where.lat !== undefined && where.lng !== undefined) return { ...where, label };
  return locationFromText(label);
}
