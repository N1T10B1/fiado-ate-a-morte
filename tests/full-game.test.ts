import { describe, expect, it } from 'vitest';
import { FULL_CONFIG } from '../src/core/config';
import { getAt } from '../src/core/grid';
import { OMEN_IDS } from '../src/core/omens';
import { resolveNight } from '../src/core/resolve';
import { RELIC_IDS, RELICS } from '../src/core/relics';
import { applyAction, createRun, forecastNight, hungryFloorTarget, omenAvailable, type Action, type RunState } from '../src/core/run';
import { parse, serialize } from '../src/persistence/save';
import { night } from './helpers/bench';

const must = (s: RunState, a: Action) => {
  const r = applyAction(s, a);
  if (!r.ok) throw new Error(`${a.type}: ${r.error}`);
  return r.value;
};
const acts = (r: ReturnType<typeof resolveNight>) => r.events.flatMap((e) => (e.type === 'ACTIVATE' ? [e.sourceId] : []));

describe('relíquias do jogo completo', () => {
  it('catálogo: 24 relíquias, preços nas faixas de raridade, 6 arquétipos presentes', () => {
    expect(RELIC_IDS.length).toBe(24);
    const range = { common: [3, 6], uncommon: [7, 10], rare: [11, 16] } as const;
    for (const r of Object.values(RELICS)) {
      const [lo, hi] = range[r.rarity];
      expect(r.price >= lo && r.price <= hi, r.id).toBe(true);
    }
    const tags = new Set(Object.values(RELICS).flatMap((r) => r.tags));
    expect(tags.size).toBe(6);
  });

  it('lanterna desperta diagonais (NE, SE, SO, NO), não ortogonais', () => {
    const n = night({ '2,2': 'lantern', '1,3': 'skull', '3,3': 'skull', '2,3': 'skull' });
    const r = resolveNight(n);
    expect(r.gain).toBe(20);
    expect(acts(r)).toEqual([n.idAt('2,2'), n.idAt('1,3'), n.idAt('3,3')]);
  });

  it('pá desperta todas as inativas da coluna, de cima para baixo', () => {
    const n = night({ '2,1': 'candle', '2,2': 'shovel', '0,2': 'skull', '4,2': 'skull', '4,3': 'skull' });
    expect(resolveNight(n).gain).toBe(20);
  });

  it('prisma copia N e S; sem nada copiável, sem efeito', () => {
    expect(resolveNight(night({ '2,1': 'candle', '2,2': 'prism', '1,2': 'book', '3,2': 'coin' })).gain).toBe(18 + 4 + 4);
    expect(resolveNight(night({ '2,1': 'candle', '2,2': 'prism' })).gain).toBe(0);
  });

  it('cálice: +12 (abissal) e +6 maldição', () => {
    expect(resolveNight(night({ '0,0': 'candle', '0,1': 'chalice' }, { curse: 30 }))).toMatchObject({ gain: 15, curse: 36 });
  });

  it('pacto: metade da maldição atual, com bônus abissal', () => {
    expect(resolveNight(night({ '0,0': 'candle', '0,1': 'pact' }, { curse: 40 })).gain).toBe(20 + 5);
    expect(resolveNight(night({ '0,0': 'candle', '0,1': 'pact' })).gain).toBe(0);
  });

  it('sal −3 no início; terço −8 e +4', () => {
    expect(resolveNight(night({ '0,0': 'salt' }, { curse: 10 })).curse).toBe(7);
    expect(resolveNight(night({ '0,0': 'candle', '0,1': 'rosary' }, { curse: 10 }))).toMatchObject({ gain: 4, curse: 2 });
  });

  it('água benta anula o próximo aumento de maldição', () => {
    // vela (1,1): N água (0,1), E livro (1,2). Água ativa antes do livro.
    const r = resolveNight(night({ '1,1': 'candle', '0,1': 'holywater', '1,2': 'book' }));
    expect(r).toMatchObject({ gain: 18, curse: 0 });
    expect(r.events.some((e) => e.type === 'CURSE_BLOCKED' && e.delta === 8)).toBe(true);
  });

  it('água benta não gasta a proteção com redução de maldição', () => {
    const r = resolveNight(night({ '1,1': 'candle', '0,1': 'holywater', '1,2': 'rosary', '2,1': 'book' }, { curse: 10 }));
    expect(r.curse).toBe(2); // terço −8 aplica; livro +8 bloqueado
  });

  it('boca do porão destrói o primeiro vizinho e ganha 2× o preço', () => {
    const n = night({ '1,1': 'candle', '1,2': 'maw', '0,2': 'book' });
    const r = resolveNight(n);
    expect(r.destroyedIds).toEqual([n.idAt('0,2')]);
    expect(r.gain).toBe(22);
  });

  it('urna: +6 por destruída na partida', () => {
    expect(resolveNight(night({ '0,0': 'candle', '0,1': 'urn' }, { destroyedThisRun: 3 })).gain).toBe(18);
    expect(resolveNight(night({ '0,0': 'candle', '0,1': 'urn' })).gain).toBe(0);
  });

  it('calendário: +2 por noite já cumprida', () => {
    expect(resolveNight(night({ '0,0': 'calendar' }, { night: 5 })).gain).toBe(8);
    expect(resolveNight(night({ '0,0': 'calendar' }, { night: 1 })).gain).toBe(0);
  });

  it('relógio reativa o primeiro vizinho já ativado; no máximo 2 ativações por instância', () => {
    // Vela (1,1) desperta crânio (N) e relógio (E). O primeiro vizinho já ativado do relógio é a vela (O).
    const n = night({ '1,1': 'candle', '0,1': 'skull', '1,2': 'clock' });
    const r = resolveNight(n);
    // A vela reativada não acorda ninguém: os vizinhos já ativaram.
    expect(r.gain).toBe(10);
    expect(r.events.some((e) => e.type === 'REACTIVATE' && e.targetId === n.idAt('1,1'))).toBe(true);
    const counts = acts(r).reduce<Record<number, number>>((m, id) => ({ ...m, [id]: (m[id] ?? 0) + 1 }), {});
    expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(2);
  });

  it('relógio + crânio: o crânio rende duas vezes', () => {
    // Relógio ao lado de um crânio inativo e da vela: ignora o inativo e reativa a vela.
    const r = resolveNight(night({ '2,2': 'candle', '1,2': 'skull', '2,1': 'clock', '1,1': 'skull' }));
    expect(r.gain).toBe(10);
    // Vela: E crânio (2,3), S fio (3,2). O fio desperta o relógio (3,3), cujo N é o crânio já ativado.
    const m = night({ '2,2': 'candle', '2,3': 'skull', '3,3': 'clock', '3,2': 'thread' });
    const r2 = resolveNight(m);
    expect(r2.gain).toBe(20);
  });

  it('dois relógios não reativam um ao outro nem passam do limite', () => {
    const r = resolveNight(night({ '2,2': 'candle', '2,3': 'clock', '1,2': 'clock', '2,1': 'skull' }));
    for (const v of Object.values(acts(r).reduce<Record<number, number>>((m, id) => ({ ...m, [id]: (m[id] ?? 0) + 1 }), {})))
      expect(v).toBeLessThanOrEqual(2);
  });
});

