-- LekkerFix database: accounts, businesses, their services, customer requests
-- and quotes, plus the list of service categories.
--
-- Run it once in your Supabase project: SQL Editor, New query, paste this
-- whole file, Run. Running it again is safe: it only adds what is missing and
-- never deletes data.
--
-- Who can see what:
-- - The website's server reads public listings and handles customer requests
--   with the secret key, and only ever sends public fields to the browser.
-- - Signed-in business owners can read and change their own business and
--   services. Admins can read and change everything.
-- - Nothing is readable with the public (publishable) key on its own.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- True when the request runs with the secret key or from the SQL editor,
-- which may change protected columns.
create or replace function public.is_trusted_role()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('service_role', 'postgres', 'supabase_admin');
$$;

-- ---------------------------------------------------------------------------
-- Service categories (Plumbing, Domestic workers, ...). Admins manage them;
-- businesses pick from them.
-- ---------------------------------------------------------------------------

create table if not exists public.categories (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name text not null check (char_length(name) between 2 and 60),
  pro_noun text not null check (char_length(pro_noun) between 2 and 60),
  group_slug text not null check (group_slug in ('repairs', 'home-help', 'outdoor', 'install', 'moving')),
  icon text not null default 'hand-helping' check (char_length(icon) <= 40),
  blurb text not null default '' check (char_length(blurb) <= 160),
  -- Words people type for this service, including misspellings and local terms.
  keywords text[] not null default '{}',
  -- callout: someone comes out to fix a problem; visit: booked by the visit or
  -- hour, often recurring; quote: priced per job after photos or a site visit.
  booking text not null default 'quote' check (booking in ('callout', 'visit', 'quote')),
  emergency boolean not null default false,
  -- Common problems or requests offered as shortcuts; the last is "Something else".
  problems text[] not null default '{}',
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Accounts. One profile per Supabase Auth user, created automatically.
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '' check (char_length(full_name) <= 120),
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120))
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- Accounts created before this file was run.
insert into public.profiles (id, email)
select id, coalesce(email, '') from auth.users
on conflict (id) do nothing;

-- People can change their own name, never their role or email.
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
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ---------------------------------------------------------------------------
-- Businesses. One per owner account. New businesses wait for an admin to
-- approve them before they appear on the site.
-- ---------------------------------------------------------------------------

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name text not null check (char_length(name) between 2 and 80),
  contact_name text not null check (char_length(contact_name) between 2 and 80),
  -- Private: shown to customers only once they book this business.
  phone text not null default '' check (char_length(phone) <= 30),
  email text not null default '' check (char_length(email) <= 200),
  -- Main service; more come from the categories of their listings.
  category text not null references public.categories (slug),
  bio text not null default '' check (char_length(bio) <= 2000),
  base_label text not null default '' check (char_length(base_label) <= 200),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  radius_km integer not null default 20 check (radius_km between 1 and 300),
  years_experience integer check (years_experience between 0 and 80),
  languages text[] not null default '{}',
  licence text not null default '' check (char_length(licence) <= 120),
  insured_for text not null default '' check (char_length(insured_for) <= 120),
  emergency boolean not null default false,
  color text not null default 'bg-orange-500' check (color ~ '^bg-[a-z]+-[0-9]{3}$'),
  -- Set by admins only.
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  id_checked boolean not null default false,
  background_checked boolean not null default false,
  licence_checked boolean not null default false,
  insurance_checked boolean not null default false,
  admin_note text not null default '' check (char_length(admin_note) <= 2000),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists businesses_status_idx on public.businesses (status);
create index if not exists businesses_category_idx on public.businesses (category);

