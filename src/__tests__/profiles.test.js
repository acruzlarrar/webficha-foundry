import { describe, it, expect } from 'vitest';
import { profileId, displayName } from '../lib/app/profiles.js';

describe('perfiles', () => {
  it('normaliza el nombre escrito', () => {
    expect(profileId('  Myrrith ')).toBe('myrrith');
    expect(profileId('RYNNARA')).toBe('rynnara');
    expect(profileId('Hílda')).toBe('hilda');
    expect(profileId('D.M.')).toBe('dm');
    expect(profileId('')).toBe('');
  });

  it('nombre para mostrar', () => {
    expect(displayName('astor')).toBe('Astor');
    expect(displayName('dm')).toBe('DM');
  });
});
