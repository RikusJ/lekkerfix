-- LekkerFix database, part 9: business subscriptions.
--
-- Run it after the first eight files, the same way (SQL Editor, paste, Run).
-- Running it again is safe: it only adds what is missing and never deletes
-- data. It changes no existing table or column: it adds new tables, plus
-- policies and triggers on them only.
--
-- Businesses pay LekkerFix a monthly plan: Solo (R 80, one person) or Team
-- (R 120, two or more people). Payments go through PayFast's hosted
-- checkout; LekkerFix never sees or stores card details. How it works:
-- docs/subscriptions.md.
--
-- - subscription_plans: the plans and their prices (the website shows the
--   same values from src/lib/subscriptions.ts: change both together).
-- - business_members: the people who work in a business besides its owner
--   (names only, no logins), so a plan can count them.
-- - business_subscriptions: one row per subscription, at most one live one
--   per business, with the PayFast reference, paid-up-to date, grace period
--   and cancellation details. Any payment provider (PayFast now, Apple or
--   Google later, or one set by the LekkerFix team) fills in the same row.
-- - subscription_payments: each payment PayFast reports, paid or failed.
-- - payment_events: every PayFast notification, once, so a repeated
--   notification is never applied twice.
--
-- Who can see what: a business owner reads their own subscription, payments
-- and team (row level security); admins read everything. Only the website's
-- server (secret key) writes subscriptions, payments and events, after
-- checking with PayFast. Customers never see any of it.

-- ---------------------------------------------------------------------------
-- Plans
-- ---------------------------------------------------------------------------

create table if not exists public.subscription_plans (
  code text primary key check (code ~ '^[a-z]+$' and char_length(code) <= 20),
  name text not null check (char_length(name) between 2 and 40),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'ZAR' check (currency = 'ZAR'),
  billing_interval text not null default 'month' check (billing_interval = 'month'),
  -- People who work in the business, the owner included. Null: no limit.
  max_people integer check (max_people is null or max_people >= 1),
  active boolean not null default true,
  position integer not null default 0
);

insert into public.subscription_plans (code, name, amount_cents, max_people, position) values
  ('solo', 'Solo', 8000, 1, 0),
  ('team', 'Team', 12000, null, 1)
on conflict (code) do update
  set name = excluded.name, amount_cents = excluded.amount_cents, max_people = excluded.max_people, position = excluded.position;

-- ---------------------------------------------------------------------------
-- Subscriptions
-- ---------------------------------------------------------------------------

