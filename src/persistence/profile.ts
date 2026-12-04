/**
 * Perfil do jogador, separado do save da partida: diário (relíquias e presságios vistos, finais),
 * recordes e configurações. Perder o perfil nunca afeta a partida, e vice-versa.
 * Perfil inválido é saneado campo a campo em vez de descartado.
 */
import { CONTRACTS, type ContractId } from '../core/config';
import {
  addRun,
  EMPTY_STATS,
  interestAfter,
  isPerkId,
  META,
  mementosFor,
  newlyUnlocked,
  PERK_COST,
  STAT_KEYS,
  unlockedRelics,
  type FinishedRun,
  type MetaStats,
  type PerkId,
  type RunMods,
} from '../core/meta';
import { isOmenId, type OmenId } from '../core/omens';
import { isRelicId, type RelicId } from '../core/relics';
import type { RunState } from '../core/run';
import type { KeyValueStore } from './save';

export const PROFILE_KEY = 'grave-credit.profile';
export const PROFILE_VERSION = 1;

export type Ending = 'victory' | 'curse' | 'debt';
const ENDINGS: readonly Ending[] = ['victory', 'curse', 'debt'];

export interface Settings {
  readonly lang: 'pt' | 'en';
  readonly master: number;
  readonly music: number;
  readonly ambience: number;
  readonly sfx: number;
  readonly muted: boolean;
  /** 0 = instantânea, 1 = 1×, 2 = 2×. */
  readonly speed: 0 | 1 | 2;
  readonly reducedMotion: boolean;
  /** Prévia do sino na mesa (Alpha 0.3; desligar devolve o suspense de D033). */
  readonly preview: boolean;
}

/** Metaprogressão (src/core/meta.ts): estatísticas, lembranças, melhorias e juros liberados. */
export interface MetaProfile {
  readonly stats: MetaStats;
  /** Lembranças disponíveis para gastar. */
  readonly mementos: number;
  /** Total de lembranças já ganhas (só para o diário). */
  readonly mementosEarned: number;
  readonly perks: readonly PerkId[];
  /** Maior nível de juros liberado (0 = só o contrato normal). */
  readonly maxInterest: number;
}

export interface Profile {
  readonly version: number;
  readonly seenRelics: readonly RelicId[];
  readonly seenOmens: readonly OmenId[];
  readonly endings: readonly Ending[];
  readonly runs: number;
  readonly wins: number;
  readonly bestBalance: Readonly<Record<ContractId, number>>;
  readonly bestNight: number;
  readonly tutorialDone: boolean;
  /** Identidade da última partida contabilizada em `finishRun`, para não contar duas vezes. */
  readonly lastFinished: string | null;
  readonly settings: Settings;
  readonly meta: MetaProfile;
}

export const EMPTY_META: MetaProfile = { stats: EMPTY_STATS, mementos: 0, mementosEarned: 0, perks: [], maxInterest: 0 };

export const DEFAULT_SETTINGS: Settings = {
  lang: 'pt',
  master: 0.8,
  music: 0.5,
  ambience: 0.5,
  sfx: 0.8,
  muted: false,
  speed: 2,
  reducedMotion: false,
  preview: true,
};

export function emptyProfile(): Profile {
  return {
    version: PROFILE_VERSION,
    seenRelics: [],
    seenOmens: [],
    endings: [],
    runs: 0,
    wins: 0,
    bestBalance: { short: 0, full: 0 },
    bestNight: 0,
    tutorialDone: false,
    lastFinished: null,
    settings: DEFAULT_SETTINGS,
    meta: EMPTY_META,
  };
}

const vol = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
const nat = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : 0);
const uniq = <T>(xs: readonly T[]) => [...new Set(xs)];

export function sanitizeSettings(v: unknown): Settings {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    lang: o['lang'] === 'en' ? 'en' : 'pt',
    master: vol(o['master'], d.master),
    music: vol(o['music'], d.music),
    ambience: vol(o['ambience'], d.ambience),
    sfx: vol(o['sfx'], d.sfx),
    muted: o['muted'] === true,
    speed: o['speed'] === 0 || o['speed'] === 1 || o['speed'] === 2 ? o['speed'] : d.speed,
    reducedMotion: o['reducedMotion'] === true,
    preview: o['preview'] !== false,
  };
}

