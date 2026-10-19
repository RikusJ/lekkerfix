// The login itself, opened from My business: its email, Log out, changing
// the password, the privacy policy and deleting the account (see
// src/components/account-settings.tsx, which customers see on their
// Account tab).
import { AccountSettings } from "@/components/account-settings";
import { RequireAccount } from "@/components/business/require-business";

export default function AccountScreen() {
  return <RequireAccount>{(account) => <AccountSettings account={account} />}</RequireAccount>;
}
