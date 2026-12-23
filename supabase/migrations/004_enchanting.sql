-- Character Codex · migración 004: taller de encantamiento (proyectos y libro de fórmulas) para los perfiles con permiso.
--
-- Para el proyecto que ya está en marcha (después de la 003): NO borra datos.
-- Pégala entera en Supabase → SQL Editor → New query → Run.
-- Después da el permiso con la línea comentada de setup-secrets.sql ('enchanting').
--
-- Qué añade:
--   · public.enchant_projects: proyectos del taller (objeto base, rareza, días y oro, estado…).
--   · public.enchant_formulas: el libro de fórmulas (encantamientos, propiedades menores, tatuajes y peculiaridades).
--   · Funciones: listar, crear, actualizar y borrar de cada tabla, y apply_timeskip, que guarda un reparto de días de una vez.
--     Todas comprueban perfil + código del grupo, el permiso 'enchanting' y que la fila (y la ficha enlazada) sea del perfil.
--   · Los días y el oro los calcula la web con src/lib/enchant/rules.js (son reglas de la mesa y pueden cambiar).

create table if not exists public.enchant_projects (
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

create index if not exists enchant_projects_profile_idx on public.enchant_projects (profile, created_at desc);

create table if not exists public.enchant_formulas (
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

create index if not exists enchant_formulas_profile_idx on public.enchant_formulas (profile, kind, name);

drop trigger if exists enchant_projects_touch on public.enchant_projects;
create trigger enchant_projects_touch before update on public.enchant_projects
  for each row execute function public.touch_updated_at();
drop trigger if exists enchant_formulas_touch on public.enchant_formulas;
create trigger enchant_formulas_touch before update on public.enchant_formulas
  for each row execute function public.touch_updated_at();

-- Cerradas: RLS activado y sin políticas = denegado por defecto.
alter table public.enchant_projects enable row level security;
alter table public.enchant_formulas enable row level security;
revoke all on public.enchant_projects, public.enchant_formulas from public, anon, authenticated;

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