/**
 * Meta saneada. Perfil de antes da metaprogressão (sem `meta`) herda o que dá para deduzir:
 * partidas, vitórias por contrato (há recorde só se venceu) e derrota por maldição.
 */
export function sanitizeMeta(v: unknown, legacy: { runs: number; best: Record<ContractId, number>; endings: readonly Ending[] }): MetaProfile {
  if (typeof v !== 'object' || v === null) {
    return {
      ...EMPTY_META,
      stats: {
        ...EMPTY_STATS,
        runs: legacy.runs,
        winsShort: legacy.best.short > 0 ? 1 : 0,
        winsFull: legacy.best.full > 0 ? 1 : 0,
        curseLosses: legacy.endings.includes('curse') ? 1 : 0,
      },
    };
  }
  const o = v as Record<string, unknown>;
  const st = (typeof o['stats'] === 'object' && o['stats'] !== null ? o['stats'] : {}) as Record<string, unknown>;
  const stats = Object.fromEntries(STAT_KEYS.map((k) => [k, nat(st[k])])) as unknown as MetaStats;
  const perks = uniq(Array.isArray(o['perks']) ? o['perks'].filter(isPerkId) : []);
  return {
    stats,
    mementos: nat(o['mementos']),
    mementosEarned: Math.max(nat(o['mementosEarned']), nat(o['mementos'])),
    perks,
    maxInterest: Math.min(META.maxInterest, nat(o['maxInterest'])),
  };
}

export function sanitizeProfile(v: unknown): Profile {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const arr = (x: unknown) => (Array.isArray(x) ? x : []);
  const best = (typeof o['bestBalance'] === 'object' && o['bestBalance'] !== null ? o['bestBalance'] : {}) as Record<string, unknown>;
  const endings = uniq(arr(o['endings']).filter((e): e is Ending => (ENDINGS as readonly unknown[]).includes(e)));
  const bestBalance = { short: nat(best['short']), full: nat(best['full']) };
  return {
    version: PROFILE_VERSION,
    seenRelics: uniq(arr(o['seenRelics']).filter(isRelicId)),
    seenOmens: uniq(arr(o['seenOmens']).filter(isOmenId)),
    endings,
    runs: nat(o['runs']),
    wins: Math.min(nat(o['wins']), nat(o['runs'])),
    bestBalance,
    bestNight: nat(o['bestNight']),
    tutorialDone: o['tutorialDone'] === true,
    lastFinished: typeof o['lastFinished'] === 'string' ? o['lastFinished'] : null,
    settings: sanitizeSettings(o['settings']),
    meta: sanitizeMeta(o['meta'], { runs: nat(o['runs']), best: bestBalance, endings }),
  };
}

