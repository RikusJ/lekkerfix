// A business's details as a form: used to sign up, to set up a business for
// an account that has none, and to edit the profile. Mirrors the website's
// business-form.tsx and signup-form.tsx, with the server's checks
// (src/lib/server/business-form.ts) run first on the phone so mistakes show
// straight away. Field names match BusinessInput, so the API's field
// errors land on the right fields.
import type { ReactNode } from "react";
import { View } from "react-native";
import type { BusinessInput } from "@shared/api/contract";
import { radiusOptions } from "@shared/data";
import { locationFromText } from "@shared/places";
import type { Account, LocationValue, OwnBusiness, Service } from "@shared/types";
import { LocationField, Select, ServiceIcon, TextField, type SelectOption } from "@/components/ui";
import { colors } from "@/lib/theme";
import { FormSection, ToggleRow, type FormFocus } from "./form-bits";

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
  address: string;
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
    address: "",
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
    address: business.address ?? "",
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
    address: values.address.trim(),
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
  if (input.phone.replace(/\D/g, "").length < 9) errors.phone = "Add a mobile number we can reach you on, like 082 123 4567.";
  if (input.email && !EMAIL.test(input.email ?? "")) errors.email = "That email address doesn't look right. Check it, or leave it empty.";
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

// True when the form differs from what's saved.
export function businessChanged(a: BusinessValues, b: BusinessValues) {
  return (Object.keys(a) as (keyof BusinessValues)[]).some((key) =>
    key === "base"
      ? a.base.label.trim() !== b.base.label.trim()
      : typeof a[key] === "string"
        ? (a[key] as string).trim() !== (b[key] as string).trim()
        : a[key] !== b[key],
  );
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
  // Lets the form move to the first field with a problem (useFormFocus).
  focus?: FormFocus;
};

// The fields in the order they appear, for moving to the first problem.
export const businessFieldOrder = [
  "name",
  "contactName",
  "service",
  "baseLabel",
  "baseLat",
  "address",
  "radiusKm",
  "emergency",
  "phone",
  "email",
  "bio",
  "yearsExperience",
  "languages",
  "licence",
  "insuredFor",
];

// A field the form can scroll to, by its key in the errors.
function Spot({ focus, name, children }: { focus?: FormFocus; name: string; children: ReactNode }) {
  return <View ref={focus?.at(name)}>{children}</View>;
}

function useSetter({ values, onChange }: Pick<FieldsProps, "values" | "onChange">) {
  return <K extends keyof BusinessValues>(key: K) =>
    (value: BusinessValues[K]) =>
      onChange({ ...values, [key]: value });
}

// "Your business": name, your name, main service and, optionally, the
// description.
export function AboutFields({ withBio = true, ...props }: FieldsProps & { withBio?: boolean }) {
  const { values, errors, services, focus } = props;
  const set = useSetter(props);
  return (
    <>
      <Spot focus={focus} name="name">
        <TextField
          ref={focus?.input("name")}
          label="Business name"
          hint="Or your own name if you work for yourself."
          placeholder="For example: Mokoena Plumbing"
          value={values.name}
          onChangeText={set("name")}
          error={errors.name}
          autoComplete="organization"
          autoCapitalize="words"
          maxLength={80}
          testID="business-name"
        />
      </Spot>
      <Spot focus={focus} name="contactName">
        <TextField
          ref={focus?.input("contactName")}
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
      </Spot>
      <Spot focus={focus} name="service">
        <Select
          label="Main service"
          hint="You can offer more services under My services."
          title="Your main service"
          value={values.service || null}
          options={serviceOptions(services)}
          onChange={set("service")}
          error={errors.service}
          placeholder={services.length ? "Choose your main service" : "Loading services…"}
          disabled={!services.length}
          searchable
          searchPlaceholder="Search services"
          testID="main-service"
        />
      </Spot>
      {withBio ? <BioField {...props} /> : null}
    </>
  );
}

