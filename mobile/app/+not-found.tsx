// A link to a screen the app doesn't have.
import { router } from "expo-router";
import { MapPinOff } from "lucide-react-native";
import { Button, EmptyState, Screen } from "@/components/ui";

export default function NotFoundScreen() {
  return (
    <Screen>
      <EmptyState
        icon={MapPinOff}
        title="We couldn't find that page"
        message="It may have moved, or the link is wrong."
        action={
          <Button size="lg" onPress={() => router.replace("/")} testID="not-found-home">
            Go to the home screen
          </Button>
        }
      />
    </Screen>
  );
}
