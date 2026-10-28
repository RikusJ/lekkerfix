// A new login made with Google, not from a sign-up screen, says once
// whether it's a customer or a business (like the website's /welcome).
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import type { AccountKind } from "@shared/types";
import { showBusinessTab } from "@/components/business/navigation";
import { ChoiceRow, Notice, Screen, Text, Title } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function WelcomeScreen() {
  const { account, chooseKind } = useAuth();
  const [busy, setBusy] = useState<AccountKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const first = account?.name.trim().split(/\s+/)[0];

  async function choose(kind: AccountKind) {
    if (busy) return;
    setError(null);
    setBusy(kind);
    try {
      await chooseKind(kind);
      if (kind === "customer") router.dismissTo("/requests");
      else showBusinessTab();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(null);
    }
  }

  return (
    <Screen gap={24} testID="welcome">
      <Title subtitle="One question, and you're in. How will you use LekkerFix?">Welcome to LekkerFix</Title>
      {first ? <Text size="lg">Hi {first}, you&apos;re signed in with Google.</Text> : null}
      <View style={{ gap: 12 }}>
        <ChoiceRow
          variant="customer"
          title="I'm a Customer"
          detail={busy === "customer" ? "Setting up…" : "I need help at home"}
          onPress={() => void choose("customer")}
          testID="welcome-customer"
        />
        <ChoiceRow
          variant="business"
          title="I'm a Contractor or Business"
          detail={busy === "business" ? "Setting up…" : "I offer a home service"}
          onPress={() => void choose("business")}
          testID="welcome-business"
        />
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Text color="inkSoft">You choose this once. To change it later, contact us.</Text>
    </Screen>
  );
}
