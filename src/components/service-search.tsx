"use client";

// Free-text "What do you need?" box. Suggests services, common problems,
// fixed-price jobs and pros as you type, and always lets you search for
// exactly what you typed.
import { useMemo, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Combobox, type ComboboxOption, type ComboboxSection } from "./combobox";
import { ServiceIcon } from "./service-icon";
import { formatMoney } from "@/lib/config";
import { closestServices, popularServices, searchCatalog, type Suggestion } from "@/lib/search";
import type { Service } from "@/lib/types";

export type ServiceSearchValue = { q: string; service?: string; job?: string; pro?: string };

type Props = {
  value: ServiceSearchValue;
  onChange: (value: ServiceSearchValue) => void;
  onSubmit?: (value: ServiceSearchValue) => void;
  submitOnPick?: boolean;
  placeholder?: string;
  id?: string;
  label?: string;
  className?: string;
  inputClassName?: string;
  autoFocus?: boolean;
};

const SEARCH_KEY = "search";

function priceText(s: { priceFrom: number; priceUnit: string }) {
  return s.priceUnit === "quote"
    ? `quotes from ${formatMoney(s.priceFrom)}`
    : `from ${formatMoney(s.priceFrom)} ${s.priceUnit}`;
}

type Choice = { option: ComboboxOption; value: ServiceSearchValue };

function icon(service: Service) {
  return <ServiceIcon icon={service.icon} className="size-5" />;
}

function serviceChoice(service: Service): Choice {
  return {
    option: {
      key: `service:${service.slug}`,
      label: service.name,
      detail: `Service · ${priceText(service)}`,
      icon: icon(service),
    },
    value: { q: service.name, service: service.slug },
  };
}

function suggestionChoice(s: Suggestion): Choice {
  switch (s.kind) {
    case "service":
      return serviceChoice(s.service);
    case "problem":
      return {
        option: {
          key: `problem:${s.service.slug}:${s.label}`,
          label: s.label,
          detail: `${s.service.name} · common problem`,
          icon: icon(s.service),
        },
        value: { q: s.label, service: s.service.slug },
      };
    case "job":
      return {
        option: {
          key: `job:${s.service.slug}:${s.job.id}`,
          label: s.job.name,
          detail: `${s.service.name} · fixed price ${formatMoney(s.job.price)}`,
          icon: icon(s.service),
        },
        value: { q: s.job.name, service: s.service.slug, job: s.job.id },
      };
    case "pro":
      return {
        option: {
          key: `pro:${s.pro.slug}`,
          label: s.pro.business,
          detail: `Pro · ${s.service.name}`,
          icon: icon(s.service),
        },
        value: { q: s.pro.business, service: s.pro.service, pro: s.pro.slug },
      };
  }
}

export function ServiceSearch({
  value,
  onChange,
  onSubmit,
  submitOnPick,
  placeholder = "What do you need? e.g. leaking tap, maid, gate motor",
  id,
  label = "What do you need?",
  className,
  inputClassName,
  autoFocus,
}: Props) {
  const query = value.q.trim();

  // Rebuilt only when the text changes, not on every render of the parent.
  const { sections, note, choices } = useMemo(() => {
    const choices = new Map<string, ServiceSearchValue>();
    const section = (key: string, list: Choice[], heading?: string): ComboboxSection => {
      for (const c of list) choices.set(c.option.key, c.value);
      return { key, heading, options: list.map((c) => c.option) };
    };
    if (!query) {
      return { sections: [section("popular", popularServices().map(serviceChoice), "Popular")], note: undefined, choices };
    }
    const searchFor: ComboboxOption = {
      key: SEARCH_KEY,
      label: `Search for “${query}”`,
      detail: "See every service and pro that matches",
      icon: <Search className="size-5" />,
    };
    const matches = searchCatalog(query, 8).map(suggestionChoice);
    if (matches.length) {
      return { sections: [section("matches", matches), { key: "search", options: [searchFor] }], note: undefined, choices };
    }
    const closest = closestServices(query);
    const note: ReactNode = "No exact match.";
    return {
      sections: [
        { key: "search", options: [searchFor] },
        section("closest", closest.list.map(serviceChoice), closest.close ? "Closest services" : "Popular services"),
      ],
      note,
      choices,
    };
  }, [query]);

  function pick(key: string) {
    if (key === SEARCH_KEY) {
      const next = { q: query };
      onChange(next);
      onSubmit?.(next);
      return;
    }
    const next = choices.get(key);
    if (!next) return;
    onChange(next);
    if (submitOnPick) onSubmit?.(next);
  }

  return (
    <Combobox
      id={id}
      label={label}
      value={value.q}
      onValueChange={(q) => onChange({ q })}
      sections={sections}
      note={note}
      onPick={pick}
      onSubmit={onSubmit ? () => onSubmit(value) : undefined}
      icon={<Search className="size-5" />}
      placeholder={placeholder}
      className={className}
      inputClassName={inputClassName}
      autoFocus={autoFocus}
      enterKeyHint="search"
    />
  );
}
