begin;

create table public.interfaith_units (
  id uuid primary key default gen_random_uuid(),
  stake_id uuid not null,
  stake_kind public.unit_kind not null default 'stake' check (stake_kind = 'stake'),
  name text not null check (char_length(btrim(name)) between 1 and 150),
  address text,
  notes text,
  foreign key (stake_id, stake_kind) references public.units (id, kind) on delete restrict
);
create unique index interfaith_unit_name on public.interfaith_units (stake_id, lower(name));

create table public.interfaith_links (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.interfaith_units on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 120),
  url text not null check (url ~* '^https?://')
);

create table public.interfaith_meetings (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.interfaith_units on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 150),
  day_of_week smallint check (day_of_week between 0 and 6),
  start_time time without time zone not null,
  notes text
);

create table public.interfaith_callings (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.interfaith_units on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 150),
  group_name text,
  unique (unit_id, id)
);
create unique index interfaith_calling_name on public.interfaith_callings
  (unit_id, lower(coalesce(group_name, '')), lower(name));

create table public.interfaith_contacts (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.interfaith_units on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 150),
  phone text,
  email text,
  unique (unit_id, id)
);

create table public.interfaith_assignments (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.interfaith_units on delete cascade,
  calling_id uuid not null,
  contact_id uuid not null,
  unique (unit_id, calling_id, contact_id),
  foreign key (unit_id, calling_id) references public.interfaith_callings (unit_id, id) on delete cascade,
  foreign key (unit_id, contact_id) references public.interfaith_contacts (unit_id, id) on delete cascade
);

create table public.interfaith_focus_people (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.interfaith_units on delete cascade,
  contact_id uuid not null,
  notes text,
  unique (unit_id, contact_id),
  foreign key (unit_id, contact_id) references public.interfaith_contacts (unit_id, id) on delete cascade
);

create index interfaith_links_unit on public.interfaith_links (unit_id);
create index interfaith_meetings_unit on public.interfaith_meetings (unit_id);
create index interfaith_assignments_contact on public.interfaith_assignments (unit_id, contact_id);

alter table public.interfaith_units enable row level security;
revoke all on public.interfaith_units from public, anon, authenticated;
grant select, insert, delete on public.interfaith_units to authenticated;
grant update (name, address, notes) on public.interfaith_units to authenticated;

create policy interfaith_read on public.interfaith_units for select to authenticated
  using ((select public.directory_role()) = 'admin' or stake_id in (select directory_scope.unit_ids()));
create policy interfaith_write on public.interfaith_units for all to authenticated
  using ((select directory_scope.preview_email()) is null
    and ((select public.directory_role()) = 'admin' or stake_id in (select directory_scope.unit_ids())))
  with check ((select directory_scope.preview_email()) is null
    and ((select public.directory_role()) = 'admin' or stake_id in (select directory_scope.unit_ids())));

do $$
declare resource record;
begin
  for resource in select * from (values
    ('interfaith_links', 'label, url'),
    ('interfaith_meetings', 'name, day_of_week, start_time, notes'),
    ('interfaith_callings', 'name, group_name'),
    ('interfaith_contacts', 'name, phone, email'),
    ('interfaith_assignments', null),
    ('interfaith_focus_people', 'notes')
  ) as resources(table_name, editable_columns)
  loop
    execute format('alter table public.%I enable row level security', resource.table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', resource.table_name);
    execute format('grant select, insert, delete on public.%I to authenticated', resource.table_name);
    if resource.editable_columns is not null then
      execute format('grant update (%s) on public.%I to authenticated', resource.editable_columns, resource.table_name);
    end if;
    execute format('create policy interfaith_read on public.%I for select to authenticated
      using (unit_id in (select id from public.interfaith_units))', resource.table_name);
    execute format('create policy interfaith_write on public.%I for all to authenticated
      using ((select directory_scope.preview_email()) is null and unit_id in (select id from public.interfaith_units))
      with check ((select directory_scope.preview_email()) is null and unit_id in (select id from public.interfaith_units))',
      resource.table_name);
  end loop;
end;
$$;

-- Creating a contact and linking it succeed or roll back together.
create function public.add_interfaith_person(
  target_unit uuid, target_calling uuid, existing_contact uuid,
  person_name text, person_phone text, person_email text, focus_notes text
) returns void language plpgsql security invoker set search_path = '' as $$
declare person_id uuid := existing_contact;
begin
  if person_id is null then
    insert into public.interfaith_contacts (unit_id, name, phone, email)
    values (target_unit, person_name, person_phone, person_email)
    returning id into person_id;
  end if;
  if target_calling is null then
    insert into public.interfaith_focus_people (unit_id, contact_id, notes)
    values (target_unit, person_id, focus_notes);
  else
    insert into public.interfaith_assignments (unit_id, calling_id, contact_id)
    values (target_unit, target_calling, person_id);
  end if;
end;
$$;
revoke all on function public.add_interfaith_person(uuid, uuid, uuid, text, text, text, text) from public, anon;
grant execute on function public.add_interfaith_person(uuid, uuid, uuid, text, text, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
