// Launch market settings. The city and currency are placeholders until the
// launch market is decided; change them here and the whole site follows.
export const site = {
  name: "Fixora",
  tagline: "Fix it today, with a pro you can trust",
  city: "Cape Town",
  locale: "en-ZA",
  currency: "ZAR",
  supportEmail: "hello@fixora.example",
};

const money = new Intl.NumberFormat(site.locale, {
  style: "currency",
  currency: site.currency,
  maximumFractionDigits: 0,
});

export function formatMoney(amount: number) {
  return money.format(amount);
}