-- Owners edit their details; only admins change status, checks, the admin
-- note and the web address.
create or replace function public.protect_business_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_trusted_role() or public.is_admin() then
    if new.status = 'approved' and (tg_op = 'INSERT' or old.status <> 'approved') then
      new.approved_at := coalesce(new.approved_at, now());
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.id_checked := false;
    new.background_checked := false;
    new.licence_checked := false;
    new.insurance_checked := false;
    new.admin_note := '';
    new.approved_at := null;
  else
    new.owner_id := old.owner_id;
    new.slug := old.slug;
    new.status := old.status;
    new.id_checked := old.id_checked;
    new.background_checked := old.background_checked;
    new.licence_checked := old.licence_checked;
    new.insurance_checked := old.insurance_checked;
    new.admin_note := old.admin_note;
    new.approved_at := old.approved_at;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_business_columns on public.businesses;
create trigger protect_business_columns
  before insert or update on public.businesses
  for each row execute function public.protect_business_columns();

drop trigger if exists businesses_updated_at on public.businesses;
create trigger businesses_updated_at
  before update on public.businesses
  for each row execute function public.set_updated_at();

create or replace function public.owns_business(business uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.businesses where id = business and owner_id = auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Listings: the services a business offers, with its own prices.
-- ---------------------------------------------------------------------------

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  category text not null references public.categories (slug),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 600),
  -- fixed: bookable at this price; from: starting price; hourly: per hour;
  -- quote: price given per job.
  price_type text not null check (price_type in ('fixed', 'from', 'hourly', 'quote')),
  price integer check (price between 0 and 10000000),
  duration text not null default '' check (char_length(duration) <= 60),
  active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_price_needed check (price_type = 'quote' or price is not null)
);

create index if not exists listings_business_idx on public.listings (business_id);
create index if not exists listings_category_idx on public.listings (category);

drop trigger if exists listings_updated_at on public.listings;
create trigger listings_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

drop trigger if exists categories_updated_at on public.categories;
create trigger categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Customer requests (jobs) and the quotes businesses send for them. Customers
-- don't need an account: the job's id is the private link to it.
-- ---------------------------------------------------------------------------

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  category text not null references public.categories (slug),
  title text not null check (char_length(title) between 1 and 120),
  problem text not null default '' check (char_length(problem) <= 120),
  description text not null default '' check (char_length(description) <= 4000),
  -- A business's listing the customer booked, copied so the booking keeps
  -- its price if the listing changes later.
  listing_id uuid references public.listings (id) on delete set null,
  listing_name text check (char_length(listing_name) <= 80),
  listing_price integer,
  listing_price_type text check (listing_price_type in ('fixed', 'from', 'hourly', 'quote')),
  listing_duration text check (char_length(listing_duration) <= 60),
  -- The business the customer asked for. Only they see the request until
  -- the customer opens it up to others.
  business_id uuid references public.businesses (id) on delete set null,
  urgency text check (urgency in ('emergency', 'today', 'asap', 'week', 'month', 'flexible')),
  time_window text not null default '' check (char_length(time_window) <= 60),
  visit_frequency text check (visit_frequency in ('once', 'weekly', 'fortnightly', 'monthly')),
  visit_date date,
  visit_hours numeric(4, 1) check (visit_hours > 0 and visit_hours <= 24),
  location_label text not null check (char_length(location_label) between 1 and 200),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  -- Private: shared only with the business the customer books.
  address text not null default '' check (char_length(address) <= 200),
  access_notes text not null default '' check (char_length(access_notes) <= 400),
  customer_name text not null check (char_length(customer_name) between 1 and 80),
  customer_phone text not null check (char_length(customer_phone) between 5 and 30),
  status text not null default 'open' check (status in ('open', 'booked', 'done', 'cancelled')),
  accepted_quote_id uuid,
  booked_at timestamptz,
  done_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists jobs_status_category_idx on public.jobs (status, category);
create index if not exists jobs_business_idx on public.jobs (business_id);

drop trigger if exists jobs_updated_at on public.jobs;
create trigger jobs_updated_at
  before update on public.jobs
  for each row execute function public.set_updated_at();

-- Small photos sent with a request (JPEG data URLs, a few per job).
create table if not exists public.job_photos (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  position smallint not null default 0,
  data_url text not null check (data_url like 'data:image/%' and char_length(data_url) <= 400000),
  created_at timestamptz not null default now()
);

