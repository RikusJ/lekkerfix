import "server-only";
import type { PayfastConfig } from "./payfast";
import { defaultSettings, type BillingSettings } from "./lifecycle";

// Billing settings, read from the environment (.env.example lists them).
// Merchant details and the passphrase are server-only: never put
// NEXT_PUBLIC_ in front of them.

export function payfastConfig(): PayfastConfig | null {
  const merchantId = process.env.PAYFAST_MERCHANT_ID?.trim() ?? "";
  const merchantKey = process.env.PAYFAST_MERCHANT_KEY?.trim() ?? "";
  const passphrase = process.env.PAYFAST_PASSPHRASE?.trim() ?? "";
  if (!merchantId || !merchantKey || !passphrase) return null;
  return { merchantId, merchantKey, passphrase, sandbox: isSandbox() };
}

// Sandbox unless PAYFAST_MODE is "live", so a missing setting never takes
// real money.
function isSandbox() {
  return process.env.PAYFAST_MODE?.trim().toLowerCase() !== "live";
}

// The live website must never accept sandbox payments: a sandbox payment
// costs nothing, so it would unlock the paid features for free. On Vercel's
// production deployment, sandbox mode switches billing off instead.
export function billingProblem(): string | null {
  const config = payfastConfig();
  if (!config) return "PayFast isn't set up yet (PAYFAST_MERCHANT_ID, PAYFAST_MERCHANT_KEY and PAYFAST_PASSPHRASE).";
  if (config.sandbox && process.env.VERCEL_ENV === "production") {
    return "The live website is set to PayFast's sandbox. Set PAYFAST_MODE=live with the live merchant details.";
  }
  return null;
}

// Whether businesses need a subscription to be listed and take new work.
// Off until SUBSCRIPTIONS_REQUIRED=true, so turning billing on doesn't take
// every existing business offline at once.
export function subscriptionsRequired() {
  return process.env.SUBSCRIPTIONS_REQUIRED?.trim().toLowerCase() === "true";
}

function number(name: string, fallback: number, min: number, max: number) {
  const raw = process.env[name]?.trim();
  const value = raw ? Number(raw) : NaN;
  return Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}

export function billingSettings(): BillingSettings {
  return {
    graceDays: number("SUBSCRIPTION_GRACE_DAYS", defaultSettings.graceDays, 0, 60),
    overdueAfterHours: number("SUBSCRIPTION_OVERDUE_AFTER_HOURS", defaultSettings.overdueAfterHours, 0, 240),
    pendingExpiryHours: number("SUBSCRIPTION_PENDING_EXPIRY_HOURS", defaultSettings.pendingExpiryHours, 1, 24 * 14),
    cancelSuspendedAfterDays: number(
      "SUBSCRIPTION_CANCEL_SUSPENDED_AFTER_DAYS",
      defaultSettings.cancelSuspendedAfterDays,
      0,
      365,
    ),
  };
}

export function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") || "http://localhost:3000";
}
