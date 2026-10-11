"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { liveTrades, suburbs } from "@/lib/data";

// Prototype only: submissions are not sent anywhere yet.
export function WaitlistForm() {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div className="flex flex-col items-start justify-center rounded-3xl bg-white p-8 text-ink">
        <CheckCircle2 className="size-10 text-emerald-600" />
        <h3 className="mt-4 text-xl font-semibold">You&apos;re on the list</h3>
        <p className="mt-2 text-ink-soft">We&apos;ll call you to set up your profile and verify your documents.</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSent(true);
      }}
      className="grid gap-4 rounded-3xl bg-white p-6 text-ink sm:grid-cols-2 sm:p-8"
    >
      <label className="block">
        <span className="label">Your name</span>
        <input required className="input" autoComplete="name" />
      </label>
      <label className="block">
        <span className="label">Business name</span>
        <input className="input" autoComplete="organization" />
      </label>
      <label className="block">
        <span className="label">Trade</span>
        <select required className="input" defaultValue="">
          <option value="" disabled>
            Choose
          </option>
          {liveTrades.map((t) => (
            <option key={t.slug}>{t.pro}</option>
          ))}
          <option>Other trade</option>
        </select>
      </label>
      <label className="block">
        <span className="label">Where are you based?</span>
        <select required className="input" defaultValue="">
          <option value="" disabled>
            Choose a suburb
          </option>
          {suburbs.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="block sm:col-span-2">
        <span className="label">Mobile number</span>
        <input required type="tel" className="input" autoComplete="tel" />
      </label>
      <button className="rounded-full bg-ink px-6 py-3.5 font-semibold text-white hover:bg-ink/85 sm:col-span-2">
        Join the waitlist
      </button>
    </form>
  );
}
