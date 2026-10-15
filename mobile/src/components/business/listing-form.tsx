// Adds a service to the business's price list, or edits one: the website's
// src/app/business/services/listing-form.tsx, with the server's checks
// (readListingFields) run on the phone first.
import { useState } from "react";
import { ScrollView, View } from "react-native";
import type { ListingInput } from "@shared/api/contract";
import { isPriceType, priceTypeOptions } from "@shared/prices";
import type { OwnListing, PriceType, Service } from "@shared/types";
import { Button, Chip, Notice, Select, TextField } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/api";
import { serviceOptions, type Errors } from "./business-fields";
import { defaultPriceType, durationSuggestions, type ListingExample } from "./examples";
import { HintChips, MoneyField, ToggleRow } from "./form-bits";

const priceLabels: Record<Exclude<PriceType, "quote">, string> = {
  fixed: "Price",
  from: "Starting price",
  hourly: "Price per hour",
};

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
  if (name.length < 2) errors.name = "Give this service a short name.";
  if (values.priceType !== "quote" && (price === null || price < 1)) errors.price = "Add a price in Rand, or choose Quote only.";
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

export function ListingForm({
  id,
  initial,
  services,
  namePlaceholder,
  onSaved,
  onCancel,
}: {
  id?: string; // editing this listing; adding a new one without
  initial: ListingValues;
  services: Service[];
  namePlaceholder: string;
  onSaved: (listing: OwnListing) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof ListingValues>(key: K) => (value: ListingValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    // A field's error goes once it changes.
    setErrors(({ [key]: _, ...rest }) => rest);
  };

  async function save() {
    const { input, errors: found } = checkListing(values, services);
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Please check the highlighted fields.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { listing } = id ? await api.updateListing(id, input) : await api.createListing(input);
      onSaved(listing);
    } catch (e) {
      setError(errorMessage(e));
      setErrors(fieldErrors(e));
      setSaving(false);
    }
  }

  return (
    <View style={{ gap: 24 }}>
      <Select
        label="Kind of service"
        title="Kind of service"
        value={values.service || null}
        options={serviceOptions(services)}
        onChange={set("service")}
        error={errors.service}
        placeholder={services.length ? "Choose…" : "Loading services…"}
        disabled={!services.length}
        searchable
        searchPlaceholder="Search services"
        testID="listing-service"
      />

      <TextField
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

      <TextField
        label="Description"
        hint="Optional. What's included, what isn't, and anything the customer should have ready."
        value={values.description}
        onChangeText={set("description")}
        error={errors.description}
        multiline
        maxLength={600}
        testID="listing-description"
      />

      <HintChips
        label="How do you charge for it?"
        options={priceTypeOptions}
        value={values.priceType}
        onChange={set("priceType")}
        error={errors.priceType}
      />

      {values.priceType !== "quote" ? (
        <MoneyField
          label={priceLabels[values.priceType]}
          value={values.price}
          onChange={set("price")}
          error={errors.price}
          placeholder="450"
          testID="listing-price"
        />
      ) : null}

      <View style={{ gap: 8 }}>
        <TextField
          label="How long it takes"
          hint="Optional. Pick a suggestion or type your own."
          placeholder="About 1 hour"
          value={values.duration}
          onChangeText={set("duration")}
          error={errors.duration}
          maxLength={60}
          testID="listing-duration"
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ marginHorizontal: -16 }}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {durationSuggestions.map((d) => (
            <Chip key={d} selected={values.duration === d} onPress={() => set("duration")(d)}>
              {d}
            </Chip>
          ))}
        </ScrollView>
      </View>

      <ToggleRow
        title="Show it on my page"
        detail="Turn it off to hide it for now without deleting it."
        value={values.active}
        onChange={set("active")}
        testID="listing-active"
      />

      <View style={{ gap: 12 }}>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button variant="brand" onPress={save} loading={saving} loadingText="Saving…" fullWidth testID="save-listing">
          {id ? "Save changes" : "Add service"}
        </Button>
        <Button variant="ghost" onPress={onCancel} fullWidth>
          Cancel
        </Button>
      </View>
    </View>
  );
}
