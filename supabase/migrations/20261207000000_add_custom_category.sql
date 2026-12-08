-- When a host picks "Other" as the category, they can type their own
-- activity type (e.g. "Movie night"). It's saved here and shown on the card.
alter table public.activities
  add column if not exists custom_category text;
