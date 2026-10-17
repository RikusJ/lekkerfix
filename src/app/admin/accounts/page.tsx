import Link from "next/link";
import type { Metadata } from "next";
import { DashboardHeading } from "@/components/dashboard-shell";
import { formatDate } from "@/lib/jobs";
import { cleanSearch, listAccounts, type AccountFilter, type AdminAccount } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { deleteAccount, setRole } from "../actions";
import { ActionForm, ConfirmForm, SmallButton } from "../forms";
import {
  BusinessStatusBadge,
  Empty,
  FilterTabs,
  ListFooter,
  ListPanel,
  Notice,
  one,
  RoleBadge,
  SearchBox,
  type SearchParams,
} from "../ui";

export const metadata: Metadata = { title: "Accounts · Admin" };

function href(role: AccountFilter, q: string) {
  const params = new URLSearchParams();
  if (role !== "all") params.set("role", role);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/admin/accounts?${qs}` : "/admin/accounts";
}

export default async function AdminAccountsPage({ searchParams }: { searchParams: SearchParams }) {
  const me = await requireAdmin("/admin/accounts");
  const params = await searchParams;
  const role: AccountFilter = one(params.role) === "admin" ? "admin" : "all";
  const q = cleanSearch(one(params.q));
  const { accounts, matching, counts } = await listAccounts({ role, q });

  return (
    <>
      <DashboardHeading
        title="Accounts"
        subtitle="Everyone who can log in: business owners and the LekkerFix team."
      />
      {one(params.notice) === "deleted" && <Notice>The account is deleted.</Notice>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          tabs={[
            { href: href("all", q), label: "All", count: counts.all, active: role === "all" },
            { href: href("admin", q), label: "Admins", count: counts.admin, active: role === "admin" },
          ]}
        />
        <SearchBox
          action="/admin/accounts"
          q={q}
          placeholder="Search by email or name"
          keep={role === "all" ? {} : { role }}
        />
      </div>

      <ListPanel>
        {accounts.length ? (
          <ul className="divide-y divide-line">
            {accounts.map((a) => (
              <li key={a.id}>
                <AccountRow account={a} isMe={a.id === me.id} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-4 sm:p-5">
            <Empty>{q ? `No accounts match "${q}".` : "No accounts here yet."}</Empty>
          </div>
        )}
      </ListPanel>
      <ListFooter shown={accounts.length} matching={matching} what="accounts" />
    </>
  );
}

function AccountRow({ account: a, isMe }: { account: AdminAccount; isMe: boolean }) {
  return (
    <div className="px-4 py-4 sm:px-5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">{a.email || "No email"}</p>
        <RoleBadge role={a.role} />
      </div>
      <p className="mt-0.5 text-sm text-ink-soft [overflow-wrap:anywhere]">
        {a.name || "No name"} · Joined {formatDate(a.createdAt)}
      </p>
      {a.business && (
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink-soft">Owns</span>
          <Link
            href={`/admin/businesses/${a.business.id}`}
            className="min-w-0 font-medium text-brand-700 [overflow-wrap:anywhere] hover:underline"
          >
            {a.business.name}
          </Link>
          <BusinessStatusBadge status={a.business.status} />
        </p>
      )}

      {isMe ? (
        <p className="mt-3 text-sm text-ink-soft">This is you, so you can&apos;t change or delete it here.</p>
      ) : (
        <div className="mt-3 flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap">
          <ActionForm action={setRole}>
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="role" value={a.role === "admin" ? "user" : "admin"} />
            <SmallButton tone="plain">{a.role === "admin" ? "Remove admin" : "Make admin"}</SmallButton>
          </ActionForm>
          {a.role !== "admin" && (
            <ConfirmForm
              action={deleteAccount}
              fields={{ id: a.id }}
              label="Delete account"
              confirmLabel="Yes, delete it"
              pendingText="Deleting…"
              warning={
                <>
                  <p className="font-semibold [overflow-wrap:anywhere]">Delete {a.email || "this account"}?</p>
                  <p className="mt-1">
                    They can no longer log in
                    {a.business
                      ? `, and ${a.business.name} goes too, with its services and quotes`
                      : ""}
                    . This can&apos;t be undone.
                  </p>
                </>
              }
            />
          )}
        </div>
      )}
    </div>
  );
}
