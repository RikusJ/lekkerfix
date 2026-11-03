-- LekkerFix database, part 8: accepting a job is not an appointment.
--
-- Run it after the first seven files, the same way (SQL Editor, paste, Run),
-- BEFORE deploying the code that needs it. Running it again is safe: it only
-- adds what is missing and never deletes or changes existing data.
--
-- How a request moves along now:
--   open                            waiting for the business to accept
--   booked, starts_at is null       accepted, with an estimated day or days
--   booked, starts_at is not null   appointment confirmed (agreed by message
--                                   or phone, then entered by the business)
--   done                            the business marked it completed; once
--                                   the customer confirms, they can review it
--   cancelled
--
-- booked_at stays the time the business accepted. Nothing here invents an
-- appointment: booked requests from before this file keep their starts_at
-- (a confirmed appointment) or, without one, show as accepted.

-- The customer's preferred day, for every kind of service. Visits already
-- kept theirs in visit_date; other services only kept a rough urgency and
-- a "Best day" line in the description.
alter table public.jobs add column if not exists preferred_date date;

update public.jobs
   set preferred_date = visit_date
 where preferred_date is null
   and visit_date is not null;

-- The business's estimate, set when it accepts and changed by it later: a
-- first day, an optional last day, and a rough time of day.
alter table public.jobs
  add column if not exists estimate_start date,
  add column if not exists estimate_end date,
  add column if not exists estimate_part text,
  add column if not exists estimate_updated_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'jobs_estimate_part_check') then
    alter table public.jobs
      add constraint jobs_estimate_part_check
      check (estimate_part in ('morning', 'afternoon', 'evening', 'any'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_estimate_range_check') then
    alter table public.jobs
      add constraint jobs_estimate_range_check
      check (estimate_end is null or (estimate_start is not null and estimate_end >= estimate_start));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'jobs_estimate_complete_check') then
    alter table public.jobs
      add constraint jobs_estimate_complete_check
      check ((estimate_start is null) = (estimate_part is null));
  end if;
end;
$$;

-- When the customer confirmed that a job the business marked completed is
-- done. Reviews open only after that. Requests that were already done
-- before this file count as confirmed (their reviews stay), but only the
-- first time this runs: a later run must never confirm a job for a
-- customer.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'jobs' and column_name = 'completion_confirmed_at'
  ) then
    alter table public.jobs add column completion_confirmed_at timestamptz;
    update public.jobs
       set completion_confirmed_at = coalesce(done_at, now())
     where status = 'done';
  end if;
end;
$$;

-- Access is unchanged: only the website's server (secret key) writes
-- requests; customers read their own through row level security, which
-- covers the new columns too.
