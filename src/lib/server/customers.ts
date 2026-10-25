import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { locationFromText } from "@/lib/places";
import { createSecretClient } from "@/lib/supabase/server";
import type { Account, CustomerDetails, CustomerPrefill, LocationValue, RequestSaveState } from "@/lib/types";
import { isCustomer } from "./auth";
import { num, text, type Fields } from "./form";
import { jobCustomerId } from "./jobs";

// Customer accounts: the details they save, which fill in their next
// request. Accounts are optional: a request's id stays its private link,
// with or without one.

// The profile columns a customer can change, as saved.
export type CustomerFields = {
  full_name: string;
  phone: string;
  address: string;
  location_label: string;
  lat: number | null;
  lng: number | null;
};

export function readCustomerName(form: Fields, errors: Record<string, string>) {
  const name = text(form, "name", 80);
  if (name.length < 2) errors.name = "Add your name.";
  return name;
}

// The same rule as a request's number: at least 9 digits.
export function readCustomerPhone(form: Fields, errors: Record<string, string>) {
  const phone = text(form, "phone", 30);
  if (phone.replace(/\D/g, "").length < 9) errors.phone = "Add your mobile number, like 082 123 4567.";
  return phone;
}

// Reads and checks a customer's details from the account page or the app's
// CustomerDetailsInput: name, phone, address, and the area as sent by
// <LocationField name="location"> (locationLabel, locationLat, locationLng).
// Name and number are needed; an empty area or address clears it.
export function readCustomerDetails(form: Fields) {
  const errors: Record<string, string> = {};
  const name = readCustomerName(form, errors);
  const phone = readCustomerPhone(form, errors);
  const label = text(form, "locationLabel", 200);
  let lat = num(form, "locationLat", 90);
  let lng = num(form, "locationLng", 180);
  if (!label) {
    lat = null;
    lng = null;
  } else if (lat === null || lng === null) {
    // Typed but not picked from the list: place it if we know the suburb.
    const place = locationFromText(label);
    lat = place?.lat ?? null;
    lng = place?.lng ?? null;
  }
  const fields: CustomerFields = {
    full_name: name,
    phone,
    address: text(form, "address", 200),
    location_label: label,
    lat,
    lng,
  };
  return { fields, errors };
}

// Saves a customer's own details, as them (the website's cookie client or
// the app's token client), so row level security and the database's
// protected columns apply. False when the account is gone.
export async function saveCustomerDetails(db: SupabaseClient, id: string, fields: CustomerFields) {
  const { data, error } = await db.from("profiles").update(fields).eq("id", id).select("id");
  if (error) throw new Error(`Couldn't save the details of customer ${id}: ${error.message}`);
  return (data ?? []).length > 0;
}

// The account as it is once `fields` are saved.
export function withDetails(account: Account, fields: CustomerFields): Account {
  const customer: CustomerDetails = {
    phone: fields.phone,
    address: fields.address,
    location:
      fields.lat !== null && fields.lng !== null
        ? { label: fields.location_label, lat: fields.lat, lng: fields.lng }
        : { label: fields.location_label },
  };
  return { ...account, name: fields.full_name, customer };
}

// After a signed-in customer's request is saved: keeps the number, address
// and area it was sent with, where the account has none yet. Sign-up only
// asks for a name and number, so this fills in the rest from the first
// request. Never changes details the customer saved themselves.
export async function rememberRequestDetails(
  customerId: string,
  request: { phone: string; address: string; location: LocationValue },
) {
  const db = createSecretClient();
  const { data, error } = await db.from("profiles").select("phone, address, location_label").eq("id", customerId).maybeSingle();
  if (error) throw new Error(`Couldn't read the details of customer ${customerId}: ${error.message}`);
  const saved = data as { phone: string; address: string; location_label: string } | null;
  if (!saved) return;
  const changes: Partial<CustomerFields> = {};
  if (!saved.phone) changes.phone = request.phone;
  if (!saved.address) changes.address = request.address;
  if (!saved.location_label && request.location.label) {
    changes.location_label = request.location.label;
    changes.lat = request.location.lat ?? null;
    changes.lng = request.location.lng ?? null;
  }
  if (!Object.keys(changes).length) return;
  const { error: saveError } = await db.from("profiles").update(changes).eq("id", customerId);
  if (saveError) throw new Error(`Couldn't keep the details of customer ${customerId}: ${saveError.message}`);
}

// What the request form fills in for this account: a customer's name and
// saved details, or null for anyone else.
export function customerPrefill(account: Account | null): CustomerPrefill | null {
  if (!isCustomer(account) || !account?.customer) return null;
  return { name: account.name, ...account.customer };
}

// How a request's page offers to save it, for the person viewing it (see
// RequestSaveState). The id is the request's private link, so having it is
// what allows saving it.
export async function requestSaveState(jobId: string, account: Account | null): Promise<RequestSaveState> {
  if (account && !isCustomer(account)) return null;
  const owner = await jobCustomerId(jobId);
  if (owner) return owner === account?.id ? "yours" : null;
  return account ? "can-save" : "guest";
}
