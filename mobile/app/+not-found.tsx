// A link to a screen the app doesn't have.
import { router } from "expo-router";
import { MapPinOff } from "lucide-react-native";
import { Button, EmptyState, Screen } from "@/components/ui";

export default function NotFoundScreen() {
  return (
    <Screen background="canvas">
      <EmptyState
        icon={MapPinOff}
        title="We couldn't find that page"
        message="It may have moved, or the link is wrong."
        action={<Button onPress={() => router.replace("/")}>Go to the home screen</Button>}
      />
    </Screen>
  );
}
