"use client";

// Text input with a suggestion list (WAI-ARIA combobox pattern). The parent
// owns the text and decides what to suggest; this handles keyboard, focus,
// positioning and markup. The list is portalled to <body> so a parent with
// overflow-hidden can't clip it.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, X } from "lucide-react";

export type ComboboxOption = {
  key: string; // unique across all sections
  label: string;
  detail?: string;
  icon?: ReactNode;
};

export type ComboboxSection = {
  key: string;
  heading?: string;
  options: ComboboxOption[];
};

// Moves focus to a box without opening its suggestions when it is a
// combobox, such as when a form takes someone to its first problem (the
// list would cover the message under the box). Any other element is just
// focused.
const quiet = new WeakSet<HTMLElement>();
export function focusQuietly(el: HTMLElement | null | undefined, options?: FocusOptions) {
  if (!el) return;
  quiet.add(el);
  try {
    el.focus(options);
  } finally {
    quiet.delete(el);
  }
}

type Props = {
  label: string;
  value: string;
  onValueChange: (text: string) => void;
  sections: ComboboxSection[];
  onPick: (key: string) => void;
  // Enter with nothing highlighted. Without it, Enter submits the parent form.
  onSubmit?: () => void;
  onFocus?: () => void;
  // picked: focus left because an option was tapped or clicked.
  onBlur?: (picked: boolean) => void;
  note?: ReactNode; // shown above the options
  status?: ReactNode; // small line under the field
  icon?: ReactNode;
  busy?: boolean;
  id?: string;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  autoFocus?: boolean;
  enterKeyHint?: "search" | "go" | "done" | "next";
  // The label above the box (otherwise it is for screen readers only), with
  // "(optional)" and a hint under it, as <Field> lays them out.
  showLabel?: boolean;
  optional?: boolean;
  hint?: ReactNode;
  invalid?: boolean; // marks the box wrong (red edge, aria-invalid)
  describedBy?: string; // id of an error shown outside, such as under the box
};

