alter table public.units
  add column meeting_times_confirmed_year integer,
  add constraint meeting_times_confirmed_year_allowed check (
    meeting_times_confirmed_year is null or (
      kind in ('ward', 'branch') and meeting_times_confirmed_year between 1 and 9999
    )
  );
