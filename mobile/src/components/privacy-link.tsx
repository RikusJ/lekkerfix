// The website's privacy policy (/privacy), opened in the in-app browser.
// Google Play wants it reachable from inside the app.
//
//   <Text size="sm">How we handle your details: <PrivacyLink />.</Text>
import * as WebBrowser from "expo-web-browser";
import { Text } from "@/components/ui";
import { siteUrl } from "@/lib/env";
import { colors, type TextSize } from "@/lib/theme";

export function openPrivacyPolicy() {
  return WebBrowser.openBrowserAsync(siteUrl("/privacy"), { toolbarColor: colors.white, controlsColor: colors.brand600 });
}

// "privacy policy" as a link inside a sentence.
export function PrivacyLink({ size = "sm", testID = "privacy-link" }: { size?: TextSize; testID?: string }) {
  return (
    <Text size={size} weight="semibold" color="brand700" accessibilityRole="link" onPress={() => void openPrivacyPolicy()} testID={testID}>
      privacy policy
    </Text>
  );
}
