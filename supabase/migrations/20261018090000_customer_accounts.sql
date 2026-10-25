-- LekkerFix database, part 4: optional customer accounts.
--
-- Run it after the first three files, the same way (SQL Editor, paste, Run).
-- Running it again is safe: it only adds what is missing and never deletes
-- data.
--
-- Customers can still send requests without an account. Those who make one
-- see their requests on any device and get their details filled in.

-- ---------------------------------------------------------------------------
-- Accounts: business (the default, and every account made before this file)
-- or customer, chosen at sign-up and fixed after that.
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists account_type text not null default 'business' check (account_type in ('business', 'customer')),
  -- A customer's details, filled into their next request. Private: only
  -- they and admins can read them.
  add column if not exists phone text not null default '' check (char_length(phone) <= 30),
  add column if not exists address text not null default '' check (char_length(address) <= 200),
  add column if not exists location_label text not null default '' check (char_length(location_label) <= 200),
  add column if not exists lat double precision check (lat between -90 and 90),
  add column if not exists lng double precision check (lng between -180 and 180);

-- A new login's profile, with the kind of account it signed up as. Anything
-- but "customer" is a business account, as before.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, account_type)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    case when new.raw_user_meta_data ->> 'account_type' = 'customer' then 'customer' else 'business' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- People can change their own name and details, never their role, email or
-- kind of account.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_trusted_role() or public.is_admin() then
    return new;
  end if;
  new.role := old.role;
  new.email := old.email;
  new.account_type := old.account_type;
  new.created_at := old.created_at;
  return new;
end;
$$;

-- A customer account can't own a business, however the business is made
-- (the website, the app or Supabase directly).
create or replace function public.businesses_need_business_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.profiles where id = new.owner_id and account_type = 'customer') then
    raise exception 'This is a customer account. Sign up your business with a different email.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists businesses_need_business_account on public.businesses;
create trigger businesses_need_business_account
  before insert or update of owner_id on public.businesses
  for each row execute function public.businesses_need_business_account();

-- ---------------------------------------------------------------------------
-- Requests saved to a customer's account. Only the website's server links
-- them (with the secret key); customers can read their own.
-- ---------------------------------------------------------------------------

alter table public.jobs add column if not exists customer_id uuid references auth.users (id) on delete set null;
create index if not exists jobs_customer_idx on public.jobs (customer_id, created_at desc) where customer_id is not null;

drop policy if exists "Customers read their own requests" on public.jobs;
create policy "Customers read their own requests" on public.jobs
  for select to authenticated
  using (customer_id = auth.uid());

-- Deleting a customer's login, from the website, the app, the admin area or
-- Supabase itself, cancels their requests that aren't booked yet, so
-- businesses stop quoting on them. The rest stay, without an account (the
-- foreign key above clears customer_id), and still open with their links.
create or replace function public.handle_user_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.jobs
     set status = 'cancelled', cancelled_at = now()
   where customer_id = old.id and status = 'open';
  return old;
end;
$$;

drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted
  before delete on auth.users
  for each row execute function public.handle_user_deleted();

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------

-- Table access is unchanged: people read and change their own profile, and
-- read the requests row level security shows them. Nobody but the server
-- writes requests.
grant select, update on public.profiles to authenticated;
grant select on public.jobs to authenticated;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.businesses_need_business_account() from public, anon, authenticated;
revoke execute on function public.handle_user_deleted() from public, anon, authenticated;
