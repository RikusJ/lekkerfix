import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { SearchX, ShieldCheck, ShieldOff, Trash2, Users } from "lucide-react";
import { DashboardHeading } from "@/components/dashboard-shell";
import { ButtonLink, EmptyState, Notice } from "@/components/ui";
import { formatDate } from "@/lib/jobs";
import { cleanSearch, listAccounts, type AccountFilter, type AdminAccount } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { deleteAccount, setRole } from "../actions";
import { ActionForm, ConfirmForm, FormButton } from "../forms";
import {
  AccountBadge,
  BusinessStatusBadge,
  FilterChips,
  linkClass,
  ListFooter,
  ListTools,
  one,
  rowStaticClass,
  RowList,
  SearchBox,
  type SearchParams,
} from "../ui";

export const metadata: Metadata = { title: "Accounts · Admin" };

const filters: { value: AccountFilter; label: string; empty: string }[] = [
  { value: "all", label: "All", empty: "No accounts yet" },
  { value: "customer", label: "Customers", empty: "No customer accounts yet" },
  { value: "admin", label: "Admins", empty: "No admins" },
];

function href(role: AccountFilter, q: string) {
  const params = new URLSearchParams();
  if (role !== "all") params.set("role", role);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/admin/accounts?${qs}` : "/admin/accounts";
}

export default async function AdminAccountsPage({ searchParams }: { searchParams: SearchParams }) {
  // The session read uses the clock, so render at request time first.
  await connection();
  const me = await requireAdmin("/admin/accounts");
  const params = await searchParams;
  const filter = filters.find((f) => f.value === one(params.role)) ?? filters[0];
  const role = filter.value;
  const q = cleanSearch(one(params.q));
  const { accounts, matching, counts } = await listAccounts({ role, q });

  return (
    <>
      <DashboardHeading
        title="Accounts"
        subtitle="Everyone who can log in: customers, business owners and the LekkerFix team."
      />
      {one(params.notice) === "deleted" && (
        <Notice tone="leaf" role="status" className="mb-6">
          The account is deleted.
        </Notice>
      )}

      <ListTools
        q={q}
        clearHref={href(role, "")}
        found={matching}
        filters={
          <FilterChips
            label="Show accounts"
            chips={filters.map((f) => ({
              href: href(f.value, q),
              label: f.label,
              count: counts[f.value],
              active: f.value === role,
            }))}
          />
        }
        search={
          <SearchBox
            action="/admin/accounts"
            q={q}
            label="Search by email or name"
            placeholder="For example: Thabo"
            keep={role === "all" ? {} : { role }}
          />
        }
      />

      {accounts.length ? (
        <RowList label={`Accounts: ${filter.label}`} links={false}>
          {accounts.map((a) => (
            <AccountRow key={a.id} account={a} isMe={a.id === me.id} />
          ))}
        </RowList>
      ) : q ? (
        <EmptyState
          icon={<SearchX />}
          title={`No accounts match “${q}”`}
          actions={
            <ButtonLink href={href(role, "")} variant="secondary">
              Clear search
            </ButtonLink>
          }
        >
          Check the spelling, or search for part of the email address.
        </EmptyState>
      ) : (
        <EmptyState icon={<Users />} title={filter.empty}>
          {role === "customer"
            ? "Customers show up here when they sign up as a Customer. Asking for help without an account doesn't make one."
            : "Accounts show up here when people sign up."}
        </EmptyState>
      )}
      <ListFooter shown={accounts.length} matching={matching} what="accounts" />
    </>
  );
}

// What deleting does to each kind of account.
function deleteWarning(a: AdminAccount) {
  if (a.kind === "customer") return "They can no longer log in. Their open requests are cancelled; the rest stay, without an account.";
  if (a.business) return `They can no longer log in, and ${a.business.name} goes too, with its services and quotes.`;
  return "They can no longer log in.";
}

function AccountRow({ account: a, isMe }: { account: AdminAccount; isMe: boolean }) {
  const customer = a.kind === "customer" && a.role !== "admin";
  return (
    <li className={`${rowStaticClass} flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between`}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="min-w-0 font-bold [overflow-wrap:anywhere]">{a.email || "No email"}</p>
          <AccountBadge role={a.role} kind={a.kind} />
        </div>
        <p className="mt-1 text-ink-soft [overflow-wrap:anywhere]">
          {a.name || "No name"} · Joined <span className="price">{formatDate(a.createdAt)}</span>
        </p>
        {a.business ? (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-ink-soft">Owns</span>
            <Link href={`/admin/businesses/${a.business.id}`} className={linkClass}>
              {a.business.name}
            </Link>
            <BusinessStatusBadge status={a.business.status} />
          </p>
        ) : (
          a.kind === "business" &&
          a.role !== "admin" && <p className="mt-1 text-ink-soft">No business set up yet.</p>
        )}
      </div>

      {isMe ? (
        <p className="text-ink-soft lg:max-w-xs">This is you, so you can&apos;t change or delete it here.</p>
      ) : (
        <div className="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:flex-wrap lg:max-w-md lg:justify-end">
          {/* A customer login never becomes an admin: the action refuses it too. */}
          {!customer && (
            <ActionForm action={setRole}>
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="role" value={a.role === "admin" ? "user" : "admin"} />
              <FormButton
                icon={a.role === "admin" ? <ShieldOff aria-hidden /> : <ShieldCheck aria-hidden />}
                pendingText="Saving…"
              >
                {a.role === "admin" ? "Remove admin" : "Make admin"}
              </FormButton>
            </ActionForm>
          )}
          {a.role !== "admin" && (
            <ConfirmForm
              action={deleteAccount}
              fields={{ id: a.id }}
              label="Delete account"
              icon={<Trash2 aria-hidden />}
              title={<>Delete {a.email || "this account"}?</>}
              warning={<p>{deleteWarning(a)} This can&apos;t be undone.</p>}
              confirmLabel="Yes, delete it"
              pendingText="Deleting…"
            />
          )}
        </div>
      )}
    </li>
  );
}
