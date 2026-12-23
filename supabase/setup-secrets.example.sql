-- Character Codex · código del grupo y perfiles (PLANTILLA)
--
-- 1. Copia este archivo como supabase/setup-secrets.sql (está en .gitignore: NUNCA lo subas).
-- 2. Cambia el código y la lista de perfiles.
-- 3. Pégalo en Supabase → SQL Editor → New query → Run.
--
-- El código se guarda hasheado (bcrypt): ni siquiera en la base de datos se puede leer.
-- No hay límite de intentos, así que usa tres o cuatro palabras (p. ej. "dragon-tea-lantern-moss").
-- Para cambiarlo, vuelve a ejecutar solo el primer insert con el código nuevo; quien tuviera
-- el antiguo verá "The party code changed" y tendrá que escribir el nuevo.

insert into private.settings (group_code_hash) values (extensions.crypt('CAMBIA-ESTO', extensions.gen_salt('bf')))
  on conflict (id) do update set group_code_hash = excluded.group_code_hash;

-- Perfiles: el nombre del personaje en minúsculas, sin tildes ni espacios (como lo normaliza la web).
insert into private.profiles (id) values ('perfil1'), ('perfil2') on conflict do nothing;

-- Baraja de Muchas Cosas (migración 003): da el permiso 'tarot' a cada perfil que deba verla (uno o varios).
-- insert into private.profile_features (profile, feature) values ('perfil', 'tarot') on conflict do nothing;
-- Quitarlo: delete from private.profile_features where profile = 'perfil' and feature = 'tarot';

-- Taller de encantamiento (migración 004): da el permiso 'enchanting' a cada perfil que deba tenerlo.
-- insert into private.profile_features (profile, feature) values ('perfil', 'enchanting') on conflict do nothing;

-- Renombrar un perfil (sus fichas le siguen solas):
--   update private.profiles set id = 'nuevo' where id = 'viejo';
-- Quitar un perfil sin fichas:
--   delete from private.profiles where id = 'viejo';
