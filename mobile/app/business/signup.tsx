// Sign up as a Contractor or Business, like the website's /signup/business:
// creates the login and the (pending) business together with POST /signup.
// With a session back, the phone is logged in and the dashboard opens with
// a welcome; without one, Supabase first wants the email confirmed (the
// link opens the website), then they log in here.
import { useRef, useState } from "react";
import { View, type TextInputInstance, type ScrollViewInstance } from "react-native";
import { router } from "expo-router";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import {
  AboutFields,
  AreaFields,
  BioField,
  ContactFields,
  EmergencyField,
  EMAIL,
  ExperienceFields,
  MIN_PASSWORD,
  checkBusiness,
  dropChangedErrors,
  emptyBusinessValues,
  toBusinessInput,
  type Errors,
} from "@/components/business/business-fields";
import { setFlash } from "@/components/business/flash";
import { showBusinessTab } from "@/components/business/navigation";
import { openPrivacyPolicy } from "@/components/privacy-link";
import { SignupDone, type SignupDoneState } from "@/components/signup-done";
import { GoogleButton, OrDivider } from "@/components/google-button";
import { Button, Card, Heading, Notice, Screen, Text, TextField, Title } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { isCustomer, useAuth } from "@/lib/auth";
import { useCatalog } from "@/lib/catalog";
import { businessHref } from "@/lib/routes";

// The form's parts, top to bottom, and the fields in each, so a problem
// can be scrolled into view.
type Part = "about" | "area" | "contact" | "more";
const parts: [Part, string[]][] = [
  ["about", ["name", "contactName", "service"]],
  ["area", ["baseLabel", "baseLat", "address", "radiusKm"]],
  ["contact", ["phone", "email", "password"]],
  ["more", ["bio", "emergency", "yearsExperience", "languages", "licence", "insuredFor"]],
];
const inMore = (found: Errors) => parts[3][1].some((f) => found[f]);

