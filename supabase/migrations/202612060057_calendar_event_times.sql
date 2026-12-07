begin;

-- Organization events already have time columns. Replace the original same-day constraint.
alter table public.organization_events drop constraint organization_events_check;

do $$
declare target record;
begin
  for target in select * from (values
    ('calendar_events', 'event_date', 'end_date'),
    ('private_calendar_events', 'event_date', 'end_date'),
    ('organization_events', 'event_date', 'end_date'),
    ('stake_conferences', 'begins_on', 'ends_on'),
    ('ward_conferences', 'begins_on', 'ends_on')
  ) as tables(table_name, start_date, end_date)
  loop
    if target.table_name <> 'organization_events' then
      execute format('alter table public.%I
        add column start_minute integer check (start_minute between 0 and 1439),
        add column end_minute integer', target.table_name);
    end if;
    execute format('alter table public.%I add constraint event_time_order check (
      end_minute is null or (
        start_minute is not null and end_minute between 0 and 1439
        and (coalesce(%I, %I) > %I or end_minute > start_minute)
      )
    )', target.table_name, target.end_date, target.start_date, target.start_date);
  end loop;
end;
$$;

grant insert (start_minute, end_minute), update (start_minute, end_minute)
  on public.private_calendar_events to authenticated;

grant update (title, event_date, end_date, start_minute, end_minute)
  on public.calendar_events to authenticated;
create policy calendar_admin_edits on public.calendar_events as restrictive for update to authenticated
  using ((select public.directory_role()) = 'admin')
  with check ((select public.directory_role()) = 'admin');

drop function public.shared_personal_calendar_events(date, date);
create function public.shared_personal_calendar_events(from_date date, until_date date)
returns table (
  id uuid, owner_email text, title text, event_date date, end_date date,
  start_minute integer, end_minute integer
)
language sql stable security definer set search_path = '' as $$
  select event.id, lower(account.email), event.title, event.event_date, event.end_date,
    event.start_minute, event.end_minute
  from auth.users account
  join public.private_calendar_events event on event.owner_id = account.id
  where lower(account.email) = any ((select public.calendar_visit_accounts())::text[])
    and account.raw_app_meta_data ->> 'provider' = 'google'
    and until_date > from_date and until_date <= from_date + 31
    and event.event_date < until_date
    and coalesce(event.end_date, event.event_date) >= from_date
$$;

revoke all on function public.shared_personal_calendar_events(date, date) from public, anon;
grant execute on function public.shared_personal_calendar_events(date, date) to authenticated;

commit;
