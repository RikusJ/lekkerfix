// The name and number used for the last request, so the next one on this
// phone starts with them filled in. Kept only on the phone.
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "lekkerfix.contact.v1";

export type SavedContact = { name: string; phone: string };

export async function loadContact(): Promise<SavedContact | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<SavedContact>) : null;
    if (typeof saved?.name !== "string" || typeof saved.phone !== "string") return null;
    return { name: saved.name, phone: saved.phone };
  } catch {
    return null;
  }
}

export async function saveContact(contact: SavedContact) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(contact)).catch(() => {});
}
