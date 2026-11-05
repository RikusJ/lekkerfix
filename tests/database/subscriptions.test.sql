-- Database tests for business subscriptions (migration 9). Run by
-- tests/database/run.sh on a throwaway Postgres, never on Supabase. Each
-- check raises an error when it fails; the run stops at the first one.
\set ON_ERROR_STOP 1

begin;

-- Two business owners and a customer.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'owner-a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'owner-b@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'customer@example.com');
update public.profiles set account_type = 'customer' where id = '00000000-0000-0000-0000-00000000000c';

insert into public.businesses (id, owner_id, slug, name, contact_name, category) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'business-a', 'Business A', 'Anna A', 'plumbing'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'business-b', 'Business B', 'Ben B', 'plumbing');

-- 1. Plans are there with their prices.
do $$ begin
  assert (select amount_cents from public.subscription_plans where code = 'solo') = 8000, 'Solo costs R 80';
  assert (select amount_cents from public.subscription_plans where code = 'team') = 12000, 'Team costs R 120';
  assert (select max_people from public.subscription_plans where code = 'solo') = 1, 'Solo is for one person';
  assert (select max_people from public.subscription_plans where code = 'team') is null, 'Team has no limit';
end $$;

-- 2. One live subscription per business.
insert into public.business_subscriptions (id, business_id, plan_code, amount_cents, status)
values ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'solo', 8000, 'pending');

do $$ begin
  begin
    insert into public.business_subscriptions (business_id, plan_code, amount_cents, status)
    values ('10000000-0000-0000-0000-00000000000a', 'team', 12000, 'pending');
    raise exception 'FAIL: a second live subscription was allowed';
  exception when unique_violation then null;
  end;
  -- A cancelled one alongside is fine (history).
  insert into public.business_subscriptions (business_id, plan_code, amount_cents, status)
  values ('10000000-0000-0000-0000-00000000000a', 'team', 12000, 'cancelled');
end $$;

-- 3. A customer account can't have a subscription (it can't own a business,
-- and the subscription must point at a business).
do $$ begin
  begin
    insert into public.businesses (owner_id, slug, name, contact_name, category)
    values ('00000000-0000-0000-0000-00000000000c', 'customer-biz', 'Customer biz', 'Cee C', 'plumbing');
    raise exception 'FAIL: a customer owned a business';
  exception when check_violation or raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
end $$;

-- 4. Applying a payment and a change together; stale versions and repeated
-- payments change nothing.
do $$
declare
  v text;
begin
  v := public.apply_subscription_change(
    '20000000-0000-0000-0000-00000000000a', 0,
    '{"status": "active", "provider_ref": "tok-a", "current_period_end": "2026-12-05T10:00:00Z", "activated_at": "2026-11-05T10:00:00Z"}',
    '{"subscription_id": "20000000-0000-0000-0000-00000000000a", "business_id": "10000000-0000-0000-0000-00000000000a", "provider": "payfast", "provider_payment_id": "pf-1", "status": "complete", "plan_code": "solo", "amount_cents": 8000}'
  );
  assert v = 'applied', 'first payment applies, got ' || v;
  assert (select status from public.business_subscriptions where id = '20000000-0000-0000-0000-00000000000a') = 'active', 'now active';
  assert (select version from public.business_subscriptions where id = '20000000-0000-0000-0000-00000000000a') = 1, 'version went up';

  -- The same payment again: nothing changes.
  v := public.apply_subscription_change(
    '20000000-0000-0000-0000-00000000000a', 1,
    '{"current_period_end": "2027-01-05T10:00:00Z"}',
    '{"subscription_id": "20000000-0000-0000-0000-00000000000a", "provider": "payfast", "provider_payment_id": "pf-1", "status": "complete", "amount_cents": 8000}'
  );
  assert v = 'duplicate', 'repeated payment is a duplicate, got ' || v;
  assert (select current_period_end from public.business_subscriptions where id = '20000000-0000-0000-0000-00000000000a') = '2026-12-05T10:00:00Z', 'repeat did not extend';
  assert (select count(*) from public.subscription_payments where provider_payment_id = 'pf-1') = 1, 'payment recorded once';

  -- A change based on an old read: refused, and its payment isn't kept.
  v := public.apply_subscription_change(
    '20000000-0000-0000-0000-00000000000a', 0,
    '{"status": "payment_failed"}',
    '{"subscription_id": "20000000-0000-0000-0000-00000000000a", "provider": "payfast", "provider_payment_id": "pf-2", "status": "failed", "amount_cents": 8000}'
  );
  assert v = 'stale', 'old version is stale, got ' || v;
  assert (select status from public.business_subscriptions where id = '20000000-0000-0000-0000-00000000000a') = 'active', 'stale change not applied';
  assert (select count(*) from public.subscription_payments where provider_payment_id = 'pf-2') = 0, 'stale payment rolled back';

  -- Columns not in the patch keep their values.
  v := public.apply_subscription_change('20000000-0000-0000-0000-00000000000a', 1, '{"failed_payments": 2}', null);
  assert v = 'applied', 'patch applies';
  assert (select provider_ref from public.business_subscriptions where id = '20000000-0000-0000-0000-00000000000a') = 'tok-a', 'token kept';
  assert (select status from public.business_subscriptions where id = '20000000-0000-0000-0000-00000000000a') = 'active', 'status kept';
