// How prices read on listings and cards. "from R 380" is lower case so it
// reads the same in a price column and inside a sentence.
import { formatMoney } from "./config";
import type { Business, Listing, PriceType } from "./types";

export const priceTypeOptions: { value: PriceType; label: string; hint: string }[] = [
  { value: "fixed", label: "Fixed price", hint: "What it costs. Customers choose you knowing the price." },
  { value: "from", label: "Starting price", hint: "The least it costs; you agree the final price with the customer." },
  { value: "hourly", label: "Per hour", hint: "Your rate for each hour of work." },
  { value: "quote", label: "No set price", hint: "You agree the price with each customer, for example once you've seen the job." },
];

export function isPriceType(value: unknown): value is PriceType {
  return priceTypeOptions.some((o) => o.value === value);
}

export function listingPrice(listing: Pick<Listing, "priceType" | "price">) {
  const { priceType, price } = listing;
  if (priceType === "quote" || price === null) return "Price agreed with you";
  if (priceType === "from") return `from ${formatMoney(price)}`;
  if (priceType === "hourly") return `${formatMoney(price)} an hour`;
  return formatMoney(price);
}

// For a business card: their lowest price, or that they agree it per job.
export function businessPrice(business: Pick<Business, "priceFrom">) {
  const from = business.priceFrom;
  if (!from) return { amount: "Price agreed", note: "with you" };
  return { amount: `From ${formatMoney(from.amount)}`, note: from.type === "hourly" ? "an hour" : "" };
}
