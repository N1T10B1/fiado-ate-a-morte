/** Relatório da metaprogressão: SIM_META=150 npx vitest run tests/sim/meta-balance (não roda no `npm test`). */
import { describe, it } from 'vitest';
import { FULL_CONFIG } from '../../src/core/config';
import { EMPTY_STATS, neutralMods, unlockedRelics, type RunMods } from '../../src/core/meta';
import { playSmart } from './bots';

const N = Number(process.env.SIM_META ?? 0);

describe.skipIf(!N)('metaprogressão: taxa de vitória do contrato completo', () => {
  const starter: RunMods = { relicPool: unlockedRelics(EMPTY_STATS), interest: 0, perks: [] };
  const cases: [string, RunMods][] = [
    ['tudo liberado', neutralMods('full')],
    ['só iniciais', starter],
    ['iniciais + 3 melhorias', { ...starter, perks: ['reserve', 'regulars', 'bronzeBell'] }],
    ['tudo + melhorias', { ...neutralMods('full'), perks: ['reserve', 'regulars', 'bronzeBell'] }],
    ...[1, 2, 3, 5].map((i): [string, RunMods] => [`tudo + melhorias, juros ${i}`, { ...neutralMods('full'), interest: i, perks: ['reserve', 'regulars', 'bronzeBell'] }]),
  ];
  for (const [name, mods] of cases) {
    it(name, () => {
      const wins = Array.from({ length: N }, (_, i) => playSmart(`meta-${i}`, FULL_CONFIG, mods)).filter((r) => r.won).length;
      console.log(`${name}: ${((wins / N) * 100).toFixed(1)}%`);
    }, 600_000);
  }
});