export function BioField(props: FieldsProps) {
  const set = useSetter(props);
  return (
    <Spot focus={props.focus} name="bio">
      <TextField
        ref={props.focus?.input("bio")}
        label="About your business"
        optional
        hint="A few lines for customers: what you do best, how long you've done it and what they can expect."
        value={props.values.bio}
        onChangeText={set("bio")}
        error={props.errors.bio}
        multiline
        maxLength={2000}
        testID="bio"
      />
    </Spot>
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
  const { values, errors, focus } = props;
  const set = useSetter(props);
  return (
    <>
      <Spot focus={focus} name={errors.baseLabel ? "baseLabel" : "baseLat"}>
        <LocationField
          label="Where do you work from?"
          hint="Your suburb or street. Choose it from the list."
          placeholder="For example: Rondebosch"
          value={values.base}
          onChange={set("base")}
          error={errors.baseLabel ?? errors.baseLat}
          testID="base"
        />
      </Spot>
      <Spot focus={focus} name="address">
        <TextField
          ref={focus?.input("address")}
          label="Business address"
          optional
          hint="Only if customers can come to you, like a shop or workshop. It shows on your page with directions. Leave it empty if you work from home."
          placeholder="For example: 12 Main Road, Claremont"
          value={values.address}
          onChangeText={set("address")}
          error={errors.address}
          maxLength={200}
          autoComplete="street-address"
          testID="address"
        />
      </Spot>
      <Spot focus={focus} name="radiusKm">
        <Select
          label="How far will you travel?"
          hint="You get requests inside this distance."
          value={String(values.radiusKm)}
          options={radiusChoices(values.radiusKm)}
          onChange={(v) => set("radiusKm")(Number(v))}
          error={errors.radiusKm}
          testID="radius"
        />
      </Spot>
      {withEmergency ? <EmergencyField {...props} /> : null}
    </>
  );
}

// "How we reach you": mobile number and, when it isn't the login email,
// the email for customers.
export function ContactFields({ withEmail = true, ...props }: FieldsProps & { withEmail?: boolean }) {
  const { values, errors, focus } = props;
  const set = useSetter(props);
  return (
    <>
      <Spot focus={focus} name="phone">
        <TextField
          ref={focus?.input("phone")}
          label="Mobile number"
          hint="Only shown to customers who send you a request."
          placeholder="For example: 082 123 4567"
          value={values.phone}
          onChangeText={set("phone")}
          error={errors.phone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={30}
          testID="phone"
        />
      </Spot>
      {withEmail ? (
        <Spot focus={focus} name="email">
          <TextField
            ref={focus?.input("email")}
            label="Email for customers"
            optional
            hint="Only shown to customers who send you a request."
            placeholder="For example: hello@mybusiness.co.za"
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
        </Spot>
      ) : null}
    </>
  );
}

// "Experience and checks": all optional.
export function ExperienceFields(props: FieldsProps) {
  const { values, errors, focus } = props;
  const set = useSetter(props);
  return (
    <>
      <Spot focus={focus} name="yearsExperience">
        <TextField
          ref={focus?.input("yearsExperience")}
          label="Years of experience"
          optional
          placeholder="For example: 12"
          value={values.yearsExperience}
          onChangeText={(v) => set("yearsExperience")(v.replace(/[^\d]/g, ""))}
          error={errors.yearsExperience}
          keyboardType="number-pad"
          maxLength={2}
          testID="years"
        />
      </Spot>
      <Spot focus={focus} name="languages">
        <TextField
          ref={focus?.input("languages")}
          label="Languages you speak"
          optional
          hint="Separate them with commas."
          placeholder="For example: English, Afrikaans"
          value={values.languages}
          onChangeText={set("languages")}
          error={errors.languages}
          maxLength={500}
          testID="languages"
        />
      </Spot>
      <Spot focus={focus} name="licence">
        <TextField
          ref={focus?.input("licence")}
          label="Licence or registration"
          optional
          hint="If your trade has one."
          placeholder="For example: PIRB registered plumber"
          value={values.licence}
          onChangeText={set("licence")}
          error={errors.licence}
          maxLength={120}
          testID="licence"
        />
      </Spot>
      <Spot focus={focus} name="insuredFor">
        <TextField
          ref={focus?.input("insuredFor")}
          label="Insurance"
          optional
          hint="If you have it."
          placeholder="For example: R2 million public liability"
          value={values.insuredFor}
          onChangeText={set("insuredFor")}
          error={errors.insuredFor}
          maxLength={120}
          testID="insurance"
        />
      </Spot>
    </>
  );
}

// Every detail, in the website's sections: to set up a business and to
// edit the profile.
export function BusinessFields(props: FieldsProps) {
  return (
    <View style={{ gap: 40 }}>
      <FormSection title="Your business" intro="What customers see first on your page.">
        <AboutFields {...props} />
      </FormSection>
      <FormSection title="Where you work" intro="We send you requests from customers in this area.">
        <AreaFields {...props} />
      </FormSection>
      <FormSection title="How we reach you">
        <ContactFields {...props} />
      </FormSection>
      <FormSection
        title="Experience and checks"
        intro="All optional. Customers trust businesses that tell them more. We confirm licences and insurance before showing a badge."
      >
        <ExperienceFields {...props} />
      </FormSection>
    </View>
  );
}
