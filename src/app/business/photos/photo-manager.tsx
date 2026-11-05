"use client";

/* eslint-disable @next/next/no-img-element -- the business's own photos, from /photos/<id> */
import { useRef, useState, useTransition } from "react";
import { ArrowUpRight, Camera, ImagePlus, Lightbulb, Trash2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { PhotoStrip } from "@/components/business-photos";
import { Panel } from "@/components/dashboard-shell";
import { Button, ButtonLink, Notice } from "@/components/ui";
import { shrinkPhoto } from "@/lib/shrink-photo";
import type { OwnPhotos, PhotoKind } from "@/lib/server/photos";
import { addBusinessPhoto, deleteBusinessPhoto } from "../actions";

// Kept a little under the database's limit (600,000 characters).
const MAX_CHARS = 580_000;
const LARGEST: Record<PhotoKind, number> = { logo: 512, cover: 1600, work: 1280 };

type Info = { name: string; color: string; slug: string; live: boolean };

// The business's logo, cover photo and photos of its work, each shrunk in
// the browser before it's sent, with a preview of the card customers see.
export function PhotoManager({ business, photos, maxWork }: { business: Info; photos: OwnPhotos; maxWork: number }) {
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const room = maxWork - photos.work.length;

  function upload(kind: PhotoKind, files: File[]) {
    setError(null);
    setBusy(kind);
    start(async () => {
      for (const file of files) {
        let data: string;
        try {
          data = await shrinkPhoto(file, MAX_CHARS, LARGEST[kind]);
        } catch {
          setError("We couldn't read that photo. Try a JPG or PNG.");
          continue;
        }
        const result = await addBusinessPhoto(kind, data);
        if (result.error) {
          setError(result.error);
          break;
        }
      }
      setBusy(null);
    });
  }

  function remove(id: string) {
    setError(null);
    setBusy(id);
    start(async () => {
      const result = await deleteBusinessPhoto(id);
      if (result.error) setError(result.error);
      setBusy(null);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-6">
        {error && (
          <Notice tone="alarm" role="alert">
            {error}
          </Notice>
        )}

        <Panel>
          <h2 className="heading-3">Your logo</h2>
          <p className="mt-1 text-ink-soft">Shown next to your name wherever customers see you. A square picture works best.</p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Avatar name={business.name} color={business.color} logo={photos.logo?.url} size="size-24 text-2xl" />
            <div className="flex flex-wrap gap-3">
              <PickButton
                label={photos.logo ? "Change logo" : "Add your logo"}
                loading={pending && busy === "logo"}
                onPick={(files) => upload("logo", files.slice(0, 1))}
              />
              {photos.logo && (
                <Button variant="tertiary" iconStart={<Trash2 />} loading={pending && busy === photos.logo.id} onClick={() => remove(photos.logo!.id)}>
                  Remove
                </Button>
              )}
            </div>
          </div>
        </Panel>

        <Panel>
          <h2 className="heading-3">Cover photo</h2>
          <p className="mt-1 text-ink-soft">The big photo at the top of your card and your page. Your best finished job, in good light.</p>
          <div className="mt-4 overflow-hidden rounded-card border border-line bg-sand">
            {photos.cover ? (
              <img src={photos.cover.url} alt="Your cover photo" className="aspect-[16/9] w-full object-cover" />
            ) : (
              <div className="grid aspect-[16/9] w-full place-items-center text-ink-soft">
                <span className="flex flex-col items-center gap-2">
                  <Camera className="size-10" aria-hidden />
                  No cover photo yet
                </span>
              </div>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <PickButton
              label={photos.cover ? "Change cover photo" : "Add a cover photo"}
              loading={pending && busy === "cover"}
              onPick={(files) => upload("cover", files.slice(0, 1))}
              primary={!photos.cover}
            />
            {photos.cover && (
              <Button variant="tertiary" iconStart={<Trash2 />} loading={pending && busy === photos.cover.id} onClick={() => remove(photos.cover!.id)}>
                Remove
              </Button>
            )}
          </div>
        </Panel>

        <Panel>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 className="heading-3">Photos of your work</h2>
            <p className="font-semibold text-ink-soft">
              <span className="tabular-nums">
                {photos.work.length} of {maxWork}
              </span>
            </p>
          </div>
          <p className="mt-1 text-ink-soft">Before and after shots, finished jobs, your van or your team at work.</p>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.work.map((p, i) => (
              <li key={p.id} className="min-w-0">
                <img src={p.url} alt={`Work photo ${i + 1}`} className="aspect-square w-full rounded-input border border-line object-cover" />
                <Button
                  variant="secondary"
                  iconStart={<Trash2 />}
                  loading={pending && busy === p.id}
                  onClick={() => remove(p.id)}
                  className="mt-2 w-full"
                  aria-label={`Remove work photo ${i + 1}`}
                >
                  Remove
                </Button>
              </li>
            ))}
            {room > 0 && (
              <li className="min-w-0">
                <PickTile loading={pending && busy === "work"} onPick={(files) => upload("work", files.slice(0, room))} />
              </li>
            )}
          </ul>
        </Panel>
      </div>

      <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
        <h2 className="heading-3">How customers see you</h2>
        <div className="overflow-hidden rounded-card border border-line bg-white shadow-panel">
          <PhotoStrip
            business={{
              name: business.name,
              color: business.color,
              logo: photos.logo?.url ?? null,
              cover: photos.cover?.url ?? null,
              photos: photos.work.map((p) => p.url),
            }}
            className="h-36"
          />
          <div className="flex items-center gap-3 p-4">
            <Avatar name={business.name} color={business.color} logo={photos.logo?.url} size="-mt-10 size-16 text-xl ring-4 ring-white" />
            <p className="min-w-0 text-lg font-extrabold leading-snug [overflow-wrap:anywhere]">{business.name}</p>
          </div>
        </div>
        {business.live && (
          <ButtonLink href={`/pros/${business.slug}`} target="_blank" variant="secondary" icon={<ArrowUpRight aria-hidden />}>
            See your public page
          </ButtonLink>
        )}
        <Notice tone="sand" icon={<Lightbulb />} title="Tips for great photos">
          <ul className="list-disc space-y-1 pl-5">
            <li>Use daylight, and hold your phone sideways.</li>
            <li>Show the finished job, tidy and clean.</li>
            <li>Leave out customers&apos; faces, house numbers and number plates.</li>
          </ul>
        </Notice>
      </aside>
    </div>
  );
}

function useFilePicker(onPick: (files: File[]) => void, multiple: boolean) {
  const ref = useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      multiple={multiple}
      tabIndex={-1}
      aria-hidden
      className="sr-only"
      onChange={(e) => {
        const files = [...(e.target.files ?? [])];
        e.target.value = "";
        if (files.length) onPick(files);
      }}
    />
  );
  return { open: () => ref.current?.click(), input };
}

function PickButton({
  label,
  loading,
  onPick,
  primary = false,
}: {
  label: string;
  loading: boolean;
  onPick: (files: File[]) => void;
  primary?: boolean;
}) {
  const picker = useFilePicker(onPick, false);
  return (
    <>
      <Button
        variant={primary ? "primary" : "secondary"}
        iconStart={<ImagePlus />}
        loading={loading}
        loadingText="Uploading…"
        onClick={picker.open}
      >
        {label}
      </Button>
      {picker.input}
    </>
  );
}

function PickTile({ loading, onPick }: { loading: boolean; onPick: (files: File[]) => void }) {
  const picker = useFilePicker(onPick, true);
  return (
    <>
      <button
        type="button"
        onClick={picker.open}
        disabled={loading}
        className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-input border-2 border-dashed border-control bg-white px-2 text-center font-bold text-brand-700 transition hover:border-brand-600 hover:bg-brand-50 disabled:cursor-wait"
        data-testid="add-work-photos"
      >
        <ImagePlus className="size-8" aria-hidden />
        {loading ? "Uploading…" : "Add photos"}
      </button>
      {picker.input}
    </>
  );
}
