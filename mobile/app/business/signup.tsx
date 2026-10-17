// List your business, like the website's /signup: creates the login and
// the (pending) business together with POST /signup. With a session back,
// the phone is logged in and the dashboard opens with a welcome; without
// one, Supabase first wants the email confirmed (the link opens the
// website), then they log in here.
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ChevronDown, ChevronUp, CircleCheck, MailCheck } from "lucide-react-native";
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
import { FormSection, TextLink } from "@/components/business/form-bits";
import { showBusinessTab } from "@/components/business/navigation";
import { PrivacyLink } from "@/components/privacy-link";
import { Button, Card, Notice, Screen, Text, TextField, Title } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCatalog } from "@/lib/catalog";
import { businessHref } from "@/lib/routes";
import { colors } from "@/lib/theme";

type Done = { kind: "confirm"; email: string } | { kind: "log-in" };

export default function SignupScreen() {
  const { session, setSessionFromTokens } = useAuth();
  const catalog = useCatalog();
  const [values, setValues] = useState(() => emptyBusinessValues());
  const [password, setPassword] = useState("");
  const [more, setMore] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  function check() {
    const found = checkBusiness(values, catalog.services);
    const email = values.email.trim().toLowerCase();
    if (!EMAIL.test(email)) found.email = "Add the email address you'll log in with.";
    if (password.length < MIN_PASSWORD) found.password = `Use at least ${MIN_PASSWORD} characters.`;
    return found;
  }

  async function signUp() {
    const found = check();
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Please check the highlighted fields.");
      // Problems in the optional part shouldn't hide.
      if (found.bio || found.yearsExperience || found.languages || found.licence || found.insuredFor) setMore(true);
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
      if (fields.bio || fields.yearsExperience || fields.languages || fields.licence || fields.insuredFor) setMore(true);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Screen gap={20} testID="signup-done">
        {done.kind === "confirm" ? <MailCheck size={40} color={colors.brand600} /> : <CircleCheck size={40} color={colors.emerald600} />}
        {done.kind === "confirm" ? (
          <>
            <Title>Check your email</Title>
            <Text color="inkSoft">
              We've sent a link to <Text weight="semibold">{done.email}</Text>. Open it to confirm your address: it opens the
              LekkerFix website. Then come back here and log in.
            </Text>
            <Text size="sm" color="inkSoft">
              Nothing there? Check your spam folder.
            </Text>
          </>
        ) : (
          <>
            <Title>Your account is ready</Title>
            <Text color="inkSoft">Log in with your email and password to carry on.</Text>
          </>
        )}
        <Button onPress={() => router.replace(businessHref.login)} fullWidth testID="signup-done-login">
          Log in
        </Button>
      </Screen>
    );
  }

  if (session && !busy) {
    return (
      <Screen gap={20}>
        <Title subtitle="Log out first to list another business.">You're logged in</Title>
        <Button onPress={showBusinessTab} fullWidth>
          Go to my business
        </Button>
      </Screen>
    );
  }

  const change = (next: typeof values) => {
    setErrors((e) => dropChangedErrors(e, values, next));
    setValues(next);
  };
  const fieldProps = { values, onChange: change, errors, services: catalog.services };

  return (
    <Screen gap={20} testID="signup">
      <Title subtitle="Free to join. Tell us the basics now; you can add your services and prices once you're in.">
        List your business on LekkerFix
      </Title>

      <AboutFields {...fieldProps} withBio={false} />
      <AreaFields {...fieldProps} withEmergency={false} />
      <ContactFields {...fieldProps} withEmail={false} />
      <TextField
        label="Email"
        hint="You'll log in with this."
        value={values.email}
        onChangeText={(email) => change({ ...values, email })}
        error={errors.email}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={200}
        testID="signup-email"
      />
      <TextField
        label="Password"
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

      <Card tone="canvas" padded={false}>
        <Button
          variant="ghost"
          icon={more ? ChevronUp : ChevronDown}
          onPress={() => setMore((m) => !m)}
          fullWidth
          accessibilityHint="Shows more fields you can fill in now or later"
          testID="signup-more"
          style={{ justifyContent: "flex-start", borderRadius: 0 }}
        >
          {more ? "Fewer details" : "Add more details now (optional)"}
        </Button>
        {more ? (
          <View style={{ padding: 16, paddingTop: 4, gap: 32 }}>
            <FormSection title="About your business" intro="You can also add these later from your business profile.">
              <BioField {...fieldProps} />
              <EmergencyField {...fieldProps} tone="white" />
            </FormSection>
            <FormSection
              title="Experience and checks"
              intro="Customers trust businesses that tell them more. We confirm licences and insurance before showing a badge."
            >
              <ExperienceFields {...fieldProps} />
            </FormSection>
          </View>
        ) : null}
      </Card>

      <View style={{ gap: 12 }}>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button variant="brand" onPress={signUp} loading={busy} loadingText="Creating your account…" fullWidth testID="signup-submit">
          Create my business account
        </Button>
        <Text size="xs" color="inkSoft" align="center">
          We check every business before it appears on LekkerFix. You can set up your services while you wait.
        </Text>
        <Text size="xs" color="inkSoft" align="center">
          How we handle your details: <PrivacyLink size="xs" />.
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 4 }}>
        <Text size="sm" color="inkSoft">
          Already listed?
        </Text>
        <TextLink onPress={() => router.replace(businessHref.login)} testID="to-login">
          Log in
        </TextLink>
      </View>
    </Screen>
  );
}