export default function SignupScreen() {
  const { session, account, setSessionFromTokens } = useAuth();
  const catalog = useCatalog();
  const [values, setValues] = useState(() => emptyBusinessValues());
  const [password, setPassword] = useState("");
  const [more, setMore] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<SignupDoneState | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const partY = useRef<Partial<Record<Part, number>>>({});
  const emailInput = useRef<TextInputInstance>(null);
  const passwordInput = useRef<TextInputInstance>(null);

  function check() {
    const found = checkBusiness(values, catalog.services);
    const email = values.email.trim().toLowerCase();
    if (!EMAIL.test(email)) found.email = "Add the email address you'll log in with.";
    if (password.length < MIN_PASSWORD) found.password = `Use at least ${MIN_PASSWORD} characters.`;
    return found;
  }

  // Brings the first problem into view: the cursor goes to the email or
  // password box, anything else scrolls to its part of the form.
  function showFirst(found: Errors) {
    const part = parts.find(([, fields]) => fields.some((f) => found[f]));
    if (!part) return;
    const [name, fields] = part;
    const first = fields.find((f) => found[f]);
    if (first === "email") return emailInput.current?.focus();
    if (first === "password") return passwordInput.current?.focus();
    // After the optional part has opened.
    setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, (partY.current[name] ?? 0) - 12), animated: true }), 50);
  }

  async function signUp() {
    const found = check();
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Please check the highlighted fields.");
      // Problems in the optional part shouldn't hide.
      if (inMore(found)) setMore(true);
      showFirst(found);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const input = toBusinessInput(values);
      const result = await api.signUp({ ...input, email: input.email ?? "", password });
      if (!result.session) {
        setDone({ kind: "confirm", email: result.email });
        return;
      }
      try {
        await setSessionFromTokens(result.session);
      } catch {
        // The account exists; logging in works once the phone is back online.
        setDone({ kind: "log-in" });
        return;
      }
      setFlash("home", { tone: "success", text: "", welcome: true });
      showBusinessTab();
    } catch (e) {
      setError(errorMessage(e));
      const fields = fieldErrors(e);
      setErrors(fields);
      if (inMore(fields)) setMore(true);
      showFirst(fields);
    } finally {
      setBusy(false);
    }
  }

  if (done) return <SignupDone done={done} account="business" />;

  if (session && !busy) {
    const customer = isCustomer(account);
    return (
      <Screen
        gap={24}
        testID="signup-logged-in"
        footer={
          <Button size="lg" fullWidth onPress={customer ? () => router.dismissTo("/requests") : showBusinessTab} testID="signup-go">
            {customer ? "Go to my requests" : "Go to my business"}
          </Button>
        }
      >
        <Title
          subtitle={
            customer
              ? "You're logged in with a customer account. Log out first, then sign up your business with a different email."
              : "Log out first to sign up another business."
          }
        >
          You're logged in
        </Title>
      </Screen>
    );
  }

  const change = (next: typeof values) => {
    setErrors((e) => dropChangedErrors(e, values, next));
    setValues(next);
  };
  const fieldProps = { values, onChange: change, errors, services: catalog.services };
  const place = (part: Part) => ({
    onLayout: (e: { nativeEvent: { layout: { y: number } } }) => {
      partY.current[part] = e.nativeEvent.layout.y;
    },
  });

  return (
    <Screen
      gap={24}
      scrollRef={scroll}
      testID="signup"
      footer={
        <>
          <Button size="lg" onPress={signUp} loading={busy} loadingText="Creating your account…" fullWidth testID="signup-submit">
            Create my business account
          </Button>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 4 }}>
            <Text color="inkSoft">Already have an account?</Text>
            <Button variant="ghost" size="sm" onPress={() => router.replace(businessHref.login)} testID="to-login">
              Log in
            </Button>
          </View>
        </>
      }
    >
      <Title subtitle="Free to join. Tell us the basics now. You can add your services and prices once you're in.">
        Sign up as a Contractor or Business
      </Title>

      <GoogleButton kind="business" label="Sign up with Google" />
      <OrDivider />

      <View {...place("about")}>
        <Card panel style={{ gap: 20 }}>
          <Heading size="xl">Your business</Heading>
          <AboutFields {...fieldProps} withBio={false} />
        </Card>
      </View>

      <View {...place("area")}>
        <Card panel style={{ gap: 20 }}>
          <Heading size="xl">Where you work</Heading>
          <AreaFields {...fieldProps} withEmergency={false} />
        </Card>
      </View>

      <View {...place("contact")}>
        <Card panel style={{ gap: 20 }}>
          <Heading size="xl">Your contact details and log in</Heading>
          <ContactFields {...fieldProps} withEmail={false} />
          <TextField
            ref={emailInput}
            label="Email address"
            hint="You'll log in with this."
            value={values.email}
            onChangeText={(email) => change({ ...values, email })}
            error={errors.email}
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="For example: name@gmail.com"
            maxLength={200}
            testID="signup-email"
          />
          <TextField
            ref={passwordInput}
            label="Choose a password"
            hint={`At least ${MIN_PASSWORD} characters.`}
            value={password}
            onChangeText={(next) => {
              setPassword(next);
              setErrors(({ password: _, ...rest }) => rest);
            }}
            error={errors.password}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            autoCapitalize="none"
            autoCorrect={false}
            testID="signup-password"
          />
        </Card>
      </View>

      <View style={{ gap: 16 }} {...place("more")}>
        <Button
          variant="secondary"
          icon={more ? ChevronUp : ChevronDown}
          iconPosition="end"
          onPress={() => setMore((m) => !m)}
          fullWidth
          accessibilityHint="Shows more fields you can fill in now or later"
          testID="signup-more"
        >
          {more ? "Hide the extra details" : "Add more details now (optional)"}
        </Button>
        {more ? (
          <>
            <Card panel style={{ gap: 20 }}>
              <View style={{ gap: 4 }}>
                <Heading size="xl">About your business</Heading>
                <Text color="inkSoft">You can also add these later from your business profile.</Text>
              </View>
              <BioField {...fieldProps} />
              <EmergencyField {...fieldProps} tone="white" />
            </Card>
            <Card panel style={{ gap: 20 }}>
              <View style={{ gap: 4 }}>
                <Heading size="xl">Experience and checks</Heading>
                <Text color="inkSoft">
                  Customers trust businesses that tell them more. We confirm licences and insurance before showing a badge.
                </Text>
              </View>
              <ExperienceFields {...fieldProps} />
            </Card>
          </>
        ) : null}
      </View>

      <View style={{ gap: 12 }}>
        <Notice tone="info">We check every business before it appears on LekkerFix. You can set up your services while you wait.</Notice>
        <Button variant="ghost" onPress={() => void openPrivacyPolicy()} testID="privacy-link">
          How we handle your details: Privacy policy
        </Button>
      </View>

      {error ? (
        <Notice tone="error" testID="signup-error">
          {error}
        </Notice>
      ) : null}
    </Screen>
  );
}
