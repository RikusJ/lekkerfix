// PayFast: the hosted checkout form, checking its payment notifications
// (ITN) and the subscriptions API. Follows PayFast's developer docs
// (developers.payfast.co.za) and its official PHP SDK (github.com/Payfast/
// payfast-php-sdk, lib/Auth.php and lib/PaymentIntegrations/Notification.php),
// which these functions mirror. No packages: node:crypto and fetch only.
//
// Not marked server-only so the tests (tests/) can import it; only server
// code may, because it handles the passphrase.
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";

export type PayfastConfig = {
  merchantId: string;
  merchantKey: string;
  passphrase: string;
  sandbox: boolean;
};

export function processUrl(config: Pick<PayfastConfig, "sandbox">) {
  return `${hostOf(config)}/eng/process`;
}

function hostOf(config: Pick<PayfastConfig, "sandbox">) {
  return config.sandbox ? "https://sandbox.payfast.co.za" : "https://www.payfast.co.za";
}

const API_URL = "https://api.payfast.co.za";

// PHP's urlencode(), which PayFast signs with: spaces as "+", upper-case
// escapes, and everything but letters, digits and -_. escaped.
export function phpUrlencode(value: string) {
  return encodeURIComponent(value)
    .replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, "+");
}

export function md5(text: string) {
  return createHash("md5").update(text).digest("hex");
}

// --- Checkout ----------------------------------------------------------------

// The checkout fields PayFast signs, in the order it signs them. Anything
// else isn't sent.
export const CHECKOUT_FIELDS = [
  "merchant_id",
  "merchant_key",
  "return_url",
  "cancel_url",
  "notify_url",
  "name_first",
  "name_last",
  "email_address",
  "m_payment_id",
  "amount",
  "item_name",
  "item_description",
  "custom_str1",
  "custom_str2",
  "custom_str3",
  "email_confirmation",
  "confirmation_address",
  "subscription_type",
  "billing_date",
  "recurring_amount",
  "frequency",
  "cycles",
  "subscription_notify_email",
  "subscription_notify_webhook",
  "subscription_notify_buyer",
] as const;

export type CheckoutField = (typeof CHECKOUT_FIELDS)[number];

// The checkout signature: the non-empty fields in PayFast's order, each
// trimmed and url-encoded, then the passphrase.
export function checkoutSignature(fields: Partial<Record<CheckoutField, string>>, passphrase: string) {
  const parts: string[] = [];
  for (const key of CHECKOUT_FIELDS) {
    const value = (fields[key] ?? "").trim();
    if (value !== "") parts.push(`${key}=${phpUrlencode(value)}`);
  }
  if (passphrase.trim()) parts.push(`passphrase=${phpUrlencode(passphrase.trim())}`);
  return md5(parts.join("&"));
}

export type SubscriptionCheckout = {
  returnUrl: string;
  cancelUrl: string;
  notifyUrl: string;
  firstName: string;
  lastName: string;
  email: string;
  reference: string; // m_payment_id: our checkout reference
  amountCents: number;
  itemName: string;
  itemDescription: string;
  subscriptionId: string;
  plan: string;
  billingDate: string; // YYYY-MM-DD, the first payment
};

// "80.00"
export function centsToAmount(cents: number) {
  return (Math.round(cents) / 100).toFixed(2);
}

// "80.00", "-2.30" -> cents. NaN for anything else.
export function amountToCents(amount: string) {
  return /^-?\d+(\.\d{1,2})?$/.test(amount.trim()) ? Math.round(Number(amount) * 100) : NaN;
}

// The hidden fields of PayFast's hosted checkout form for a monthly
// subscription with no end (cycles 0), first payment now. Card details are
// typed on PayFast's own page, never on LekkerFix. PayFast requires a
// passphrase for subscriptions.
export function subscriptionCheckoutFields(config: PayfastConfig, c: SubscriptionCheckout) {
  if (!config.passphrase.trim()) throw new Error("PayFast subscriptions need a passphrase (PAYFAST_PASSPHRASE).");
  const amount = centsToAmount(c.amountCents);
  const fields: Partial<Record<CheckoutField, string>> = {
    merchant_id: config.merchantId,
    merchant_key: config.merchantKey,
    return_url: c.returnUrl,
    cancel_url: c.cancelUrl,
    notify_url: c.notifyUrl,
    name_first: c.firstName.slice(0, 100),
    name_last: c.lastName.slice(0, 100),
    email_address: c.email.slice(0, 100),
    m_payment_id: c.reference,
    amount,
    item_name: c.itemName.slice(0, 100),
    item_description: c.itemDescription.slice(0, 255),
    custom_str1: c.subscriptionId,
    custom_str2: c.plan,
    subscription_type: "1",
    billing_date: c.billingDate,
    recurring_amount: amount,
    frequency: "3", // monthly
    cycles: "0", // until cancelled
    subscription_notify_email: "true",
    subscription_notify_webhook: "true",
    subscription_notify_buyer: "true",
  };
  const ordered: [string, string][] = CHECKOUT_FIELDS.filter((k) => (fields[k] ?? "").trim() !== "").map((k) => [
    k,
    (fields[k] ?? "").trim(),
  ]);
  ordered.push(["signature", checkoutSignature(fields, config.passphrase)]);
  return ordered;
}

