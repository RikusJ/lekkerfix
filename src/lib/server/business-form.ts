import "server-only";
import { getService } from "@/lib/data";
import { locationFromText } from "@/lib/places";
import type { Catalog } from "@/lib/types";
import type { BusinessFields } from "./businesses";
import { EMAIL, checked, int, list, num, text, type Fields } from "./form";

// Reads and checks a business's details from the sign-up or profile form,
// or the app's BusinessInput. Field names match <BusinessFields> in the
// forms and the properties of BusinessInput (src/lib/api/contract.ts).
export function readBusinessFields(form: Fields, catalog: Catalog) {
  const errors: Record<string, string> = {};
  const name = text(form, "name", 80);
  const contactName = text(form, "contactName", 80);
  const phone = text(form, "phone", 30);
  const email = text(form, "email", 200).toLowerCase();
  const category = text(form, "service", 60);
  const baseLabel = text(form, "baseLabel", 200);
  let lat = num(form, "baseLat", 90);
  let lng = num(form, "baseLng", 180);

  // Typed but not picked from the list: place it if we know the suburb.
  if (baseLabel && (lat === null || lng === null)) {
    const place = locationFromText(baseLabel);
    lat = place?.lat ?? null;
    lng = place?.lng ?? null;
  }

  if (name.length < 2) errors.name = "Add your business name.";
  if (contactName.length < 2) errors.contactName = "Add your name.";
  if (phone.replace(/\D/g, "").length < 9) errors.phone = "Add a mobile number we can reach you on.";
  if (email && !EMAIL.test(email)) errors.email = "That email address doesn't look right.";
  if (!getService(catalog, category)) errors.service = "Choose the main service you offer.";
  if (!baseLabel) errors.baseLabel = "Tell us where you work from.";
  else if (lat === null || lng === null) {
    errors.baseLabel = "Choose your suburb or street from the suggestions, so we can match you with jobs nearby.";
  }

  const fields: BusinessFields = {
    name,
    contact_name: contactName,
    phone,
    email,
    category,
    bio: text(form, "bio", 2000),
    base_label: baseLabel,
    address: text(form, "address", 200),
    lat,
    lng,
    radius_km: int(form, "radiusKm", { min: 1, max: 300 }) ?? 20,
    years_experience: int(form, "yearsExperience", { min: 0, max: 80 }),
    languages: list(form, "languages"),
    licence: text(form, "licence", 120),
    insured_for: text(form, "insuredFor", 120),
    emergency: checked(form, "emergency"),
  };
  return { fields, errors };
}
