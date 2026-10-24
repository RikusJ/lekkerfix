// The account screen for every kind of account: who is logged in with Log
// out, My details (customers only: name, mobile, area and street address,
// like the website's /account), changing the password (on the website,
// which emails a link), the privacy policy and deleting the account, which
// Google Play requires apps with accounts to offer. The delete copy
// mirrors the website's /account/delete for each kind. Rendered by
// app/business/account.tsx, and for customers by the Account tab.
import { useRef, useState } from "react";
import { Linking, View, type TextInput } from "react-native";
import { CircleUserRound, ExternalLink, LogOut, Mail, Save, Trash2 } from "lucide-react-native";
import { site } from "@shared/config";
import type { Account, LocationValue } from "@shared/types";
import { signOutOnPurpose } from "@/components/business/flash";
import { showBusinessTab } from "@/components/business/navigation";
import { openPrivacyPolicy } from "@/components/privacy-link";
import { Button, Card, Field, Heading, LocationField, Notice, Screen, Text, TextField } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { isCustomer, useAuth } from "@/lib/auth";
import { useCatalogState } from "@/lib/catalog";
import { colors, radii } from "@/lib/theme";

const removedFor = {
  customer: ["your login, so you can no longer log in with this email", "your saved name, mobile number and address"],
  business: [
    "your login, so you can no longer log in with this email",
    "your business profile and its page on LekkerFix",
    "your services and prices",
    "the quotes you've sent, including ones customers accepted",
  ],
};

export function AccountSettings({ account }: { account: Account }) {
  const customer = isCustomer(account);
  return (
    <Screen gap={24} testID="account">
      <LoggedInAs account={account} />
      {customer ? <MyDetails account={account} /> : null}
      <Card panel style={{ gap: 10 }}>
        <Heading size="xl">Change password</Heading>
        <Text color="inkSoft">
          We'll open the LekkerFix website, where you ask for a link by email. The link opens the website to choose a new password. Then
          log in here with it.
        </Text>
        <ChangePassword />
      </Card>
      <Card panel style={{ gap: 10 }}>
        <Heading size="xl">Privacy</Heading>
        <Text color="inkSoft">
          {customer
            ? "What LekkerFix keeps about you, who sees it, and how to have it deleted."
            : "What LekkerFix keeps about you and your customers, who sees it, and how to have it deleted."}
        </Text>
        <Button variant="secondary" icon={ExternalLink} iconPosition="end" onPress={() => void openPrivacyPolicy()} style={{ marginTop: 4 }} testID="privacy-policy">
          Privacy policy
        </Button>
      </Card>
      <DeleteAccount account={account} />
    </Screen>
  );
}

function ChangePassword() {
  const { openPasswordReset } = useAuth();
  return (
    <Button
      variant="secondary"
      icon={ExternalLink}
      iconPosition="end"
      onPress={() => void openPasswordReset()}
      style={{ marginTop: 4 }}
      testID="change-password"
    >
      Change password
    </Button>
  );
}

function LoggedInAs({ account }: { account: Account }) {
  const { signOut } = useAuth();
  const { refresh: refreshCatalog } = useCatalogState();
  const [leaving, setLeaving] = useState(false);
  const customer = isCustomer(account);
  const who = account.role === "admin" ? "LekkerFix admin" : customer ? "Customer account" : (account.business?.name ?? "Business account");

  async function logOut() {
    setLeaving(true);
    try {
      await signOutOnPurpose(signOut, { tone: "info", text: "You're logged out." });
      showBusinessTab();
      // Home and Find show the business as customers see it again.
      if (!customer) void refreshCatalog();
    } finally {
      setLeaving(false);
    }
  }

  return (
    <Card panel style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ width: 52, height: 52, borderRadius: radii.full, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" }}
        >
          <CircleUserRound size={28} color={colors.brand700} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text color="inkSoft">Logged in as</Text>
          <Text size="lg" weight="bold" selectable testID="account-email">
            {account.email}
          </Text>
          <Text color="inkSoft">{who}</Text>
        </View>
      </View>
      <Button variant="secondary" icon={LogOut} onPress={logOut} loading={leaving} loadingText="Logging out…" fullWidth testID="account-log-out">
        Log out
      </Button>
    </Card>
  );
}

type DetailErrors = { name?: string; phone?: string };

