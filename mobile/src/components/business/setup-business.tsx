// For an account that has no business yet, for example when saving it
// failed at sign-up: the website's SetupBusiness, with POST /business.
// The steps ahead, then the form, with Create pinned at the bottom.
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import type { Account } from "@shared/types";
import { Button, Card, Notice, Screen, Text, Title } from "@/components/ui";
import { ApiError, api, errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { businessHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import {
  BusinessFields,
  businessFieldOrder,
  checkBusiness,
  dropChangedErrors,
  emptyBusinessValues,
  toBusinessInput,
  type Errors,
} from "./business-fields";
import { setFlash } from "./flash";
import { TextLink, problemsText, useFormFocus } from "./form-bits";

const steps = [
  "Fill in the basics about your business below.",
  "We check every business before it appears on LekkerFix.",
  "Meanwhile, add your services and prices.",
];

export function SetupBusiness({ account, onCancel }: { account: Account; onCancel?: () => void }) {
  const { refreshAccount } = useAuth();
  const catalog = useCatalog();
  const { refresh: refreshCatalog } = useCatalogState();
  const [values, setValues] = useState(() => emptyBusinessValues(account));
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const focus = useFormFocus();

  async function save() {
    const found = checkBusiness(values, catalog.services);
    setErrors(found);
    if (focus.first(found, businessFieldOrder)) {
      setError(problemsText(found));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await api.createBusiness(toBusinessInput(values));
      setFlash("home", { tone: "success", text: "", welcome: true });
      void refreshCatalog();
      await refreshAccount();
    } catch (e) {
      const fields = fieldErrors(e);
      setError(errorMessage(e));
      setErrors(fields);
      if (!focus.first(fields, businessFieldOrder)) focus.show("message");
      // This account already has a business: loading it shows the dashboard.
      if (e instanceof ApiError && e.status === 409) void refreshAccount();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      gap={24}
      scrollRef={focus.scrollRef}
      testID="setup-business"
      footer={
        <Button size="lg" onPress={save} loading={saving} loadingText="Saving…" fullWidth testID="create-business">
          Create my business
        </Button>
      }
    >
      <Title subtitle="Tell us about your business so customers nearby can find you and send you requests.">Set up your business</Title>

      <Card tone="sand" style={{ gap: 12 }}>
        <Text size="lg" weight="bold">
          What happens next
        </Text>
        {steps.map((step, i) => (
          <View key={step} style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ width: 32, height: 32, borderRadius: radii.input, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" }}
            >
              <Text weight="bold" color="brand700">
                {i + 1}
              </Text>
            </View>
            <Text style={{ flex: 1, paddingTop: 3 }}>{step}</Text>
          </View>
        ))}
      </Card>

      {account.role === "admin" ? (
        <Notice>You're logged in as a LekkerFix admin. You only need this form if you also run a business yourself.</Notice>
      ) : null}

      <Card panel>
        <BusinessFields
          values={values}
          onChange={(next) => {
            setErrors((e) => dropChangedErrors(e, values, next));
            setValues(next);
          }}
          errors={errors}
          services={catalog.services}
          focus={focus}
        />
      </Card>

      <View ref={focus.at("message")} style={{ gap: 8 }}>
        {error ? <Notice tone="error">{error}</Notice> : null}
        {onCancel ? (
          <Button variant="ghost" onPress={onCancel} testID="cancel-setup">
            Cancel, I don't run a business
          </Button>
        ) : null}
      </View>

      <View style={{ gap: 2 }}>
        <Text color="inkSoft">Logged in as {account.email}.</Text>
        <TextLink onPress={() => router.push(businessHref.account)} testID="setup-account">
          Account and Log out
        </TextLink>
      </View>
    </Screen>
  );
}