describe('contrato completo', () => {
  const full = (seed = 'completo') => createRun(seed, FULL_CONFIG);

  it('8 noites, pool de 24, mesmo início do contrato curto', () => {
    const s = full();
    expect(s.contract).toBe('full');
    expect(forecastNight(s).tribute).toBe(10);
    expect(Object.keys(s.instances).length).toBe(3);
  });

  it('vitória só depois da oitava noite, com auditoria na última', () => {
    let s = { ...full('vit'), balance: 100_000 };
    let guard = 0;
    while (s.phase !== 'won' && s.phase !== 'lost' && guard++ < 50) {
      if (s.phase === 'organize') s = must(s, { type: 'ring' });
      else if (s.phase === 'reward') s = must(s, { type: 'skipReward' });
      else if (s.phase === 'omen') s = must(s, { type: 'omen', accept: false });
    }
    expect(s.phase).toBe('won');
    expect(s.lastNight?.night).toBe(8);
    // na última noite: vela e crânio ativam, a pena também (início) ⇒ 0 ociosas
    expect(s.lastNight?.fine).toBe(0);
  });

  it('auditoria: cada relíquia que não ativa na última noite custa 5', () => {
    let s = { ...full('aud'), balance: 100_000, night: 8, request: null };
    // crânio isolado em (3,3), dentro da bancada 3×3 inicial: não ativa
    s = { ...s, grid: { ...s.grid, cells: s.grid.cells.map((c, i) => (i === 18 ? 99 : c)) }, instances: { ...s.instances, 99: { relic: 'skull' } }, nextId: 100 };
    const fc = forecastNight(s);
    expect(fc.fine).toBe(5);
    const t = must(s, { type: 'ring' });
    expect(t.balance).toBe(100_000 + 10 - 5 - 220);
  });

  it('maldição 60–89: bloqueia a primeira célula livre na próxima noite', () => {
    const s = { ...full('bloq'), curse: 60, balance: 1000 };
    const fc = forecastNight(s);
    // primeira casa livre e liberada (a bancada começa 3×3 no centro)
    expect(fc.penalty).toEqual({ kind: 'block', cell: { row: 1, col: 1 } });
    let t = must(s, { type: 'ring' });
    expect(t.blockedCell).toEqual({ row: 1, col: 1 });
    t = must(t, { type: 'skipReward' });
    if (t.phase === 'omen') t = must(t, { type: 'omen', accept: false });
    expect(applyAction(t, { type: 'move', from: { row: 2, col: 1 }, to: { row: 1, col: 1 } })).toEqual({ ok: false, error: 'cell_blocked' });
    const buy = applyAction(t, { type: 'buy', offer: 0 });
    if (buy.ok) expect(getAt(buy.value.grid, { row: 1, col: 1 })).toBeNull();
  });

  it('maldição 90–99: consome a última relíquia em ordem de leitura, prevista na prévia', () => {
    const s = { ...full('cons'), curse: 90, balance: 1000 };
    const fc = forecastNight(s);
    expect(fc.penalty).toMatchObject({ kind: 'consume', relic: 'skull' });
    const t = must(s, { type: 'ring' });
    expect(Object.values(t.instances).map((i) => i.relic)).not.toContain('skull');
    expect(t.destroyedThisRun).toBe(1);
  });

  it('contrato curto não tem penalidades nem presságios', () => {
    const s = { ...createRun('curto'), curse: 95, balance: 1000 };
    expect(forecastNight(s).penalty).toBeNull();
  });
});

