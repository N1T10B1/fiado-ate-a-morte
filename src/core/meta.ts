/**
 * Metaprogressão entre partidas (etapa 6, hipóteses D033–D036 em docs/DECISIONS.md).
 * Puro: só definições e funções sobre dados. O perfil (src/persistence/profile.ts) guarda as
 * estatísticas; a partida guarda os modificadores com que começou (`RunMods`), então uma partida
 * salva não muda se o jogador desbloquear algo depois.
 *
 * - Relíquias do jogo completo começam trancadas e abrem por marcos (`UNLOCKS`).
 * - Lembranças: moeda entre partidas, ganha por noite paga e por vitória, gasta em melhorias (`PERKS`).
 * - Juros: níveis de dificuldade do contrato completo, liberados vencendo o nível anterior.
 */
import { CONTRACTS, type ContractId, type RunConfig } from './config';
import { BASE_RELICS, isRelicId, RELIC_IDS, type RelicId } from './relics';

// ---------- números (hipóteses) ----------
export const META = {
  /** Lembranças por noite paga. */
  mementoPerNight: 1,
  /** Lembranças extras por vitória, por contrato. */
  mementoWin: { short: 4, full: 8 } as Readonly<Record<ContractId, number>>,
  /** Lembranças extras por vitória, por nível de juros. */
  mementoPerInterest: 2,
  /** Aumento percentual dos tributos por nível de juros. */
  interestPct: 8,
  maxInterest: 5,
  reserveBalance: 3,
  regularsFreeRerolls: 1,
  bronzeBellChoices: 1,
} as const;

/** Relíquias do jogo completo que já começam liberadas. */
export const STARTER_FULL_RELICS: readonly RelicId[] = ['lantern', 'salt', 'chalice', 'rosary'];

// ---------- estatísticas e marcos ----------
export interface MetaStats {
  readonly runs: number;
  readonly winsShort: number;
  readonly winsFull: number;
  /** Total de noites pagas em todas as partidas. */
  readonly nightsPaid: number;
  /** Total de relíquias destruídas em todas as partidas. */
  readonly destroyedTotal: number;
  /** Mais relíquias destruídas numa partida só. */
  readonly destroyedBestRun: number;
  /** Maior maldição ao fim de uma partida. */
  readonly curseBestEnd: number;
  /** Noite mais distante alcançada no contrato completo. */
  readonly fullBestNight: number;
  readonly curseLosses: number;
}

export const EMPTY_STATS: MetaStats = {
  runs: 0,
  winsShort: 0,
  winsFull: 0,
  nightsPaid: 0,
  destroyedTotal: 0,
  destroyedBestRun: 0,
  curseBestEnd: 0,
  fullBestNight: 0,
  curseLosses: 0,
};

export type StatKey = keyof MetaStats;
export const STAT_KEYS = Object.keys(EMPTY_STATS) as StatKey[];

/** Marco: uma estatística chegar a um valor. A UI escreve o texto pela chave `unlock.<stat>`. */
export interface Milestone {
  readonly stat: StatKey;
  readonly need: number;
}

export interface UnlockDef {
  readonly relic: RelicId;
  readonly milestone: Milestone;
}

/** Ordem aproximada de dificuldade; as quatro iniciais não aparecem aqui. */
export const UNLOCKS: readonly UnlockDef[] = [
  { relic: 'calendar', milestone: { stat: 'runs', need: 1 } },
  { relic: 'maw', milestone: { stat: 'destroyedBestRun', need: 2 } },
  { relic: 'shovel', milestone: { stat: 'nightsPaid', need: 10 } },
  { relic: 'pact', milestone: { stat: 'curseBestEnd', need: 40 } },
  { relic: 'holywater', milestone: { stat: 'curseLosses', need: 1 } },
  { relic: 'clock', milestone: { stat: 'fullBestNight', need: 5 } },
  { relic: 'prism', milestone: { stat: 'winsShort', need: 1 } },
  { relic: 'urn', milestone: { stat: 'destroyedTotal', need: 12 } },
];

export function milestoneDone(stats: MetaStats, m: Milestone): boolean {
  return stats[m.stat] >= m.need;
}

/** Relíquias do jogo completo liberadas por estas estatísticas, na ordem do catálogo. */
export function unlockedRelics(stats: MetaStats): RelicId[] {
  const open = new Set<RelicId>([...BASE_RELICS, ...STARTER_FULL_RELICS]);
  for (const u of UNLOCKS) if (milestoneDone(stats, u.milestone)) open.add(u.relic);
  return RELIC_IDS.filter((r) => open.has(r));
}

/** Relíquias que passaram a valer entre duas leituras das estatísticas. */
export function newlyUnlocked(before: MetaStats, after: MetaStats): RelicId[] {
  const had = new Set(unlockedRelics(before));
  return unlockedRelics(after).filter((r) => !had.has(r));
}

