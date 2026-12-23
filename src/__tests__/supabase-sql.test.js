import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const schema = fs.readFileSync('supabase/schema.sql', 'utf8');
const migration = fs.readFileSync('supabase/migrations/002_private_access.sql', 'utf8');
const tarot = fs.readFileSync('supabase/migrations/003_tarot.sql', 'utf8');
const enchanting = fs.readFileSync('supabase/migrations/004_enchanting.sql', 'utf8');
const appearance = fs.readFileSync('supabase/migrations/005_appearance.sql', 'utf8');
const example = fs.readFileSync('supabase/setup-secrets.example.sql', 'utf8');

const functionsBlock = (sql) => sql.slice(sql.indexOf('-- >>> funciones de acceso'), sql.indexOf('-- <<< funciones de acceso'));

describe('SQL de Supabase', () => {
  it('schema.sql y la migración tienen exactamente las mismas funciones de acceso', () => {
    expect(functionsBlock(schema).length).toBeGreaterThan(1000);
    expect(functionsBlock(schema)).toBe(functionsBlock(migration));
  });

  it('nada queda abierto a anon', () => {
    for (const sql of [schema, migration]) {
      expect(sql).not.toMatch(/using \(true\)/i);
      expect(sql).not.toMatch(/grant [^;]*on (table )?public\.(characters|notes)/i);
      expect(sql).toMatch(/revoke all on public\.characters, public\.notes from public, anon, authenticated/);
    }
  });

  it('todas las funciones security definer fijan search_path y comprueban el acceso', () => {
    const block = functionsBlock(migration);
    const defs = block.split('create or replace function').slice(1);
    expect(defs.length).toBe(10);
    for (const def of defs) {
      expect(def).toMatch(/security definer\s+set search_path = ''/);
      if (def.trim().startsWith('public.')) expect(def).toMatch(/perform private\.check_access\(p_profile, p_code\)/);
      if (/p_id uuid/.test(def.split('returns')[0]) && def.trim().startsWith('public.')) {
        expect(def).toMatch(/private\.check_owner\(p_profile, p_id\)/);
      }
    }
  });

  it('la migración no borra datos y quita la restricción de una ficha por personaje', () => {
    expect(migration).not.toMatch(/drop table/i);
    expect(migration).toMatch(/drop constraint if exists characters_profile_foundry_id_key/);
  });

  it('schema.sql avisa de que borra todo', () => {
    expect(schema).toMatch(/BORRA TODO/);
    expect(schema).not.toMatch(/seguro ejecutarlo varias veces/i);
  });

  it('en el repo no hay ni perfiles reales ni código del grupo', () => {
    for (const sql of [schema, migration, tarot, enchanting, appearance, example]) expect(sql).not.toMatch(/hilda|braum|vanya|astor|myrrith|rynnara/i);
    expect(example).toMatch(/CAMBIA-ESTO/);
    expect(fs.readFileSync('.gitignore', 'utf8')).toMatch(/^supabase\/setup-secrets\.sql$/m);
  });
});

describe('SQL de la baraja (003)', () => {
  const tarotBlock = (sql) => sql.slice(sql.indexOf('-- >>> funciones de la baraja'), sql.indexOf('-- <<< funciones de la baraja'));
  const defs = tarotBlock(tarot).split('create or replace function').slice(1);

  it('schema.sql y la migración 003 tienen las mismas funciones de la baraja', () => {
    expect(tarotBlock(schema).length).toBeGreaterThan(1000);
    expect(tarotBlock(schema)).toBe(tarotBlock(tarot));
  });

  it('la tabla de lecturas queda cerrada en los dos archivos', () => {
    for (const sql of [schema, tarot]) {
      expect(sql).toMatch(/alter table public\.tarot_readings enable row level security/);
      expect(sql).toMatch(/revoke all on public\.tarot_readings from public, anon, authenticated/);
      expect(sql).not.toMatch(/create policy[^;]*tarot_readings/i);
      expect(sql).not.toMatch(/grant [^;]*on (table )?public\.tarot_readings/i);
      expect(sql).not.toMatch(/using \(true\)/i);
    }
  });

  it('cada función comprueba acceso, permiso tarot y propiedad de la fila', () => {
    expect(defs.length).toBe(8);
    for (const def of defs) {
      expect(def).toMatch(/security definer\s+set search_path = ''/);
      if (!def.trim().startsWith('public.')) continue;
      expect(def).toMatch(/perform private\.check_access\(p_profile, p_code\)/);
      if (!def.trim().startsWith('public.my_features')) expect(def).toMatch(/perform private\.check_feature\(p_profile, 'tarot'\)/);
      if (/p_id uuid/.test(def.split('returns')[0])) expect(def).toMatch(/private\.check_reading_owner\(p_profile, p_id\)/);
    }
  });

  it('las funciones privadas no se pueden llamar y la migración no borra datos', () => {
    expect(tarot).toMatch(/revoke all on function private\.check_feature\(text, text\) from public, anon, authenticated/);
    expect(tarot).toMatch(/revoke all on function private\.check_reading_owner\(text, uuid\) from public, anon, authenticated/);
    expect(tarot).not.toMatch(/drop table/i);
    expect(example).toMatch(/-- insert into private\.profile_features \(profile, feature\) values \('perfil', 'tarot'\)/);
  });
});

