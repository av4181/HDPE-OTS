import { describe, expect, it } from 'vitest';
import { buildCatalyst } from '../src/scenarios/catalyst';
import { SKETCHES } from '../src/scenarios/screens';

describe('schetsschermen (SHELL_DCS_Graphics)', () => {
  it('negen schermen, unieke ids', () => {
    expect(SKETCHES.map((s) => s.id)).toEqual(['FEED', 'CRPREP', 'SLURRY', 'DEGAS', 'LPSEP', 'ADDIT', 'EXTR', 'FLARE', 'UTIL']);
  });
  it('elke gem-tag bestaat in de plant en regelklep-referenties zijn regelaars', () => {
    const t = buildCatalyst();
    for (const sk of SKETCHES) {
      for (const it of sk.items) {
        if (it.t !== 'g') continue;
        if (it.k === 'ai') expect(() => t.plant.ai(it.tag), it.tag).not.toThrow();
        else if (it.k === 'pid') expect(() => t.plant.pid(it.tag), it.tag).not.toThrow();
        else if (it.k === 'cv') expect(() => t.plant.pid(it.ref!), it.ref).not.toThrow();
        else expect(() => t.plant.dc(it.tag), it.tag).not.toThrow();
      }
    }
  });
  it('geen "PE3" in titels of labels', () => {
    for (const sk of SKETCHES) {
      expect(sk.title + sk.nav).not.toMatch(/PE3/);
      for (const it of sk.items) if ('l' in it && it.l) expect(it.l).not.toMatch(/PE3/);
    }
  });
});
