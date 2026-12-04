import { describe, expect, it } from 'vitest';
import { CONTRACTS, FULL_CONFIG } from '../src/core/config';
import {
  busyTarget,
  drawRequest,
  evaluateRequest,
  FIRST_NIGHT_REQUEST,
  REQUEST,
  REQUEST_KINDS,
  tipFor,
  type NightRequest,
} from '../src/core/requests';
import { resolveNight } from '../src/core/resolve';
import { applyAction, createRun, forecastNight, type Action, type RunState } from '../src/core/run';
import { parse, serialize } from '../src/persistence/save';
import { night } from './helpers/bench';

const must = (s: RunState, a: Action) => {
  const r = applyAction(s, a);
  if (!r.ok) throw new Error(`${a.type}: ${r.error}`);
  return r.value;
};

/** Avalia um pedido sobre uma bancada montada à mão, com tributo 10 (gorjeta 3). */
function judge(request: NightRequest, layout: Parameters<typeof night>[0], curse = 0) {
  const n = night(layout, { curse });
  const result = resolveNight(n);
  return evaluateRequest({ request, result, instances: n.instances, curseBefore: curse, tribute: 10 });
}
const req = (kind: NightRequest['kind'], extra: Partial<NightRequest> = {}): NightRequest => ({ kind, relic: null, target: 0, ...extra });

describe('pedido da noite (D041): avaliação', () => {
  it('gorjeta: 30% do tributo arredondado para cima, mínimo 3', () => {
    expect([tipFor(0), tipFor(10), tipFor(22), tipFor(220)]).toEqual([3, 3, 7, 66]);
  });

  it('preferida: paga de novo o que a relíquia rendeu, até 2× a gorjeta', () => {
    const skull = req('favorite', { relic: 'skull' });
    expect(judge(skull, { '2,1': 'candle', '2,2': 'skull' })).toEqual({ fulfilled: true, tip: 6, curse: 0 });
    expect(judge(req('favorite', { relic: 'coin' }), { '0,0': 'coin' })).toEqual({ fulfilled: true, tip: 4, curse: 0 });
    expect(judge(skull, { '0,0': 'coin' })).toEqual({ fulfilled: false, tip: 0, curse: 0 });
  });

  it('aversão: se a relíquia ativar, sem gorjeta e +6 de maldição; se ficar quieta, gorjeta', () => {
    const r = req('aversion', { relic: 'skull' });
    expect(judge(r, { '2,1': 'candle', '2,2': 'skull' })).toEqual({ fulfilled: false, tip: 0, curse: REQUEST.aversionCurse });
    expect(judge(r, { '2,1': 'candle', '4,4': 'skull' })).toEqual({ fulfilled: true, tip: 3, curse: 0 });
  });

  it('movimento e silêncio contam ativações', () => {
    const layout = { '2,1': 'candle', '2,2': 'skull', '0,0': 'coin' } as const;
    expect(judge(req('busy', { target: 3 }), layout).fulfilled).toBe(true);
    expect(judge(req('busy', { target: 4 }), layout).fulfilled).toBe(false);
    expect(judge(req('quiet', { target: 3 }), layout).fulfilled).toBe(true);
    expect(judge(req('quiet', { target: 2 }), layout).fulfilled).toBe(false);
    expect(judge(req('quiet', { target: 3 }), { '4,4': 'skull' }).fulfilled).toBe(false); // nada ativou
    expect(busyTarget(2)).toBe(4);
  });

  it('nada parado: toda relíquia ativa, com pelo menos 3 na bancada', () => {
    expect(judge(req('no_idle'), { '2,1': 'candle', '2,2': 'skull', '0,0': 'coin' }).fulfilled).toBe(true);
    expect(judge(req('no_idle'), { '2,1': 'candle', '2,2': 'skull', '4,4': 'skull' }).fulfilled).toBe(false);
    expect(judge(req('no_idle'), { '2,1': 'candle', '2,2': 'skull' }).fulfilled).toBe(false);
  });

  it('variedade: famílias distintas entre as que ativaram', () => {
    // vela e crânio: necromancia; moeda: purificação; livro: abismo
    expect(judge(req('variety', { target: 3 }), { '2,1': 'candle', '2,2': 'book', '0,0': 'coin' }).fulfilled).toBe(true);
    expect(judge(req('variety', { target: 3 }), { '2,1': 'candle', '2,2': 'skull', '0,0': 'coin' }).fulfilled).toBe(false);
  });

  it('alma leve: maldição termina menor do que começou', () => {
    expect(judge(req('lighter'), { '0,0': 'feather' }, 20).fulfilled).toBe(true);
    expect(judge(req('lighter'), { '0,0': 'coin' }, 20).fulfilled).toBe(false);
  });

  it('oferenda: algo destruído na noite paga gorjeta em dobro', () => {
    expect(judge(req('offering'), { '2,1': 'candle', '2,2': 'ring', '1,2': 'coin' })).toEqual({ fulfilled: true, tip: 6, curse: 0 });
    expect(judge(req('offering'), { '0,0': 'coin' }).fulfilled).toBe(false);
  });
});