create index if not exists job_photos_job_idx on public.job_photos (job_id);

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  -- fixed: the full price; estimate: price to price_max, confirmed on site;
  -- callout: call-out fee, labour and parts on top; per_visit; hourly.
  price_type text not null check (price_type in ('fixed', 'estimate', 'callout', 'per_visit', 'hourly')),
  price integer not null check (price between 0 and 10000000),
  price_max integer check (price_max between 0 and 10000000),
  message text not null default '' check (char_length(message) <= 2000),
  available text not null default '' check (char_length(available) <= 120),
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, business_id),
  constraint quotes_range check (price_max is null or price_max >= price)
);

create index if not exists quotes_business_idx on public.quotes (business_id);

drop trigger if exists quotes_updated_at on public.quotes;
create trigger quotes_updated_at
  before update on public.quotes
  for each row execute function public.set_updated_at();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'jobs_accepted_quote_id_fkey') then
    alter table public.jobs
      add constraint jobs_accepted_quote_id_fkey
      foreign key (accepted_quote_id) references public.quotes (id) on delete set null;
  end if;
end;
$$;

-- Books a quote: the job becomes booked and the other quotes are declined,
-- all at once so two quotes can never both be accepted.
create or replace function public.accept_quote(p_job_id uuid, p_quote_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.jobs
     set status = 'booked', accepted_quote_id = p_quote_id, booked_at = now()
   where id = p_job_id
     and status = 'open'
     and exists (
       select 1 from public.quotes q
        where q.id = p_quote_id and q.job_id = p_job_id and q.status = 'sent'
     );
  if not found then
    return false;
  end if;
  update public.quotes
     set status = case when id = p_quote_id then 'accepted' else 'declined' end
   where job_id = p_job_id and status = 'sent';
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Access rules
-- ---------------------------------------------------------------------------

alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.listings enable row level security;
alter table public.jobs enable row level security;
alter table public.job_photos enable row level security;
alter table public.quotes enable row level security;

drop policy if exists "Active categories are public" on public.categories;
create policy "Active categories are public" on public.categories
  for select to anon, authenticated
  using (active or public.is_admin());

drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories" on public.categories
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "People read their own profile" on public.profiles;
create policy "People read their own profile" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "People update their own profile" on public.profiles;
create policy "People update their own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists "Owners read their business" on public.businesses;
create policy "Owners read their business" on public.businesses
  for select to authenticated
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Owners create their business" on public.businesses;
create policy "Owners create their business" on public.businesses
  for insert to authenticated
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Owners update their business" on public.businesses;
create policy "Owners update their business" on public.businesses
  for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Admins delete businesses" on public.businesses;
create policy "Admins delete businesses" on public.businesses
  for delete to authenticated
  using (public.is_admin());

drop policy if exists "Owners manage their listings" on public.listings;
create policy "Owners manage their listings" on public.listings
  for all to authenticated
  using (public.owns_business(business_id) or public.is_admin())
  with check (public.owns_business(business_id) or public.is_admin());

drop policy if exists "Admins read jobs" on public.jobs;
create policy "Admins read jobs" on public.jobs
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins read job photos" on public.job_photos;
create policy "Admins read job photos" on public.job_photos
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins read quotes" on public.quotes;
create policy "Admins read quotes" on public.quotes
  for select to authenticated
  using (public.is_admin());

-- Table access for the API roles. Row level security above decides which
-- rows; these decide which tables. Supabase grants everything by default, so
-- start from nothing and add back only what each role needs.
revoke all on public.categories, public.profiles, public.businesses, public.listings,
  public.jobs, public.job_photos, public.quotes from anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.businesses, public.listings to authenticated;
grant select on public.jobs, public.job_photos, public.quotes to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

revoke execute on function public.accept_quote(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accept_quote(uuid, uuid) to service_role;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_email_change() from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.owns_business(uuid) to anon, authenticated, service_role;
grant execute on function public.is_trusted_role() to anon, authenticated, service_role;
