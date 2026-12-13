-- Each person gets one vote per food poll. Voting for a different restaurant
-- moves their vote instead of adding a second one.

-- 1. Store which poll each vote belongs to, so the database can enforce it.
alter table public.poll_votes
  add column if not exists poll_id uuid references public.food_polls(id) on delete cascade;

update public.poll_votes v
set poll_id = o.poll_id
from public.poll_options o
where o.id = v.option_id
  and v.poll_id is null;

-- 2. Polls made before this allowed several votes per person. Keep one of them.
delete from public.poll_votes v
using public.poll_votes w
where v.poll_id = w.poll_id
  and v.profile_id = w.profile_id
  and v.id > w.id;

alter table public.poll_votes alter column poll_id set not null;

alter table public.poll_votes
  add constraint poll_votes_poll_id_profile_id_key unique (poll_id, profile_id);

-- 3. Fill in poll_id from the option on every new vote, so the app never has
--    to send it (and can't send the wrong one).
create or replace function public.set_poll_vote_poll_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select o.poll_id into new.poll_id
  from public.poll_options o
  where o.id = new.option_id;
  return new;
end;
$$;

drop trigger if exists set_poll_vote_poll_id on public.poll_votes;
create trigger set_poll_vote_poll_id
  before insert or update of option_id on public.poll_votes
  for each row execute function public.set_poll_vote_poll_id();
