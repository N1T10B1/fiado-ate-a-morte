/** Configuração de balanceamento. Hipóteses (GDD/D006/D032), revisadas com tests/sim (SIM_FULL=N). */
import { centeredSquare, type BenchConfig } from './bench';
import { BASE_RELICS, RELIC_IDS, type Rarity, type RelicId } from './relics';

/** alpha-0.2: bancada que cresce (D040) e pedido da noite (D041). */
export const RULES_VERSION = 'alpha-0.2';

export type ContractId = 'short' | 'full';

export interface RunConfig {
  readonly contract: ContractId;
  /** Relíquias que podem aparecer no mercado, recompensas e eventos. */
  readonly relicPool: readonly RelicId[];
  /** Penalidades de faixa (célula bloqueada 60–89, consumo 90–99), D017/D029. */
  readonly cursePenalties: boolean;
  /** Última noite com a Auditoria do Proprietário (D030). */
  readonly finalAudit: boolean;
  readonly auditFinePerIdle: number;
  /** Chance (0–100) de presságio entre noites, só fora da primeira e da última (D031). */
  readonly omenChancePct: number;
  readonly gridSize: number;
  /** Bancada que cresce (D040): casas iniciais e preço das casas novas. */
  readonly bench: BenchConfig;
  /** Pedido da noite feito pelo morto (D041). */
  readonly nightRequests: boolean;
  readonly startBalance: number;
  readonly startRelics: readonly { readonly relic: RelicId; readonly row: number; readonly col: number }[];
  readonly tributes: readonly number[];
  readonly marketOffers: number;
  readonly rerollBaseCost: number;
  readonly rerollCostStep: number;
  readonly rarityWeights: Readonly<Record<Rarity, number>>;
  readonly rewardChoices: number;
  /** Renovações grátis no início da partida (melhoria "Freguesia fiel"). */
  readonly startFreeRerolls?: number;
  readonly maxEventsPerNight: number;
  readonly maxBalance: number;
  readonly curseMax: number;
}

/** Contrato curto: regras do protótipo P1, intactas (D018). */
export const DEFAULT_CONFIG: RunConfig = {
  contract: 'short',
  relicPool: BASE_RELICS,
  cursePenalties: false,
  finalAudit: false,
  auditFinePerIdle: 0,
  omenChancePct: 0,
  gridSize: 5,
  // Começa 3×3 no centro e cresce até 5×5 (D040).
  bench: { startOpen: centeredSquare(5, 3), cellBaseCost: 3, cellCostStep: 2 },
  nightRequests: true,
  startBalance: 12,
  // Posições didáticas: vela ao lado do crânio (tutorial), pena afastada (dentro do 3×3).
  startRelics: [
    { relic: 'candle', row: 2, col: 1 },
    { relic: 'skull', row: 2, col: 2 },
    { relic: 'feather', row: 1, col: 3 },
  ],
  tributes: [10, 22, 40, 65, 100],
  marketOffers: 4,
  rerollBaseCost: 2,
  rerollCostStep: 1,
  rarityWeights: { common: 60, uncommon: 30, rare: 10 },
  rewardChoices: 3,
  maxEventsPerNight: 256,
  maxBalance: 1_000_000_000,
  curseMax: 100,
};

/** Contrato completo: 8 noites, 24 relíquias, penalidades, presságios e auditoria final (D028–D031). */
export const FULL_CONFIG: RunConfig = {
  ...DEFAULT_CONFIG,
  contract: 'full',
  relicPool: RELIC_IDS,
  cursePenalties: true,
  finalAudit: true,
  auditFinePerIdle: 5,
  omenChancePct: 50,
  tributes: [10, 22, 38, 58, 85, 120, 165, 220],
};

export const CONTRACTS: Readonly<Record<ContractId, RunConfig>> = { short: DEFAULT_CONFIG, full: FULL_CONFIG };

export interface CurseBand {
  readonly id: 'stable' | 'uneasy' | 'torment' | 'abyss' | 'doom';
  /** Bônus percentual inteiro sobre ganhos diretos abissais. */
  readonly bonusPct: number;
}

/** Faixas da maldição. Bloqueio/consumo (60+, 90+) adiados para P2 (D017). */
export function curseBand(curse: number): CurseBand {
  if (curse >= 100) return { id: 'doom', bonusPct: 0 };
  if (curse >= 90) return { id: 'abyss', bonusPct: 100 };
  if (curse >= 60) return { id: 'torment', bonusPct: 50 };
  if (curse >= 30) return { id: 'uneasy', bonusPct: 25 };
  return { id: 'stable', bonusPct: 0 };
}
