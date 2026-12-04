/** Estratégias de bot para simulação de balanceamento (não são IA do jogo). */
import type { RunMods } from '../../src/core/meta';
import { FULL_CONFIG, type RunConfig } from '../../src/core/config';
import { RELICS, sellPrice, type RelicId } from '../../src/core/relics';
import { openableCells } from '../../src/core/bench';
import { applyAction, configOf, createRun, forecastNight, freeCell, nextCellCost, omenAvailable, type Action, type RunState } from '../../src/core/run';

const coordOf = (i: number) => ({ row: Math.floor(i / 5), col: i % 5 });

function value(s: RunState): number {
  const fc = forecastNight(s);
  if (fc.result.outcome !== 'complete') return -1e9;
  const cfg = configOf(s);
  const nightsLeft = cfg.tributes.length - s.night + 1;
  // ganho por noite × noites restantes, penalizando maldição alta e multa
  const cursePenalty = fc.result.curse >= 90 ? 400 : fc.result.curse >= 60 ? 60 : 0;
  return fc.result.gain * nightsLeft - fc.fine * 3 - cursePenalty - (fc.balanceAfter < 0 ? 1e6 : 0);
}

function bestSwap(s: RunState): Action | null {
  let best: { a: Action; v: number } | null = null;
  const base = value(s);
  for (let i = 0; i < 25; i++)
    for (let j = i + 1; j < 25; j++) {
      if (s.grid.cells[i] == null && s.grid.cells[j] == null) continue;
      const a: Action = { type: 'move', from: coordOf(i), to: coordOf(j) };
      const r = applyAction(s, a);
      if (!r.ok) continue;
      const v = value(r.value);
      if (v > (best?.v ?? base)) best = { a, v };
    }
  return best?.a ?? null;
}

function bestBuy(s: RunState): Action | null {
  let best: { a: Action; v: number } | null = null;
  const nightsLeft = configOf(s).tributes.length - s.night + 1;
  const base = value(s);
  s.market.forEach((o, k) => {
    if (o.sold || RELICS[o.relic].price > s.balance) return;
    s.grid.cells.forEach((c, i) => {
      if (c !== null) return;
      const a: Action = { type: 'buy', offer: k, at: coordOf(i) };
      const r = applyAction(s, a);
      if (!r.ok) return;
      // só compra se ainda paga o tributo desta noite
      if (forecastNight(r.value).balanceAfter < 0) return;
      const v = value(r.value) - RELICS[o.relic].price * Math.min(1, nightsLeft / 2);
      if (v > (best?.v ?? base)) best = { a, v };
    });
  });
  return (best as { a: Action } | null)?.a ?? null;
}

/** Bancada que cresce: sem casa livre, compra a casa com mais vizinhos ocupados se ainda paga o tributo. */
function bestGrow(s: RunState): Action | null {
  if (freeCell(s)) return null;
  const cfg = configOf(s);
  if (s.night >= cfg.tributes.length) return null;
  if (forecastNight(s).balanceAfter - nextCellCost(s) < 0) return null;
  const opts = openableCells(s.openCells, s.grid);
  let best: { at: (typeof opts)[number]; n: number } | null = null;
  for (const c of opts) {
    const n = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([dr, dc]) => {
      const r = c.row + dr!, k = c.col + dc!;
      return r >= 0 && k >= 0 && r < s.grid.rows && k < s.grid.cols && s.grid.cells[r * s.grid.cols + k] != null;
    }).length;
    if (!best || n > best.n) best = { at: c, n };
  }
  return best ? { type: 'openCell', at: best.at } : null;
}

/** Bot ganancioso com busca local: compra o que mais aumenta o rendimento futuro e rearranja por trocas. */
export function smartStep(s: RunState): Action {
  if (s.phase === 'reward') {
    let best: { i: number; v: number } | null = null;
    s.rewardOptions.forEach((_, i) => {
      const r = applyAction(s, { type: 'chooseReward', index: i });
      if (!r.ok || r.value.phase !== 'organize') return;
      // valor depois de rearranjar uma vez
      let t = r.value;
      const sw = bestSwap(t);
      if (sw) {
        const q = applyAction(t, sw);
        if (q.ok) t = q.value;
      }
      const v = value(t);
      if (v > (best?.v ?? -Infinity)) best = { i, v };
    });
    return best ? { type: 'chooseReward', index: (best as { i: number }).i } : { type: 'chooseReward', index: 0 };
  }
  if (s.phase === 'omen' && s.omen) {
    const o = s.omen;
    const accept =
      omenAvailable(s, o) &&
      ((o === 'confession' && s.curse >= 25) ||
        (o === 'creditor' && s.balance >= 6) ||
        o === 'rumor' ||
        (o === 'candle_gift' && s.curse < 50) ||
        (o === 'bone_auction' && s.curse < 40));
    return { type: 'omen', accept };
  }
  const buy = bestBuy(s);
  if (buy) return buy;
  const grow = bestGrow(s);
  if (grow) return grow;
  const sw = bestSwap(s);
  if (sw) return sw;
  // vender relíquias ociosas se faltar dinheiro para o tributo
  const fc = forecastNight(s);
  if (fc.balanceAfter < 0) {
    for (const id of fc.result.idleIds) {
      const i = s.grid.cells.indexOf(id);
      if (sellPrice(s.instances[id]!.relic) > 0) return { type: 'sell', at: coordOf(i) };
    }
  }
  return { type: 'ring' };
}

export interface RunReport {
  won: boolean;
  night: number;
  lossReason: string | null;
  balance: number;
  curse: number;
  relics: RelicId[];
  bestNight: number;
}

export function playSmart(seed: string, cfg: RunConfig = FULL_CONFIG, mods?: RunMods): RunReport {
  let s = createRun(seed, cfg, mods);
  let bestNight = 0;
  for (let step = 0; step < 600 && (s.phase === 'organize' || s.phase === 'reward' || s.phase === 'omen'); step++) {
    const a = smartStep(s);
    const r = applyAction(s, a);
    if (r.ok) s = r.value;
    else {
      const ring = applyAction(s, s.phase === 'reward' ? { type: 'skipReward' } : s.phase === 'omen' ? { type: 'omen', accept: false } : { type: 'ring' });
      if (!ring.ok) break;
      s = ring.value;
    }
    if (s.lastNight) bestNight = Math.max(bestNight, s.lastNight.gain);
  }
  return {
    won: s.phase === 'won',
    night: s.night,
    lossReason: s.lossReason,
    balance: s.balance,
    curse: s.curse,
    relics: Object.values(s.instances).map((i) => i.relic),
    bestNight,
  };
}
