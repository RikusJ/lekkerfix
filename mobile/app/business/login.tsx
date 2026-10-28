// Log in, like the website's /login: one log in for customers, businesses
// and the LekkerFix team. A customer goes to My requests (the phone's
// requests are saved to the account first, see useAuth().signIn); everyone
// else to the business tab, or with ?back=1 to the business screen that
// asked them to log in again.
import { useRef, useState } from "react";
import { View, type TextInputInstance } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { leaveToBusiness, showBusinessTab } from "@/components/business/navigation";
import { GoogleButton, OrDivider } from "@/components/google-button";
import { Button, ChoiceRow, Heading, Notice, Screen, TextField, Title } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { isCustomer, useAuth } from "@/lib/auth";
import { businessHref, customerHref, param } from "@/lib/routes";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = { email?: string; password?: string };

export default function LoginScreen() {
  const { session, account, signIn } = useAuth();
  const back = param(useLocalSearchParams<{ back?: string }>().back) === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const emailInput = useRef<TextInputInstance>(null);
  const passwordInput = useRef<TextInputInstance>(null);

  async function logIn() {
    const found: Errors = {};
    if (!EMAIL.test(email.trim())) found.email = "Add the email address you log in with.";
    if (!password) found.password = "Add your password.";
    setErrors(found);
    if (found.email || found.password) {
      setError(null);
      (found.email ? emailInput : passwordInput).current?.focus();
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const signedIn = await signIn(email, password);
      // Stays busy while the next screen opens, so "You're logged in" never flashes.
      if (isCustomer(signedIn)) router.dismissTo("/requests");
      else leaveToBusiness(back);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  if (session && !busy) {
    const customer = isCustomer(account);
    return (
      <Screen
        gap={24}
        testID="login-logged-in"
        footer={
          <Button size="lg" fullWidth onPress={customer ? () => router.dismissTo("/requests") : showBusinessTab} testID="login-go">
            {customer ? "Go to my requests" : "Go to my business"}
          </Button>
        }
      >
        <Title subtitle={account ? `As ${account.email}.` : undefined}>You're logged in</Title>
      </Screen>
    );
  }

  return (
    <Screen
      gap={24}
      testID="login"
      footer={
        <Button size="lg" fullWidth onPress={logIn} loading={busy} loadingText="Logging in…" testID="login-submit">
          Log in
        </Button>
      }
    >
      <Title subtitle="For customers, contractors and businesses.">Log in to LekkerFix</Title>

      <GoogleButton />
      <OrDivider />

      <View style={{ gap: 20 }}>
        <TextField
          ref={emailInput}
          label="Email address"
          value={email}
          onChangeText={(next) => {
            setEmail(next);
            setErrors(({ email: _, ...rest }) => rest);
          }}
          error={errors.email}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="For example: name@gmail.com"
          returnKeyType="next"
          onSubmitEditing={() => passwordInput.current?.focus()}
          submitBehavior="submit"
          maxLength={200}
          testID="login-email"
        />
        <View style={{ gap: 4 }}>
          <TextField
            ref={passwordInput}
            label="Password"
            value={password}
            onChangeText={(next) => {
              setPassword(next);
              setErrors(({ password: _, ...rest }) => rest);
            }}
            error={errors.password}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={logIn}
            testID="login-password"
          />
          <Button variant="ghost" onPress={() => router.push(businessHref.forgotPassword)} testID="forgot-password">
            Forgot your password?
          </Button>
        </View>
      </View>

      {error ? (
        <Notice tone="error" testID="login-error">
          {error}
        </Notice>
      ) : null}

      <View style={{ gap: 12, marginTop: 8 }}>
        <Heading size="xl">New to LekkerFix?</Heading>
        <ChoiceRow
          variant="customer"
          title="Sign up as a Customer"
          detail="I need help at home"
          onPress={() => router.replace(customerHref.signup())}
          testID="login-signup-customer"
        />
        <ChoiceRow
          variant="business"
          title="Sign up as a Contractor or Business"
          detail="I offer a home service"
          onPress={() => router.replace(businessHref.signup)}
          testID="to-signup"
        />
      </View>
    </Screen>
  );
}