// --- Payment notifications (ITN) ----------------------------------------------

// The posted fields in the order PayFast sent them; the signature covers
// every field before "signature", empty ones included.
export function itnParamString(pairs: [string, string][]) {
  const parts: string[] = [];
  for (const [key, value] of pairs) {
    if (key === "signature") break;
    parts.push(`${key}=${phpUrlencode(value)}`);
  }
  return parts.join("&");
}

export function itnSignatureValid(pairs: [string, string][], passphrase: string) {
  const sent = pairs.find(([k]) => k === "signature")?.[1] ?? "";
  if (!/^[a-f0-9]{32}$/i.test(sent)) return false;
  const base = itnParamString(pairs);
  const expected = md5(passphrase ? `${base}&passphrase=${phpUrlencode(passphrase.trim())}` : base);
  return timingSafeEqualHex(expected, sent.toLowerCase());
}

function timingSafeEqualHex(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// PayFast's notification servers. Their addresses are looked up each time
// (cached for a few minutes), as PayFast's SDK does, so a change on their
// side needs no change here.
export const PAYFAST_HOSTS = ["www.payfast.co.za", "sandbox.payfast.co.za", "w1w.payfast.co.za", "w2w.payfast.co.za"];

let addressCache: { at: number; ips: Set<string> } | null = null;

export async function payfastAddresses(resolve: (host: string) => Promise<string[]> = resolveAll) {
  if (addressCache && Date.now() - addressCache.at < 5 * 60_000) return addressCache.ips;
  const found = await Promise.all(PAYFAST_HOSTS.map((h) => resolve(h).catch(() => [] as string[])));
  const ips = new Set(found.flat());
  if (ips.size) addressCache = { at: Date.now(), ips };
  return ips;
}

async function resolveAll(host: string) {
  return (await lookup(host, { all: true })).map((a) => a.address);
}

export async function isPayfastAddress(ip: string, resolve?: (host: string) => Promise<string[]>) {
  if (!ip) return false;
  const clean = ip.replace(/^::ffff:/, "");
  return (await payfastAddresses(resolve)).has(clean);
}

// Asks PayFast whether it really sent this notification. Its answer is the
// text "VALID". Throws when PayFast can't be reached, so the notification is
// answered with an error and PayFast sends it again later.
export async function confirmWithPayfast(
  config: Pick<PayfastConfig, "sandbox">,
  paramString: string,
  fetcher: typeof fetch = fetch,
) {
  const response = await fetcher(`${hostOf(config)}/eng/query/validate`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: paramString,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`PayFast validate answered ${response.status}`);
  return (await response.text()).trim() === "VALID";
}

// A verified notification, as LekkerFix uses it.
export type ItnEvent = {
  merchantId: string;
  reference: string; // m_payment_id: our checkout reference
  paymentId: string; // pf_payment_id
  status: "COMPLETE" | "FAILED" | "PENDING" | "CANCELLED" | string;
  amountCents: number; // amount_gross
  feeCents: number;
  netCents: number;
  token: string; // the subscription's PayFast token
  billingDate: string; // YYYY-MM-DD when sent
  subscriptionId: string; // custom_str1
  plan: string; // custom_str2
  itemName: string;
};

export function readItn(pairs: [string, string][]): ItnEvent {
  const get = (k: string) => (pairs.find(([key]) => key === k)?.[1] ?? "").trim();
  return {
    merchantId: get("merchant_id"),
    reference: get("m_payment_id"),
    paymentId: get("pf_payment_id"),
    status: get("payment_status").toUpperCase(),
    amountCents: amountToCents(get("amount_gross")),
    feeCents: amountToCents(get("amount_fee") || "0"),
    netCents: amountToCents(get("amount_net") || "0"),
    token: get("token"),
    billingDate: /^\d{4}-\d{2}-\d{2}/.test(get("billing_date")) ? get("billing_date").slice(0, 10) : "",
    subscriptionId: get("custom_str1"),
    plan: get("custom_str2"),
    itemName: get("item_name"),
  };
}

// --- Subscriptions API ---------------------------------------------------------

// The API signature: the headers and body values together with the
// passphrase, sorted by name, url-encoded, MD5.
export function apiSignature(values: Record<string, string>, passphrase: string) {
  const all: Record<string, string> = { ...values };
  if (passphrase) all.passphrase = passphrase;
  return md5(
    Object.keys(all)
      .filter((k) => k !== "signature")
      .sort()
      .map((k) => `${k}=${phpUrlencode(String(all[k]))}`)
      .join("&"),
  );
}

// PayFast's timestamp format: 2026-11-05T18:30:00+02:00.
export function apiTimestamp(now = new Date()) {
  const sast = new Date(now.getTime() + 2 * 3600_000);
  return `${sast.toISOString().slice(0, 19)}+02:00`;
}

export type ApiResult = { ok: boolean; status: number; body: unknown };

async function apiRequest(
  config: PayfastConfig,
  method: "GET" | "PUT" | "PATCH",
  path: string,
  body: Record<string, string | number> | null,
  fetcher: typeof fetch,
): Promise<ApiResult> {
  const headers: Record<string, string> = {
    "merchant-id": config.merchantId,
    version: "v1",
    timestamp: apiTimestamp(),
  };
  const bodyValues = Object.fromEntries(Object.entries(body ?? {}).map(([k, v]) => [k, String(v)]));
  headers.signature = apiSignature({ ...headers, ...bodyValues }, config.passphrase);
  const url = `${API_URL}/${path}${config.sandbox ? "?testing=true" : ""}`;
  const response = await fetcher(url, {
    method,
    headers: { ...headers, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const text = await response.text();
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Not JSON: keep the text.
  }
  return { ok: response.ok, status: response.status, body: parsed };
}

function tokenPath(token: string, action: string) {
  if (!/^[A-Za-z0-9-]{8,64}$/.test(token)) throw new Error("Not a PayFast subscription token.");
  return `subscriptions/${token}/${action}`;
}

// Stops the subscription at PayFast: no more payments are taken. PayFast
// emails the business that it was cancelled.
export async function cancelSubscription(config: PayfastConfig, token: string, fetcher: typeof fetch = fetch) {
  return apiRequest(config, "PUT", tokenPath(token, "cancel"), null, fetcher);
}

// Changes the monthly amount from the next payment on (a plan change).
export async function updateSubscriptionAmount(
  config: PayfastConfig,
  token: string,
  amountCents: number,
  fetcher: typeof fetch = fetch,
) {
  return apiRequest(config, "PATCH", tokenPath(token, "update"), { amount: Math.round(amountCents) }, fetcher);
}

export async function fetchSubscription(config: PayfastConfig, token: string, fetcher: typeof fetch = fetch) {
  return apiRequest(config, "GET", tokenPath(token, "fetch"), null, fetcher);
}

// What PayFast says about a subscription, from the fetch call. The fields
// sit under data.response; anything missing comes back empty.
export function readFetchedSubscription(body: unknown) {
  const root = (body ?? {}) as { data?: { response?: Record<string, unknown> } };
  const r = root.data?.response ?? {};
  const text = String(r.status_text ?? r.status_reason ?? "").toUpperCase();
  const runDate = typeof r.run_date === "string" ? r.run_date.slice(0, 10) : "";
  return {
    statusText: text, // ACTIVE, CANCELLED, PAUSED, LOCKED...
    status: typeof r.status === "number" ? r.status : Number(r.status ?? NaN),
    runDate: /^\d{4}-\d{2}-\d{2}$/.test(runDate) ? runDate : "",
    amountCents: typeof r.amount === "number" ? r.amount : Number(r.amount ?? NaN),
  };
}

// The page where the business changes the card PayFast charges (live
// PayFast only; the sandbox doesn't have it).
export function updateCardUrl(config: Pick<PayfastConfig, "sandbox">, token: string, returnUrl: string) {
  return `${hostOf(config)}/eng/recurring/update/${encodeURIComponent(token)}?return=${encodeURIComponent(returnUrl)}`;
}
