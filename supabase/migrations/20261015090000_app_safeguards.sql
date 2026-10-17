-- LekkerFix database, part 3: safeguards added with the Android app's API.
--
-- Run it after the first two files, the same way (SQL Editor, paste, Run).
-- Running it again is safe: it only adds what is missing and never deletes
-- data.

-- ---------------------------------------------------------------------------
-- Requests (jobs)
-- ---------------------------------------------------------------------------

-- The id businesses know a request by. The job's own id is the customer's
-- private link, so it is never shown to a business.
alter table public.jobs add column if not exists lead_id uuid not null default gen_random_uuid();
create unique index if not exists jobs_lead_id_key on public.jobs (lead_id);

-- The customer asked one business only. business_id is cleared when that
-- business is deleted; this keeps the request from then going to everyone.
alter table public.jobs add column if not exists direct boolean not null default false;
update public.jobs set direct = true where business_id is not null and not direct;

-- The key the app sends with a new request, so sending it again after a
-- lost answer doesn't create a second one.
alter table public.jobs add column if not exists client_key uuid;
create unique index if not exists jobs_client_key_key on public.jobs (client_key);

-- Books a quote: the job becomes booked and the other quotes are declined,
-- all at once so two quotes can never both be accepted. Only a quote from
-- an approved business can be booked.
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
         join public.businesses b on b.id = q.business_id
        where q.id = p_quote_id and q.job_id = p_job_id and q.status = 'sent' and b.status = 'approved'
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

revoke execute on function public.accept_quote(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accept_quote(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Listings: at most 30 per business, in their own order
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'listings_position_check') then
    alter table public.listings add constraint listings_position_check check (position between 0 and 1000) not valid;
  end if;
end;
$$;

-- Owners add services through the website or the app, which stop at 30.
-- This stops them going round it with their own login.
create or replace function public.limit_listings()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_trusted_role() or public.is_admin() then
    return new;
  end if;
  -- One new service at a time per business, so the count is exact.
  perform 1 from public.businesses where id = new.business_id for update;
  if (select count(*) from public.listings where business_id = new.business_id) >= 30 then
    raise exception 'A business can list up to 30 services.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists limit_listings on public.listings;
create trigger limit_listings
  before insert on public.listings
  for each row execute function public.limit_listings();

-- ---------------------------------------------------------------------------
-- Rate limits for what anyone can do without logging in (sending a request,
-- signing up). Only the website's server uses them, with the secret key.
-- ---------------------------------------------------------------------------

create table if not exists public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

-- Counts one try for `p_key` in the current window of p_window_seconds.
-- False once there have been more than p_limit tries in it.
create or replace function public.take_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, v_start, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  -- Now and then, forget windows that have ended.
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;
  return v_hits <= p_limit;
end;
$$;

revoke execute on function public.take_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.take_rate_limit(text, integer, integer) to service_role;
