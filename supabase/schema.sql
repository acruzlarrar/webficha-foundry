-- Character Codex · esquema de Supabase para una INSTALACIÓN NUEVA
--
-- ⚠️  AVISO: BORRA TODO. Elimina las tablas de fichas y notas, el código del grupo y los perfiles.
--     No lo ejecutes en un proyecto que ya tenga datos: para eso están los archivos de supabase/migrations/.
--
-- Pasos para un proyecto nuevo:
--   1. Pega este archivo en Supabase → SQL Editor → New query → Run.
--   2. Copia supabase/setup-secrets.example.sql como supabase/setup-secrets.sql, pon el código del grupo
--      y los perfiles, y ejecútalo igual. (setup-secrets.sql está en .gitignore: no se sube nunca.)
--
-- Seguridad: la web solo tiene la clave publishable. Las tablas están cerradas (RLS sin políticas y sin
-- permisos para anon/authenticated) y todo pasa por funciones que comprueban perfil + código del grupo.

drop table if exists public.enchant_formulas cascade;
drop table if exists public.enchant_projects cascade;
drop table if exists public.tarot_readings cascade;
drop table if exists public.notes cascade;
drop table if exists public.characters cascade;
drop table if exists public.members cascade;
drop table if exists public.app_config cascade;
drop function if exists public.is_member();
drop function if exists public.redeem_invite(text);
drop function if exists public.profile_exists(text);
drop schema if exists private cascade;

create extension if not exists pgcrypto with schema extensions;

-- Esquema privado: no lo expone la API y anon/authenticated no tienen permisos.
create schema private;
revoke all on schema private from public, anon, authenticated;

create table private.settings (
  id int primary key default 1 check (id = 1),
  group_code_hash text not null
);

create table private.profiles (
  id text primary key
);

