// PayFast signatures, notification checks and API calls (src/lib/server/billing/payfast.ts).
// Run with `npm test` (Node 22.18 or newer). No network: PayFast is faked.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  amountToCents,
  apiSignature,
  cancelSubscription,
  checkoutSignature,
  confirmWithPayfast,
  isPayfastAddress,
  itnParamString,
  itnSignatureValid,
  phpUrlencode,
  readFetchedSubscription,
  readItn,
  subscriptionCheckoutFields,
  updateSubscriptionAmount,
  type PayfastConfig,
} from "../src/lib/server/billing/payfast.ts";

const md5 = (s: string) => createHash("md5").update(s).digest("hex");

const sandbox: PayfastConfig = { merchantId: "10000100", merchantKey: "46f0cd694581a", passphrase: "jt7NOE43FZPn", sandbox: true };

test("url-encodes like PHP's urlencode, which PayFast signs with", () => {
  assert.equal(phpUrlencode("Order #1 for Anna's tap"), "Order+%231+for+Anna%27s+tap");
  assert.equal(phpUrlencode("a~b!c*d(e)"), "a%7Eb%21c%2Ad%28e%29");
  assert.equal(phpUrlencode("lindley+user1@appinlet.com"), "lindley%2Buser1%40appinlet.com");
  assert.equal(phpUrlencode("Rondebosch, Kaapstad é"), "Rondebosch%2C+Kaapstad+%C3%A9");
  assert.equal(phpUrlencode("-_."), "-_.");
});

// A real notification from PayFast's own SDK tests
// (github.com/Payfast/payfast-php-sdk, tests/PaymentIntegrations/NotificationTest.php),
// signed by PayFast for an account without a passphrase.
const realItn: [string, string][] = Object.entries({
  m_payment_id: "000000020",
  pf_payment_id: "1579137",
  payment_status: "COMPLETE",
  item_name: "Order #000000020",
  item_description: "",
  amount_gross: "15.00",
  amount_fee: "-2.30",
  amount_net: "12.70",
  custom_str1: "",
  custom_str2: "",
  custom_str3: "",
  custom_str4: "",
  custom_str5: "",
  custom_int1: "",
  custom_int2: "",
  custom_int3: "",
  custom_int4: "",
  custom_int5: "",
  name_first: "Tom",
  name_last: "Tom",
  email_address: "lindley+user1@appinlet.com",
  merchant_id: "10027938",
  signature: "4078bca2c8987e0e0c4e7230f2f46323",
});

test("accepts a notification PayFast really signed", () => {
  assert.equal(itnSignatureValid(realItn, ""), true);
});

test("rejects a notification whose amount was changed", () => {
  const forged = realItn.map(([k, v]) => [k, k === "amount_gross" ? "150.00" : v] as [string, string]);
  assert.equal(itnSignatureValid(forged, ""), false);
});

test("rejects a notification with no or a malformed signature", () => {
  assert.equal(itnSignatureValid(realItn.filter(([k]) => k !== "signature"), ""), false);
  assert.equal(
    itnSignatureValid(realItn.map(([k, v]) => [k, k === "signature" ? "not-a-signature" : v] as [string, string]), ""),
    false,
  );
});

test("checks the passphrase on notifications", () => {
  const fields = realItn.filter(([k]) => k !== "signature");
  const signed: [string, string][] = [...fields, ["signature", md5(`${itnParamString(fields)}&passphrase=${phpUrlencode(sandbox.passphrase)}`)]];
  assert.equal(itnSignatureValid(signed, sandbox.passphrase), true);
  assert.equal(itnSignatureValid(signed, "another-passphrase"), false);
  assert.equal(itnSignatureValid(signed, ""), false);
});

test("the notification string stops at the signature, in the order received", () => {
  const pairs: [string, string][] = [
    ["b", "2"],
    ["a", "1 2"],
    ["signature", "x"],
    ["after", "ignored"],
  ];
  assert.equal(itnParamString(pairs), "b=2&a=1+2");
});

test("signs the checkout in PayFast's field order, skipping empty fields, with the passphrase last", () => {
  const fields = { amount: "80.00", merchant_key: "46f0cd694581a", merchant_id: "10000100", item_name: "LekkerFix Solo plan", name_last: "" };
  const expected = md5("merchant_id=10000100&merchant_key=46f0cd694581a&amount=80.00&item_name=LekkerFix+Solo+plan&passphrase=jt7NOE43FZPn");
  assert.equal(checkoutSignature(fields, "jt7NOE43FZPn"), expected);
});

test("builds a monthly, never-ending subscription checkout", () => {
  const fields = subscriptionCheckoutFields(sandbox, {
    returnUrl: "https://www.lekkerfix.com/business/subscription?checkout=done",
    cancelUrl: "https://www.lekkerfix.com/business/subscription?checkout=cancelled",
    notifyUrl: "https://www.lekkerfix.com/api/payfast/notify",
    firstName: "Anna",
    lastName: "Mokoena",
    email: "anna@example.com",
    reference: "7b0e5c1e-0000-4000-8000-000000000001",
    amountCents: 8000,
    itemName: "LekkerFix Solo plan",
    itemDescription: "Anna's Plumbing: LekkerFix Solo, monthly until cancelled",
    subscriptionId: "7b0e5c1e-0000-4000-8000-000000000002",
    plan: "solo",
    billingDate: "2026-11-05",
  });
  const map = new Map(fields);
  assert.equal(map.get("subscription_type"), "1");
  assert.equal(map.get("frequency"), "3");
  assert.equal(map.get("cycles"), "0");
  assert.equal(map.get("amount"), "80.00");
  assert.equal(map.get("recurring_amount"), "80.00");
  assert.equal(map.get("m_payment_id"), "7b0e5c1e-0000-4000-8000-000000000001");
  assert.equal(map.has("passphrase"), false, "the passphrase is never sent to the browser");
  assert.equal(fields[fields.length - 1][0], "signature");
  const { signature, ...rest } = Object.fromEntries(fields);
  assert.equal(signature, checkoutSignature(rest, sandbox.passphrase));
});