// A customer's saved details, filled in on their requests (PATCH /me).
function MyDetails({ account }: { account: Account }) {
  const { refreshAccount } = useAuth();
  const saved = account.customer;
  const [name, setName] = useState(account.name);
  const [phone, setPhone] = useState(saved?.phone ?? "");
  const [area, setArea] = useState<LocationValue>(saved?.location ?? { label: "" });
  const [address, setAddress] = useState(saved?.address ?? "");
  const [errors, setErrors] = useState<DetailErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const nameInput = useRef<TextInput>(null);
  const phoneInput = useRef<TextInput>(null);

  // Any change hides "saved" and the message for that field.
  function edited(field?: keyof DetailErrors) {
    setDone(false);
    if (field) setErrors(({ [field]: _, ...rest }) => rest);
  }

  async function save() {
    const found: DetailErrors = {};
    if (name.trim().length < 2) found.name = "Add your name.";
    if (phone.replace(/\D/g, "").length < 9) found.phone = "Add your mobile number, like 082 123 4567.";
    setErrors(found);
    setDone(false);
    if (found.name || found.phone) {
      setError(null);
      (found.name ? nameInput : phoneInput).current?.focus();
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { account: next } = await api.updateMe({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        locationLabel: area.label.trim(),
        locationLat: area.label.trim() ? (area.lat ?? null) : null,
        locationLng: area.label.trim() ? (area.lng ?? null) : null,
      });
      // As saved: the area may have been matched to a suburb.
      setName(next.name);
      setPhone(next.customer?.phone ?? "");
      setArea(next.customer?.location ?? { label: "" });
      setAddress(next.customer?.address ?? "");
      setDone(true);
      void refreshAccount();
    } catch (e) {
      const fields = fieldErrors(e) as DetailErrors;
      setErrors(fields);
      setError(errorMessage(e));
      if (fields.name) nameInput.current?.focus();
      else if (fields.phone) phoneInput.current?.focus();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card panel style={{ gap: 20 }} testID="my-details">
      <View style={{ gap: 4 }}>
        <Heading size="xl">My details</Heading>
        <Text color="inkSoft">We fill these in when you ask for help, so you don't have to type them each time. You can change them on any request.</Text>
      </View>
      <TextField
        ref={nameInput}
        label="Your name"
        value={name}
        onChangeText={(v) => {
          setName(v);
          edited("name");
        }}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
        maxLength={100}
        testID="details-name"
      />
      <TextField
        ref={phoneInput}
        label="Mobile number"
        hint="Only the business you choose will see it."
        value={phone}
        onChangeText={(v) => {
          setPhone(v);
          edited("phone");
        }}
        error={errors.phone}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        placeholder="For example: 082 123 4567"
        maxLength={30}
        testID="details-phone"
      />
      {/* Field draws the label, so "(optional)" looks like the other fields'. */}
      <Field label="Suburb or area" optional hint="Where you usually need help.">
        <LocationField
          label="Suburb or area"
          hideLabel
          value={area}
          onChange={(v) => {
            setArea(v);
            edited();
          }}
          testID="details-area"
        />
      </Field>
      <TextField
        label="Street address"
        optional
        hint="Only the business you book sees it."
        value={address}
        onChangeText={(v) => {
          setAddress(v);
          edited();
        }}
        autoComplete="street-address"
        textContentType="fullStreetAddress"
        placeholder="For example: 12 Main Road"
        maxLength={200}
        testID="details-address"
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      {done ? (
        <Notice tone="success" testID="details-saved">
          Your details are saved.
        </Notice>
      ) : null}
      <Button icon={Save} onPress={save} loading={saving} loadingText="Saving…" fullWidth testID="details-save">
        Save my details
      </Button>
    </Card>
  );
}

function DeleteAccount({ account }: { account: Account }) {
  const { deleteAccount } = useAuth();
  const { refresh: refreshCatalog } = useCatalogState();
  const [typed, setTyped] = useState("");
  const [typeError, setTypeError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const confirmInput = useRef<TextInput>(null);
  const customer = isCustomer(account);
  const removed = customer ? removedFor.customer : removedFor.business;

  async function remove() {
    if (typed.trim() !== "DELETE") {
      setTypeError("Type DELETE in capital letters to confirm.");
      confirmInput.current?.focus();
      return;
    }
    setTypeError(null);
    setError(null);
    setDeleting(true);
    try {
      await signOutOnPurpose(deleteAccount, {
        tone: "success",
        text: customer
          ? "Your account is deleted. Your requests that weren't booked yet are cancelled."
          : "Your account is deleted. Thanks for being part of LekkerFix.",
      });
      showBusinessTab();
      // The business is gone from Home and Find.
      if (!customer) void refreshCatalog();
    } catch (e) {
      // Nothing was deleted, so they're still logged in.
      setError(errorMessage(e));
      setDeleting(false);
    }
  }

  return (
    <Card panel style={{ gap: 14, borderColor: colors.danger }} testID="delete-account">
      <Heading size="xl">Delete my account</Heading>
      <View style={{ gap: 8 }}>
        <Text weight="bold">Deleting your account removes for good:</Text>
        {removed.map((line) => (
          <View key={line} style={{ flexDirection: "row", gap: 10, paddingLeft: 4 }}>
            <Text color="inkSoft" accessibilityElementsHidden importantForAccessibility="no">
              •
            </Text>
            <Text color="inkSoft" style={{ flex: 1 }}>
              {line}
            </Text>
          </View>
        ))}
      </View>
      {customer ? (
        <Notice tone="warning" testID="delete-requests-note">
          Your requests that aren't booked yet are cancelled, so businesses stop quoting on them. Booked and finished requests stay,
          without your account, and still open with their links.
        </Notice>
      ) : null}
      <View style={{ gap: 4 }}>
        <Text color="inkSoft">
          {customer
            ? "To have a request deleted as well, email us with its link."
            : "Customers keep the requests they made. Sent requests without an account? Email us with the request's link and we'll delete it."}
        </Text>
        <Button
          variant="ghost"
          icon={Mail}
          onPress={() => void Linking.openURL(`mailto:${site.supportEmail}`)}
          accessibilityLabel={`Email ${site.supportEmail}`}
          testID="delete-email-us"
        >
          {site.supportEmail}
        </Button>
      </View>
      <Text color="inkSoft">
        For <Text weight="bold">{account.email}</Text>
        {account.business ? (
          <>
            {" "}
            and <Text weight="bold">{account.business.name}</Text>
          </>
        ) : null}
      </Text>
      <TextField
        ref={confirmInput}
        label="Type DELETE to confirm"
        value={typed}
        onChangeText={(v) => {
          setTyped(v);
          setTypeError(null);
        }}
        error={typeError}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        maxLength={20}
        testID="delete-confirm"
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button variant="danger" icon={Trash2} onPress={remove} loading={deleting} loadingText="Deleting…" fullWidth testID="delete-submit">
        Delete my account
      </Button>
    </Card>
  );
}
