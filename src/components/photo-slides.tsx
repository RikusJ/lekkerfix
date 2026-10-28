"use client";

/* eslint-disable @next/next/no-img-element -- photos come from /photos/<id>, already sized */
import { useState } from "react";

// Photos side by side in a row that snaps one at a time, and a dot per
// photo showing which is in view.
export function Slides({ pictures, name }: { pictures: string[]; name: string }) {
  const [at, setAt] = useState(0);
  return (
    <>
      <div
        className="flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          setAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
      >
        {pictures.map((src, i) => (
          <img
            key={src}
            src={src}
            alt={i === 0 ? `Photo from ${name}` : `Photo ${i + 1} from ${name}`}
            className="size-full shrink-0 snap-start object-cover"
            loading="lazy"
            draggable={false}
          />
        ))}
      </div>
      {pictures.length > 1 && (
        <span className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center gap-1.5" aria-hidden>
          {pictures.map((src, i) => (
            <span key={src} className={`size-1.5 rounded-full ${i === at ? "bg-white" : "bg-white/55"} shadow-[0_0_2px_rgb(0_0_0/0.4)]`} />
          ))}
        </span>
      )}
    </>
  );
}
