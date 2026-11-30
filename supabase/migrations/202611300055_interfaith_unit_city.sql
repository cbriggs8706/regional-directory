begin;

alter table public.interfaith_units
  add column city text check (char_length(btrim(city)) between 1 and 120);

grant update (city) on public.interfaith_units to authenticated;

commit;
