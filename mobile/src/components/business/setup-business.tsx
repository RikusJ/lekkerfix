// For an account that has no business yet, for example when saving it
// failed at sign-up: the website's SetupBusiness, with POST /business.
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import type { Account } from "@shared/types";
import { Button, Notice, Screen, Text, Title } from "@/components/ui";
import { ApiError, api, errorMessage, fieldErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCatalog, useCatalogState } from "@/lib/catalog";
import { businessHref } from "@/lib/routes";
import { colors, radii } from "@/lib/theme";
import { BusinessFields, checkBusiness, dropChangedErrors, emptyBusinessValues, toBusinessInput, type Errors } from "./business-fields";
import { setFlash } from "./flash";
import { CanvasNotice, TextLink } from "./form-bits";

export function SetupBusiness({ account, onCancel }: { account: Account; onCancel?: () => void }) {
  const { refreshAccount } = useAuth();
  const catalog = useCatalog();
  const { refresh: refreshCatalog } = useCatalogState();
  const [values, setValues] = useState(() => emptyBusinessValues(account));
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    const found = checkBusiness(values, catalog.services);
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Please check the highlighted fields.");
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
      setError(errorMessage(e));
      setErrors(fieldErrors(e));
      // This account already has a business: loading it shows the dashboard.
      if (e instanceof ApiError && e.status === 409) void refreshAccount();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen background="canvas" gap={24} testID="setup-business">
      <Title subtitle="Tell us the basics. We check every business before it appears on LekkerFix, and you can add your services while you wait.">
        Set up your business
      </Title>
      {account.role === "admin" ? (
        <CanvasNotice>You're logged in as a LekkerFix admin. You only need this form if you also run a business yourself.</CanvasNotice>
      ) : null}
      <View style={{ backgroundColor: colors.white, borderRadius: radii["3xl"], padding: 20, gap: 32 }}>
        <BusinessFields
          values={values}
          onChange={(next) => {
            setErrors((e) => dropChangedErrors(e, values, next));
            setValues(next);
          }}
          errors={errors}
          services={catalog.services}
        />
        <View style={{ gap: 12 }}>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button variant="brand" onPress={save} loading={saving} loadingText="Saving…" fullWidth testID="create-business">
            Create my business
          </Button>
          {onCancel ? (
            <Button variant="ghost" onPress={onCancel} fullWidth>
              Cancel
            </Button>
          ) : null}
        </View>
      </View>
      <View style={{ gap: 4 }}>
        <Text size="sm" color="inkSoft">
          Logged in as {account.email}.
        </Text>
        <TextLink onPress={() => router.push(businessHref.account)}>Account and log out</TextLink>
      </View>
    </Screen>
  );
}
