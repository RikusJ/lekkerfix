// Adds a service to the business's price list, or edits one: the website's
// src/app/business/services/listing-form.tsx, with the server's checks
// (readListingFields) run on the phone first. It is the whole screen, with
// Save pinned at the bottom; `top` and `bottom` go above and below the
// fields.
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import type { ListingInput } from "@shared/api/contract";
import { isPriceType, priceTypeOptions } from "@shared/prices";
import type { OwnListing, PriceType, Service } from "@shared/types";
import { Button, Chip, Notice, Screen, Select, TextField } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { serviceOptions, type Errors } from "./business-fields";
import { defaultPriceType, durationSuggestions, type ListingExample } from "./examples";
import { HintChips, MoneyField, ToggleRow, problemsText, useFormFocus, useLeaveGuard } from "./form-bits";

const priceLabels: Record<Exclude<PriceType, "quote">, string> = {
  fixed: "Price",
  from: "Starting price",
  hourly: "Price per hour",
};

// The fields in the order they appear, for moving to the first problem.
const fieldOrder = ["service", "name", "description", "priceType", "price", "duration"];

export type ListingValues = {
  service: string;
  name: string;
  description: string;
  priceType: PriceType;
  price: string;
  duration: string;
  active: boolean;
};

export function listingValues(listing: OwnListing): ListingValues {
  return {
    service: listing.service,
    name: listing.name,
    description: listing.description,
    priceType: isPriceType(listing.priceType) ? listing.priceType : "fixed",
    price: listing.price === null ? "" : String(listing.price),
    duration: listing.duration,
    active: listing.active,
  };
}

// A new service starts on the business's main service, or on one of the
// ideas from the empty list.
export function newListingValues(main: Service | undefined, example?: ListingExample): ListingValues {
  return {
    service: main?.slug ?? "",
    name: example?.name ?? "",
    description: "",
    priceType: example?.priceType ?? defaultPriceType(main),
    price: "",
    duration: example?.duration ?? "",
    active: true,
  };
}

function checkListing(values: ListingValues, services: Service[]): { input: ListingInput; errors: Errors } {
  const errors: Errors = {};
  const name = values.name.trim();
  const price = values.priceType === "quote" || !values.price ? null : Number(values.price);
  if (!values.service || (services.length && !services.some((s) => s.slug === values.service))) {
    errors.service = "Choose the kind of service this is.";
  }
  if (name.length < 2) errors.name = "Give this service a short name, like the way a customer would ask for it.";
  if (values.priceType !== "quote" && (price === null || price < 1)) errors.price = "Add a price in Rand, like 450, or choose Quote only.";
  return {
    input: {
      service: values.service,
      name,
      description: values.description.trim(),
      priceType: values.priceType,
      price,
      duration: values.duration.trim(),
      active: values.active,
    },
    errors,
  };
}

function changed(a: ListingValues, b: ListingValues) {
  return (Object.keys(a) as (keyof ListingValues)[]).some((key) =>
    typeof a[key] === "string" ? (a[key] as string).trim() !== (b[key] as string).trim() : a[key] !== b[key],
  );
}

export function ListingForm({
  id,
  initial,
  services,
  namePlaceholder,
  onSaved,
  onCancel,
  top,
  bottom,
  testID,
}: {
  id?: string; // editing this listing; adding a new one without
  initial: ListingValues;
  services: Service[];
  namePlaceholder: string;
  onSaved: (listing: OwnListing) => void;
  onCancel: () => void;
  top?: ReactNode;
  // Gets the function to call before leaving on purpose (such as after
  // deleting), so leaving doesn't ask about unsaved changes.
  bottom?: (leave: () => void) => ReactNode;
  testID?: string;
}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const focus = useFormFocus();
  const leave = useLeaveGuard(changed(values, initial) && !saving);
  const set = <K extends keyof ListingValues>(key: K) => (value: ListingValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    // A field's error goes once it changes.
    setErrors(({ [key]: _, ...rest }) => rest);
  };

  async function save() {
    const { input, errors: found } = checkListing(values, services);
    setErrors(found);
    if (focus.first(found, fieldOrder)) {
      setError(problemsText(found));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { listing } = id ? await api.updateListing(id, input) : await api.createListing(input);
      leave();
      onSaved(listing);
    } catch (e) {
      const fields = fieldErrors(e);
      setError(errorMessage(e));
      setErrors(fields);
      if (!focus.first(fields, fieldOrder)) focus.show("message");
      setSaving(false);
    }
  }

  return (
    <Screen
      gap={24}
      scrollRef={focus.scrollRef}
      testID={testID}
      footer={
        <Button size="lg" onPress={save} loading={saving} loadingText="Saving…" fullWidth testID="save-listing">
          {id ? "Save changes" : "Add service"}
        </Button>
      }
    >
      {top}

      <View ref={focus.at("service")}>
        <Select
          label="Kind of service"
          title="Kind of service"
          value={values.service || null}
          options={serviceOptions(services)}
          onChange={set("service")}
          error={errors.service}
          placeholder={services.length ? "Choose the kind of service" : "Loading services…"}
          disabled={!services.length}
          searchable
          searchPlaceholder="Search services"
          testID="listing-service"
        />
      </View>

      <View ref={focus.at("name")}>
        <TextField
          ref={focus.input("name")}
          label="Name"
          hint="Short and clear, the way a customer would say it."
          placeholder={`For example: ${namePlaceholder}`}
          value={values.name}
          onChangeText={set("name")}
          error={errors.name}
          maxLength={80}
          autoCapitalize="sentences"
          testID="listing-name"
        />
      </View>

      <View ref={focus.at("description")}>
        <TextField
          ref={focus.input("description")}
          label="Description"
          optional
          hint="What's included, what isn't, and anything the customer should have ready."
          value={values.description}
          onChangeText={set("description")}
          error={errors.description}
          multiline
          maxLength={600}
          testID="listing-description"
        />
      </View>

      <View ref={focus.at("priceType")}>
        <HintChips
          label="How do you charge for it?"
          options={priceTypeOptions}
          value={values.priceType}
          onChange={set("priceType")}
          error={errors.priceType}
        />
      </View>

      {values.priceType !== "quote" ? (
        <View ref={focus.at("price")}>
          <MoneyField
            inputRef={focus.input("price")}
            label={priceLabels[values.priceType]}
            value={values.price}
            onChange={set("price")}
            error={errors.price}
            testID="listing-price"
          />
        </View>
      ) : null}

      <View ref={focus.at("duration")} style={{ gap: 12 }}>
        <TextField
          ref={focus.input("duration")}
          label="How long it takes"
          optional
          hint="Tap a suggestion or type your own."
          placeholder="For example: About 1 hour"
          value={values.duration}
          onChangeText={set("duration")}
          error={errors.duration}
          maxLength={60}
          testID="listing-duration"
        />
        <View accessibilityRole="radiogroup" accessibilityLabel="Suggestions for how long it takes" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {durationSuggestions.map((d) => (
            <Chip key={d} selected={values.duration === d} onPress={() => set("duration")(values.duration === d ? "" : d)}>
              {d}
            </Chip>
          ))}
        </View>
      </View>

      <ToggleRow
        title="Show it on my page"
        detail="Turn it off to hide it for now without deleting it."
        value={values.active}
        onChange={set("active")}
        testID="listing-active"
      />

      <View ref={focus.at("message")} style={{ gap: 8 }}>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button variant="ghost" onPress={onCancel} testID="cancel-listing">
          Cancel and go back
        </Button>
      </View>

      {bottom?.(leave)}
    </Screen>
  );
}