end $$;

-- 5. The same PayFast token can't belong to two subscriptions.
do $$ begin
  begin
    insert into public.business_subscriptions (business_id, plan_code, amount_cents, status, provider_ref)
    values ('10000000-0000-0000-0000-00000000000b', 'solo', 8000, 'active', 'tok-a');
    raise exception 'FAIL: a token was reused';
  exception when unique_violation then null;
  end;
end $$;

-- 6. People limits: Solo is the owner alone; Team has no limit.
do $$ begin
  begin
    insert into public.business_members (business_id, name) values ('10000000-0000-0000-0000-00000000000a', 'Second Person');
    raise exception 'FAIL: Solo allowed a second person';
  exception when check_violation then null;
  end;
  -- Inactive people don't count.
  insert into public.business_members (business_id, name, active) values ('10000000-0000-0000-0000-00000000000a', 'Former Helper', false);
  begin
    update public.business_members set active = true where name = 'Former Helper';
    raise exception 'FAIL: Solo allowed a second active person';
  exception when check_violation then null;
  end;
  update public.business_subscriptions set plan_code = 'team', amount_cents = 12000 where id = '20000000-0000-0000-0000-00000000000a';
  insert into public.business_members (business_id, name) values ('10000000-0000-0000-0000-00000000000a', 'Second Person');
  update public.business_members set active = true where name = 'Former Helper';
  -- A move back to Solo waiting: no more people can be added.
  update public.business_subscriptions set pending_plan_code = 'solo' where id = '20000000-0000-0000-0000-00000000000a';
  begin
    insert into public.business_members (business_id, name) values ('10000000-0000-0000-0000-00000000000a', 'Third Person');
    raise exception 'FAIL: added people while moving to Solo';
  exception when check_violation then null;
  end;
  -- No subscription: no limit (business B).
  insert into public.business_members (business_id, name) values ('10000000-0000-0000-0000-00000000000b', 'Helper One');
  insert into public.business_members (business_id, name) values ('10000000-0000-0000-0000-00000000000b', 'Helper Two');
end $$;

insert into public.subscription_payments (subscription_id, business_id, provider, provider_payment_id, status, amount_cents)
select id, business_id, 'payfast', 'pf-b-1', 'complete', 8000 from public.business_subscriptions where business_id = '10000000-0000-0000-0000-00000000000a' limit 1;
insert into public.payment_events (provider, event_key, payload) values ('payfast', 'pf-1:COMPLETE', '{"name_first": "Anna"}');

-- 7. Who can read what.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true) \gset ignored_
do $$ begin
  assert (select count(*) from public.business_subscriptions) = 2, 'owner A sees its own subscriptions';
  assert (select count(*) from public.subscription_payments) >= 1, 'owner A sees its own payments';
  assert (select count(*) from public.payment_events) = 0, 'owners never see raw notifications';
  assert (select count(*) from public.business_members where business_id = '10000000-0000-0000-0000-00000000000b') = 0, 'owner A cannot see B''s team';
  begin
    update public.business_subscriptions set status = 'active' where business_id = '10000000-0000-0000-0000-00000000000a';
    raise exception 'FAIL: an owner changed their subscription';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.subscription_payments (subscription_id, provider, provider_payment_id, status, amount_cents)
    values ('20000000-0000-0000-0000-00000000000a', 'payfast', 'forged', 'complete', 8000);
    raise exception 'FAIL: an owner recorded a payment';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.apply_subscription_change('20000000-0000-0000-0000-00000000000a', 0, '{"status":"active"}', null);
    raise exception 'FAIL: an owner called apply_subscription_change';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true) \gset ignored_
do $$ begin
  assert (select count(*) from public.business_subscriptions) = 0, 'owner B sees none of A''s subscriptions';
  assert (select count(*) from public.subscription_payments) = 0, 'owner B sees none of A''s payments';
  assert (select count(*) from public.business_members) = 2, 'owner B sees its own team';
  begin
    insert into public.business_members (business_id, name) values ('10000000-0000-0000-0000-00000000000a', 'Intruder');
    raise exception 'FAIL: owner B added people to A';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true) \gset ignored_
do $$ begin
  assert (select count(*) from public.business_subscriptions) = 0, 'a customer sees no subscriptions';
  assert (select count(*) from public.subscription_payments) = 0, 'a customer sees no payments';
  assert (select count(*) from public.business_members) = 0, 'a customer sees no teams';
end $$;

reset role;
set local role anon;
do $$ begin
  assert (select count(*) from public.subscription_plans) = 2, 'anyone can see the plans';
  begin
    perform 1 from public.business_subscriptions;
    raise exception 'FAIL: signed-out visitors read subscriptions';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- 8. Deleting a business keeps its payment records, without the business.
delete from public.businesses where id = '10000000-0000-0000-0000-00000000000a';
do $$ begin
  assert (select count(*) from public.business_subscriptions where business_id is null) = 2, 'subscriptions kept';
  assert (select count(*) from public.subscription_payments where business_id is null) >= 1, 'payments kept';
end $$;

rollback;

\echo 'All database checks passed.'
