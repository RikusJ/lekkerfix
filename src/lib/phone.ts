// Phone numbers as links (to call, to open a WhatsApp chat) and as text.

// "0824455667" -> "082 445 5667", the way people read a number out. South
// African and Namibian mobile numbers are both 10 digits starting with 0.
// "+27 82 445 5667" style for international numbers; anything else as typed.
export function formatPhone(phone: string) {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (/^0\d{9}$/.test(digits)) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  if (trimmed.startsWith("+") && /^\d{11}$/.test(digits)) {
    return `+${digits.slice(0, 2)} ${digits.slice(2, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return trimmed;
}

export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

// "082 123 4567" -> "27821234567" for a wa.me link; other formats get none.
export function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (/^0\d{9}$/.test(digits)) return `27${digits.slice(1)}`;
  if (/^27\d{9}$/.test(digits)) return digits;
  return null;
}

export function whatsappHref(phone: string, text?: string) {
  const number = whatsappNumber(phone);
  if (!number) return null;
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
