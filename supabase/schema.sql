-- Character Codex · esquema de Supabase (perfiles fijos, sin cuentas)
-- Pégalo entero en Supabase → SQL Editor → New query → Run.
-- Es seguro ejecutarlo varias veces. Borra las tablas del sistema anterior de cuentas (members, app_config).

drop table if exists public.notes cascade;
drop table if exists public.characters cascade;
drop table if exists public.members cascade;
drop table if exists public.app_config cascade;
drop function if exists public.is_member();
drop function if exists public.redeem_invite(text);

-- Los perfiles del grupo: se entra escribiendo el nombre del personaje (sin mayúsculas ni tildes).
-- La lista solo vive aquí, así no aparece en el código público de la web.
-- Para añadir o renombrar uno, cambia la lista y vuelve a ejecutar solo esta función.
create or replace function public.profile_exists(name text)
returns boolean
language sql
immutable
as $$
  select lower(trim(name)) = any (array['hilda', 'braum', 'vanya', 'astor', 'myrrith', 'rynnara', 'dm']);
$$;

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  profile text not null check (public.profile_exists(profile)),
  foundry_id text not null,
  name text not null,
  data jsonb not null check (octet_length(data::text) < 3000000),
  exported_at timestamptz,
  portrait text check (portrait is null or length(portrait) < 600000),
  toggles jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile, foundry_id)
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

-- Sin cuentas: la web (clave pública) puede leer y escribir. Los CHECK de arriba limitan perfiles y tamaños.
alter table public.characters enable row level security;
alter table public.notes enable row level security;

create policy "characters: open to the app" on public.characters
  for all to anon, authenticated using (true) with check (true);
create policy "notes: open to the app" on public.notes
  for all to anon, authenticated using (true) with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.characters, public.notes to anon, authenticated;
grant execute on function public.profile_exists(text) to anon, authenticated;
