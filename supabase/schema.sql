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

-- Tablas cerradas: RLS activado y sin políticas = denegado por defecto.
alter table public.characters enable row level security;
alter table public.notes enable row level security;
alter table public.tarot_readings enable row level security;
revoke all on public.characters, public.notes from public, anon, authenticated;
revoke all on public.tarot_readings from public, anon, authenticated;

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
