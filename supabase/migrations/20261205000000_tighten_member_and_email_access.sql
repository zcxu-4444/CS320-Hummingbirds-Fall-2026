-- 1. Only show who joined an activity to people who can see that activity.
--    Before this, anyone signed in could read every row in activity_members,
--    so the member list of a private activity was visible to everyone.
--
--    The check lives in a SECURITY DEFINER function because the activities
--    read policy already looks at activity_members. Checking activities from
--    an activity_members policy directly would loop between the two policies.
create or replace function public.can_view_activity(target_activity_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from activities a
    where a.id = target_activity_id
      and (
        not a.is_private
        or a.host_id = auth.uid()
        or exists (
          select 1
          from activity_members m
          where m.activity_id = a.id
            and m.user_id = auth.uid()
        )
      )
  );
$$;

revoke all on function public.can_view_activity(uuid) from public, anon;
grant execute on function public.can_view_activity(uuid) to authenticated;

drop policy if exists "read members" on public.activity_members;

create policy "read members"
  on public.activity_members
  for select
  to authenticated
  using (public.can_view_activity(activity_id));

-- 2. Don't let users change their own email (or id) directly.
--    Email comes from their Google sign-in. Since emails are unique, letting
--    users edit it meant someone could claim another student's email before
--    that student signed up and block their signup.
--    Users can still edit the fields the profile page edits.
revoke update on public.profiles from authenticated;
grant update (full_name, bio, interests) on public.profiles to authenticated;

-- 3. When creating a profile, the email has to be the one on your sign-in.
--    Before this, the insert rule only checked the id, so someone could create
--    their first profile with their own id but another student's email.
drop policy if exists "create own profile" on public.profiles;

create policy "create own profile"
  on public.profiles
  for insert
  to authenticated
  with check (
    id = auth.uid()
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
