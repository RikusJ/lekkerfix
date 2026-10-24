// The website's privacy policy (/privacy), opened in the in-app browser.
// Google Play wants it reachable from inside the app.
//
//   <PrivacyButton />                       // its own 48dp line (prefer this)
//   <Text size="sm">How we handle your details: <PrivacyLink />.</Text>
import * as WebBrowser from "expo-web-browser";
import { Button, Text } from "@/components/ui";
import { siteUrl } from "@/lib/env";
import { colors, type TextSize } from "@/lib/theme";

export function openPrivacyPolicy() {
  return WebBrowser.openBrowserAsync(siteUrl("/privacy"), { toolbarColor: colors.white, controlsColor: colors.brand700 });
}

// "How we handle your details: Privacy policy" as an underlined link on its
// own line, 48dp tall, so it's easy to tap.
export function PrivacyButton({ testID = "privacy-link" }: { testID?: string }) {
  return (
    <Button variant="ghost" size="sm" onPress={() => void openPrivacyPolicy()} accessibilityHint="Opens in the browser" testID={testID}>
      How we handle your details: Privacy policy
    </Button>
  );
}

// "privacy policy" as a link inside a sentence. A link in a sentence can't
// be made bigger to tap, so use PrivacyButton where there's room.
export function PrivacyLink({ size = "sm", testID = "privacy-link" }: { size?: TextSize; testID?: string }) {
  return (
    <Text size={size} weight="semibold" color="brand700" accessibilityRole="link" onPress={() => void openPrivacyPolicy()} testID={testID}>
      privacy policy
    </Text>
  );
}
