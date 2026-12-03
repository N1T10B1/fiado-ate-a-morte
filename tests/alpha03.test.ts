/**
 * Alpha 0.3 — regressões dos dois defeitos de resolução e contratos de prévia/alcance.
 * Reproduzidos na baseline (PRs #13–#17 combinados, build v12) antes da correção:
 * - REPRO-1: noite que termina em maldição 100 ainda creditava a gorjeta do pedido (+3) e a multa.
 * - REPRO-2: a previsão dizia "saldo −7" e o jogo terminava com saldo 3, sem dizer quanto faltou.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG as SHORT_CONFIG, FULL_CONFIG } from '../src/core/config';
import { findCoord, type Coord } from '../src/core/grid';
import { productionPreview, reachOf, relicTrace } from '../src/core/preview';
import { RELIC_IDS, type RelicId } from '../src/core/relics';
import { resolveNight } from '../src/core/resolve';
import { applyAction, createRun, forecastNight, type Action, type RunState } from '../src/core/run';
import { finishedRun } from '../src/persistence/profile';
import { parse, serialize } from '../src/persistence/save';
import { mementosFor } from '../src/core/meta';
import { bench } from './helpers/bench';

const must = (s: RunState, a: Action) => {
  const r = applyAction(s, a);
  if (!r.ok) throw new Error(`${a.type}: ${r.error}`);
  return r.value;
};

/** Crânio inicial vira livro: pena −5, livro +8 ⇒ 97 → 100. Pedido da noite 1 (2 ativações) é cumprido. */
function cursedNight(): RunState {
  const s = { ...createRun('maldito'), balance: 1000, curse: 97 };
  return { ...s, instances: { ...s.instances, 2: { relic: 'book' } } };
}

describe('REPRO-1: maldição 100 encerra antes de pagamento e recompensas', () => {
  it('sem gorjeta, sem multa, sem tributo, sem recompensa e sem nova noite', () => {
    const s = cursedNight();
    const fc = forecastNight(s);
    expect(fc.result.outcome).toBe('curse_defeat');
    const t = must(s, { type: 'ring' });
    expect([t.phase, t.lossReason, t.curse, t.night]).toEqual(['lost', 'curse', 100, s.night]);
    // antes: 1000 + ganho + 3 de gorjeta
    expect(t.balance).toBe(1000 + fc.result.gain);
    expect(t.lastNight?.requestOutcome).toEqual({ fulfilled: false, tip: 0, curse: 0 });
    expect(t.lastNight?.settlement).toMatchObject({ tip: 0, fine: 0, paid: false, result: 'curse', deficit: 0 });
    expect(t.rewardOptions).toEqual([]);
    expect(t.rng).toEqual(s.rng); // nem mercado nem recompensa sorteados
    expect(t.market).toEqual(s.market);
  });

  it('nada mais é aceito depois da derrota (sem pagamento ou recompensa em dobro)', () => {
    const t = must(cursedNight(), { type: 'ring' });
    for (const a of [{ type: 'ring' }, { type: 'chooseReward', index: 0 }, { type: 'skipReward' }, { type: 'omen', accept: true }] as Action[])
      expect(applyAction(t, a).ok).toBe(false);
  });

  it('a noite perdida não conta como paga para as lembranças', () => {
    const t = must(cursedNight(), { type: 'ring' });
    const f = finishedRun(t);
    expect(f.nightsPaid).toBe(0);
    expect(mementosFor(f)).toBe(0);
  });

  it('a prévia já mostra a derrota mesmo com o tributo coberto', () => {
    const p = productionPreview(cursedNight());
    expect(p.result).toBe('curse');
    expect(p.tip).toBe(0);
    expect(p.available).toBeGreaterThan(p.tribute);
    expect(p.curseAfter).toBe(100);
  });

  it('aversão que leva a 100 também não paga multa nem gorjeta', () => {
    const s: RunState = { ...createRun('ofensa', FULL_CONFIG), night: 2, curse: 99, balance: 50, request: { kind: 'aversion', relic: 'skull', target: 0 } };
    const t = must(s, { type: 'ring' });
    expect([t.phase, t.lossReason]).toEqual(['lost', 'curse']);
    expect(t.lastNight?.settlement).toMatchObject({ tip: 0, result: 'curse', curseAfter: 100 });
  });
});

