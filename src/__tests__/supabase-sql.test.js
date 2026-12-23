import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const schema = fs.readFileSync('supabase/schema.sql', 'utf8');
const migration = fs.readFileSync('supabase/migrations/002_private_access.sql', 'utf8');
const tarot = fs.readFileSync('supabase/migrations/003_tarot.sql', 'utf8');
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
    for (const sql of [schema, migration, tarot, example]) expect(sql).not.toMatch(/hilda|braum|vanya|astor|myrrith|rynnara/i);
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
