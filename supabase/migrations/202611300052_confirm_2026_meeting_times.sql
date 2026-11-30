-- The meeting times already in the directory are the confirmed 2026 baseline.
update public.units
set meeting_times_confirmed_year = 2026
where kind in ('ward', 'branch')
  and meeting_times_confirmed_year is null
  and (sacrament_meeting_time is not null or first_meeting_time is not null);