describe('SQL del taller (004)', () => {
  const workshopBlock = (sql) => sql.slice(sql.indexOf('-- >>> funciones del taller'), sql.indexOf('-- <<< funciones del taller'));
  const defs = workshopBlock(enchanting).split('create or replace function').slice(1);

  it('schema.sql y la migración 004 tienen las mismas funciones del taller', () => {
    expect(workshopBlock(schema).length).toBeGreaterThan(2000);
    expect(workshopBlock(schema)).toBe(workshopBlock(enchanting));
  });

  it('las tablas del taller quedan cerradas en los dos archivos', () => {
    for (const sql of [schema, enchanting]) {
      expect(sql).toMatch(/alter table public\.enchant_projects enable row level security/);
      expect(sql).toMatch(/alter table public\.enchant_formulas enable row level security/);
      expect(sql).toMatch(/revoke all on public\.enchant_projects, public\.enchant_formulas from public, anon, authenticated/);
      expect(sql).not.toMatch(/create policy[^;]*enchant_/i);
      expect(sql).not.toMatch(/grant [^;]*on (table )?public\.enchant_/i);
    }
  });

  it('cada función comprueba acceso, permiso enchanting y propiedad', () => {
    expect(defs.length).toBe(11);
    for (const def of defs) {
      expect(def).toMatch(/security definer\s+set search_path = ''/);
      if (!def.trim().startsWith('public.')) continue;
      expect(def).toMatch(/perform private\.check_access\(p_profile, p_code\)/);
      expect(def).toMatch(/perform private\.check_feature\(p_profile, 'enchanting'\)/);
      const head = def.split('returns')[0];
      if (/project.*p_id uuid/s.test(def.split('\n')[0] + head) && /enchant_project/.test(head)) expect(def).toMatch(/check_project_owner\(p_profile, p_id\)/);
      if (/enchant_formula/.test(head) && /p_id uuid/.test(head)) expect(def).toMatch(/check_formula_owner\(p_profile, p_id\)/);
    }
    // El salto de tiempo comprueba cada proyecto del reparto, y la ficha enlazada tiene que ser del perfil.
    expect(workshopBlock(enchanting)).toMatch(/apply_timeskip[\s\S]*check_project_owner\(p_profile, v_id\)/);
    expect(workshopBlock(enchanting)).toMatch(/create_enchant_project[\s\S]*check_owner\(p_profile, v_character\)/);
  });

  it('la migración no borra datos y la plantilla trae la línea del permiso', () => {
    expect(enchanting).not.toMatch(/drop table/i);
    expect(enchanting).toMatch(/references public\.characters \(id\) on delete set null/);
    expect(example).toMatch(/-- insert into private\.profile_features \(profile, feature\) values \('perfil', 'enchanting'\)/);
  });
});

describe('SQL del tema por ficha (005)', () => {
  const block = (sql) => sql.slice(sql.indexOf('-- >>> funciones de apariencia'), sql.indexOf('-- <<< funciones de apariencia'));

  it('schema.sql y la migración 005 tienen la misma función', () => {
    expect(block(schema).length).toBeGreaterThan(300);
    expect(block(schema)).toBe(block(appearance));
  });

  it('update_appearance comprueba acceso y que la ficha sea del perfil', () => {
    const def = block(appearance);
    expect(def).toMatch(/security definer\s+set search_path = ''/);
    expect(def).toMatch(/perform private\.check_access\(p_profile, p_code\)/);
    expect(def).toMatch(/perform private\.check_owner\(p_profile, p_id\)/);
    expect(def).toMatch(/revoke all on function public\.update_appearance\(text, text, uuid, jsonb\) from public/);
  });

  it('la columna tiene límite de tamaño y la migración no borra datos', () => {
    for (const sql of [schema, appearance]) expect(sql).toMatch(/octet_length\(appearance::text\) < 4000/);
    expect(appearance).not.toMatch(/drop table/i);
    expect(appearance).toMatch(/add column if not exists appearance/);
  });
});
