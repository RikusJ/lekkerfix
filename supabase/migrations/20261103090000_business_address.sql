-- LekkerFix database, part 7: a business's address.
--
-- Run it after the first six files, the same way (SQL Editor, paste, Run).
-- Running it again is safe: it only adds what is missing and never deletes
-- data.
--
-- Businesses that customers can visit (a shop, showroom or workshop) can
-- add their street address. It shows on their page with directions. Empty
-- means they don't have one, or work from home, and customers then only see
-- the suburb they work from (base_label).

alter table public.businesses
  add column if not exists address text not null default '' check (char_length(address) <= 200);
