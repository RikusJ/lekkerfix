"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type LeadTab = { id: string; label: string; count: number; content: ReactNode };

// Tabs over lists the server already rendered, so switching is instant. The
// chosen tab goes in the address (?tab=quoted) so a reload keeps it.
export function LeadTabs({ tabs, initial }: { tabs: LeadTab[]; initial: string }) {
  const [active, setActive] = useState(tabs.some((t) => t.id === initial) ? initial : tabs[0].id);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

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
      <div className="-mx-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <div role="tablist" aria-label="Requests" className="flex w-max gap-1 rounded-full bg-white p-1 ring-1 ring-line">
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
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => choose(i)}
                onKeyDown={(e) => onKeyDown(e, i)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
                  selected ? "bg-ink text-white" : "text-ink-soft hover:text-ink"
                }`}
              >
                {tab.label}
                <span
                  className={`min-w-5 rounded-full px-1.5 text-center text-xs ${
                    selected ? "bg-white/20 text-white" : "bg-canvas text-ink-soft"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`panel-${tab.id}`}
          aria-labelledby={`tab-${tab.id}`}
          hidden={tab.id !== active}
          className="mt-4"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
