import { useLocalSearchParams } from "expo-router";
import { Construction } from "lucide-react-native";
import { EmptyState, Screen, Text } from "@/components/ui";

// A stand-in for a screen that is still being built. Shows the screen's
// name and the params it was opened with. Delete the import when the real
// screen replaces it.
export function Placeholder({ title }: { title: string }) {
  const params = useLocalSearchParams();
  const shown = Object.entries(params).filter(([, v]) => v !== undefined && v !== "");
  return (
    <Screen background="canvas">
      <EmptyState
        icon={Construction}
        title={title}
        message="This screen is on its way."
        action={
          shown.length ? (
            <Text size="sm" color="inkSoft" align="center" selectable>
              {shown.map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`).join("\n")}
            </Text>
          ) : undefined
        }
      />
    </Screen>
  );
}
