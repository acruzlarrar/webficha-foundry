-- Character Codex · migración 005: el tema visual de cada ficha (appearance).
--
-- Para el proyecto que ya está en marcha (después de la 004): NO borra datos.
-- Pégala entera en Supabase → SQL Editor → New query → Run.
--
-- Qué añade:
--   · public.characters.appearance: { skin, variant, dice } (jsonb, pequeño). El tema va con la ficha, así cada
--     personaje se ve igual en cualquier dispositivo.
--   · public.update_appearance: cambia solo el tema de una ficha. Comprueba perfil + código del grupo y que la ficha
--     sea del perfil, como el resto. Se hace como función nueva para no tener que recrear update_character.
--   · list_characters ya devuelve la columna nueva (devuelve filas enteras de public.characters).

alter table public.characters add column if not exists appearance jsonb not null default '{}'::jsonb;
alter table public.characters drop constraint if exists characters_appearance_check;
alter table public.characters
  add constraint characters_appearance_check check (jsonb_typeof(appearance) = 'object' and octet_length(appearance::text) < 4000);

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