// ---------- melhorias ----------
export const PERK_IDS = ['reserve', 'regulars', 'bronzeBell'] as const;
export type PerkId = (typeof PERK_IDS)[number];

/** Custo em lembranças. */
export const PERK_COST: Readonly<Record<PerkId, number>> = { reserve: 6, regulars: 10, bronzeBell: 16 };

export function isPerkId(v: unknown): v is PerkId {
  return typeof v === 'string' && (PERK_IDS as readonly string[]).includes(v);
}

// ---------- modificadores da partida ----------
export interface RunMods {
  /** Relíquias que podem aparecer nesta partida (contrato completo; o curto usa sempre as 12 base). */
  readonly relicPool: readonly RelicId[];
  readonly interest: number;
  readonly perks: readonly PerkId[];
}

/** Sem metaprogressão: o contrato como foi definido (desafio do dia, testes e saves antigos). */
export function neutralMods(contract: ContractId): RunMods {
  return { relicPool: CONTRACTS[contract].relicPool, interest: 0, perks: [] };
}

export function tributeWithInterest(base: number, interest: number): number {
  return Math.ceil((base * (100 + META.interestPct * interest)) / 100);
}

/** Configuração efetiva: contrato + modificadores. Nunca muda o número de noites nem a grade. */
export function applyMods(cfg: RunConfig, mods: RunMods): RunConfig {
  const has = (p: PerkId) => mods.perks.includes(p);
  const pool = cfg.contract === 'short' ? cfg.relicPool : cfg.relicPool.filter((r) => mods.relicPool.includes(r));
  return {
    ...cfg,
    relicPool: pool.length ? pool : cfg.relicPool,
    tributes: mods.interest > 0 ? cfg.tributes.map((x) => tributeWithInterest(x, mods.interest)) : cfg.tributes,
    startBalance: cfg.startBalance + (has('reserve') ? META.reserveBalance : 0),
    ...(has('regulars') ? { startFreeRerolls: (cfg.startFreeRerolls ?? 0) + META.regularsFreeRerolls } : {}),
    rewardChoices: cfg.rewardChoices + (has('bronzeBell') ? META.bronzeBellChoices : 0),
  };
}

/** Valida modificadores vindos do save; devolve o problema ou null. */
export function validateMods(v: unknown, contract: ContractId): string | null {
  if (typeof v !== 'object' || v === null) return 'mods';
  const m = v as Record<string, unknown>;
  const pool = m['relicPool'];
  if (!Array.isArray(pool) || pool.length === 0 || !pool.every(isRelicId) || new Set(pool).size !== pool.length) return 'mods_pool';
  if (contract === 'full' && !BASE_RELICS.every((r) => pool.includes(r))) return 'mods_pool';
  const i = m['interest'];
  if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i > META.maxInterest) return 'mods_interest';
  const perks = m['perks'];
  if (!Array.isArray(perks) || !perks.every(isPerkId) || new Set(perks).size !== perks.length) return 'mods_perks';
  return null;
}

// ---------- fim de partida ----------
export interface FinishedRun {
  readonly contract: ContractId;
  readonly won: boolean;
  readonly lossReason: 'curse' | 'tribute' | null;
  /** Noite em que a partida terminou. */
  readonly night: number;
  readonly nightsPaid: number;
  readonly destroyed: number;
  readonly curse: number;
  readonly interest: number;
}

export function mementosFor(f: FinishedRun): number {
  const win = f.won ? META.mementoWin[f.contract] + META.mementoPerInterest * f.interest : 0;
  return META.mementoPerNight * f.nightsPaid + win;
}

export function addRun(s: MetaStats, f: FinishedRun): MetaStats {
  return {
    runs: s.runs + 1,
    winsShort: s.winsShort + (f.won && f.contract === 'short' ? 1 : 0),
    winsFull: s.winsFull + (f.won && f.contract === 'full' ? 1 : 0),
    nightsPaid: s.nightsPaid + f.nightsPaid,
    destroyedTotal: s.destroyedTotal + f.destroyed,
    destroyedBestRun: Math.max(s.destroyedBestRun, f.destroyed),
    curseBestEnd: Math.max(s.curseBestEnd, f.curse),
    fullBestNight: f.contract === 'full' ? Math.max(s.fullBestNight, f.night) : s.fullBestNight,
    curseLosses: s.curseLosses + (f.lossReason === 'curse' ? 1 : 0),
  };
}

/** Nível de juros liberado depois desta partida (vencer o completo no nível máximo atual abre o próximo). */
export function interestAfter(maxInterest: number, f: FinishedRun): number {
  if (f.won && f.contract === 'full' && f.interest >= maxInterest) return Math.min(META.maxInterest, maxInterest + 1);
  return maxInterest;
}
