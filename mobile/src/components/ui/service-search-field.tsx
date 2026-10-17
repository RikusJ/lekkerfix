import { useMemo, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { Search } from "lucide-react-native";
import { businessesFor } from "@shared/data";
import { listingPrice } from "@shared/prices";
import { closestServices, popularServices, searchCatalog, type Suggestion } from "@shared/search";
import type { Catalog, Service } from "@shared/types";
import { useCatalog } from "@/lib/catalog";
import { colors } from "@/lib/theme";
import { ServiceIcon } from "./service-icon";
import { SuggestInput, type SuggestOption, type SuggestSection } from "./suggest-input";

// The "What do you need?" box, like the website's <ServiceSearch>
// (src/components/service-search.tsx): suggests services, common problems,
// businesses' own listings and businesses as you type, and always lets
// you search for exactly what was typed.
//
//   const [what, setWhat] = useState<ServiceSearchValue>({ q: "" });
//   <ServiceSearchField value={what} onChange={setWhat} onSubmit={(v) => router.push(findHref({ ...v }))} />

// listing: a business's listing id; pro: a business slug.
export type ServiceSearchValue = { q: string; service?: string; listing?: string; pro?: string };

const SEARCH_KEY = "search";
const ICON = 20;

type Choice = { option: SuggestOption; value: ServiceSearchValue };

function icon(service: Service) {
  return <ServiceIcon icon={service.icon} size={ICON} color={colors.inkSoft} />;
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
        option: { key: `problem:${s.service.slug}:${s.label}`, label: s.label, detail: `${s.service.name} · common problem`, icon: icon(s.service) },
        value: { q: s.label, service: s.service.slug },
      };
    case "listing":
      return {
        option: { key: `listing:${s.listing.id}`, label: s.listing.name, detail: `${s.business.name} · ${listingPrice(s.listing)}`, icon: icon(s.service) },
        value: { q: s.listing.name, service: s.service.slug, listing: s.listing.id, pro: s.business.slug },
      };
    case "business":
      return {
        option: { key: `business:${s.business.slug}`, label: s.business.name, detail: `Pro · ${s.service.name}`, icon: icon(s.service) },
        value: { q: s.business.name, service: s.business.service, pro: s.business.slug },
      };
  }
}

export function ServiceSearchField({
  value,
  onChange,
  onSubmit,
  submitOnPick = false,
  label = "What do you need?",
  hideLabel = false,
  placeholder = "e.g. leaking tap, maid, gate motor",
  hint,
  error,
  autoFocus,
  testID,
  style,
}: {
  value: ServiceSearchValue;
  onChange: (value: ServiceSearchValue) => void;
  // The keyboard's search key, and "Search for ..." in the list.
  onSubmit?: (value: ServiceSearchValue) => void;
  // Picking a suggestion submits straight away.
  submitOnPick?: boolean;
  label?: string;
  hideLabel?: boolean;
  placeholder?: string;
  hint?: ReactNode;
  error?: string | null;
  autoFocus?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const catalog = useCatalog();
  const query = value.q.trim();

  const { sections, note, choices } = useMemo(() => {
    const choices = new Map<string, ServiceSearchValue>();
    const section = (key: string, list: Choice[], heading?: string): SuggestSection => {
      for (const c of list) choices.set(c.option.key, c.value);
      return { key, heading, options: list.map((c) => c.option) };
    };
    if (!query) {
      return {
        sections: [section("popular", popularServices(catalog).map((service) => serviceChoice(catalog, service)), "Popular")],
        note: undefined,
        choices,
      };
    }
    const searchFor: SuggestOption = {
      key: SEARCH_KEY,
      label: `Search for “${query}”`,
      detail: "See every service and pro that matches",
      icon: <Search size={ICON} color={colors.inkSoft} />,
    };
    const matches = searchCatalog(catalog, query, 8).map((s) => suggestionChoice(catalog, s));
    if (matches.length) {
      return { sections: [section("matches", matches), { key: "search", options: [searchFor] }], note: undefined, choices };
    }
    const closest = closestServices(catalog, query);
    return {
      sections: [
        { key: "search", options: [searchFor] },
        section("closest", closest.list.map((service) => serviceChoice(catalog, service)), closest.close ? "Closest services" : "Popular services"),
      ],
      note: "No exact match.",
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
    <SuggestInput
      label={label}
      hideLabel={hideLabel}
      value={value.q}
      onChangeText={(q) => onChange({ q })}
      sections={sections}
      note={note}
      onPick={pick}
      onSubmit={onSubmit ? () => onSubmit(value) : undefined}
      icon={<Search size={ICON} color={colors.inkSoft} />}
      placeholder={placeholder}
      hint={hint}
      error={error}
      autoFocus={autoFocus}
      returnKeyType="search"
      testID={testID}
      style={style}
    />
  );
}