test("refuses a subscription checkout without a passphrase", () => {
  assert.throws(() =>
    subscriptionCheckoutFields({ ...sandbox, passphrase: "" }, {
      returnUrl: "x",
      cancelUrl: "x",
      notifyUrl: "x",
      firstName: "A",
      lastName: "B",
      email: "a@b.c",
      reference: "r",
      amountCents: 8000,
      itemName: "i",
      itemDescription: "",
      subscriptionId: "s",
      plan: "solo",
      billingDate: "2026-11-05",
    }),
  );
});

test("reads amounts in cents", () => {
  assert.equal(amountToCents("80.00"), 8000);
  assert.equal(amountToCents("-2.30"), -230);
  assert.equal(amountToCents("120"), 12000);
  assert.ok(Number.isNaN(amountToCents("R80")));
  const event = readItn([...realItn, ["token", "dc0521d3-55fe-269b-fa00-b647310d760f"], ["billing_date", "2026-11-05"]]);
  assert.equal(event.amountCents, 1500);
  assert.equal(event.feeCents, -230);
  assert.equal(event.token, "dc0521d3-55fe-269b-fa00-b647310d760f");
  assert.equal(event.billingDate, "2026-11-05");
  assert.equal(event.status, "COMPLETE");
});

test("asks PayFast to confirm a notification, and trusts only VALID", async () => {
  const calls: { url: string; body: string }[] = [];
  const fake = (answer: string, status = 200) =>
    (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), body: String(init?.body) });
      return new Response(answer, { status });
    }) as typeof fetch;
  assert.equal(await confirmWithPayfast(sandbox, "a=1", fake("VALID")), true);
  assert.equal(calls[0].url, "https://sandbox.payfast.co.za/eng/query/validate");
  assert.equal(calls[0].body, "a=1");
  assert.equal(await confirmWithPayfast(sandbox, "a=1", fake("INVALID")), false);
  assert.equal(await confirmWithPayfast({ sandbox: false }, "a=1", fake("VALID")), true);
  assert.equal(calls[2].url, "https://www.payfast.co.za/eng/query/validate");
  await assert.rejects(confirmWithPayfast(sandbox, "a=1", fake("", 500)));
});

test("only PayFast's addresses count as PayFast", async () => {
  const resolve = async (host: string) => (host === "www.payfast.co.za" ? ["197.97.145.144"] : host === "w1w.payfast.co.za" ? ["41.74.179.194"] : []);
  assert.equal(await isPayfastAddress("197.97.145.144", resolve), true);
  assert.equal(await isPayfastAddress("::ffff:41.74.179.194", resolve), true);
  assert.equal(await isPayfastAddress("203.0.113.9", resolve), false);
  assert.equal(await isPayfastAddress("", resolve), false);
});

test("signs API calls with the headers, body and passphrase sorted by name", () => {
  const values = { "merchant-id": "10000100", version: "v1", timestamp: "2026-11-05T10:00:00+02:00", amount: "12000" };
  const expected = md5(
    "amount=12000&merchant-id=10000100&passphrase=jt7NOE43FZPn&timestamp=2026-11-05T10%3A00%3A00%2B02%3A00&version=v1",
  );
  assert.equal(apiSignature(values, "jt7NOE43FZPn"), expected);
});

test("cancels and updates through PayFast's API, in sandbox mode with ?testing=true", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fake = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return Response.json({ code: 200, status: "success", data: { response: true } });
  }) as typeof fetch;
  const token = "dc0521d3-55fe-269b-fa00-b647310d760f";
  const cancelled = await cancelSubscription(sandbox, token, fake);
  assert.equal(cancelled.ok, true);
  assert.equal(calls[0].url, `https://api.payfast.co.za/subscriptions/${token}/cancel?testing=true`);
  assert.equal(calls[0].init?.method, "PUT");
  const headers = calls[0].init?.headers as Record<string, string>;
  assert.equal(headers["merchant-id"], "10000100");
  assert.equal(headers.version, "v1");
  assert.equal(
    headers.signature,
    apiSignature({ "merchant-id": headers["merchant-id"], version: "v1", timestamp: headers.timestamp }, sandbox.passphrase),
  );

  await updateSubscriptionAmount({ ...sandbox, sandbox: false }, token, 12000, fake);
  assert.equal(calls[1].url, `https://api.payfast.co.za/subscriptions/${token}/update`);
  assert.equal(calls[1].init?.method, "PATCH");
  assert.equal(calls[1].init?.body, JSON.stringify({ amount: 12000 }));
});

test("never builds an API path from something that isn't a token", async () => {
  const fake = (async () => Response.json({})) as typeof fetch;
  await assert.rejects(cancelSubscription(sandbox, "../../merchant", fake));
});

test("reads PayFast's answer about a subscription", () => {
  const info = readFetchedSubscription({
    code: 200,
    status: "success",
    data: { response: { amount: 8000, cycles: 0, frequency: 3, run_date: "2026-12-05T00:00:00+02:00", status: 1, status_text: "ACTIVE", token: "t" } },
  });
  assert.equal(info.statusText, "ACTIVE");
  assert.equal(info.runDate, "2026-12-05");
  assert.equal(info.amountCents, 8000);
  assert.equal(readFetchedSubscription("not json").statusText, "");
});
