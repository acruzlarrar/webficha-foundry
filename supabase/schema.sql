-- Character Codex · esquema de Supabase
-- Pégalo entero en Supabase → SQL Editor → New query → Run.
-- Antes de ejecutarlo, cambia el código de invitación de la última línea.

-- Miembros del grupo: solo quien canjea el código de invitación puede usar la base de datos.
create table if not exists public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now()
);

-- Configuración privada (código de invitación). Nadie puede leerla desde la web.
create table if not exists public.app_config (
  key text primary key,
  value text not null
);

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  foundry_id text not null,
  name text not null,
  data jsonb not null,
  exported_at timestamptz,
  portrait text,
  toggles jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner, foundry_id)
);

create table if not exists public.notes (
  character_id uuid primary key references public.characters (id) on delete cascade,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists characters_owner_idx on public.characters (owner);

-- ¿El usuario actual es miembro del grupo?
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.members where user_id = auth.uid());
$$;

-- Canjea el código de invitación. Devuelve true si el usuario queda dentro del grupo.
create or replace function public.redeem_invite(code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return false;
  end if;
  if exists (select 1 from public.members where user_id = auth.uid()) then
    return true;
  end if;
  if exists (select 1 from public.app_config where key = 'invite_code' and value = trim(code)) then
    insert into public.members (user_id) values (auth.uid()) on conflict do nothing;
    return true;
  end if;
  return false;
end;
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists characters_touch on public.characters;
create trigger characters_touch before update on public.characters
  for each row execute function public.touch_updated_at();

drop trigger if exists notes_touch on public.notes;
create trigger notes_touch before update on public.notes
  for each row execute function public.touch_updated_at();

-- Seguridad: cada usuario solo ve y modifica lo suyo, y solo si es miembro.
alter table public.members enable row level security;
alter table public.app_config enable row level security;
alter table public.characters enable row level security;
alter table public.notes enable row level security;

drop policy if exists "members: read own" on public.members;
create policy "members: read own" on public.members
  for select using (user_id = auth.uid());

drop policy if exists "characters: own" on public.characters;
create policy "characters: own" on public.characters
  for all using (owner = auth.uid() and public.is_member())
  with check (owner = auth.uid() and public.is_member());

drop policy if exists "notes: own" on public.notes;
create policy "notes: own" on public.notes
  for all using (owner = auth.uid() and public.is_member())
  with check (
    owner = auth.uid()
    and public.is_member()
    and exists (select 1 from public.characters c where c.id = character_id and c.owner = auth.uid())
  );

-- app_config no tiene políticas: con RLS activado nadie puede leerla desde la web.

-- Permisos de tabla para usuarios con sesión (las políticas RLS de arriba siguen decidiendo qué filas ven).
-- Algunos proyectos nuevos de Supabase no los conceden por defecto.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.characters to authenticated;
grant select, insert, update, delete on public.notes to authenticated;
grant select on public.members to authenticated;
revoke all on public.characters, public.notes, public.members, public.app_config from anon;

-- Postgres da EXECUTE a PUBLIC por defecto: se quita y se concede solo a usuarios con sesión.
revoke execute on function public.is_member() from public, anon;
revoke execute on function public.redeem_invite(text) from public, anon;
grant execute on function public.is_member() to authenticated;
grant execute on function public.redeem_invite(text) to authenticated;

-- ⚠️ Cambia este código antes de ejecutar (y repártelo solo entre tu grupo).
insert into public.app_config (key, value) values ('invite_code', 'CAMBIA-ESTE-CODIGO')
  on conflict (key) do update set value = excluded.value;
