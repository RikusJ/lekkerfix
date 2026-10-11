"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { groups, servicesInGroup, type LocationValue } from "@/lib/data";
import { LocationInput } from "@/components/location-input";

// Prototype only: submissions are not sent anywhere yet.
export function WaitlistForm() {
  const [sent, setSent] = useState(false);
  const [mainService, setMainService] = useState("");
  const [base, setBase] = useState<LocationValue>({ label: "" });
  const [baseError, setBaseError] = useState(false);

  if (sent) {
    return (
      <div className="flex flex-col items-start justify-center rounded-3xl bg-white p-8 text-ink">
        <CheckCircle2 className="size-10 text-emerald-600" />
        <h3 className="mt-4 text-xl font-semibold">Application received</h3>
        <p className="mt-2 text-ink-soft">We&apos;ll call you to set up your profile and verify your documents.</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!base.label.trim()) {
          setBaseError(true);
          return;
        }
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
      <label className="block sm:col-span-2">
        <span className="label">Main service</span>
        <select required className="input" value={mainService} onChange={(e) => setMainService(e.target.value)}>
          <option value="" disabled>
            Choose
          </option>
          {groups.map((g) => (
            <optgroup key={g.slug} label={g.name}>
              {servicesInGroup(g.slug).map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          ))}
          <option value="other">Another home service</option>
        </select>
      </label>
      {mainService === "other" && (
        <label className="block sm:col-span-2">
          <span className="label">What service do you offer?</span>
          <input required className="input" placeholder="For example: curtain making, chimney sweeping" />
        </label>
      )}
      <div className="sm:col-span-2">
        {/* The field's own label is for screen readers only. */}
        <span className="label" aria-hidden>
          Where are you based?
        </span>
        <LocationInput
          id="waitlist-base"
          label="Where are you based?"
          placeholder="Your suburb or street address"
          value={base}
          onChange={(value) => {
            setBase(value);
            if (value.label.trim()) setBaseError(false);
          }}
        />
        {baseError && <p className="mt-1 text-sm text-red-600">Tell us where you work from.</p>}
      </div>
      <label className="block sm:col-span-2">
        <span className="label">Mobile number</span>
        <input required type="tel" className="input" autoComplete="tel" />
      </label>
      <button className="rounded-full bg-ink px-6 py-3.5 font-semibold text-white hover:bg-ink/85 sm:col-span-2">
        Apply to join
      </button>
    </form>
  );
}
