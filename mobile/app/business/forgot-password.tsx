// "Forgot your password?" The website sends the email and its link opens
// the website to choose a new password, so the app opens the website's
// /forgot-password page (useAuth().openPasswordReset(): a reset asked for
// from the app itself couldn't be finished there).
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ExternalLink } from "lucide-react-native";
import { TextLink } from "@/components/business/form-bits";
import { Button, Card, Screen, Text, Title } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { businessHref } from "@/lib/routes";

const steps = [
  "Enter the email you log in with on the page we open, and we'll email you a link.",
  "Open the link in the email. It opens the LekkerFix website, where you choose a new password.",
  "Come back to the app and log in with your new password.",
];

export default function ForgotPasswordScreen() {
  const { openPasswordReset } = useAuth();
  const [opening, setOpening] = useState(false);

  async function open() {
    setOpening(true);
    try {
      await openPasswordReset();
    } finally {
      setOpening(false);
    }
  }

  return (
    <Screen gap={20} testID="forgot-password-screen">
      <Title subtitle="We'll email you a link to choose a new one.">Forgot your password?</Title>
      <Card tone="canvas" style={{ gap: 12 }}>
        {steps.map((step, i) => (
          <View key={step} style={{ flexDirection: "row", gap: 12 }}>
            <Text weight="semibold" color="brand600">
              {i + 1}.
            </Text>
            <Text style={{ flex: 1 }}>{step}</Text>
          </View>
        ))}
      </Card>
      <Button icon={ExternalLink} onPress={open} loading={opening} fullWidth testID="open-reset">
        Open the reset page
      </Button>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 4 }}>
        <Text size="sm" color="inkSoft">
          Remembered it?
        </Text>
        <TextLink onPress={() => (router.canGoBack() ? router.back() : router.replace(businessHref.login))}>Log in</TextLink>
      </View>
    </Screen>
  );
}
