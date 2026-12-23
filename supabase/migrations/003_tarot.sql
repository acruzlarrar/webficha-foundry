-- Character Codex · migración 003: la Baraja de Muchas Cosas (lecturas de tarot) para los perfiles que tengan el permiso.
--
-- Para el proyecto que ya está en marcha (después de la 002): NO borra datos.
-- Pégala entera en Supabase → SQL Editor → New query → Run.
-- Después da el permiso al perfil que lee la baraja con la línea comentada de setup-secrets.sql.
--
-- Qué añade:
--   · private.profile_features: qué funciones extra tiene cada perfil (de momento solo 'tarot').
--   · public.tarot_readings: el historial de lecturas, cerrado como las otras tablas (todo por RPC).
--   · private.tarot_interpretations: registro de interpretaciones pedidas a la IA, para el límite por hora.
--   · Funciones: my_features, list_readings, save_reading, update_reading_outcome, delete_reading y begin_interpretation.
--     Todas comprueban perfil + código del grupo, y las de la baraja además el permiso 'tarot'.

create table if not exists private.profile_features (
  profile text not null references private.profiles (id) on update cascade on delete cascade,
  feature text not null check (feature ~ '^[a-z][a-z0-9_]{0,31}$'),
  primary key (profile, feature)
);

create table if not exists private.tarot_interpretations (
  id bigint generated always as identity primary key,
  profile text not null references private.profiles (id) on update cascade on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists tarot_interpretations_profile_idx on private.tarot_interpretations (profile, created_at);

revoke all on all tables in schema private from public, anon, authenticated;

create table if not exists public.tarot_readings (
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

create index if not exists tarot_readings_profile_idx on public.tarot_readings (profile, created_at desc);

-- Cerrada: RLS activado y sin políticas = denegado por defecto.
alter table public.tarot_readings enable row level security;
revoke all on public.tarot_readings from public, anon, authenticated;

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
