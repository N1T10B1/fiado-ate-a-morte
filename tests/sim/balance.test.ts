/** Relatório de balanceamento. Rode com SIM_FULL=200 npx vitest run tests/sim (não roda no `npm test`). */
import { describe, it } from 'vitest';
import { CONTRACTS } from '../../src/core/config';
import { playSmart } from './bots';

const N = Number(process.env.SIM_FULL ?? 0);

describe.skipIf(!N)('simulação de balanceamento', () => {
  for (const contract of ['short', 'full'] as const) {
    it(`contrato ${contract}: ${N} seeds com bot ganancioso + busca local`, () => {
      const reports = Array.from({ length: N }, (_, i) => playSmart(`bal-${contract}-${i}`, CONTRACTS[contract]));
      const wins = reports.filter((r) => r.won);
      const deaths: Record<string, number> = {};
      for (const r of reports) if (!r.won) deaths[`n${r.night} ${r.lossReason}`] = (deaths[`n${r.night} ${r.lossReason}`] ?? 0) + 1;
      const usage: Record<string, number> = {};
      for (const r of wins) for (const x of new Set(r.relics)) usage[x] = (usage[x] ?? 0) + 1;
      const avg = (f: (r: (typeof reports)[number]) => number, rs = reports) => (rs.length ? Math.round(rs.reduce((a, r) => a + f(r), 0) / rs.length) : 0);
      console.log(
        JSON.stringify(
          {
            contract,
            seeds: N,
            winRate: `${((wins.length / N) * 100).toFixed(1)}%`,
            deaths,
            avgBestNight: avg((r) => r.bestNight),
            avgFinalCurse: avg((r) => r.curse),
            winnerAvgBalance: avg((r) => r.balance, wins),
            relicsInWinningBenches: Object.fromEntries(Object.entries(usage).sort((a, b) => b[1] - a[1])),
          },
          null,
          1,
        ),
      );
    }, 600_000);
  }
});
