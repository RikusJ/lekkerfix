// How prices read on listings, cards and quotes.
import { formatMoney } from "./config";
import type { BookingType, Business, Listing, PriceType, Quote, QuoteType } from "./types";

export const priceTypeOptions: { value: PriceType; label: string; hint: string }[] = [
  { value: "fixed", label: "Fixed price", hint: "Customers can book it straight away at this price." },
  { value: "from", label: "Starting price", hint: "The least it costs; you confirm the final price per job." },
  { value: "hourly", label: "Per hour", hint: "Your rate for each hour of work." },
  { value: "quote", label: "Quote only", hint: "No price shown. Customers ask you for a quote." },
];

export function isPriceType(value: unknown): value is PriceType {
  return priceTypeOptions.some((o) => o.value === value);
}

export function listingPrice(listing: Pick<Listing, "priceType" | "price">) {
  const { priceType, price } = listing;
  if (priceType === "quote" || price === null) return "Quote";
  if (priceType === "from") return `From ${formatMoney(price)}`;
  if (priceType === "hourly") return `${formatMoney(price)} an hour`;
  return formatMoney(price);
}

// For a business card: their lowest price, or that they quote per job.
export function businessPrice(business: Pick<Business, "priceFrom">) {
  const from = business.priceFrom;
  if (!from) return { amount: "Quotes", note: "priced per job" };
  return { amount: `From ${formatMoney(from.amount)}`, note: from.type === "hourly" ? "an hour" : "" };
}

export const quoteTypeOptions: { value: QuoteType; label: string; hint: string }[] = [
  { value: "fixed", label: "Fixed price", hint: "The full price for the job." },
  { value: "estimate", label: "Estimate", hint: "A price range. You confirm the final price before starting." },
  { value: "callout", label: "Call-out fee", hint: "What you charge to come out. Labour and parts are extra." },
  { value: "per_visit", label: "Per visit", hint: "The price for each visit." },
  { value: "hourly", label: "Per hour", hint: "Your hourly rate." },
];

export const quoteTypeLabels: Record<QuoteType, string> = {
  fixed: "Fixed price",
  estimate: "Estimate",
  callout: "Call-out fee",
  per_visit: "Per visit",
  hourly: "Per hour",
};

export function isQuoteType(value: unknown): value is QuoteType {
  return quoteTypeOptions.some((o) => o.value === value);
}

// The usual kind of quote for a service, so the form starts on it.
export function defaultQuoteType(booking: BookingType, listingPriceType?: PriceType): QuoteType {
  if (listingPriceType === "fixed") return "fixed";
  if (listingPriceType === "hourly") return "hourly";
  if (listingPriceType === "from") return "estimate";
  if (booking === "visit") return "per_visit";
  if (booking === "callout") return "callout";
  return "estimate";
}

export function quotePrice(quote: Pick<Quote, "priceType" | "price" | "priceMax">) {
  const { priceType, price, priceMax } = quote;
  const amount = priceMax !== null && priceMax !== price ? `${formatMoney(price)} to ${formatMoney(priceMax)}` : formatMoney(price);
  return priceType === "hourly" ? `${amount} an hour` : amount;
}
