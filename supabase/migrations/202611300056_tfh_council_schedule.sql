alter table public.units
  add column tfh_coordinating_council_schedule text,
  add constraint tfh_coordinating_council_schedule_allowed check (
    tfh_coordinating_council_schedule is null or (
      kind in ('ward', 'branch')
      and char_length(btrim(tfh_coordinating_council_schedule)) between 1 and 200
    )
  );

update public.units
set tfh_coordinating_council_schedule =
  to_char(date '2000-01-01' + tfh_coordinating_council_time, 'FMHH12:MI AM')
where kind in ('ward', 'branch') and tfh_coordinating_council_time is not null;