create table if not exists public.business_subscriptions (
  id uuid primary key default gen_random_uuid(),
  -- Kept (without the business) if the business is deleted, as a record of
  -- what was paid.
  business_id uuid references public.businesses (id) on delete set null,
  business_name text not null default '' check (char_length(business_name) <= 80),
  plan_code text not null references public.subscription_plans (code),
  -- The monthly price this subscription is charged.
  amount_cents integer not null check (amount_cents > 0),
  provider text not null default 'payfast' check (provider in ('payfast', 'apple', 'google', 'manual')),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'payment_failed', 'past_due', 'suspended', 'cancelled')),
  -- Our reference for the checkout (PayFast's m_payment_id).
  checkout_ref uuid not null unique default gen_random_uuid(),
  -- The provider's subscription id: PayFast's token.
  provider_ref text check (provider_ref is null or char_length(provider_ref) <= 100),
  -- A move to a cheaper plan, applied at the next payment.
  pending_plan_code text references public.subscription_plans (code),
  current_period_start timestamptz,
  -- Paid up to.
  current_period_end timestamptz,
  next_billing_date date,
  failed_payments integer not null default 0 check (failed_payments >= 0),
  last_failed_at timestamptz,
  -- Paid features keep working until then while a payment is late.
  grace_until timestamptz,
  suspended_at timestamptz,
  cancel_at_period_end boolean not null default false,
  cancel_requested_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by text check (cancelled_by in ('business', 'admin', 'provider', 'system')),
  cancel_reason text not null default '' check (char_length(cancel_reason) <= 300),
  activated_at timestamptz,
  -- Goes up with every change, so two changes at once can't overwrite each
  -- other (see apply_subscription_change below).
  version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- At most one live subscription per business, so a second checkout can't
-- create a second subscription.
create unique index if not exists business_subscriptions_one_live
  on public.business_subscriptions (business_id)
  where status <> 'cancelled' and business_id is not null;
create unique index if not exists business_subscriptions_provider_ref
  on public.business_subscriptions (provider, provider_ref)
  where provider_ref is not null;
create index if not exists business_subscriptions_business_idx on public.business_subscriptions (business_id, created_at desc);
create index if not exists business_subscriptions_status_idx on public.business_subscriptions (status);

drop trigger if exists business_subscriptions_updated_at on public.business_subscriptions;
create trigger business_subscriptions_updated_at
  before update on public.business_subscriptions
  for each row execute function public.set_updated_at();

-- Subscriptions belong to businesses, never to customer accounts. A business
-- can only be owned by a business account already (part 4), so this keeps a
-- subscription from pointing at anything else.
create or replace function public.subscriptions_need_business()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.business_id is not null and (tg_op = 'INSERT' or new.business_id is distinct from old.business_id) then
    if not exists (
      select 1
        from public.businesses b
        join public.profiles p on p.id = b.owner_id
       where b.id = new.business_id and p.account_type = 'business'
    ) then
      raise exception 'Subscriptions are for business accounts only.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists subscriptions_need_business on public.business_subscriptions;
create trigger subscriptions_need_business
  before insert or update on public.business_subscriptions
  for each row execute function public.subscriptions_need_business();

-- ---------------------------------------------------------------------------
-- Payments: what PayFast reported, never card details.
-- ---------------------------------------------------------------------------

create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.business_subscriptions (id) on delete cascade,
  business_id uuid references public.businesses (id) on delete set null,
  provider text not null check (provider in ('payfast', 'apple', 'google', 'manual')),
  -- PayFast's pf_payment_id.
  provider_payment_id text not null check (char_length(provider_payment_id) <= 100),
  status text not null check (status in ('complete', 'failed')),
  plan_code text references public.subscription_plans (code),
  amount_cents integer not null,
  fee_cents integer,
  net_cents integer,
  -- The month it paid for.
  period_start timestamptz,
  period_end timestamptz,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- The same payment is recorded once, however often it's reported.
create unique index if not exists subscription_payments_once
  on public.subscription_payments (provider, provider_payment_id, status);
create index if not exists subscription_payments_subscription_idx on public.subscription_payments (subscription_id, occurred_at desc);
create index if not exists subscription_payments_business_idx on public.subscription_payments (business_id, occurred_at desc);

-- ---------------------------------------------------------------------------
-- Payment notifications, each kept once.
-- ---------------------------------------------------------------------------

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('payfast', 'apple', 'google', 'manual')),
  -- What makes a notification the same one again: for PayFast, the payment
  -- id and its status. Empty for notifications that failed the checks, so
  -- a forged one can't block the real one.
  event_key text check (event_key is null or char_length(event_key) <= 200),
  kind text not null default '' check (char_length(kind) <= 40),
  subscription_id uuid references public.business_subscriptions (id) on delete set null,
  -- received: being handled; processed: applied; ignored: nothing to
  -- change; rejected: failed the checks; failed: an error, to try again.
  status text not null default 'received' check (status in ('received', 'processed', 'ignored', 'rejected', 'failed')),
  detail text not null default '' check (char_length(detail) <= 500),
  -- The notification's fields (no card details: PayFast sends none). Only
  -- admins can read them.
  payload jsonb not null default '{}'::jsonb,
  attempts integer not null default 1,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

create unique index if not exists payment_events_once on public.payment_events (provider, event_key) where event_key is not null;
create index if not exists payment_events_received_idx on public.payment_events (received_at desc);
create index if not exists payment_events_subscription_idx on public.payment_events (subscription_id);

-- ---------------------------------------------------------------------------
-- People in a business
-- ---------------------------------------------------------------------------

create table if not exists public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  role text not null default '' check (char_length(role) <= 60),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists business_members_business_idx on public.business_members (business_id, created_at);

drop trigger if exists business_members_updated_at on public.business_members;
create trigger business_members_updated_at
  before update on public.business_members
  for each row execute function public.set_updated_at();

-- A plan's limit on people: the owner counts as one, plus each active
-- member. While a move to a smaller plan is waiting, the smaller limit
-- applies. With no live subscription there's no limit (the plan is chosen to
-- fit when subscribing). Max 50 members either way.
create or replace function public.limit_business_members()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_max integer;
  v_active integer;
begin
  if not new.active then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.active and old.business_id = new.business_id then
    return new;
  end if;
  -- One change at a time per business, so the count is exact.
  perform 1 from public.businesses where id = new.business_id for update;
  select count(*) into v_active
    from public.business_members
   where business_id = new.business_id and active and id <> new.id;
  if v_active >= 50 then
    raise exception 'A business can list up to 50 people.' using errcode = 'check_violation';
  end if;
  select least(p.max_people, pp.max_people) into v_max
    from public.business_subscriptions s
    join public.subscription_plans p on p.code = s.plan_code
    left join public.subscription_plans pp on pp.code = s.pending_plan_code
   where s.business_id = new.business_id and s.status not in ('cancelled', 'pending');
  if v_max is not null and v_active + 2 > v_max then
    raise exception 'Your plan covers % %. Move to the Team plan to add more people.', v_max, case when v_max = 1 then 'person' else 'people' end
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists limit_business_members on public.business_members;
create trigger limit_business_members
  before insert or update on public.business_members
  for each row execute function public.limit_business_members();

