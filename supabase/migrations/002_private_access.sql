-- Character Codex · migración 002: los datos solo se tocan con el código del grupo.
--
-- Para el proyecto que ya está en marcha: NO borra fichas ni notas.
-- Pégala entera en Supabase → SQL Editor → New query → Run.
-- Después rellena y ejecuta supabase/setup-secrets.sql (copia de setup-secrets.example.sql) para poner
-- el código del grupo y los perfiles. Hasta entonces nadie puede entrar en la web.
--
-- Qué cambia:
--   · public.characters y public.notes quedan cerradas para anon/authenticated (RLS sin políticas, sin permisos).
--   · Todo el acceso pasa por funciones (RPC) que comprueban perfil + código del grupo.
--   · El código se guarda hasheado (bcrypt) en private.settings; los perfiles, en private.profiles.
--     El esquema private no es accesible desde la API.
--   · Se quita la restricción "una ficha por personaje" (unique (profile, foundry_id)).

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (
  id int primary key default 1 check (id = 1),
  group_code_hash text not null
);

create table if not exists private.profiles (
  id text primary key
);

revoke all on all tables in schema private from public, anon, authenticated;

-- Los perfiles que ya tienen fichas pasan a la tabla privada, para que la clave foránea no falle.
-- (La lista completa se mete a mano con setup-secrets.sql; aquí no se escribe ningún nombre.)
insert into private.profiles (id)
select distinct profile from public.characters
on conflict do nothing;

alter table public.characters drop constraint if exists characters_profile_check;
alter table public.characters drop constraint if exists characters_profile_foundry_id_key;
alter table public.characters drop constraint if exists characters_profile_fkey;
alter table public.characters
  add constraint characters_profile_fkey foreign key (profile) references private.profiles (id) on update cascade;

drop function if exists public.profile_exists(text);

-- Cerrar las tablas: RLS activado y sin políticas = denegado por defecto.
drop policy if exists "characters: open to the app" on public.characters;
drop policy if exists "notes: open to the app" on public.notes;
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