-- Funciones extra por perfil (p. ej. 'tarot' para la Baraja de Muchas Cosas).
create table private.profile_features (
  profile text not null references private.profiles (id) on update cascade on delete cascade,
  feature text not null check (feature ~ '^[a-z][a-z0-9_]{0,31}
revoke all on all tables in schema private from public, anon, authenticated;

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  profile text not null references private.profiles (id) on update cascade,
  foundry_id text not null,
  name text not null,
  data jsonb not null check (octet_length(data::text) < 3000000),
  exported_at timestamptz,
  portrait text check (portrait is null or length(portrait) < 600000),
  toggles jsonb not null default '[]'::jsonb,
  -- Tema visual de la ficha: { skin, variant, dice }.
  appearance jsonb not null default '{}'::jsonb check (jsonb_typeof(appearance) = 'object' and octet_length(appearance::text) < 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notes (
  character_id uuid primary key references public.characters (id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (octet_length(data::text) < 500000),
  updated_at timestamptz not null default now()
);

create index characters_profile_idx on public.characters (profile);

-- Historial de lecturas de la Baraja de Muchas Cosas.
create table public.tarot_readings (
  id uuid primary key default gen_random_uuid(),
  profile text not null references private.profiles (id) on update cascade on delete cascade,
  created_at timestamptz not null default now(),
  question text not null check (length(question) <= 2000),
  context text not null default '' check (length(context) <= 4000),
  spread text not null check (length(spread) <= 40),
  focus text not null check (length(focus) <= 40),
  cards jsonb not null check (jsonb_typeof(cards) = 'array' and octet_length(cards::text) < 8000),
  interpretation text not null default '' check (length(interpretation) <= 30000),
  outcome text not null default '' check (length(outcome) <= 4000)
);

create index tarot_readings_profile_idx on public.tarot_readings (profile, created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger characters_touch before update on public.characters
  for each row execute function public.touch_updated_at();
create trigger notes_touch before update on public.notes
  for each row execute function public.touch_updated_at();

-- Taller de encantamiento: proyectos y libro de fórmulas.
create table public.enchant_projects (
  id uuid primary key default gen_random_uuid(),
  profile text not null references private.profiles (id) on update cascade on delete cascade,
  -- Si se borra la ficha, el proyecto se queda sin ficha (no se borra).
  character_id uuid references public.characters (id) on delete set null,
  name text not null check (length(name) between 1 and 200),
  base_item jsonb check (base_item is null or octet_length(base_item::text) < 300000),
  category text not null check (length(category) <= 40),
  rarity text check (rarity is null or length(rarity) <= 20),
  consumable boolean not null default false,
  helpers int not null default 0 check (helpers between 0 and 20),
  minor_properties jsonb not null default '[]'::jsonb check (jsonb_typeof(minor_properties) = 'array' and octet_length(minor_properties::text) < 40000),
  effect text not null default '' check (length(effect) <= 20000),
  required_spell text not null default '' check (length(required_spell) <= 200),
  attunement boolean not null default false,
  days_total int not null default 0 check (days_total >= 0),
  days_done int not null default 0 check (days_done >= 0 and days_done <= days_total),
  gold_total int not null default 0 check (gold_total >= 0),
  gold_paid int not null default 0 check (gold_paid >= 0),
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'done', 'abandoned')),
  notes text not null default '' check (length(notes) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);

create index enchant_projects_profile_idx on public.enchant_projects (profile, created_at desc);

create table public.enchant_formulas (
  id uuid primary key default gen_random_uuid(),
  profile text not null references private.profiles (id) on update cascade on delete cascade,
  kind text not null check (kind in ('enchantment', 'minor_property', 'tattoo', 'quirk')),
  name text not null check (length(name) between 1 and 200),
  rarity text check (rarity is null or length(rarity) <= 20),
  description text not null default '' check (length(description) <= 20000),
  source text not null default '' check (length(source) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index enchant_formulas_profile_idx on public.enchant_formulas (profile, kind, name);

create trigger enchant_projects_touch before update on public.enchant_projects
  for each row execute function public.touch_updated_at();
create trigger enchant_formulas_touch before update on public.enchant_formulas
  for each row execute function public.touch_updated_at();

-- Tablas cerradas: RLS activado y sin políticas = denegado por defecto.
alter table public.characters enable row level security;
alter table public.notes enable row level security;
alter table public.tarot_readings enable row level security;
revoke all on public.characters, public.notes from public, anon, authenticated;
revoke all on public.tarot_readings from public, anon, authenticated;
alter table public.enchant_projects enable row level security;
alter table public.enchant_formulas enable row level security;
revoke all on public.enchant_projects, public.enchant_formulas from public, anon, authenticated;

-- >>> funciones de acceso (idénticas en schema.sql y en migrations/002_private_access.sql)
create or replace function private.check_access(p_profile text, p_code text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_profile is null or p_code is null or p_code = ''
    or not exists (select 1 from private.profiles p where p.id = p_profile)
    or not exists (
      select 1 from private.settings s where s.group_code_hash = extensions.crypt(p_code, s.group_code_hash)
    )
  then
    raise exception 'invalid_access';
  end if;
end;
$$;

create or replace function private.check_owner(p_profile text, p_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.characters c where c.id = p_id and c.profile = p_profile) then
    raise exception 'not_found';
  end if;
end;
$$;

-- Comprueba perfil + código; sustituye a profile_exists.
create or replace function public.enter(p_profile text, p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  return true;
end;
$$;

create or replace function public.list_characters(p_profile text, p_code text)
returns setof public.characters
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  return query
    select * from public.characters c where c.profile = p_profile order by c.name, c.exported_at desc nulls last;
end;
$$;

create or replace function public.save_character(
  p_profile text,
  p_code text,
  p_foundry_id text,
  p_name text,
  p_data jsonb,
  p_exported_at timestamptz,
  p_portrait text default null,
  p_toggles jsonb default '[]'::jsonb
)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.characters;
begin
  perform private.check_access(p_profile, p_code);
  insert into public.characters (profile, foundry_id, name, data, exported_at, portrait, toggles)
  values (p_profile, p_foundry_id, p_name, p_data, p_exported_at, p_portrait, coalesce(p_toggles, '[]'::jsonb))
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.replace_character(
  p_profile text,
  p_code text,
  p_id uuid,
  p_foundry_id text,
  p_name text,
  p_data jsonb,
  p_exported_at timestamptz
)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.characters;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  update public.characters
     set foundry_id = p_foundry_id, name = p_name, data = p_data, exported_at = p_exported_at
   where id = p_id and profile = p_profile
  returning * into saved;
  return saved;
end;
$$;

-- Solo cambia los campos que no son null; p_clear_portrait = true quita el retrato.
create or replace function public.update_character(
  p_profile text,
  p_code text,
  p_id uuid,
  p_name text default null,
  p_portrait text default null,
  p_toggles jsonb default null,
  p_clear_portrait boolean default false
)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.characters;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  update public.characters
     set name = coalesce(p_name, name),
         portrait = case when p_clear_portrait then null else coalesce(p_portrait, portrait) end,
         toggles = coalesce(p_toggles, toggles)
   where id = p_id and profile = p_profile
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.delete_character(p_profile text, p_code text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  delete from public.characters where id = p_id and profile = p_profile;
end;
$$;

create or replace function public.load_notes(p_profile text, p_code text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  return coalesce((select n.data from public.notes n where n.character_id = p_id), '{}'::jsonb);
end;
$$;

create or replace function public.save_notes(p_profile text, p_code text, p_id uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  insert into public.notes (character_id, data)
  values (p_id, p_data)
  on conflict (character_id) do update set data = excluded.data;
end;
$$;

-- Permisos: las funciones privadas no se pueden llamar desde la API; las públicas, solo con la clave de la web.
revoke all on function private.check_access(text, text) from public, anon, authenticated;
revoke all on function private.check_owner(text, uuid) from public, anon, authenticated;

revoke all on function
  public.enter(text, text),
  public.list_characters(text, text),
  public.save_character(text, text, text, text, jsonb, timestamptz, text, jsonb),
  public.replace_character(text, text, uuid, text, text, jsonb, timestamptz),
  public.update_character(text, text, uuid, text, text, jsonb, boolean),
  public.delete_character(text, text, uuid),
  public.load_notes(text, text, uuid),
  public.save_notes(text, text, uuid, jsonb)
from public;

grant execute on function
  public.enter(text, text),
  public.list_characters(text, text),
  public.save_character(text, text, text, text, jsonb, timestamptz, text, jsonb),
  public.replace_character(text, text, uuid, text, text, jsonb, timestamptz),
  public.update_character(text, text, uuid, text, text, jsonb, boolean),
  public.delete_character(text, text, uuid),
  public.load_notes(text, text, uuid),
  public.save_notes(text, text, uuid, jsonb)
to anon, authenticated;
-- <<< funciones de acceso
),
  primary key (profile, feature)
);

-- Registro de interpretaciones pedidas a la IA (límite por hora en begin_interpretation).
create table private.tarot_interpretations (
  id bigint generated always as identity primary key,
  profile text not null references private.profiles (id) on update cascade on delete cascade,
  created_at timestamptz not null default now()
);

create index tarot_interpretations_profile_idx on private.tarot_interpretations (profile, created_at);

revoke all on all tables in schema private from public, anon, authenticated;

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  profile text not null references private.profiles (id) on update cascade,
  foundry_id text not null,
  name text not null,
  data jsonb not null check (octet_length(data::text) < 3000000),
  exported_at timestamptz,
  portrait text check (portrait is null or length(portrait) < 600000),
  toggles jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notes (
  character_id uuid primary key references public.characters (id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (octet_length(data::text) < 500000),
  updated_at timestamptz not null default now()
);

create index characters_profile_idx on public.characters (profile);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger characters_touch before update on public.characters
  for each row execute function public.touch_updated_at();
create trigger notes_touch before update on public.notes
  for each row execute function public.touch_updated_at();

-- Tablas cerradas: RLS activado y sin políticas = denegado por defecto.
alter table public.characters enable row level security;
alter table public.notes enable row level security;
revoke all on public.characters, public.notes from public, anon, authenticated;

-- >>> funciones de acceso (idénticas en schema.sql y en migrations/002_private_access.sql)
create or replace function private.check_access(p_profile text, p_code text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_profile is null or p_code is null or p_code = ''
    or not exists (select 1 from private.profiles p where p.id = p_profile)
    or not exists (
      select 1 from private.settings s where s.group_code_hash = extensions.crypt(p_code, s.group_code_hash)
    )
  then
    raise exception 'invalid_access';
  end if;
end;
$$;

create or replace function private.check_owner(p_profile text, p_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.characters c where c.id = p_id and c.profile = p_profile) then
    raise exception 'not_found';
  end if;
end;
$$;

-- Comprueba perfil + código; sustituye a profile_exists.
create or replace function public.enter(p_profile text, p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  return true;
end;
$$;

create or replace function public.list_characters(p_profile text, p_code text)
returns setof public.characters
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  return query
    select * from public.characters c where c.profile = p_profile order by c.name, c.exported_at desc nulls last;
end;
$$;

create or replace function public.save_character(
  p_profile text,
  p_code text,
  p_foundry_id text,
  p_name text,
  p_data jsonb,
  p_exported_at timestamptz,
  p_portrait text default null,
  p_toggles jsonb default '[]'::jsonb
)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.characters;
begin
  perform private.check_access(p_profile, p_code);
  insert into public.characters (profile, foundry_id, name, data, exported_at, portrait, toggles)
  values (p_profile, p_foundry_id, p_name, p_data, p_exported_at, p_portrait, coalesce(p_toggles, '[]'::jsonb))
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.replace_character(
  p_profile text,
  p_code text,
  p_id uuid,
  p_foundry_id text,
  p_name text,
  p_data jsonb,
  p_exported_at timestamptz
)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.characters;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  update public.characters
     set foundry_id = p_foundry_id, name = p_name, data = p_data, exported_at = p_exported_at
   where id = p_id and profile = p_profile
  returning * into saved;
  return saved;
end;
$$;

-- Solo cambia los campos que no son null; p_clear_portrait = true quita el retrato.
create or replace function public.update_character(
  p_profile text,
  p_code text,
  p_id uuid,
  p_name text default null,
  p_portrait text default null,
  p_toggles jsonb default null,
  p_clear_portrait boolean default false
)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.characters;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  update public.characters
     set name = coalesce(p_name, name),
         portrait = case when p_clear_portrait then null else coalesce(p_portrait, portrait) end,
         toggles = coalesce(p_toggles, toggles)
   where id = p_id and profile = p_profile
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.delete_character(p_profile text, p_code text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  delete from public.characters where id = p_id and profile = p_profile;
end;
$$;

create or replace function public.load_notes(p_profile text, p_code text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  return coalesce((select n.data from public.notes n where n.character_id = p_id), '{}'::jsonb);
end;
$$;

create or replace function public.save_notes(p_profile text, p_code text, p_id uuid, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  insert into public.notes (character_id, data)
  values (p_id, p_data)
  on conflict (character_id) do update set data = excluded.data;
end;
$$;

-- Permisos: las funciones privadas no se pueden llamar desde la API; las públicas, solo con la clave de la web.
revoke all on function private.check_access(text, text) from public, anon, authenticated;
revoke all on function private.check_owner(text, uuid) from public, anon, authenticated;

revoke all on function
  public.enter(text, text),
  public.list_characters(text, text),
  public.save_character(text, text, text, text, jsonb, timestamptz, text, jsonb),
  public.replace_character(text, text, uuid, text, text, jsonb, timestamptz),
  public.update_character(text, text, uuid, text, text, jsonb, boolean),
  public.delete_character(text, text, uuid),
  public.load_notes(text, text, uuid),
  public.save_notes(text, text, uuid, jsonb)
from public;

grant execute on function
  public.enter(text, text),
  public.list_characters(text, text),
  public.save_character(text, text, text, text, jsonb, timestamptz, text, jsonb),
  public.replace_character(text, text, uuid, text, text, jsonb, timestamptz),
  public.update_character(text, text, uuid, text, text, jsonb, boolean),
  public.delete_character(text, text, uuid),
  public.load_notes(text, text, uuid),
  public.save_notes(text, text, uuid, jsonb)
to anon, authenticated;
-- <<< funciones de acceso

-- >>> funciones de la baraja (idénticas en schema.sql y en migrations/003_tarot.sql)
create or replace function private.check_feature(p_profile text, p_feature text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from private.profile_features f where f.profile = p_profile and f.feature = p_feature) then
    raise exception 'feature_denied';
  end if;
end;
$$;

create or replace function private.check_reading_owner(p_profile text, p_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.tarot_readings r where r.id = p_id and r.profile = p_profile) then
    raise exception 'not_found';
  end if;
end;
$$;

-- Funciones extra activadas para el perfil (p. ej. {tarot}). Sin ninguna, un array vacío.
create or replace function public.my_features(p_profile text, p_code text)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  return coalesce(
    (select array_agg(f.feature order by f.feature) from private.profile_features f where f.profile = p_profile),
    '{}'::text[]
  );
end;
$$;

create or replace function public.list_readings(p_profile text, p_code text)
returns setof public.tarot_readings
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'tarot');
  return query
    select * from public.tarot_readings r where r.profile = p_profile order by r.created_at desc limit 300;
end;
$$;

create or replace function public.save_reading(
  p_profile text,
  p_code text,
  p_question text,
  p_context text,
  p_spread text,
  p_focus text,
  p_cards jsonb,
  p_interpretation text default '',
  p_outcome text default ''
)
returns public.tarot_readings
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.tarot_readings;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'tarot');
  insert into public.tarot_readings (profile, question, context, spread, focus, cards, interpretation, outcome)
  values (
    p_profile, p_question, coalesce(p_context, ''), p_spread, p_focus, p_cards,
    coalesce(p_interpretation, ''), coalesce(p_outcome, '')
  )
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.update_reading_outcome(p_profile text, p_code text, p_id uuid, p_outcome text)
returns public.tarot_readings
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.tarot_readings;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'tarot');
  perform private.check_reading_owner(p_profile, p_id);
  update public.tarot_readings
     set outcome = coalesce(p_outcome, '')
   where id = p_id and profile = p_profile
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.delete_reading(p_profile text, p_code text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'tarot');
  perform private.check_reading_owner(p_profile, p_id);
  delete from public.tarot_readings where id = p_id and profile = p_profile;
end;
$$;

-- La llama la función de Vercel (api/interpret.js) antes de hablar con Anthropic: comprueba perfil, código y permiso,
-- aplica el límite de interpretaciones por hora y apunta esta. Devuelve cuántas quedan en la última hora.
create or replace function public.begin_interpretation(p_profile text, p_code text, p_max_per_hour int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  used int;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'tarot');
  select count(*) into used
    from private.tarot_interpretations t
   where t.profile = p_profile and t.created_at > now() - interval '1 hour';
  if used >= greatest(coalesce(p_max_per_hour, 0), 0) then
    raise exception 'rate_limited';
  end if;
  insert into private.tarot_interpretations (profile) values (p_profile);
  return greatest(p_max_per_hour - used - 1, 0);
end;
$$;

revoke all on function private.check_feature(text, text) from public, anon, authenticated;
revoke all on function private.check_reading_owner(text, uuid) from public, anon, authenticated;

revoke all on function
  public.my_features(text, text),
  public.list_readings(text, text),
  public.save_reading(text, text, text, text, text, text, jsonb, text, text),
  public.update_reading_outcome(text, text, uuid, text),
  public.delete_reading(text, text, uuid),
  public.begin_interpretation(text, text, int)
from public;

grant execute on function
  public.my_features(text, text),
  public.list_readings(text, text),
  public.save_reading(text, text, text, text, text, text, jsonb, text, text),
  public.update_reading_outcome(text, text, uuid, text),
  public.delete_reading(text, text, uuid),
  public.begin_interpretation(text, text, int)
to anon, authenticated;
-- <<< funciones de la baraja

-- >>> funciones del taller (idénticas en schema.sql y en migrations/004_enchanting.sql)
create or replace function private.check_project_owner(p_profile text, p_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.enchant_projects e where e.id = p_id and e.profile = p_profile) then
    raise exception 'not_found';
  end if;
end;
$$;

create or replace function private.check_formula_owner(p_profile text, p_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.enchant_formulas f where f.id = p_id and f.profile = p_profile) then
    raise exception 'not_found';
  end if;
end;
$$;

create or replace function public.list_enchant_projects(p_profile text, p_code text)
returns setof public.enchant_projects
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'enchanting');
  return query
    select * from public.enchant_projects e where e.profile = p_profile order by e.created_at desc;
end;
$$;

-- p_project: { character_id, name, base_item, category, rarity, consumable, helpers, minor_properties, effect,
--              required_spell, attunement, days_total, gold_total, notes }
create or replace function public.create_enchant_project(p_profile text, p_code text, p_project jsonb)
returns public.enchant_projects
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.enchant_projects;
  v_character uuid := nullif(p_project->>'character_id', '')::uuid;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'enchanting');
  if v_character is not null then
    perform private.check_owner(p_profile, v_character);
  end if;
  insert into public.enchant_projects (
    profile, character_id, name, base_item, category, rarity, consumable, helpers, minor_properties,
    effect, required_spell, attunement, days_total, gold_total, notes
  ) values (
    p_profile,
    v_character,
    p_project->>'name',
    nullif(p_project->'base_item', 'null'::jsonb),
    p_project->>'category',
    nullif(p_project->>'rarity', ''),
    coalesce((p_project->>'consumable')::boolean, false),
    coalesce((p_project->>'helpers')::int, 0),
    coalesce(p_project->'minor_properties', '[]'::jsonb),
    coalesce(p_project->>'effect', ''),
    coalesce(p_project->>'required_spell', ''),
    coalesce((p_project->>'attunement')::boolean, false),
    coalesce((p_project->>'days_total')::int, 0),
    coalesce((p_project->>'gold_total')::int, 0),
    coalesce(p_project->>'notes', '')
  )
  returning * into saved;
  return saved;
end;
$$;

-- Cambia solo los campos que vienen en p_patch. El estado y los días hechos también se pueden tocar a mano.
create or replace function public.update_enchant_project(p_profile text, p_code text, p_id uuid, p_patch jsonb)
returns public.enchant_projects
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.enchant_projects;
  v_character uuid := nullif(p_patch->>'character_id', '')::uuid;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'enchanting');
  perform private.check_project_owner(p_profile, p_id);
  if v_character is not null then
    perform private.check_owner(p_profile, v_character);
  end if;
  update public.enchant_projects e set
    character_id = case when p_patch ? 'character_id' then v_character else e.character_id end,
    name = coalesce(p_patch->>'name', e.name),
    base_item = case when p_patch ? 'base_item' then nullif(p_patch->'base_item', 'null'::jsonb) else e.base_item end,
    category = coalesce(p_patch->>'category', e.category),
    rarity = case when p_patch ? 'rarity' then nullif(p_patch->>'rarity', '') else e.rarity end,
    consumable = coalesce((p_patch->>'consumable')::boolean, e.consumable),
    helpers = coalesce((p_patch->>'helpers')::int, e.helpers),
    minor_properties = coalesce(p_patch->'minor_properties', e.minor_properties),
    effect = coalesce(p_patch->>'effect', e.effect),
    required_spell = coalesce(p_patch->>'required_spell', e.required_spell),
    attunement = coalesce((p_patch->>'attunement')::boolean, e.attunement),
    days_total = coalesce((p_patch->>'days_total')::int, e.days_total),
    days_done = coalesce((p_patch->>'days_done')::int, e.days_done),
    gold_total = coalesce((p_patch->>'gold_total')::int, e.gold_total),
    gold_paid = coalesce((p_patch->>'gold_paid')::int, e.gold_paid),
    status = coalesce(p_patch->>'status', e.status),
    notes = coalesce(p_patch->>'notes', e.notes),
    finished_at = case
      when coalesce(p_patch->>'status', e.status) = 'done' then coalesce(e.finished_at, now())
      else null
    end
  where e.id = p_id and e.profile = p_profile
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.delete_enchant_project(p_profile text, p_code text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'enchanting');
  perform private.check_project_owner(p_profile, p_id);
  delete from public.enchant_projects where id = p_id and profile = p_profile;
end;
$$;

-- Salto de tiempo: p_allocation = { "<id del proyecto>": días, ... }. Ningún proyecto pasa de su total;
-- los terminados y abandonados no reciben días. Devuelve los proyectos actualizados.
create or replace function public.apply_timeskip(p_profile text, p_code text, p_allocation jsonb)
returns setof public.enchant_projects
language plpgsql
security definer
set search_path = ''
as $$
declare
  entry record;
  v_id uuid;
  v_days int;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'enchanting');
  if jsonb_typeof(p_allocation) <> 'object' then
    raise exception 'invalid_allocation';
  end if;
  for entry in select key, value from jsonb_each_text(p_allocation) loop
    v_id := entry.key::uuid;
    v_days := greatest(coalesce(entry.value::int, 0), 0);
    perform private.check_project_owner(p_profile, v_id);
    if v_days > 0 then
      update public.enchant_projects e set
        days_done = least(e.days_total, e.days_done + v_days),
        status = case when e.days_done + v_days >= e.days_total then 'done' else 'in_progress' end,
        finished_at = case when e.days_done + v_days >= e.days_total then coalesce(e.finished_at, now()) else e.finished_at end
      where e.id = v_id and e.profile = p_profile and e.status not in ('done', 'abandoned');
    end if;
  end loop;
  return query
    select * from public.enchant_projects e where e.profile = p_profile order by e.created_at desc;
end;
$$;

create or replace function public.list_enchant_formulas(p_profile text, p_code text)
returns setof public.enchant_formulas
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'enchanting');
  return query
    select * from public.enchant_formulas f where f.profile = p_profile order by f.kind, f.name;
end;
$$;

-- p_formula: { kind, name, rarity, description, source }
create or replace function public.create_enchant_formula(p_profile text, p_code text, p_formula jsonb)
returns public.enchant_formulas
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.enchant_formulas;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'enchanting');
  insert into public.enchant_formulas (profile, kind, name, rarity, description, source)
  values (
    p_profile,
    p_formula->>'kind',
    p_formula->>'name',
    nullif(p_formula->>'rarity', ''),
    coalesce(p_formula->>'description', ''),
    coalesce(p_formula->>'source', '')
  )
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.update_enchant_formula(p_profile text, p_code text, p_id uuid, p_patch jsonb)
returns public.enchant_formulas
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.enchant_formulas;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'enchanting');
  perform private.check_formula_owner(p_profile, p_id);
  update public.enchant_formulas f set
    kind = coalesce(p_patch->>'kind', f.kind),
    name = coalesce(p_patch->>'name', f.name),
    rarity = case when p_patch ? 'rarity' then nullif(p_patch->>'rarity', '') else f.rarity end,
    description = coalesce(p_patch->>'description', f.description),
    source = coalesce(p_patch->>'source', f.source)
  where f.id = p_id and f.profile = p_profile
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.delete_enchant_formula(p_profile text, p_code text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_feature(p_profile, 'enchanting');
  perform private.check_formula_owner(p_profile, p_id);
  delete from public.enchant_formulas where id = p_id and profile = p_profile;
end;
$$;

revoke all on function private.check_project_owner(text, uuid) from public, anon, authenticated;
revoke all on function private.check_formula_owner(text, uuid) from public, anon, authenticated;

revoke all on function
  public.list_enchant_projects(text, text),
  public.create_enchant_project(text, text, jsonb),
  public.update_enchant_project(text, text, uuid, jsonb),
  public.delete_enchant_project(text, text, uuid),
  public.apply_timeskip(text, text, jsonb),
  public.list_enchant_formulas(text, text),
  public.create_enchant_formula(text, text, jsonb),
  public.update_enchant_formula(text, text, uuid, jsonb),
  public.delete_enchant_formula(text, text, uuid)
from public;

grant execute on function
  public.list_enchant_projects(text, text),
  public.create_enchant_project(text, text, jsonb),
  public.update_enchant_project(text, text, uuid, jsonb),
  public.delete_enchant_project(text, text, uuid),
  public.apply_timeskip(text, text, jsonb),
  public.list_enchant_formulas(text, text),
  public.create_enchant_formula(text, text, jsonb),
  public.update_enchant_formula(text, text, uuid, jsonb),
  public.delete_enchant_formula(text, text, uuid)
to anon, authenticated;
-- <<< funciones del taller

-- >>> funciones de apariencia (idénticas en schema.sql y en migrations/005_appearance.sql)
create or replace function public.update_appearance(p_profile text, p_code text, p_id uuid, p_appearance jsonb)
returns public.characters
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved public.characters;
begin
  perform private.check_access(p_profile, p_code);
  perform private.check_owner(p_profile, p_id);
  update public.characters
     set appearance = coalesce(p_appearance, '{}'::jsonb)
   where id = p_id and profile = p_profile
  returning * into saved;
  return saved;
end;
$$;

revoke all on function public.update_appearance(text, text, uuid, jsonb) from public;
grant execute on function public.update_appearance(text, text, uuid, jsonb) to anon, authenticated;
-- <<< funciones de apariencia
