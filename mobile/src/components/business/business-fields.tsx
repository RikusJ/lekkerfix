// A business's details as a form: used to sign up, to set up a business for
// an account that has none, and to edit the profile. Mirrors the website's
// business-form.tsx and signup-form.tsx, with the server's checks
// (src/lib/server/business-form.ts) run first on the phone so mistakes show
// straight away. Field names match BusinessInput, so the API's field
// errors land on the right fields.
import { View } from "react-native";
import type { BusinessInput } from "@shared/api/contract";
import { radiusOptions } from "@shared/data";
import { locationFromText } from "@shared/places";
import type { Account, LocationValue, OwnBusiness, Service } from "@shared/types";
import { LocationField, Select, ServiceIcon, TextField, type SelectOption } from "@/components/ui";
import { colors } from "@/lib/theme";
import { FormSection, ToggleRow } from "./form-bits";

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 8;

export type BusinessValues = {
  name: string;
  contactName: string;
  phone: string;
  email: string;
  service: string;
  bio: string;
  base: LocationValue;
  radiusKm: number;
  yearsExperience: string;
  languages: string;
  licence: string;
  insuredFor: string;
  emergency: boolean;
};

export type Errors = Record<string, string>;

export function emptyBusinessValues(account?: Pick<Account, "name" | "email">): BusinessValues {
  return {
    name: "",
    contactName: account?.name ?? "",
    phone: "",
    email: account?.email ?? "",
    service: "",
    bio: "",
    base: { label: "" },
    radiusKm: 20,
    yearsExperience: "",
    languages: "",
    licence: "",
    insuredFor: "",
    emergency: false,
  };
}

export function businessValues(business: OwnBusiness): BusinessValues {
  return {
    name: business.name,
    contactName: business.contactName,
    phone: business.phone,
    email: business.email,
    service: business.service,
    bio: business.bio,
    base: {
      label: business.base,
      lat: business.lat ?? undefined,
      lng: business.lng ?? undefined,
    },
    radiusKm: business.radiusKm,
    yearsExperience: business.yearsExperience === null ? "" : String(business.yearsExperience),
    languages: business.languages.join(", "),
    licence: business.licence,
    insuredFor: business.insuredFor,
    emergency: business.emergency,
  };
}

// The suburb typed but not picked from the list, placed if we know it
// (the server does the same).
function placed(base: LocationValue): LocationValue {
  const label = base.label.trim();
  if (!label || (base.lat !== undefined && base.lng !== undefined)) return { ...base, label };
  const place = locationFromText(label);
  return place ? { label, lat: place.lat, lng: place.lng } : { label };
}

export function toBusinessInput(values: BusinessValues): BusinessInput {
  const base = placed(values.base);
  const years = values.yearsExperience.trim();
  return {
    name: values.name.trim(),
    contactName: values.contactName.trim(),
    phone: values.phone.trim(),
    email: values.email.trim().toLowerCase(),
    service: values.service,
    bio: values.bio.trim(),
    baseLabel: base.label,
    baseLat: base.lat ?? null,
    baseLng: base.lng ?? null,
    radiusKm: values.radiusKm,
    yearsExperience: years ? Math.min(80, Math.max(0, Math.round(Number(years)))) : null,
    languages: values.languages
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    licence: values.licence.trim(),
    insuredFor: values.insuredFor.trim(),
    emergency: values.emergency,
  };
}

// The website's checks, with its words.
export function checkBusiness(values: BusinessValues, services: Service[]): Errors {
  const input = toBusinessInput(values);
  const errors: Errors = {};
  if (input.name.length < 2) errors.name = "Add your business name.";
  if (input.contactName.length < 2) errors.contactName = "Add your name.";
  if (input.phone.replace(/\D/g, "").length < 9) errors.phone = "Add a mobile number we can reach you on.";
  if (input.email && !EMAIL.test(input.email ?? "")) errors.email = "That email address doesn't look right.";
  // Before the catalog has loaded, the server checks the service.
  if (!input.service || (services.length && !services.some((s) => s.slug === input.service))) {
    errors.service = "Choose the main service you offer.";
  }
  if (!input.baseLabel) errors.baseLabel = "Tell us where you work from.";
  else if (input.baseLat === null || input.baseLng === null) {
    errors.baseLabel = "Choose your suburb or street from the suggestions, so we can match you with jobs nearby.";
  }
  if (values.yearsExperience.trim() && !/^\d+$/.test(values.yearsExperience.trim())) {
    errors.yearsExperience = "Use a whole number of years.";
  }
  return errors;
}

// A field's error goes once its value changes.
export function dropChangedErrors(errors: Errors, prev: BusinessValues, next: BusinessValues): Errors {
  const out = { ...errors };
  for (const key of Object.keys(next) as (keyof BusinessValues)[]) {
    if (prev[key] !== next[key]) delete out[key === "base" ? "baseLabel" : key];
  }
  return out;
}

// The services to pick from, with their icons.
export function serviceOptions(services: Service[]): SelectOption[] {
  return services.map((s) => ({
    value: s.slug,
    label: s.name,
    detail: s.blurb || undefined,
    icon: <ServiceIcon icon={s.icon} size={20} color={colors.brand600} />,
    keywords: [s.pro, ...s.keywords],
  }));
}

export function radiusChoices(current: number): SelectOption[] {
  const list = radiusOptions.includes(current) ? radiusOptions : [...radiusOptions, current].sort((a, b) => a - b);
  return list.map((km) => ({ value: String(km), label: `Up to ${km} km` }));
}

export type FieldsProps = {
  values: BusinessValues;
  onChange: (next: BusinessValues) => void;
  errors: Errors;
  services: Service[];
};

