// Log in, like the website's /login: for businesses listed on LekkerFix and
// the LekkerFix team. Then the business tab opens, or with ?back=1 the
// business screen that asked them to log in again.
import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Lock, Mail } from "lucide-react-native";
import { TextLink } from "@/components/business/form-bits";
import { leaveToBusiness, showBusinessTab } from "@/components/business/navigation";
import { Button, Notice, Screen, Text, TextField, Title } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { businessHref, param } from "@/lib/routes";

export default function LoginScreen() {
  const { session, account, signIn } = useAuth();
  const back = param(useLocalSearchParams<{ back?: string }>().back) === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function logIn() {
    setError(null);
    setBusy(true);
    try {
      await signIn(email, password);
      leaveToBusiness(back);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  if (session && !busy) {
    return (
      <Screen gap={20}>
        <Title subtitle={account ? `As ${account.email}.` : undefined}>You're logged in</Title>
        <Button onPress={showBusinessTab} fullWidth>
          Go to my business
        </Button>
      </Screen>
    );
  }

  return (
    <Screen gap={20} testID="login">
      <Title subtitle="For businesses listed on LekkerFix and the LekkerFix team.">Log in</Title>
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        icon={Mail}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        maxLength={200}
        testID="login-email"
      />
      <View style={{ gap: 4 }}>
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          icon={Lock}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={logIn}
          testID="login-password"
        />
        <TextLink onPress={() => router.push(businessHref.forgotPassword)} testID="forgot-password">
          Forgot your password?
        </TextLink>
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button onPress={logIn} loading={busy} loadingText="Logging in…" fullWidth testID="login-submit">
        Log in
      </Button>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 4 }}>
        <Text size="sm" color="inkSoft">
          New to LekkerFix?
        </Text>
        <TextLink onPress={() => router.replace(businessHref.signup)} testID="to-signup">
          List your business
        </TextLink>
      </View>
    </Screen>
  );
}