export function Combobox({
  label,
  value,
  onValueChange,
  sections,
  onPick,
  onSubmit,
  onFocus,
  onBlur,
  note,
  status,
  icon,
  busy,
  id,
  placeholder,
  className,
  inputClassName,
  autoFocus,
  enterKeyHint,
  showLabel = false,
  optional = false,
  hint,
  invalid,
  describedBy,
}: Props) {
  const autoId = useId();
  const inputId = id ?? `combobox${autoId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const listId = `${inputId}-list`;
  const hintId = `${inputId}-hint`;
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  const pickBlur = useRef(false);
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const options = sections.flatMap((s) => s.options);
  const indexOf = new Map(options.map((o, i) => [o.key, i]));
  const activeIndex = activeKey === null ? -1 : (indexOf.get(activeKey) ?? -1);
  const showPopup = open && (options.length > 0 || Boolean(note));

  useEffect(() => {
    mounted.current = true;
  }, []);

  // Fixed position under the field (or above it when there is more room
  // there, such as a field low on a phone screen with the keyboard open).
  const place = useCallback(() => {
    const field = fieldRef.current;
    const popup = popupRef.current;
    if (!field || !popup) return;
    const r = field.getBoundingClientRect();
    const vv = window.visualViewport;
    const viewTop = vv ? vv.offsetTop : 0;
    const viewBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    const below = viewBottom - r.bottom - 12;
    const above = r.top - viewTop - 12;
    const up = below < 200 && above > below;
    // At least 340px wide so suggestions aren't cut off under a narrow
    // field, kept inside the screen.
    const viewWidth = document.documentElement.clientWidth;
    const width = Math.min(Math.max(r.width, 340), viewWidth - 16);
    popup.style.left = `${Math.max(8, Math.min(r.left, viewWidth - 8 - width))}px`;
    popup.style.width = `${width}px`;
    popup.style.maxHeight = `${Math.min(360, Math.max(140, up ? above : below))}px`;
    popup.style.top = up ? `${r.top - 6 - popup.offsetHeight}px` : `${r.bottom + 6}px`;
  }, []);

  useLayoutEffect(() => {
    if (showPopup) place();
  });

  useEffect(() => {
    if (!showPopup) return;
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && popupRef.current?.contains(e.target)) return;
      place();
    };
    const vv = window.visualViewport;
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    vv?.addEventListener("resize", place);
    vv?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
      vv?.removeEventListener("resize", place);
      vv?.removeEventListener("scroll", place);
    };
  }, [showPopup, place]);

  // Touch browsers don't always blur the input when you tap elsewhere.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (fieldRef.current?.contains(target) || popupRef.current?.contains(target)) return;
      setOpen(false);
      setActiveKey(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (showPopup && activeIndex >= 0) {
      document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [showPopup, activeIndex, listId]);

  function close() {
    setOpen(false);
    setActiveKey(null);
  }

  function change(text: string) {
    onValueChange(text);
    setActiveKey(null);
    setOpen(true);
  }

  function pick(option: ComboboxOption, byPointer: boolean) {
    close();
    // A tap or click is done with the field: drop focus so the phone
    // keyboard closes.
    if (byPointer) {
      pickBlur.current = true;
      inputRef.current?.blur();
      pickBlur.current = false;
    }
    onPick(option.key);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        e.preventDefault();
        const n = options.length;
        if (!n) return;
        const down = e.key === "ArrowDown";
        let next: number;
        if (!showPopup) next = down ? 0 : n - 1;
        else if (down) next = activeIndex + 1 >= n ? -1 : activeIndex + 1;
        else next = activeIndex <= -1 ? n - 1 : activeIndex - 1;
        setOpen(true);
        setActiveKey(next < 0 ? null : options[next].key);
        break;
      }
      case "Enter": {
        if (showPopup && activeIndex >= 0) {
          e.preventDefault();
          pick(options[activeIndex], false);
          return;
        }
        close();
        if (onSubmit) {
          e.preventDefault();
          onSubmit();
        }
        break;
      }
      case "Escape": {
        if (showPopup) {
          e.preventDefault();
          e.stopPropagation();
        }
        close();
        break;
      }
      case "Tab":
        close();
        break;
    }
  }

  return (
    <div className={className}>
      <label htmlFor={inputId} className={showLabel ? "label" : "sr-only"}>
        {label}
        {optional && <span className="font-medium text-ink-soft"> (optional)</span>}
      </label>
      {hint && (
        <p id={hintId} className={showLabel ? "hint" : "sr-only"}>
          {hint}
        </p>
      )}
      <div ref={fieldRef} className="relative">
        {icon && (
          <span
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft [&_svg]:size-[1.375rem]"
            aria-hidden
          >
            {icon}
          </span>
        )}
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={showPopup}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPopup && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint={enterKeyHint}
          autoFocus={autoFocus}
          aria-invalid={invalid || undefined}
          aria-describedby={[hint ? hintId : "", describedBy ?? ""].join(" ").trim() || undefined}
          placeholder={placeholder}
          value={value}
          onChange={(e) => change(e.target.value)}
          onKeyDown={onKeyDown}
          onClick={() => setOpen(true)}
          onFocus={(e) => {
            // Not for autoFocus on page load, or focusQuietly: only open
            // when the person acts.
            if (mounted.current && !quiet.has(e.currentTarget)) setOpen(true);
            onFocus?.();
          }}
          onBlur={() => {
            close();
            onBlur?.(pickBlur.current);
          }}
          // Room on the right for the clear button or the spinner, only when
          // one shows, so a placeholder isn't cut short.
          className={["input truncate", (value || busy) && "pr-13!", icon && "pl-[3.125rem]!", inputClassName]
            .filter(Boolean)
            .join(" ")}
        />
        <span className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center">
          {busy ? (
            <LoaderCircle className="m-3 size-5 animate-spin text-ink-soft" aria-label="Loading" />
          ) : (
            value && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Clear"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  change("");
                  inputRef.current?.focus();
                }}
                className="grid size-11 place-items-center rounded-input text-ink-soft transition hover:bg-brand-50 hover:text-ink"
              >
                <X className="size-5" />
              </button>
            )
          )}
        </span>
      </div>
      {status}

      {showPopup &&
        createPortal(
          <div
            ref={popupRef}
            onMouseDown={(e) => e.preventDefault()}
            className="fixed z-40 overflow-y-auto overscroll-contain rounded-card border border-line bg-white p-2 text-left text-ink shadow-panel"
          >
            {note && (
              <p className="px-3 pb-1 pt-2 text-body-sm text-ink-soft" aria-live="polite">
                {note}
              </p>
            )}
            <div id={listId} role="listbox" aria-label={label}>
              {sections.map((section) =>
                section.options.length ? (
                  <ul
                    key={section.key}
                    role={section.heading ? "group" : "presentation"}
                    aria-labelledby={section.heading ? `${listId}-${section.key}` : undefined}
                  >
                    {section.heading && (
                      <li
                        role="presentation"
                        id={`${listId}-${section.key}`}
                        className="px-3 pb-1 pt-3 text-badge font-bold text-ink-soft"
                      >
                        {section.heading}
                      </li>
                    )}
                    {section.options.map((option) => {
                      const i = indexOf.get(option.key) ?? -1;
                      const active = i === activeIndex;
                      return (
                        <li
                          key={option.key}
                          id={`${listId}-${i}`}
                          role="option"
                          aria-selected={active}
                          onClick={() => pick(option, true)}
                          onMouseMove={() => {
                            if (!active) setActiveKey(option.key);
                          }}
                          className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-input px-3 py-2 ${
                            active ? "bg-brand-100 ring-2 ring-inset ring-brand-600" : ""
                          }`}
                        >
                          {option.icon && (
                            <span
                              className={`grid size-10 shrink-0 place-items-center rounded-input ${
                                active ? "bg-white text-brand-700" : "bg-brand-50 text-brand-600"
                              }`}
                              aria-hidden
                            >
                              {option.icon}
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[1.0625rem] font-semibold leading-snug">{option.label}</span>
                            {option.detail && (
                              <span className="block truncate text-badge text-ink-soft">{option.detail}</span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : null,
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
