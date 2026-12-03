import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, FULL_CONFIG, type RunConfig } from '../src/core';
import { tutorialConfig } from '../src/ui/tutorial';

type Pos = { readonly row: number; readonly col: number };
const pos = (cfg: RunConfig, relic: string): Pos => cfg.startRelics.find((s) => s.relic === relic)!;
const dist = (a: Pos, b: Pos) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col);

describe('tutorialConfig (partida guiada)', () => {
  for (const cfg of [DEFAULT_CONFIG, FULL_CONFIG]) {
    it(`afasta a vela uma casa do crânio sem mudar números (${cfg.contract})`, () => {
      const t = tutorialConfig(cfg);
      expect(dist(pos(t, 'candle'), pos(t, 'skull'))).toBe(2);
      expect(t.tributes).toEqual(cfg.tributes);
      expect(t.startBalance).toBe(cfg.startBalance);
      expect(t.startRelics.length).toBe(cfg.startRelics.length);
    });
  }

  it('usa só as casas liberadas quando a bancada começa menor', () => {
    const startOpen = [1, 2, 3].flatMap((row) => [1, 2, 3].map((col) => ({ row, col })));
    const cfg = {
      ...DEFAULT_CONFIG,
      bench: { startOpen, cellBaseCost: 3, cellCostStep: 2 },
      startRelics: [
        { relic: 'candle', row: 2, col: 1 },
        { relic: 'skull', row: 2, col: 2 },
        { relic: 'feather', row: 1, col: 3 },
      ],
    } as unknown as RunConfig;
    const c = pos(tutorialConfig(cfg), 'candle');
    expect(startOpen.some((o) => o.row === c.row && o.col === c.col)).toBe(true);
    expect(dist(c, { row: 2, col: 2 })).toBe(2);
  });
});
