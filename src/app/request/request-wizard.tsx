"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Camera, Check, Siren, X } from "lucide-react";
import { getPro, getTrade, liveTrades, suburbs, type TradeSlug } from "@/lib/data";
import { newJobId, saveJob, urgencyOptions, type Job, type Urgency } from "@/lib/jobs";
import { formatMoney } from "@/lib/config";
import { TradeIcon } from "@/components/trade-icon";

const steps = ["Trade", "Problem", "When", "Where", "Check"] as const;
const timeWindows = ["Morning (08:00 to 12:00)", "Afternoon (12:00 to 17:00)", "Evening (17:00 to 20:00)"];

export function RequestWizard() {
  const params = useSearchParams();
  const router = useRouter();
  const presetTrade = getTrade(params.get("trade"))?.live ? (params.get("trade") as TradeSlug) : undefined;
  const preferredPro = getPro(params.get("pro"));

  const [step, setStep] = useState(presetTrade ? 1 : 0);
  const [submitting, setSubmitting] = useState(false);
  const [job, setJob] = useState<Omit<Job, "id" | "createdAt">>({
    trade: presetTrade ?? "plumbing",
    problem: "",
    fixedJobId: params.get("job") ?? undefined,
    description: "",
    photos: [],
    urgency: (urgencyOptions.find((u) => u.value === params.get("urgency"))?.value ?? "today") as Urgency,
    timeWindow: timeWindows[1],
    suburb: params.get("area") ?? "",
    address: "",
    accessNotes: "",
    name: "",
    phone: "",
    preferredPro: preferredPro?.slug,
  });

  const update = (patch: Partial<typeof job>) => setJob((j) => ({ ...j, ...patch }));
  const trade = getTrade(job.trade)!;
  const fixedJob = trade.fixedJobs.find((f) => f.id === job.fixedJobId);
  const emergency = job.urgency === "emergency";

  const canContinue = [
    Boolean(job.trade),
    Boolean(fixedJob || job.problem),
    Boolean(job.urgency),
    Boolean(job.suburb && job.address.trim() && job.name.trim() && job.phone.trim()),
    true,
  ][step];

  async function addPhotos(files: FileList | null) {
    if (!files) return;
    const room = 6 - job.photos.length;
    const thumbs = await Promise.all([...files].slice(0, room).map(toThumbnail));
    update({ photos: [...job.photos, ...thumbs] });
  }

  function submit() {
    setSubmitting(true);
    const id = newJobId();
    saveJob({ ...job, id, createdAt: new Date().toISOString() });
    router.push(`/jobs/${id}`);
  }

  return (
    <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line sm:p-8">
      {emergency && (
        <div className="-mx-6 -mt-6 mb-6 flex items-center gap-2 rounded-t-3xl bg-red-600 px-6 py-3 text-sm font-medium text-white sm:-mx-8 sm:-mt-8 sm:px-8">
          <Siren className="size-4" /> Emergency request: we alert every available pro nearby at once.
        </div>
      )}

      <Progress step={step} />

      {step === 0 && (
        <Step title="What kind of help do you need?">
          <div className="grid gap-3 sm:grid-cols-2">
            {liveTrades.map((t) => (
              <Choice
                key={t.slug}
                selected={job.trade === t.slug}
                onClick={() => update({ trade: t.slug, problem: "", fixedJobId: undefined })}
              >
                <TradeIcon trade={t.slug} className="size-6 text-brand-600" />
                <span className="mt-2 block font-semibold">{t.name}</span>
                <span className="block text-sm text-ink-soft">{t.blurb}</span>
              </Choice>
            ))}
          </div>
        </Step>
      )}

      {step === 1 && (
        <Step title={fixedJob ? "Your fixed-price job" : "What's the problem?"}>
          {fixedJob ? (
            <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold">{fixedJob.name}</p>
                  <p className="mt-1 text-sm text-ink-soft">{fixedJob.includes}</p>
                  <p className="mt-1 text-sm text-ink-soft">{fixedJob.duration}</p>
                </div>
                <p className="text-xl font-semibold">{formatMoney(fixedJob.price)}</p>
              </div>
              <button
                type="button"
                onClick={() => update({ fixedJobId: undefined })}
                className="mt-3 text-sm font-medium text-brand-700 hover:underline"
              >
                Not quite right? Describe the problem instead
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {trade.problems.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => update({ problem: p })}
                    className={`rounded-full px-4 py-2 text-sm font-medium ring-1 transition ${
                      job.problem === p ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:ring-ink/30"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer font-medium text-brand-700">
                  Or book a fixed-price job
                </summary>
                <div className="mt-3 grid gap-2">
                  {trade.fixedJobs.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => update({ fixedJobId: f.id, problem: f.name })}
                      className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-left hover:border-ink/30"
                    >
                      <span>{f.name}</span>
                      <span className="font-semibold">{formatMoney(f.price)}</span>
                    </button>
                  ))}
                </div>
              </details>
            </>
          )}

          <Field label="Tell the pro more" hint="When did it start? Where is it? Anything you have already tried?">
            <textarea
              rows={4}
              value={job.description}
              onChange={(e) => update({ description: e.target.value })}
              placeholder="e.g. Water dripping from the ceiling under the geyser since this morning. I've switched the geyser off."
              className="input"
            />
          </Field>

          <div>
            <p className="label">Photos</p>
            <p className="mb-2 text-sm text-ink-soft">Photos help pros quote accurately and bring the right parts.</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {job.photos.map((src, i) => (
                <div key={i} className="relative aspect-square overflow-hidden rounded-xl bg-canvas">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Photo ${i + 1}`} className="size-full object-cover" />
                  <button
                    type="button"
                    onClick={() => update({ photos: job.photos.filter((_, j) => j !== i) })}
                    className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-ink/70 text-white"
                    aria-label="Remove photo"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
              {job.photos.length < 6 && (
                <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line text-ink-soft hover:border-brand-500 hover:text-brand-600">
                  <span className="flex flex-col items-center gap-1 text-xs font-medium">
                    <Camera className="size-5" /> Add
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(e) => addPhotos(e.target.files)}
                  />
                </label>
              )}
            </div>
          </div>
        </Step>
      )}

      {step === 2 && (
        <Step title="How soon do you need someone?">
          <div className="grid gap-3 sm:grid-cols-2">
            {urgencyOptions.map((u) => (
              <Choice key={u.value} selected={job.urgency === u.value} onClick={() => update({ urgency: u.value })}>
                <span className={`block font-semibold ${u.value === "emergency" ? "text-red-600" : ""}`}>{u.label}</span>
                <span className="block text-sm text-ink-soft">{u.detail}</span>
              </Choice>
            ))}
          </div>
          {!emergency && (
            <Field label="Preferred time">
              <div className="flex flex-wrap gap-2">
                {timeWindows.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => update({ timeWindow: w })}
                    className={`rounded-full px-4 py-2 text-sm font-medium ring-1 ${
                      job.timeWindow === w ? "bg-ink text-white ring-ink" : "ring-line hover:ring-ink/30"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </Field>
          )}
        </Step>
      )}

      {step === 3 && (
        <Step title="Where should the pro come?">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Suburb">
              <select value={job.suburb} onChange={(e) => update({ suburb: e.target.value })} className="input">
                <option value="">Choose a suburb</option>
                {suburbs.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Street address">
              <input
                value={job.address}
                onChange={(e) => update({ address: e.target.value })}
                placeholder="12 Main Road"
                className="input"
                autoComplete="street-address"
              />
            </Field>
          </div>
          <Field label="Access notes" hint="Gate code, parking, pets, which unit. Only shared with the pro you book.">
            <input
              value={job.accessNotes}
              onChange={(e) => update({ accessNotes: e.target.value })}
              placeholder="Ring the intercom at gate 2. Friendly dog."
              className="input"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name">
              <input value={job.name} onChange={(e) => update({ name: e.target.value })} className="input" autoComplete="name" />
            </Field>
            <Field label="Mobile number" hint="For updates when your pro is on the way.">
              <input
                value={job.phone}
                onChange={(e) => update({ phone: e.target.value })}
                type="tel"
                className="input"
                autoComplete="tel"
                placeholder="082 123 4567"
              />
            </Field>
          </div>
        </Step>
      )}

      {step === 4 && (
        <Step title="Check your request">
          <dl className="divide-y divide-line rounded-2xl border border-line">
            <Row label="Trade">{trade.name}</Row>
            <Row label="Problem">{fixedJob ? `${fixedJob.name} (${formatMoney(fixedJob.price)} fixed)` : job.problem}</Row>
            {job.description && <Row label="Details">{job.description}</Row>}
            <Row label="Photos">{job.photos.length ? `${job.photos.length} added` : "None"}</Row>
            <Row label="When">
              {urgencyOptions.find((u) => u.value === job.urgency)?.label}
              {!emergency && `, ${job.timeWindow.toLowerCase()}`}
            </Row>
            <Row label="Where">
              {job.address}, {job.suburb}
            </Row>
            <Row label="Contact">
              {job.name}, {job.phone}
            </Row>
            {preferredPro && <Row label="Requested pro">{preferredPro.business}</Row>}
          </dl>
          <p className="text-sm text-ink-soft">
            {fixedJob
              ? "We'll match you with an available pro. You pay only when you confirm the booking."
              : "Local pros will send you quotes. Nothing is charged until you accept one."}
          </p>
        </Step>
      )}

      <div className="mt-8 flex items-center justify-between gap-4">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className="inline-flex items-center gap-1 rounded-full px-4 py-2.5 text-sm font-medium text-ink-soft hover:text-ink"
          >
            <ArrowLeft className="size-4" /> Back
          </button>
        ) : (
          <span />
        )}
        {step < steps.length - 1 ? (
          <button
            type="button"
            disabled={!canContinue}
            onClick={() => setStep(step + 1)}
            className="inline-flex items-center gap-1 rounded-full bg-ink px-6 py-3 font-semibold text-white hover:bg-ink/85 disabled:cursor-not-allowed disabled:opacity-30"
          >
            Continue <ArrowRight className="size-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={submit}
            className={`inline-flex items-center gap-2 rounded-full px-6 py-3 font-semibold text-white disabled:opacity-50 ${
              emergency ? "bg-red-600 hover:bg-red-700" : "bg-brand-500 hover:bg-brand-600"
            }`}
          >
            <Check className="size-4" />
            {fixedJob ? "Find my pro" : emergency ? "Send emergency request" : "Get quotes"}
          </button>
        )}
      </div>
    </div>
  );
}

function Progress({ step }: { step: number }) {
  return (
    <ol className="mb-8 flex gap-2" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s} className="flex-1">
          <span className={`block h-1.5 rounded-full ${i <= step ? "bg-brand-500" : "bg-line"}`} />
          <span className={`mt-2 hidden text-xs sm:block ${i === step ? "font-semibold text-ink" : "text-ink-soft"}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </section>
  );
}

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-2xl p-4 text-left ring-1 transition ${
        selected ? "bg-brand-50 ring-2 ring-brand-500" : "ring-line hover:ring-ink/30"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {hint && <span className="mb-2 block text-sm text-ink-soft">{hint}</span>}
      {children}
    </label>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-4 px-4 py-3 text-sm">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

// Shrinks a photo so a handful fit in localStorage.
async function toThumbnail(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.7);
}
