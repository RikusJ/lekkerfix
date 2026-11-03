// "Forgot your password?" The website sends the email and its link opens
// the website to choose a new password, so the app opens the website's
// /forgot-password page (useAuth().openPasswordReset(): a reset asked for
// from the app itself couldn't be finished there).
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ExternalLink } from "lucide-react-native";
import { Button, Card, Screen, Text, Title } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { businessHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";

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
    <Screen
      gap={24}
      testID="forgot-password-screen"
      footer={
        <>
          <Button size="lg" icon={ExternalLink} iconPosition="end" onPress={open} loading={opening} fullWidth testID="open-reset">
            Open the reset page
          </Button>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 4 }}>
            <Text color="inkSoft">Remembered it?</Text>
            <Button
              variant="ghost"
              size="sm"
              onPress={() => (router.canGoBack() ? router.back() : router.replace(businessHref.login))}
              testID="forgot-login"
            >
              Log in
            </Button>
          </View>
        </>
      }
    >
      <Title subtitle="We'll email you a link to choose a new one.">Forgot your password?</Title>
      <Card style={{ gap: 16 }}>
        <Text size="lg" weight="bold" accessibilityRole="header">
          How it works
        </Text>
        {steps.map((step, i) => (
          <View key={step} style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ width: 36, height: 36, borderRadius: radii.input, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" }}
            >
              <Text weight="bold" color="brand700" tabular>
                {i + 1}
              </Text>
            </View>
            <Text style={{ flex: 1, paddingTop: 5 }} accessibilityLabel={`Step ${i + 1}: ${step}`}>
              {step}
            </Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
