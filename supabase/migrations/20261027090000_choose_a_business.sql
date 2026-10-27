-- LekkerFix database, part 6: customers choose a business, with no quotes.
--
-- Run it after the first five files, the same way (SQL Editor, paste, Run).
-- Running it again is safe: it only adds what is missing and never deletes
-- data.
--
-- A customer now sends a request to one business they chose, by its prices.
-- That business accepts it with a day and time (the appointment) or turns it
-- down, and the customer then chooses another. The two talk directly:
-- phone, WhatsApp, or messages here. Afterwards the customer can leave a
-- review, or log a complaint for the LekkerFix team. Businesses show photos.
-- Quotes are no longer used; the quotes table stays so nothing is lost.

-- ---------------------------------------------------------------------------
-- Accounts made with Google
-- ---------------------------------------------------------------------------

-- Signing in with Google can't say which kind of account to make, so such a
-- login starts as a business account that hasn't chosen yet. The website or
-- the app asks, then sets it once. Every account made before this file, and
-- every sign-up with an email and password, has chosen.
alter table public.profiles add column if not exists kind_chosen boolean not null default true;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, account_type, kind_chosen)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120),
    case when new.raw_user_meta_data ->> 'account_type' = 'customer' then 'customer' else 'business' end,
    coalesce(new.raw_user_meta_data ? 'account_type', false)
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
  new.kind_chosen := old.kind_chosen;
  new.created_at := old.created_at;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Requests (jobs)
-- ---------------------------------------------------------------------------

-- An email for news about the request (optional; a customer account's own
-- email is used when this is empty).
alter table public.jobs add column if not exists customer_email text not null default '' check (char_length(customer_email) <= 200);

-- business_id is now always the business the request is with: the one the
-- customer chose, and once booked, the booked one. Requests booked from a
-- quote before this file get theirs from the accepted quote.
update public.jobs j
   set business_id = q.business_id, direct = true
  from public.quotes q
 where q.id = j.accepted_quote_id
   and j.business_id is null;

-- Why a business turned a request down, for the customer.
alter table public.lead_declines add column if not exists reason text not null default '' check (char_length(reason) <= 300);

-- ---------------------------------------------------------------------------
-- Business photos: a logo, a cover photo and up to 12 photos of their work,
-- each a JPEG data URL. The website serves them as images at /photos/<id>.
-- ---------------------------------------------------------------------------

create table if not exists public.business_photos (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind text not null check (kind in ('logo', 'cover', 'work')),
  position integer not null default 0 check (position between 0 and 1000),
  data_url text not null check (data_url like 'data:image/%' and char_length(data_url) <= 600000),
  created_at timestamptz not null default now()
);

create index if not exists business_photos_business_idx on public.business_photos (business_id, kind, position);
-- One logo and one cover photo per business.
create unique index if not exists business_photos_one_logo_cover on public.business_photos (business_id, kind) where kind in ('logo', 'cover');

create or replace function public.limit_business_photos()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind <> 'work' then
    return new;
  end if;
  -- One new photo at a time per business, so the count is exact.
  perform 1 from public.businesses where id = new.business_id for update;
  if (select count(*) from public.business_photos where business_id = new.business_id and kind = 'work') >= 12 then
    raise exception 'A business can show up to 12 photos of its work.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists limit_business_photos on public.business_photos;
create trigger limit_business_photos
  before insert on public.business_photos
  for each row execute function public.limit_business_photos();

-- ---------------------------------------------------------------------------
-- Messages between a customer and the business their request is with.
-- ---------------------------------------------------------------------------

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  sender text not null check (sender in ('customer', 'business')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists messages_job_idx on public.messages (job_id, business_id, created_at);

-- ---------------------------------------------------------------------------
-- Reviews: one per finished request, by its customer.
-- ---------------------------------------------------------------------------

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.jobs (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 1000),
  -- The customer's first name, as shown with the review.
  author text not null default '' check (char_length(author) <= 80),
  -- Admins can hide a review that breaks the rules.
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reviews_business_idx on public.reviews (business_id, created_at desc);

drop trigger if exists reviews_updated_at on public.reviews;
create trigger reviews_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Complaints: a customer tells the LekkerFix team a business didn't do what
-- it should. One per request; admins follow it up.
-- ---------------------------------------------------------------------------

create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 101) unique,
  job_id uuid not null unique references public.jobs (id) on delete cascade,
  business_id uuid references public.businesses (id) on delete set null,
  -- Kept in case the business is deleted later.
  business_name text not null default '' check (char_length(business_name) <= 80),
  reason text not null check (reason in ('no_show', 'not_finished', 'overcharged', 'poor_work', 'rude_unsafe', 'other')),
  details text not null check (char_length(details) between 1 and 2000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  -- What the team did, shown to the customer once resolved.
  admin_note text not null default '' check (char_length(admin_note) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists complaints_status_idx on public.complaints (status, created_at desc);
create index if not exists complaints_business_idx on public.complaints (business_id);

create table if not exists public.complaint_photos (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  position smallint not null default 0,
  data_url text not null check (data_url like 'data:image/%' and char_length(data_url) <= 400000),
  created_at timestamptz not null default now()
);

create index if not exists complaint_photos_complaint_idx on public.complaint_photos (complaint_id);

-- ---------------------------------------------------------------------------
-- Access: only the website's server (secret key) reads and writes these. It
-- checks who is asking: the customer by the request's private link, the
-- business by its login, admins by their role.
-- ---------------------------------------------------------------------------

alter table public.business_photos enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_photos enable row level security;

revoke all on public.business_photos, public.messages, public.reviews, public.complaints, public.complaint_photos
  from anon, authenticated;
grant all on public.business_photos, public.messages, public.reviews, public.complaints, public.complaint_photos
  to service_role;
grant usage, select on all sequences in schema public to service_role;

revoke execute on function public.limit_business_photos() from public, anon, authenticated;
