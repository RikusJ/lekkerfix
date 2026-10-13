import type { BookingType } from "@/lib/types";

// How a service is booked, worded for the admin form and list.
export const bookingOptions: { value: BookingType; label: string; hint: string }[] = [
  {
    value: "callout",
    label: "Call-out",
    hint: "Someone comes out to fix a problem, often urgently. A call-out fee plus time and parts.",
  },
  {
    value: "visit",
    label: "Visits",
    hint: "Booked by the visit or the hour, often every week. Customers pick a date.",
  },
  {
    value: "quote",
    label: "Quote",
    hint: "Priced per job, after photos or a site visit. Customers compare quotes.",
  },
];

export const bookingLabels = Object.fromEntries(bookingOptions.map((o) => [o.value, o.label])) as Record<
  BookingType,
  string
>;
