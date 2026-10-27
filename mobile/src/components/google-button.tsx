// "Continue with Google", for the log-in and sign-up screens. Afterwards a
// customer goes to My requests and a business to the business tab; a new
// login that didn't come from a sign-up screen chooses on /welcome first.
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import Svg, { Path } from "react-native-svg";
import type { LucideIcon } from "lucide-react-native";
import type { AccountKind } from "@shared/types";
import { showBusinessTab } from "@/components/business/navigation";
import { Button, Notice, Text } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { isCustomer, useAuth } from "@/lib/auth";
import { welcomeHref } from "@/lib/routes";
import { colors } from "@/lib/theme";

export function GoogleButton({ kind, label = "Continue with Google" }: { kind?: AccountKind; label?: string }) {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setError(null);
    setBusy(true);
    try {
      const signedIn = await signInWithGoogle(kind);
      if (signedIn === "cancelled") return setBusy(false);
      if (signedIn?.chooseKind) router.replace(welcomeHref);
      else if (isCustomer(signedIn)) router.dismissTo("/requests");
      else showBusinessTab();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 12 }}>
      <Button
        variant="secondary"
        size="lg"
        fullWidth
        onPress={go}
        loading={busy}
        loadingText="Opening Google…"
        icon={GoogleLogo as unknown as LucideIcon}
        testID="google-button"
      >
        {label}
      </Button>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </View>
  );
}

// "or with your email", between Google and the email form.
export function OrDivider() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
      <Text color="inkSoft" weight="semibold">
        or with your email
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.line }} />
    </View>
  );
}

// Google's "G", in its own colours (passed where a Lucide icon goes).
function GoogleLogo({ size = 22 }: { size?: number | string; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <Path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
      <Path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <Path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
    </Svg>
  );
}