describe('REPRO-2: saldo real × déficit', () => {
  it('insolvência: saldo real fica na bolsa e o que falta vira déficit', () => {
    const p0 = must(createRun('pobre'), { type: 'sell', at: { row: 2, col: 2 } });
    const s = { ...p0, balance: 0 };
    const pv = productionPreview(s);
    const t = must(s, { type: 'ring' });
    expect([t.phase, t.lossReason]).toEqual(['lost', 'tribute']);
    expect(t.lastNight?.settlement).toEqual(stripPreview(pv));
    const st = t.lastNight!.settlement!;
    expect(st.balanceAfter).toBe(t.balance);
    expect(st.deficit).toBe(st.tribute - st.available);
    expect(st.deficit).toBeGreaterThan(0);
    expect(t.balance).toBeGreaterThanOrEqual(0);
  });

  it('exemplo do mestre: saldo 0, tributo 220, déficit 220', () => {
    let s: RunState = { ...createRun('vazio', FULL_CONFIG), night: 8, balance: 0, request: null, curse: 0 };
    // bancada vazia: nada produz, nada fica parado para a Auditoria
    s = { ...s, grid: { ...s.grid, cells: s.grid.cells.map(() => null) }, instances: {} };
    const p = productionPreview(s);
    expect([p.available, p.tribute, p.deficit, p.balanceAfter, p.result]).toEqual([0, 220, 220, 0, 'tribute']);
  });

  it('multa maior que o disponível não some: entra no déficit', () => {
    let s: RunState = { ...createRun('multa', FULL_CONFIG), night: 8, balance: 2, request: null };
    // três crânios soltos, sem vela: ninguém ativa, multa 3 × 5 = 15
    const b = bench({ '0,0': 'skull', '4,4': 'skull', '0,4': 'skull' });
    s = { ...s, grid: b.grid, instances: b.instances, openCells: s.openCells.map(() => true), nextId: 4 };
    const p = productionPreview(s);
    expect([p.fine, p.available, p.deficit]).toEqual([15, 0, 220 + 15 - 2]);
  });

  it('pago: saldo depois = disponível − tributo, déficit 0', () => {
    const s = { ...createRun('paga'), balance: 5 };
    const p = productionPreview(s);
    const t = must(s, { type: 'ring' });
    expect(p.result).toBe('paid');
    expect(p.deficit).toBe(0);
    expect(t.balance).toBe(p.balanceAfter);
  });
});

/** Settlement contido na prévia (sem os campos extras). */
function stripPreview(p: ReturnType<typeof productionPreview>) {
  const { balanceBefore, production, tip, fine, tribute, available, deficit, balanceAfter, curseBefore, curseAfter, paid, result } = p;
  return { balanceBefore, production, tip, fine, tribute, available, deficit, balanceAfter, curseBefore, curseAfter, paid, result };
}

describe('prévia pura (contrato de produção)', () => {
  it('não muta o estado, não consome PRNG e bate com o sino em partidas inteiras', () => {
    for (const [seed, cfg] of [['a', SHORT_CONFIG], ['b', FULL_CONFIG], ['c', FULL_CONFIG], ['d', SHORT_CONFIG]] as const) {
      let s = createRun(seed, cfg);
      let guard = 0;
      while (s.phase !== 'won' && s.phase !== 'lost' && guard++ < 40) {
        if (s.phase === 'organize') {
          const k = s.market.findIndex((o, i) => !o.sold && applyAction(s, { type: 'buy', offer: i }).ok);
          if (k >= 0) s = must(s, { type: 'buy', offer: k });
          const before = structuredClone(s);
          const p = productionPreview(s);
          expect(s).toEqual(before);
          expect(productionPreview(s)).toEqual(p); // determinística
          const t = must(s, { type: 'ring' });
          expect(t.lastNight?.settlement).toEqual(stripPreview(p));
          expect(t.balance).toBe(p.balanceAfter);
          expect(t.curse).toBe(p.result === 'paid' && p.penalty === null ? p.curseAfter : t.curse);
          s = t;
        } else if (s.phase === 'reward') s = must(s, { type: 'skipReward' });
        else s = must(s, { type: 'omen', accept: false });
      }
      expect(['won', 'lost']).toContain(s.phase);
    }
  });

  it('o acerto de contas vai para o save e volta igual', () => {
    const t = must(createRun('save-acerto'), { type: 'ring' });
    const back = parse(serialize(t));
    expect(back.status).toBe('ok');
    if (back.status === 'ok') expect(back.state.lastNight?.settlement).toEqual(t.lastNight?.settlement);
    const bad = { ...t, lastNight: { ...t.lastNight!, settlement: { ...t.lastNight!.settlement!, paid: false } } };
    expect(parse(serialize(bad)).status).toBe('corrupt');
  });

  it('save antigo sem acerto de contas continua válido', () => {
    const t = must(createRun('antigo'), { type: 'ring' });
    const { settlement: _drop, ...old } = t.lastNight!;
    expect(parse(serialize({ ...t, lastNight: old })).status).toBe('ok');
  });
});

