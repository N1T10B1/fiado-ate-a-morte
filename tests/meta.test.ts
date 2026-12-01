import { describe, expect, it } from 'vitest';
import { applyAction, BASE_RELICS, configOf, createRun, DEFAULT_CONFIG, FULL_CONFIG, RELIC_IDS, RULES_VERSION, type RunState } from '../src/core';
import {
  addRun,
  applyMods,
  EMPTY_STATS,
  interestAfter,
  META,
  mementosFor,
  neutralMods,
  newlyUnlocked,
  STARTER_FULL_RELICS,
  tributeWithInterest,
  UNLOCKS,
  unlockedRelics,
  validateMods,
  type FinishedRun,
  type MetaStats,
  type RunMods,
} from '../src/core/meta';
import { buyPerk, emptyProfile, finishedRun, finishRun, loadProfile, modsFor, PROFILE_KEY, sanitizeProfile, saveProfile } from '../src/persistence/profile';
import { loadRun, parse, saveRun, serialize, type KeyValueStore } from '../src/persistence/save';

function memStore(): KeyValueStore {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

function must(s: RunState, a: Parameters<typeof applyAction>[1]): RunState {
  const r = applyAction(s, a);
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

/** Joga sem comprar nada até o fim (perde por dívida). */
function playOut(s: RunState): RunState {
  let run = s;
  while (run.phase !== 'won' && run.phase !== 'lost') {
    run = must(run, run.phase === 'organize' ? { type: 'ring' } : run.phase === 'omen' ? { type: 'omen', accept: false } : { type: 'skipReward' });
  }
  return run;
}

const ALL_PERKS: RunMods['perks'] = ['reserve', 'regulars', 'bronzeBell'];
const fin = (o: Partial<FinishedRun>): FinishedRun => ({
  contract: 'full',
  won: false,
  lossReason: 'tribute',
  night: 3,
  nightsPaid: 2,
  destroyed: 0,
  curse: 0,
  interest: 0,
  ...o,
});

describe('desbloqueios de relíquias', () => {
  it('perfil novo: as 12 base e as 4 iniciais do completo', () => {
    const open = unlockedRelics(EMPTY_STATS);
    expect(open).toHaveLength(BASE_RELICS.length + STARTER_FULL_RELICS.length);
    for (const r of [...BASE_RELICS, ...STARTER_FULL_RELICS]) expect(open).toContain(r);
  });

  it('cada relíquia do completo é inicial ou tem exatamente um marco', () => {
    const full = RELIC_IDS.filter((r) => !BASE_RELICS.includes(r));
    for (const r of full) expect(Number(STARTER_FULL_RELICS.includes(r)) + UNLOCKS.filter((u) => u.relic === r).length).toBe(1);
  });

  it('cumprir todos os marcos libera as 24', () => {
    const maxed = Object.fromEntries(Object.keys(EMPTY_STATS).map((k) => [k, 999])) as unknown as MetaStats;
    expect(unlockedRelics(maxed)).toEqual([...RELIC_IDS]);
  });

  it('newlyUnlocked aponta só o que abriu agora', () => {
    const after = addRun(EMPTY_STATS, fin({}));
    expect(newlyUnlocked(EMPTY_STATS, after)).toEqual(['calendar']); // 1ª partida
    expect(newlyUnlocked(after, after)).toEqual([]);
  });

  it('estatísticas somam a partida', () => {
    const s = addRun(EMPTY_STATS, fin({ won: true, lossReason: null, night: 8, nightsPaid: 8, destroyed: 3, curse: 45 }));
    expect(s).toMatchObject({ runs: 1, winsFull: 1, winsShort: 0, nightsPaid: 8, destroyedTotal: 3, destroyedBestRun: 3, curseBestEnd: 45, fullBestNight: 8 });
    const t = addRun(s, fin({ contract: 'short', lossReason: 'curse', night: 2, destroyed: 1, curse: 100 }));
    expect(t).toMatchObject({ runs: 2, destroyedTotal: 4, destroyedBestRun: 3, curseLosses: 1, fullBestNight: 8 });
  });
});

describe('lembranças e juros', () => {
  it('1 por noite paga, mais bônus de vitória e de juros', () => {
    expect(mementosFor(fin({ nightsPaid: 2 }))).toBe(2);
    expect(mementosFor(fin({ contract: 'short', won: true, nightsPaid: 5 }))).toBe(5 + META.mementoWin.short);
    expect(mementosFor(fin({ won: true, nightsPaid: 8, interest: 2 }))).toBe(8 + META.mementoWin.full + 2 * META.mementoPerInterest);
  });

  it('vencer o completo no nível máximo libera o próximo, até o teto', () => {
    expect(interestAfter(0, fin({ won: true }))).toBe(1);
    expect(interestAfter(2, fin({ won: true, interest: 1 }))).toBe(2);
    expect(interestAfter(0, fin({ contract: 'short', won: true }))).toBe(0);
    expect(interestAfter(META.maxInterest, fin({ won: true, interest: META.maxInterest }))).toBe(META.maxInterest);
  });

  it('juros arredondam o tributo para cima', () => {
    expect(tributeWithInterest(10, 0)).toBe(10);
    expect(tributeWithInterest(10, 1)).toBe(Math.ceil(10 * (1 + META.interestPct / 100)));
  });
});

describe('modificadores na partida', () => {
  it('modificadores neutros não mudam nada (curto e completo)', () => {
    for (const cfg of [DEFAULT_CONFIG, FULL_CONFIG]) expect(applyMods(cfg, neutralMods(cfg.contract))).toEqual(cfg);
    expect(createRun('neutro', FULL_CONFIG).market).toEqual(createRun('neutro', FULL_CONFIG, neutralMods('full')).market);
  });

  it('melhorias: +óbolos, renovação grátis e uma opção de recompensa a mais', () => {
    const mods: RunMods = { ...neutralMods('short'), perks: ALL_PERKS };
    let s = createRun('melhorias', DEFAULT_CONFIG, mods);
    expect(s.balance).toBe(DEFAULT_CONFIG.startBalance + META.reserveBalance);
    expect(s.freeRerolls).toBe(META.regularsFreeRerolls);
    const r = must(s, { type: 'reroll' });
    expect(r.balance).toBe(s.balance);
    expect(r.freeRerolls).toBe(0);
    s = must(s, { type: 'ring' });
    expect(s.phase).toBe('reward');
    expect(s.rewardOptions).toHaveLength(DEFAULT_CONFIG.rewardChoices + META.bronzeBellChoices);
  });

  it('juros sobem os tributos do completo, e só dele', () => {
    const s = createRun('juros', FULL_CONFIG, { ...neutralMods('full'), interest: 2 });
    expect(configOf(s).tributes).toEqual(FULL_CONFIG.tributes.map((x) => tributeWithInterest(x, 2)));
    expect(configOf(s).tributes).toHaveLength(FULL_CONFIG.tributes.length);
  });

  it('mercado e recompensas só trazem relíquias liberadas', () => {
    const pool = unlockedRelics(EMPTY_STATS);
    let s = createRun('pool', FULL_CONFIG, { relicPool: pool, interest: 0, perks: [] });
    for (let i = 0; i < 40; i++) {
      for (const o of s.market) expect(pool).toContain(o.relic);
      s = must({ ...s, balance: 1000 }, { type: 'reroll' });
    }
  });

  it('o contrato curto ignora o pool do perfil', () => {
    const cfg = applyMods(DEFAULT_CONFIG, { relicPool: ['candle'], interest: 0, perks: [] });
    expect(cfg.relicPool).toEqual(DEFAULT_CONFIG.relicPool);
  });

  it('validação dos modificadores', () => {
    expect(validateMods(neutralMods('full'), 'full')).toBeNull();
    expect(validateMods({ relicPool: ['candle'], interest: 0, perks: [] }, 'full')).toBe('mods_pool');
    expect(validateMods({ ...neutralMods('full'), interest: 99 }, 'full')).toBe('mods_interest');
    expect(validateMods({ ...neutralMods('full'), perks: ['xx'] }, 'full')).toBe('mods_perks');
    expect(validateMods(undefined, 'full')).toBe('mods');
  });
});

describe('save com metaprogressão', () => {
  it('ida e volta preserva os modificadores', () => {
    const st = memStore();
    const s = createRun('save-meta', FULL_CONFIG, { relicPool: unlockedRelics(EMPTY_STATS), interest: 1, perks: ['reserve'] });
    expect(saveRun(st, s)).toBe(true);
    const back = loadRun(st);
    expect(back.status).toBe('ok');
    if (back.status === 'ok') expect(back.state).toEqual(s);
  });

  it('save v1 (sem mods) migra para modificadores neutros', () => {
    const s = createRun('v1', FULL_CONFIG);
    const { mods: _m, ...old } = s;
    const r = parse(JSON.stringify({ schemaVersion: 1, rulesVersion: RULES_VERSION, state: old }));
    expect(r.status).toBe('ok');
    if (r.status === 'ok') expect(r.state.mods).toEqual(neutralMods('full'));
  });

  it('mods inválidos tornam o save corrompido', () => {
    const bad = JSON.parse(serialize(createRun('x'))) as { state: Record<string, unknown> };
    bad.state['mods'] = { relicPool: [], interest: 0, perks: [] };
    expect(parse(JSON.stringify(bad))).toEqual({ status: 'corrupt', reason: 'mods_pool' });
  });
});

describe('perfil com metaprogressão', () => {
  it('fim de partida rende lembranças e libera o calendário na primeira', () => {
    const run = playOut(createRun('meta-fim', FULL_CONFIG, modsFor(emptyProfile(), 'full')));
    const f = finishedRun(run);
    const a = finishRun(emptyProfile(), run);
    expect(a.payout.mementos).toBe(f.nightsPaid);
    expect(a.payout.unlocked).toContain('calendar');
    expect(a.profile.meta.mementos).toBe(f.nightsPaid);
    expect(a.profile.meta.stats.runs).toBe(1);
    expect(a.profile.meta.stats.fullBestNight).toBe(run.night);
    expect(finishRun(a.profile, run).payout.mementos).toBe(0); // não conta duas vezes
  });

  it('noites pagas: derrota no tributo da noite n paga n-1', () => {
    const run = playOut(createRun('meta-noites'));
    expect(run.lossReason).toBe('tribute');
    expect(finishedRun(run).nightsPaid).toBe(run.night - 1);
  });

  it('comprar melhoria gasta lembranças e não duplica', () => {
    const p = { ...emptyProfile(), meta: { ...emptyProfile().meta, mementos: 20 } };
    const a = buyPerk(p, 'reserve');
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(a.profile.meta.mementos).toBe(14);
    expect(buyPerk(a.profile, 'reserve')).toEqual({ ok: false, error: 'owned' });
    expect(buyPerk(a.profile, 'bronzeBell')).toEqual({ ok: false, error: 'insufficient' });
  });

  it('modsFor respeita contrato, juros liberados e melhorias', () => {
    const p = { ...emptyProfile(), meta: { ...emptyProfile().meta, maxInterest: 2, perks: ['regulars' as const] } };
    expect(modsFor(p, 'full', 5).interest).toBe(2);
    expect(modsFor(p, 'short', 2).interest).toBe(0);
    expect(modsFor(p, 'short').relicPool).toEqual(DEFAULT_CONFIG.relicPool);
    expect(modsFor(p, 'full').relicPool).toEqual(unlockedRelics(EMPTY_STATS));
    expect(modsFor(p, 'full').perks).toEqual(['regulars']);
  });

  it('perfil antigo (sem meta) herda partidas, vitórias e derrota por maldição', () => {
    const p = sanitizeProfile({ runs: 4, wins: 1, bestBalance: { short: 30, full: 0 }, endings: ['victory', 'curse'] });
    expect(p.meta.stats).toMatchObject({ runs: 4, winsShort: 1, winsFull: 0, curseLosses: 1 });
    expect(unlockedRelics(p.meta.stats)).toEqual(expect.arrayContaining(['calendar', 'prism', 'holywater']));
  });

  it('meta danificada é saneada e volta pelo armazenamento', () => {
    const p = sanitizeProfile({ meta: { mementos: -3, perks: ['reserve', 'xx', 'reserve'], maxInterest: 99, stats: { runs: 'a', nightsPaid: 7 } } });
    expect(p.meta).toMatchObject({ mementos: 0, perks: ['reserve'], maxInterest: META.maxInterest });
    expect(p.meta.stats.nightsPaid).toBe(7);
    expect(p.meta.stats.runs).toBe(0);
    const st = memStore();
    saveProfile(st, p);
    expect(loadProfile(st)).toEqual(p);
    expect(st.getItem(PROFILE_KEY)).not.toBeNull();
  });
});