describe('pedido da noite: sorteio', () => {
  const ctx = (seedText: string, nightNo: number, s: RunState = createRun(seedText, FULL_CONFIG)) => ({
    seedText,
    night: nightNo,
    grid: s.grid,
    instances: s.instances,
    curse: s.curse,
    relicPool: FULL_CONFIG.relicPool,
  });

  it('a noite 1 tem sempre o pedido didático', () => {
    for (const cfg of Object.values(CONTRACTS)) expect(createRun('x', cfg).request).toEqual(FIRST_NIGHT_REQUEST);
  });

  it('determinístico por (seed, noite) e não consome o PRNG de gameplay', () => {
    expect(drawRequest(ctx('a', 3))).toEqual(drawRequest(ctx('a', 3)));
    const s = createRun('rng', FULL_CONFIG);
    const t = must(must(s, { type: 'ring' }), { type: 'skipReward' });
    // mesmo rng que o fluxo sem pedidos produziria: o sorteio do pedido usa seed própria
    const noReq = { ...FULL_CONFIG, nightRequests: false };
    const first = applyAction(createRun('rng', noReq), { type: 'ring' }, noReq);
    if (!first.ok) throw new Error(first.error);
    const u = applyAction(first.value, { type: 'skipReward' }, noReq);
    expect(u.ok && u.value.rng).toEqual(t.rng);
    expect(u.ok && u.value.market).toEqual(t.market);
  });

  it('só sorteia pedidos possíveis para a bancada: aversão a quem desperta, oferenda com Anel/Bocarra, alma leve com maldição', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const r = drawRequest(ctx(`s${i}`, 2 + (i % 6)));
      seen.add(r.kind);
      expect(r.kind).not.toBe('offering'); // vela, crânio e pena: ninguém destrói
      expect(r.kind).not.toBe('lighter'); // maldição 0
      if (r.kind === 'aversion') expect(r.relic).toBe('skull');
    }
    expect(seen).toEqual(new Set(['favorite', 'aversion', 'busy', 'quiet', 'no_idle', 'variety']));
    const plain = createRun('anel', FULL_CONFIG);
    const ringBench = { ...plain, curse: 40, instances: { ...plain.instances, 2: { relic: 'ring' as const } } };
    const kinds = new Set(Array.from({ length: 400 }, (_, i) => drawRequest(ctx(`r${i}`, 3, ringBench)).kind));
    expect(kinds).toEqual(new Set(REQUEST_KINDS));
  });

  it('cada noite nova traz um pedido novo', () => {
    let s = { ...createRun('noites', FULL_CONFIG), balance: 10_000 };
    const kinds: string[] = [];
    while (s.phase !== 'won' && s.phase !== 'lost') {
      if (s.phase === 'organize') {
        expect(s.request).not.toBeNull();
        kinds.push(s.request!.kind);
        s = must(s, { type: 'ring' });
      } else if (s.phase === 'reward') s = must(s, { type: 'skipReward' });
      else s = must(s, { type: 'omen', accept: false });
    }
    expect(kinds.length).toBe(8);
  });
});

describe('pedido da noite: acerto de contas', () => {
  it('gorjeta entra antes do tributo e pode salvar a noite', () => {
    // ganho 10 + gorjeta 3 com saldo 0: tributo 10 pago, sobram 3
    const t = must({ ...createRun('salva'), balance: 0 }, { type: 'ring' });
    expect([t.phase, t.balance]).toEqual(['reward', 3]);
    expect(t.lastNight?.request).toEqual(FIRST_NIGHT_REQUEST);
  });

  it('a previsão inclui gorjeta e maldição do pedido', () => {
    const s: RunState = { ...createRun('prev', FULL_CONFIG), night: 2, request: { kind: 'aversion', relic: 'skull', target: 0 } };
    const fc = forecastNight(s);
    expect(fc.request).toEqual({ fulfilled: false, tip: 0, curse: REQUEST.aversionCurse });
    const t = must({ ...s, balance: 100 }, { type: 'ring' });
    expect(t.curse).toBe(fc.result.curse + REQUEST.aversionCurse);
  });

  it('aversão que leva a maldição a 100 é derrota', () => {
    const s: RunState = { ...createRun('ofensa', FULL_CONFIG), night: 2, curse: 99, balance: 1000, request: { kind: 'aversion', relic: 'skull', target: 0 } };
    // a pena tira 5 (99 → 94), a ofensa soma 6 → 100
    const t = must(s, { type: 'ring' });
    expect([t.phase, t.lossReason, t.curse]).toEqual(['lost', 'curse', 100]);
  });

  it('contrato sem pedidos: request null e nada muda no acerto', () => {
    const cfg = { ...FULL_CONFIG, nightRequests: false };
    const s = createRun('sem', cfg);
    expect(s.request).toBeNull();
    expect(forecastNight(s, cfg).request).toBeNull();
  });

  it('save: pedido inválido é corrompido', () => {
    const s = createRun('save');
    expect(parse(serialize(s)).status).toBe('ok');
    expect(parse(serialize({ ...s, request: { kind: 'dance' } as unknown as NightRequest })).status).toBe('corrupt');
    expect(parse(serialize({ ...s, request: { kind: 'favorite', relic: 'dragon', target: 0 } as unknown as NightRequest })).status).toBe('corrupt');
  });
});
