"use client";

// Free-text "What do you need?" box. Suggests services, common problems,
// businesses' own listings and businesses as you type, and always lets you
// search for exactly what you typed.
import { useMemo, type ReactNode } from "react";
import { Search } from "lucide-react";
import { Combobox, type ComboboxOption, type ComboboxSection } from "./combobox";
import { useCatalog } from "./catalog-provider";
import { ServiceIcon } from "./service-icon";
import { businessesFor } from "@/lib/data";
import { listingPrice } from "@/lib/prices";
import { closestServices, popularServices, searchCatalog, type Suggestion } from "@/lib/search";
import type { Catalog, Service } from "@/lib/types";

// listing: a business's listing id; pro: a business slug.
export type ServiceSearchValue = { q: string; service?: string; listing?: string; pro?: string };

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
  showLabel?: boolean;
  optional?: boolean;
  hint?: ReactNode;
  invalid?: boolean;
  describedBy?: string;
};

const SEARCH_KEY = "search";

type Choice = { option: ComboboxOption; value: ServiceSearchValue };

function icon(service: Service) {
  return <ServiceIcon icon={service.icon} className="size-5" />;
}

function serviceChoice(catalog: Catalog, service: Service): Choice {
  const listed = businessesFor(catalog, service.slug).length;
  return {
    option: {
      key: `service:${service.slug}`,
      label: service.name,
      detail: listed ? `Service · ${listed} ${listed === 1 ? "pro" : "pros"} listed` : "Service",
      icon: icon(service),
    },
    value: { q: service.name, service: service.slug },
  };
}

function suggestionChoice(catalog: Catalog, s: Suggestion): Choice {
  switch (s.kind) {
    case "service":
      return serviceChoice(catalog, s.service);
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
    case "listing":
      return {
        option: {
          key: `listing:${s.listing.id}`,
          label: s.listing.name,
          detail: `${s.business.name} · ${listingPrice(s.listing)}`,
          icon: icon(s.service),
        },
        value: { q: s.listing.name, service: s.service.slug, listing: s.listing.id, pro: s.business.slug },
      };
    case "business":
      return {
        option: {
          key: `business:${s.business.slug}`,
          label: s.business.name,
          detail: `Pro · ${s.service.name}`,
          icon: icon(s.service),
        },
        value: { q: s.business.name, service: s.business.service, pro: s.business.slug },
      };
  }
}

export function ServiceSearch({
  value,
  onChange,
  onSubmit,
  submitOnPick,
  placeholder = "For example: leaking tap",
  id,
  label = "What do you need help with?",
  className,
  inputClassName,
  autoFocus,
  showLabel,
  optional,
  hint,
  invalid,
  describedBy,
}: Props) {
  const catalog = useCatalog();
  const query = value.q.trim();

  // Rebuilt only when the text changes, not on every render of the parent.
  const { sections, note, choices } = useMemo(() => {
    const choices = new Map<string, ServiceSearchValue>();
    const section = (key: string, list: Choice[], heading?: string): ComboboxSection => {
      for (const c of list) choices.set(c.option.key, c.value);
      return { key, heading, options: list.map((c) => c.option) };
    };
    if (!query) {
      return { sections: [section("popular", popularServices(catalog).map((service) => serviceChoice(catalog, service)), "Popular")], note: undefined, choices };
    }
    const searchFor: ComboboxOption = {
      key: SEARCH_KEY,
      label: `Search for “${query}”`,
      detail: "See every service and pro that matches",
      icon: <Search className="size-5" />,
    };
    const matches = searchCatalog(catalog, query, 8).map((s) => suggestionChoice(catalog, s));
    if (matches.length) {
      return { sections: [section("matches", matches), { key: "search", options: [searchFor] }], note: undefined, choices };
    }
    const closest = closestServices(catalog, query);
    const note: ReactNode = "No exact match.";
    return {
      sections: [
        { key: "search", options: [searchFor] },
        section("closest", closest.list.map((service) => serviceChoice(catalog, service)), closest.close ? "Closest services" : "Popular services"),
      ],
      note,
      choices,
    };
  }, [catalog, query]);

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
      showLabel={showLabel}
      optional={optional}
      hint={hint}
      invalid={invalid}
      describedBy={describedBy}
    />
  );
}