export function loadProfile(store: KeyValueStore): Profile {
  try {
    const raw = store.getItem(PROFILE_KEY);
    return raw === null ? emptyProfile() : sanitizeProfile(JSON.parse(raw));
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(store: KeyValueStore, p: Profile): boolean {
  try {
    store.setItem(PROFILE_KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

/** Registra o que o jogador viu neste estado (bancada, mercado, recompensa, presságio, melhor noite). */
export function observeRun(p: Profile, s: RunState): Profile {
  const relics = new Set(p.seenRelics);
  for (const inst of Object.values(s.instances)) relics.add(inst.relic);
  if (s.phase === 'organize') for (const o of s.market) relics.add(o.relic);
  for (const r of s.rewardOptions) relics.add(r);
  const omens = new Set(p.seenOmens);
  if (s.omen) omens.add(s.omen);
  const night = s.lastNight?.paid ? s.lastNight.gain : 0;
  const same = relics.size === p.seenRelics.length && omens.size === p.seenOmens.length && night <= p.bestNight;
  if (same) return p;
  return { ...p, seenRelics: [...relics], seenOmens: [...omens], bestNight: Math.max(p.bestNight, night) };
}

/** Identidade estável de uma partida terminada (seed, contrato, noite final e saldo). */
export function runKey(s: RunState): string {
  return `${s.contract}|${s.seedText}|${s.night}|${s.balance}|${s.curse}|${s.phase}`;
}

/** O que uma partida terminada deixou: lembranças ganhas e relíquias/juros liberados. */
export interface RunPayout {
  readonly mementos: number;
  readonly unlocked: readonly RelicId[];
  /** Novo nível de juros liberado, ou null. */
  readonly interest: number | null;
}

export const NO_PAYOUT: RunPayout = { mementos: 0, unlocked: [], interest: null };

/** Resumo da partida terminada para a metaprogressão. */
export function finishedRun(s: RunState): FinishedRun {
  const won = s.phase === 'won';
  const total = CONTRACTS[s.contract].tributes.length;
  // Derrota por maldição num presságio acontece depois de pagar a noite atual.
  const paidCurrent = s.lastNight !== null && s.lastNight.paid && s.lastNight.night === s.night;
  return {
    contract: s.contract,
    won,
    lossReason: won ? null : s.lossReason,
    night: s.night,
    nightsPaid: won ? total : paidCurrent ? s.night : s.night - 1,
    destroyed: s.destroyedThisRun,
    curse: s.curse,
    interest: s.mods.interest,
  };
}

/** Contabiliza o fim de partida uma única vez. Retorna também se bateu recorde de saldo e o que rendeu. */
export function finishRun(p: Profile, s: RunState): { profile: Profile; record: boolean; payout: RunPayout } {
  if (s.phase !== 'won' && s.phase !== 'lost') return { profile: p, record: false, payout: NO_PAYOUT };
  const key = runKey(s);
  if (p.lastFinished === key) return { profile: p, record: false, payout: NO_PAYOUT };
  const ending: Ending = s.phase === 'won' ? 'victory' : s.lossReason === 'curse' ? 'curse' : 'debt';
  const won = s.phase === 'won';
  // Recorde de saldo só no contrato sem juros, para comparar partidas iguais.
  const record = won && s.mods.interest === 0 && s.balance > p.bestBalance[s.contract];
  const observed = observeRun(p, s);
  const f = finishedRun(s);
  const stats = addRun(p.meta.stats, f);
  const mementos = mementosFor(f);
  const maxInterest = interestAfter(p.meta.maxInterest, f);
  return {
    record,
    payout: { mementos, unlocked: newlyUnlocked(p.meta.stats, stats), interest: maxInterest > p.meta.maxInterest ? maxInterest : null },
    profile: {
      ...observed,
      endings: uniq([...observed.endings, ending]),
      runs: observed.runs + 1,
      wins: observed.wins + (won ? 1 : 0),
      bestBalance: record ? { ...observed.bestBalance, [s.contract]: s.balance } : observed.bestBalance,
      lastFinished: key,
      meta: { ...p.meta, stats, mementos: p.meta.mementos + mementos, mementosEarned: p.meta.mementosEarned + mementos, maxInterest },
    },
  };
}

export type BuyPerkError = 'owned' | 'insufficient';

/** Compra uma melhoria com lembranças. Melhorias valem para as próximas partidas, não para a atual. */
export function buyPerk(p: Profile, perk: PerkId): { ok: true; profile: Profile } | { ok: false; error: BuyPerkError } {
  if (p.meta.perks.includes(perk)) return { ok: false, error: 'owned' };
  const cost = PERK_COST[perk];
  if (p.meta.mementos < cost) return { ok: false, error: 'insufficient' };
  return { ok: true, profile: { ...p, meta: { ...p.meta, mementos: p.meta.mementos - cost, perks: [...p.meta.perks, perk] } } };
}

/**
 * Modificadores de uma partida nova a partir do perfil. Juros só no contrato completo e até o
 * nível liberado. O desafio do dia usa `neutralMods` (mesmas regras para todos).
 */
export function modsFor(p: Profile, contract: ContractId, interest = 0): RunMods {
  return {
    relicPool: contract === 'full' ? unlockedRelics(p.meta.stats) : CONTRACTS[contract].relicPool,
    interest: contract === 'full' ? Math.max(0, Math.min(interest, p.meta.maxInterest)) : 0,
    perks: [...p.meta.perks],
  };
}

/** Seed do desafio diário a partir da data local (ano, mês 1–12, dia). */
export function dailySeed(year: number, month: number, day: number): string {
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `diario-${year}-${p2(month)}-${p2(day)}`;
}
