-- LekkerFix database, part 5: confirmed appointments.
--
-- Run it after the first four files, the same way (SQL Editor, paste, Run).
-- Running it again is safe: it only adds what is missing and never deletes
-- data.
--
-- A business's quote now says when it will come (a day and a start time).
-- When the customer accepts it, that time is the confirmed appointment, so
-- nothing is booked at a time the business didn't offer. Either side can
-- then ask to move it, which the other side accepts or turns down, or
-- cancel it with a reason.

-- ---------------------------------------------------------------------------
-- Quotes: the time the business offers
-- ---------------------------------------------------------------------------

alter table public.quotes
  add column if not exists starts_at timestamptz,
  -- Roughly how long the job takes, for calendars. Null when not given.
  add column if not exists hours numeric(4, 1) check (hours > 0 and hours <= 24);

-- ---------------------------------------------------------------------------
-- Requests (jobs): the confirmed appointment
-- ---------------------------------------------------------------------------

alter table public.jobs
  add column if not exists starts_at timestamptz,
  add column if not exists hours numeric(4, 1) check (hours > 0 and hours <= 24),
  -- A new time one side has asked for, waiting for the other side.
  add column if not exists move_starts_at timestamptz,
  add column if not exists move_by text check (move_by in ('customer', 'business')),
  add column if not exists move_note text not null default '' check (char_length(move_note) <= 300),
  -- Who cancelled, and why (a booked appointment needs a reason).
  add column if not exists cancelled_by text check (cancelled_by in ('customer', 'business')),
  add column if not exists cancel_reason text not null default '' check (char_length(cancel_reason) <= 300),
  -- When the day-before reminder went out, so it goes only once per time.
  add column if not exists reminded_at timestamptz;

create index if not exists jobs_starts_at_idx on public.jobs (starts_at) where status = 'booked';

-- Books a quote: the job becomes booked at the time the business offered,
-- and the other quotes are declined, all at once so two quotes can never
-- both be accepted. Only a quote from an approved business can be booked.
create or replace function public.accept_quote(p_job_id uuid, p_quote_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.jobs j
     set status = 'booked',
         accepted_quote_id = p_quote_id,
         booked_at = now(),
         starts_at = q.starts_at,
         hours = q.hours,
         move_starts_at = null,
         move_by = null,
         move_note = '',
         reminded_at = null
    from public.quotes q
    join public.businesses b on b.id = q.business_id
   where j.id = p_job_id
     and j.status = 'open'
     and q.id = p_quote_id
     and q.job_id = p_job_id
     and q.status = 'sent'
     and b.status = 'approved';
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
-- Businesses that turned down a request asked of them directly. The request
-- then goes to the other businesses nearby, but never back to them.
-- ---------------------------------------------------------------------------

create table if not exists public.lead_declines (
  job_id uuid not null references public.jobs (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (job_id, business_id)
);

create index if not exists lead_declines_business_idx on public.lead_declines (business_id);

-- Only the server (secret key) reads and writes these.
alter table public.lead_declines enable row level security;
revoke all on public.lead_declines from anon, authenticated;
grant all on public.lead_declines to service_role;
