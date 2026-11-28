/**
 * Perfil do jogador, separado do save da partida: diário (relíquias e presságios vistos, finais),
 * recordes e configurações. Perder o perfil nunca afeta a partida, e vice-versa.
 * Perfil inválido é saneado campo a campo em vez de descartado.
 */
import type { ContractId } from '../core/config';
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
}

export const DEFAULT_SETTINGS: Settings = {
  lang: 'pt',
  master: 0.8,
  music: 0.5,
  ambience: 0.5,
  sfx: 0.8,
  muted: false,
  speed: 2,
  reducedMotion: false,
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
  };
}

export function sanitizeProfile(v: unknown): Profile {
  const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const arr = (x: unknown) => (Array.isArray(x) ? x : []);
  const best = (typeof o['bestBalance'] === 'object' && o['bestBalance'] !== null ? o['bestBalance'] : {}) as Record<string, unknown>;
  return {
    version: PROFILE_VERSION,
    seenRelics: uniq(arr(o['seenRelics']).filter(isRelicId)),
    seenOmens: uniq(arr(o['seenOmens']).filter(isOmenId)),
    endings: uniq(arr(o['endings']).filter((e): e is Ending => (ENDINGS as readonly unknown[]).includes(e))),
    runs: nat(o['runs']),
    wins: Math.min(nat(o['wins']), nat(o['runs'])),
    bestBalance: { short: nat(best['short']), full: nat(best['full']) },
    bestNight: nat(o['bestNight']),
    tutorialDone: o['tutorialDone'] === true,
    lastFinished: typeof o['lastFinished'] === 'string' ? o['lastFinished'] : null,
    settings: sanitizeSettings(o['settings']),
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

/** Contabiliza o fim de partida uma única vez. Retorna também se bateu recorde de saldo. */
export function finishRun(p: Profile, s: RunState): { profile: Profile; record: boolean } {
  if (s.phase !== 'won' && s.phase !== 'lost') return { profile: p, record: false };
  const key = runKey(s);
  if (p.lastFinished === key) return { profile: p, record: false };
  const ending: Ending = s.phase === 'won' ? 'victory' : s.lossReason === 'curse' ? 'curse' : 'debt';
  const won = s.phase === 'won';
  const record = won && s.balance > p.bestBalance[s.contract];
  const observed = observeRun(p, s);
  return {
    record,
    profile: {
      ...observed,
      endings: uniq([...observed.endings, ending]),
      runs: observed.runs + 1,
      wins: observed.wins + (won ? 1 : 0),
      bestBalance: record ? { ...observed.bestBalance, [s.contract]: s.balance } : observed.bestBalance,
      lastFinished: key,
    },
  };
}

/** Seed do desafio diário a partir da data local (ano, mês 1–12, dia). */
export function dailySeed(year: number, month: number, day: number): string {
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `diario-${year}-${p2(month)}-${p2(day)}`;
}