function useSetter({ values, onChange }: Pick<FieldsProps, "values" | "onChange">) {
  return <K extends keyof BusinessValues>(key: K) =>
    (value: BusinessValues[K]) =>
      onChange({ ...values, [key]: value });
}

// "Your business": name, your name, main service and, optionally, the
// description.
export function AboutFields({ withBio = true, ...props }: FieldsProps & { withBio?: boolean }) {
  const { values, errors, services } = props;
  const set = useSetter(props);
  return (
    <>
      <TextField
        label="Business name"
        hint="Or your own name if you work for yourself."
        value={values.name}
        onChangeText={set("name")}
        error={errors.name}
        autoComplete="organization"
        autoCapitalize="words"
        maxLength={80}
        testID="business-name"
      />
      <TextField
        label="Your name"
        value={values.contactName}
        onChangeText={set("contactName")}
        error={errors.contactName}
        autoComplete="name"
        textContentType="name"
        autoCapitalize="words"
        maxLength={80}
        testID="contact-name"
      />
      <Select
        label="Main service"
        hint="You can offer more services under My services."
        title="Your main service"
        value={values.service || null}
        options={serviceOptions(services)}
        onChange={set("service")}
        error={errors.service}
        placeholder={services.length ? "Choose…" : "Loading services…"}
        disabled={!services.length}
        searchable
        searchPlaceholder="Search services"
        testID="main-service"
      />
      {withBio ? <BioField {...props} /> : null}
    </>
  );
}

export function BioField(props: FieldsProps) {
  const set = useSetter(props);
  return (
    <TextField
      label="About your business"
      hint="A few lines for customers: what you do best, how long you've done it and what they can expect."
      value={props.values.bio}
      onChangeText={set("bio")}
      error={props.errors.bio}
      multiline
      maxLength={2000}
      testID="bio"
    />
  );
}

export function EmergencyField({ tone, ...props }: FieldsProps & { tone?: "canvas" | "white" }) {
  const set = useSetter(props);
  return (
    <ToggleRow
      title="I take emergency call-outs"
      detail="For urgent jobs like a burst pipe or no power."
      value={props.values.emergency}
      onChange={set("emergency")}
      tone={tone}
      testID="emergency"
    />
  );
}

// "Where you work": the base, how far they travel and, optionally,
// emergency call-outs.
export function AreaFields({ withEmergency = true, ...props }: FieldsProps & { withEmergency?: boolean }) {
  const { values, errors } = props;
  const set = useSetter(props);
  return (
    <>
      <LocationField
        label="Where do you work from?"
        placeholder="Your suburb or street address"
        value={values.base}
        onChange={set("base")}
        error={errors.baseLabel ?? errors.baseLat}
        testID="base"
      />
      <Select
        label="How far will you travel?"
        hint="You get requests inside this distance."
        value={String(values.radiusKm)}
        options={radiusChoices(values.radiusKm)}
        onChange={(v) => set("radiusKm")(Number(v))}
        error={errors.radiusKm}
        testID="radius"
      />
      {withEmergency ? <EmergencyField {...props} /> : null}
    </>
  );
}

// "How we reach you": mobile number and, when it isn't the login email,
// the email for customers.
export function ContactFields({ withEmail = true, ...props }: FieldsProps & { withEmail?: boolean }) {
  const { values, errors } = props;
  const set = useSetter(props);
  return (
    <>
      <TextField
        label="Mobile number"
        hint="Only shown to customers who book you."
        value={values.phone}
        onChangeText={set("phone")}
        error={errors.phone}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={30}
        testID="phone"
      />
      {withEmail ? (
        <TextField
          label="Email for customers"
          hint="Optional. Only shown to customers who book you."
          value={values.email}
          onChangeText={set("email")}
          error={errors.email}
          keyboardType="email-address"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={200}
          testID="public-email"
        />
      ) : null}
    </>
  );
}

// "Experience and checks": all optional.
export function ExperienceFields(props: FieldsProps) {
  const { values, errors } = props;
  const set = useSetter(props);
  return (
    <>
      <TextField
        label="Years of experience"
        value={values.yearsExperience}
        onChangeText={(v) => set("yearsExperience")(v.replace(/[^\d]/g, ""))}
        error={errors.yearsExperience}
        keyboardType="number-pad"
        maxLength={2}
        testID="years"
      />
      <TextField
        label="Languages you speak"
        hint="Separate them with commas."
        placeholder="English, Afrikaans, isiXhosa"
        value={values.languages}
        onChangeText={set("languages")}
        error={errors.languages}
        maxLength={500}
        testID="languages"
      />
      <TextField
        label="Licence or registration"
        hint="If your trade has one."
        placeholder="For example: PIRB registered plumber"
        value={values.licence}
        onChangeText={set("licence")}
        error={errors.licence}
        maxLength={120}
        testID="licence"
      />
      <TextField
        label="Insurance"
        hint="If you have it."
        placeholder="For example: R2 million public liability"
        value={values.insuredFor}
        onChangeText={set("insuredFor")}
        error={errors.insuredFor}
        maxLength={120}
        testID="insurance"
      />
    </>
  );
}

// Every detail, in the website's sections: to set up a business and to
// edit the profile.
export function BusinessFields(props: FieldsProps) {
  return (
    <View style={{ gap: 32 }}>
      <FormSection title="Your business">
        <AboutFields {...props} />
      </FormSection>
      <FormSection title="Where you work">
        <AreaFields {...props} />
      </FormSection>
      <FormSection title="How we reach you">
        <ContactFields {...props} />
      </FormSection>
      <FormSection
        title="Experience and checks"
        intro="Customers trust businesses that tell them more. We confirm licences and insurance before showing a badge."
      >
        <ExperienceFields {...props} />
      </FormSection>
    </View>
  );
}