describe('presságios', () => {
  const base = (): RunState => ({ ...createRun('omen', FULL_CONFIG), balance: 50, curse: 20, night: 3, phase: 'omen' });
  const run = (omen: (typeof OMEN_IDS)[number], accept = true) => must({ ...base(), omen }, { type: 'omen', accept });

  it('recusar sempre funciona e avança a noite', () => {
    for (const o of OMEN_IDS) expect(run(o, false).night).toBe(4);
  });
  it('vela que não apaga: vela grátis, +5 maldição', () => {
    const s = run('candle_gift');
    expect(Object.values(s.instances).filter((i) => i.relic === 'candle').length).toBe(2);
    expect(s.curse).toBe(25);
  });
  it('credor: −6 agora, tributo seguinte −15', () => {
    const s = run('creditor');
    expect(s.balance).toBe(44);
    expect(forecastNight(s).tribute).toBe(58 - 15);
  });
  it('confessionário: −8 óbolos, −12 maldição', () => {
    expect(run('confession')).toMatchObject({ balance: 42, curse: 8 });
  });
  it('leilão de ossos: uma rara grátis, +8 maldição', () => {
    const s = run('bone_auction');
    const added = Object.values(s.instances).find((i) => !['candle', 'skull', 'feather'].includes(i.relic));
    expect(added && RELICS[added.relic].rarity).toBe('rare');
    expect(s.curse).toBe(28);
  });
  it('mercador de rumores: próxima renovação grátis e sem aumentar o custo', () => {
    const s = must(run('rumor'), { type: 'reroll' });
    expect([s.balance, s.rerollCost, s.freeRerolls]).toEqual([50, 2, 0]);
  });
  it('assoalho com fome: devora a relíquia mais barata e paga 3×', () => {
    const b = base();
    // vela e pena custam 4; a pena (1,3) vem antes da vela (2,1) na ordem de leitura
    expect(b.instances[hungryFloorTarget(b)!]!.relic).toBe('feather');
    const s = run('hungry_floor');
    expect(s.balance).toBe(50 + 12);
    expect(Object.values(s.instances).map((i) => i.relic)).not.toContain('feather');
    expect(s.destroyedThisRun).toBe(1);
  });
  it('indisponível sem saldo: aceitar é recusado sem mudar nada', () => {
    const poor = { ...base(), omen: 'confession' as const, balance: 3 };
    expect(omenAvailable(poor, 'confession')).toBe(false);
    expect(applyAction(poor, { type: 'omen', accept: true })).toEqual({ ok: false, error: 'omen_unavailable' });
  });
});

describe('save do contrato completo', () => {
  it('ida e volta com presságio pendente e célula bloqueada', () => {
    const s: RunState = { ...createRun('sv', FULL_CONFIG), night: 4, phase: 'omen', omen: 'rumor', blockedCell: { row: 0, col: 0 }, freeRerolls: 1, tributeDiscount: 15 };
    expect(parse(serialize(s))).toEqual({ status: 'ok', state: s });
    expect(parse(serialize({ ...s, omen: null })).status).toBe('corrupt');
  });
});