-- ---------------------------------------------------------------------------
-- Applying a change: the subscription and its payment together, or neither.
-- p_patch holds the columns to change (as JSON), p_payment the payment to
-- record (or null). Returns 'applied', 'stale' (the subscription changed
-- since it was read: read it again and retry) or 'duplicate' (that payment
-- is already recorded, so nothing was changed).
-- ---------------------------------------------------------------------------

create or replace function public.apply_subscription_change(
  p_id uuid,
  p_version integer,
  p_patch jsonb,
  p_payment jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted integer := 0;
begin
  if p_payment is not null then
    insert into public.subscription_payments (
      subscription_id, business_id, provider, provider_payment_id, status, plan_code,
      amount_cents, fee_cents, net_cents, period_start, period_end, occurred_at
    )
    select r.subscription_id, r.business_id, r.provider, r.provider_payment_id, r.status, r.plan_code,
           r.amount_cents, r.fee_cents, r.net_cents, r.period_start, r.period_end, coalesce(r.occurred_at, now())
      from jsonb_populate_record(null::public.subscription_payments, p_payment) r
    on conflict (provider, provider_payment_id, status) do nothing;
    get diagnostics v_inserted = row_count;
    if v_inserted = 0 then
      return 'duplicate';
    end if;
  end if;

  if p_patch is null or p_patch = '{}'::jsonb then
    return 'applied';
  end if;

  update public.business_subscriptions s
     set (plan_code, amount_cents, status, provider_ref, pending_plan_code, current_period_start,
          current_period_end, next_billing_date, failed_payments, last_failed_at, grace_until,
          suspended_at, cancel_at_period_end, cancel_requested_at, cancelled_at, cancelled_by,
          cancel_reason, activated_at, version) =
         (select r.plan_code, r.amount_cents, r.status, r.provider_ref, r.pending_plan_code, r.current_period_start,
                 r.current_period_end, r.next_billing_date, r.failed_payments, r.last_failed_at, r.grace_until,
                 r.suspended_at, r.cancel_at_period_end, r.cancel_requested_at, r.cancelled_at, r.cancelled_by,
                 r.cancel_reason, r.activated_at, s.version + 1
            from jsonb_populate_record(s, p_patch) r)
   where s.id = p_id and s.version = p_version;
  if not found then
    -- Undo the payment above too.
    raise exception 'stale' using errcode = 'LF409';
  end if;
  return 'applied';
exception
  when sqlstate 'LF409' then
    return 'stale';
end;
$$;

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------

alter table public.subscription_plans enable row level security;
alter table public.business_subscriptions enable row level security;
alter table public.subscription_payments enable row level security;
alter table public.payment_events enable row level security;
alter table public.business_members enable row level security;

drop policy if exists "Plans are public" on public.subscription_plans;
create policy "Plans are public" on public.subscription_plans
  for select to anon, authenticated
  using (active or public.is_admin());

drop policy if exists "Owners read their subscriptions" on public.business_subscriptions;
create policy "Owners read their subscriptions" on public.business_subscriptions
  for select to authenticated
  using (public.owns_business(business_id) or public.is_admin());

drop policy if exists "Owners read their payments" on public.subscription_payments;
create policy "Owners read their payments" on public.subscription_payments
  for select to authenticated
  using (public.owns_business(business_id) or public.is_admin());

drop policy if exists "Admins read payment events" on public.payment_events;
create policy "Admins read payment events" on public.payment_events
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Owners manage their team" on public.business_members;
create policy "Owners manage their team" on public.business_members
  for all to authenticated
  using (public.owns_business(business_id) or public.is_admin())
  with check (public.owns_business(business_id) or public.is_admin());

revoke all on public.subscription_plans, public.business_subscriptions, public.subscription_payments,
  public.payment_events, public.business_members from anon, authenticated;
grant select on public.subscription_plans to anon, authenticated;
grant select on public.business_subscriptions, public.subscription_payments, public.payment_events to authenticated;
grant select, insert, update, delete on public.business_members to authenticated;
grant all on public.subscription_plans, public.business_subscriptions, public.subscription_payments,
  public.payment_events, public.business_members to service_role;

revoke execute on function public.apply_subscription_change(uuid, integer, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.apply_subscription_change(uuid, integer, jsonb, jsonb) to service_role;
revoke execute on function public.subscriptions_need_business() from public, anon, authenticated;
revoke execute on function public.limit_business_members() from public, anon, authenticated;
