"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

// intro: one line under the tabs on what the list is and what to do with it.
export type LeadTab = { id: string; label: string; count: number; intro?: string; content: ReactNode };

// Tabs over lists the server already rendered, so switching is instant. The
// chosen tab goes in the address (?tab=booked) so a reload keeps it. Each tab
// shows its count above its name, two across on a phone and four on wider
// screens, so no name is cut short; the
// chosen one has the kit's selected look plus a thick bar along its foot.
export function LeadTabs({ tabs, initial }: { tabs: LeadTab[]; initial: string }) {
  const [active, setActive] = useState(tabs.some((t) => t.id === initial) ? initial : tabs[0].id);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const current = tabs.find((t) => t.id === active) ?? tabs[0];

  function choose(index: number, focus = false) {
    const tab = tabs[index];
    setActive(tab.id);
    const url = new URL(window.location.href);
    if (index === 0) url.searchParams.delete("tab");
    else url.searchParams.set("tab", tab.id);
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    if (focus) buttons.current[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    const last = tabs.length - 1;
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : event.key === "ArrowLeft"
          ? (index - 1 + tabs.length) % tabs.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    choose(next, true);
  }

  return (
    <div>
      <div role="tablist" aria-label="Requests" className="grid max-w-2xl grid-cols-2 gap-2 sm:grid-cols-4">
        {tabs.map((tab, i) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              data-testid={`tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => choose(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`flex min-h-16 min-w-0 cursor-pointer flex-col items-center justify-center rounded-input px-1 py-2 text-center text-ink transition ${
                selected
                  ? "border-2 border-brand-600 bg-brand-50 text-heading shadow-[inset_0_-5px_0_var(--color-brand-600)]"
                  : "border-[1.5px] border-control bg-white hover:border-brand-600 hover:bg-brand-50"
              }`}
            >
              <span className="price text-2xl font-extrabold leading-7">{tab.count}</span>
              <span className={`text-[1.0625rem] leading-6 ${selected ? "font-extrabold" : "font-semibold"}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`panel-${tab.id}`}
          aria-labelledby={`tab-${tab.id}`}
          hidden={tab.id !== active}
          className="mt-6"
        >
          {tab === current && tab.count > 0 && tab.intro && <p className="mb-4 text-ink-soft">{tab.intro}</p>}
          {tab.content}
        </div>
      ))}
    </div>
  );
}