describe('alcance exposto à UI = geometria do motor', () => {
  /** PRNG local do teste (não é o do jogo). */
  function lcg(seed: number) {
    let x = seed >>> 0;
    return (n: number) => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return x % n;
    };
  }

  it('todo alvo do log (acordar, copiar, destruir, reativar) está no alcance declarado', () => {
    let checked = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const rnd = lcg(seed);
      const layout: Record<string, RelicId> = {};
      const n = 6 + rnd(12);
      for (let k = 0; k < n; k++) layout[`${rnd(5)},${rnd(5)}`] = RELIC_IDS[rnd(RELIC_IDS.length)] as RelicId;
      const b = bench(layout);
      const res = resolveNight({ grid: b.grid, instances: b.instances, curse: rnd(60), destroyedThisRun: rnd(3), night: 1 + rnd(6) });
      const trace = relicTrace(res, b.instances);
      for (const t of Object.values(trace)) {
        const at = findCoord(b.grid, t.id) as Coord;
        const reach = reachOf(b.grid, b.instances, at, t.relic);
        for (const tg of t.targets) {
          const tc = findCoord(b.grid, tg.id) as Coord;
          expect(reach.kind, `${t.relic} → ${tg.kind}`).toBe(tg.kind);
          expect(reach.cells, `${t.relic}@${at.row},${at.col} → ${tc.row},${tc.col}`).toContainEqual(tc);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('rastro: ordem, quem acordou, ganho e motivo de ficar parada', () => {
    const b = bench({ '2,1': 'candle', '2,2': 'skull', '0,0': 'skull', '4,4': 'mirror' });
    const res = resolveNight({ grid: b.grid, instances: b.instances, curse: 0, destroyedThisRun: 0, night: 1 });
    const tr = relicTrace(res, b.instances);
    const candle = tr[b.idAt('2,1')]!;
    const skull = tr[b.idAt('2,2')]!;
    expect([candle.order, skull.order, skull.wokenBy, skull.gain]).toEqual([1, 2, candle.id, 10]);
    expect(candle.targets).toEqual([{ id: skull.id, kind: 'wake' }]);
    expect(tr[b.idAt('0,0')]).toMatchObject({ idle: true, idleReason: 'not_woken', order: null });
    expect(tr[b.idAt('4,4')]).toMatchObject({ idle: true });
  });

  it('oferta ainda não posta: alcance calculado para a casa escolhida', () => {
    const b = bench({ '2,2': 'skull' });
    expect(reachOf(b.grid, b.instances, { row: 0, col: 0 }, 'candle').cells).toEqual([
      { row: 0, col: 1 },
      { row: 1, col: 0 },
    ]);
    expect(reachOf(b.grid, b.instances, { row: 0, col: 0 }, 'bell').cells).toEqual([{ row: 2, col: 2 }]);
    expect(reachOf(b.grid, b.instances, { row: 0, col: 0 }, 'eye').global).toBe(true);
  });
});

describe('fronteiras de maldição (matriz de QA)', () => {
  it('29/30, 59/60, 89/90, 99/100 mudam de faixa exatamente na fronteira', async () => {
    const { curseBand } = await import('../src/core/config');
    const ids = [0, 29, 30, 59, 60, 89, 90, 99, 100].map((c) => curseBand(c).id);
    expect(ids).toEqual(['stable', 'stable', 'uneasy', 'uneasy', 'torment', 'torment', 'abyss', 'abyss', 'doom']);
  });

  it('bônus abissal congelado na abertura: livro 18 em 29 vs 30 (+25%)', () => {
    const b = bench({ '2,1': 'candle', '2,2': 'book' });
    const at = (curse: number) => resolveNight({ grid: b.grid, instances: b.instances, curse, destroyedThisRun: 0, night: 1 }).gain;
    expect([at(29), at(30), at(60), at(90)]).toEqual([18, 22, 27, 36]);
  });

  it('maldição 92 + livro (+8) = 100 é derrota; 91 + 8 = 99 não é', () => {
    const b = bench({ '2,1': 'candle', '2,2': 'book' });
    const r = (curse: number) => resolveNight({ grid: b.grid, instances: b.instances, curse, destroyedThisRun: 0, night: 1 }).outcome;
    expect([r(91), r(92)]).toEqual(['complete', 'curse_defeat']);
  });
});
