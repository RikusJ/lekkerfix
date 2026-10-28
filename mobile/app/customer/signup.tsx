// Sign up as a Customer, like the website's /signup/customer: name, mobile
// number, email and password. The requests made on this phone are saved
// to the new account (useAuth().signUpCustomer sends them). With a session
// back, the phone is logged in and My requests opens with a welcome; without
// one, Supabase first wants the email confirmed. Nobody needs an account to
// ask for help, so this screen never stands in front of a request.
import { useRef, useState } from "react";
import { View, type TextInputInstance } from "react-native";
import { router } from "expo-router";
import { showBusinessTab } from "@/components/business/navigation";
import { openPrivacyPolicy } from "@/components/privacy-link";
import { SignupDone, type SignupDoneState } from "@/components/signup-done";
import { GoogleButton, OrDivider } from "@/components/google-button";
import { Button, Notice, Screen, Text, TextField, Title } from "@/components/ui";
import { ApiError, errorMessage, fieldErrors } from "@/lib/api";
import { isCustomer, useAuth } from "@/lib/auth";
import { businessHref } from "@/lib/routes";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

type Values = { name: string; phone: string; email: string; password: string };
type FieldName = keyof Values;
type Errors = Partial<Record<FieldName, string>>;

const order: FieldName[] = ["name", "phone", "email", "password"];

// The website's messages (src/lib/server/signup.ts), so both say the same.
function check(values: Values): Errors {
  const found: Errors = {};
  if (values.name.trim().length < 2) found.name = "Add your name.";
  if (values.phone.replace(/\D/g, "").length < 9) found.phone = "Add your mobile number, like 082 123 4567.";
  if (!EMAIL.test(values.email.trim().toLowerCase())) found.email = "Add the email address you'll log in with.";
  if (values.password.length < MIN_PASSWORD) found.password = `Use at least ${MIN_PASSWORD} characters.`;
  return found;
}

export default function CustomerSignupScreen() {
  const { session, account, signUpCustomer } = useAuth();
  const [values, setValues] = useState<Values>({ name: "", phone: "", email: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<{ message: string; taken: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<SignupDoneState | null>(null);
  const inputs = {
    name: useRef<TextInputInstance>(null),
    phone: useRef<TextInputInstance>(null),
    email: useRef<TextInputInstance>(null),
    password: useRef<TextInputInstance>(null),
  };

  function change(field: FieldName, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors(({ [field]: _, ...rest }) => rest);
  }

  // Moves the cursor to the first field that needs fixing.
  function focusFirst(found: Errors) {
    const first = order.find((f) => found[f]);
    if (first) inputs[first].current?.focus();
  }

  async function signUp() {
    const found = check(values);
    setErrors(found);
    if (Object.keys(found).length) {
      setError({ message: "Please check the highlighted fields.", taken: false });
      focusFirst(found);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const result = await signUpCustomer({
        name: values.name.trim(),
        phone: values.phone.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      if (!result.signedIn) {
        // logIn: the account was made, but logging in straight away didn't work.
        setDone(result.logIn ? { kind: "log-in" } : { kind: "confirm", email: result.email });
        setBusy(false);
        return;
      }
      // Stays busy while My requests opens, so "You're logged in" never flashes.
      router.dismissTo("/requests?welcome=1");
    } catch (e) {
      setBusy(false);
      const fields = fieldErrors(e) as Errors;
      setErrors(fields);
      setError({ message: errorMessage(e), taken: e instanceof ApiError && e.status === 409 });
      focusFirst(fields);
    }
  }

  const logIn = () => router.replace(businessHref.login);

  if (done) return <SignupDone done={done} account="customer" />;

  if (session && !busy) {
    const customer = isCustomer(account);
    return (
      <Screen
        gap={24}
        testID="customer-signup-logged-in"
        footer={
          <Button size="lg" fullWidth onPress={customer ? () => router.dismissTo("/requests") : showBusinessTab} testID="signup-go">
            {customer ? "Go to my requests" : "Go to my business"}
          </Button>
        }
      >
        <Title
          subtitle={
            customer
              ? `As ${account?.email}. Your requests are under My requests.`
              : "This phone is logged in to a business account. Log out first, then sign up as a customer with a different email."
          }
        >
          You're logged in
        </Title>
      </Screen>
    );
  }

  return (
    <Screen
      gap={24}
      testID="customer-signup"
      footer={
        <>
          <Button size="lg" fullWidth onPress={signUp} loading={busy} loadingText="Creating your account…" testID="signup-submit">
            Create my account
          </Button>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: 4 }}>
            <Text color="inkSoft">Already have an account?</Text>
            <Button variant="ghost" size="sm" onPress={logIn} testID="signup-login">
              Log in
            </Button>
          </View>
        </>
      }
    >
      <Title subtitle="See your requests and messages on any device.">Sign up as a Customer</Title>

      <GoogleButton kind="customer" label="Sign up with Google" />
      <OrDivider />

      <View style={{ gap: 20 }}>
        <TextField
          ref={inputs.name}
          label="Your name"
          value={values.name}
          onChangeText={(v) => change("name", v)}
          error={errors.name}
          autoComplete="name"
          textContentType="name"
          autoCapitalize="words"
          returnKeyType="next"
          onSubmitEditing={() => inputs.phone.current?.focus()}
          submitBehavior="submit"
          maxLength={100}
          testID="signup-name"
        />
        <TextField
          ref={inputs.phone}
          label="Mobile number"
          hint="Only the business you choose will see it."
          value={values.phone}
          onChangeText={(v) => change("phone", v)}
          error={errors.phone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder="For example: 082 123 4567"
          returnKeyType="next"
          onSubmitEditing={() => inputs.email.current?.focus()}
          submitBehavior="submit"
          maxLength={30}
          testID="signup-phone"
        />
        <TextField
          ref={inputs.email}
          label="Email address"
          hint="You'll use this to log in."
          value={values.email}
          onChangeText={(v) => change("email", v)}
          error={errors.email}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="For example: name@gmail.com"
          returnKeyType="next"
          onSubmitEditing={() => inputs.password.current?.focus()}
          submitBehavior="submit"
          maxLength={200}
          testID="signup-email"
        />
        <TextField
          ref={inputs.password}
          label="Choose a password"
          hint={`At least ${MIN_PASSWORD} characters.`}
          value={values.password}
          onChangeText={(v) => change("password", v)}
          error={errors.password}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={signUp}
          maxLength={200}
          testID="signup-password"
        />
      </View>

      <View style={{ gap: 12 }}>
        <Notice tone="peach">Requests made on this phone will be saved to your account.</Notice>
        <Notice tone="leaf">You can always ask for help without an account.</Notice>
        <Button variant="ghost" onPress={() => void openPrivacyPolicy()} testID="privacy-link">
          How we handle your details: Privacy policy
        </Button>
      </View>

      {error ? (
        <Notice
          tone="error"
          testID="signup-error"
          action={
            error.taken ? (
              <Button variant="secondary" size="sm" onPress={logIn} testID="signup-error-login">
                Log in
              </Button>
            ) : undefined
          }
        >
          {error.message}
        </Notice>
      ) : null}
    </Screen>
  );
}
