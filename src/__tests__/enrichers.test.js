import { describe, it, expect } from 'vitest';
import { cleanSyntax, enrichHTML } from '../lib/foundry/enrichers.js';

describe('cleanSyntax', () => {
  it.each([
    ['@UUID[Actor.x.Item.abc]{Darkvision}', 'Darkvision'],
    ['@UUID[Compendium.dnd5e.rules.JournalEntry.abc]', 'abc'],
    ['@variantrule[Hit Points|XPHB|Hit Point]', 'Hit Point'],
    ['@variantrule[Resistance|XPHB]', 'Resistance'],
    ['@itemProperty[H|XPHB|Heavy]', 'Heavy'],
    ['@action[Attack]', 'Attack'],
    ['&amp;Reference[condition=Poisoned]', 'Poisoned'],
    ['&Reference[skill=AnimalHandling]{Animal Handling}', 'Animal Handling'],
    ['[[/damage 1d4 type=piercing]]', '1d4 piercing'],
    ['[[/save ability=con dc=10]]', 'DC 10 Constitution saving throw'],
    ['[[/r 1d6]]', '1d6'],
    ['[[1d6]]', '1d6'],
    ['[[/damage 1d10]]', '1d10'],
  ])('%s → %s', (input, output) => {
    expect(cleanSyntax(input)).toBe(output);
  });
});

describe('enrichHTML', () => {
  it('quita enlaces, imágenes relativas y scripts', () => {
    const html = '<p><a href="https://5e.tools/x">texto</a><img src="FotosJugadores/a.png"><img src="https://cdn.5e.tools/a.webp"><script>alert(1)</script></p>';
    const out = enrichHTML(html);
    expect(out).toContain('texto');
    expect(out).not.toContain('<a');
    expect(out).not.toContain('FotosJugadores');
    expect(out).toContain('https://cdn.5e.tools/a.webp');
    expect(out).not.toContain('script');
  });
});
