/**
 * Contratos de prévia e de alcance para a UI (Alpha 0.3).
 *
 * - `productionPreview`: o que o sino fará agora, calculado pelo MESMO motor (`forecastNight`,
 *   que chama `resolveNight` e o acerto `settle`) sobre o estado atual, sem mutá-lo e sem
 *   consumir PRNG. A UI só apresenta estes números; não refaz conta.
 * - `reachOf`: alcance declarado de uma relíquia numa casa (quem ela pode acordar, copiar,
 *   destruir ou reativar), com a mesma geometria do resolvedor. O teste
 *   `tests/preview-contract.test.ts` garante que todo alvo real do log está dentro do alcance.
 * - `relicTrace`: por instância, o que aconteceu na prévia (ordem, quem acordou, ganho,
 *   maldição, por que ficou parada).
 */
import type { RunConfig } from './config';
import type { GameEvent, NoEffectReason } from './events';
import { getAt, inBounds, neighbors, type Coord, type Grid, type InstanceId } from './grid';
import { RELICS, type RelicId } from './relics';
import type { RequestOutcome } from './requests';
import type { Instances, NightResult } from './resolve';
import { configOf, forecastNight, isFinalNight, type Penalty, type RunState, type Settlement } from './run';

// ---------------------------------------------------------------------------
// Alcance
// ---------------------------------------------------------------------------

/** Tipo de ligação entre a relíquia e uma casa. */
export type ReachKind = 'wake' | 'copy' | 'destroy' | 'reactivate';

/** Como a relíquia escolhe dentro do alcance. */
export type ReachPick =
  /** acorda/copia todas as válidas */
  | 'all'
  /** só a primeira válida, na ordem N, L, S, O */
  | 'first';

export interface Reach {
  readonly kind: ReachKind | null;
  readonly pick: ReachPick;
  /** Casas no alcance, em ordem de prioridade do motor. */
  readonly cells: readonly Coord[];
  /** Efeito sem casa-alvo (Olho, Água benta, Ampulheta...): a UI mostra o texto, não setas. */
  readonly global: boolean;
}

const NONE: Reach = { kind: null, pick: 'all', cells: [], global: false };
const GLOBAL: Reach = { kind: null, pick: 'all', cells: [], global: true };

/**
 * Alcance de `relic` se estivesse em `at`. Para relíquia na bancada, `relic` é a dela;
 * para oferta ainda não posta, a UI passa a oferta e a casa sob o dedo/cursor.
 */
export function reachOf(grid: Grid, instances: Instances, at: Coord, relic: RelicId): Reach {
  const ok = (c: Coord) => inBounds(grid, c);
  const orth = () => neighbors(grid, at).map((n) => n.coord);
  switch (relic) {
    case 'candle':
      return { kind: 'wake', pick: 'all', cells: orth(), global: false };
    case 'thread':
      return { kind: 'wake', pick: 'first', cells: orth(), global: false };
    case 'ring':
    case 'maw':
      return { kind: 'destroy', pick: 'first', cells: orth(), global: false };
    case 'clock':
      return { kind: 'reactivate', pick: 'first', cells: orth(), global: false };
    case 'lantern':
      return {
        kind: 'wake',
        pick: 'all',
        cells: ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([dr, dc]) => ({ row: at.row + dr, col: at.col + dc })).filter(ok),
        global: false,
      };
    case 'shovel': {
      const cells: Coord[] = [];
      for (let r = 0; r < grid.rows; r++) if (r !== at.row) cells.push({ row: r, col: at.col });
      return { kind: 'wake', pick: 'all', cells, global: false };
    }
    case 'bell': {
      const cells: Coord[] = [];
      grid.cells.forEach((id, i) => {
        if (id != null && instances[id]?.relic === 'skull') cells.push({ row: Math.floor(i / grid.cols), col: i % grid.cols });
      });
      return { kind: 'wake', pick: 'all', cells, global: false };
    }
    case 'mirror': {
      const left = { row: at.row, col: at.col - 1 };
      return { kind: 'copy', pick: 'first', cells: ok(left) ? [left] : [], global: false };
    }
    case 'prism':
      return {
        kind: 'copy',
        pick: 'all',
        cells: [{ row: at.row - 1, col: at.col }, { row: at.row + 1, col: at.col }].filter(ok),
        global: false,
      };
    case 'eye':
    case 'holywater':
    case 'hourglass':
      return GLOBAL;
    default:
      return NONE;
  }
}

/** Alcance da relíquia que está na casa `at` (ou NONE se vazia). */
export function reachAt(grid: Grid, instances: Instances, at: Coord): Reach {
  const id = getAt(grid, at);
  const relic = id == null ? undefined : instances[id]?.relic;
  return relic ? reachOf(grid, instances, at, relic) : NONE;
}

// ---------------------------------------------------------------------------
// Rastro por relíquia
// ---------------------------------------------------------------------------

export interface RelicTrace {
  readonly id: InstanceId;
  readonly relic: RelicId;
  /** Ordem da primeira ativação na noite (1, 2, 3...); null se não ativou. */
  readonly order: number | null;
  readonly activations: number;
  /** Quem a acordou na primeira ativação (null = começa sozinha). */
  readonly wokenBy: InstanceId | null;
  /** Óbolos que ela produziu (ganho direto, cópia, repetição). */
  readonly gain: number;
  /** Ganhos dela dobrados por um Olho. */
  readonly doubled: number;
  /** Maldição somada/tirada por ela. */
  readonly curse: number;
  /** Alvos que ela acordou, copiou, destruiu ou reativou. */
  readonly targets: readonly { readonly id: InstanceId; readonly kind: ReachKind }[];
  /** Motivo do "sem efeito", se houve. */
  readonly noEffect: NoEffectReason | null;
  /** Ficou parada a noite toda (relíquia viva sem ativação). */
  readonly idle: boolean;
  /** Por que ficou parada: precisa ser acordada e ninguém a acordou. */
  readonly idleReason: 'not_woken' | null;
  readonly destroyed: boolean;
}

export function relicTrace(result: NightResult, instances: Instances): Record<InstanceId, RelicTrace> {
  type M = { -readonly [K in keyof RelicTrace]: RelicTrace[K] } & { targets: { id: InstanceId; kind: ReachKind }[] };
  const out: Record<InstanceId, M> = {};
  for (const [k, inst] of Object.entries(instances)) {
    const id = Number(k);
    out[id] = { id, relic: inst.relic, order: null, activations: 0, wokenBy: null, gain: 0, doubled: 0, curse: 0, targets: [], noEffect: null, idle: false, idleReason: null, destroyed: false };
  }
  let order = 0;
  const of = (id: InstanceId) => out[id];
  for (const e of result.events as readonly GameEvent[]) {
    switch (e.type) {
      case 'ACTIVATE': {
        const t = of(e.sourceId);
        if (!t) break;
        t.activations++;
        if (t.order === null) {
          t.order = ++order;
          t.wokenBy = e.byId;
        }
        if (e.byId !== null) {
          const by = of(e.byId);
          if (by && by.relic !== 'clock') by.targets.push({ id: e.sourceId, kind: 'wake' });
        }
        break;
      }
      case 'GAIN_CURRENCY': {
        const t = of(e.sourceId);
        if (t) {
          t.gain += e.amount;
          if (e.doubledBy !== null) t.doubled++;
        }
        break;
      }
      case 'COPY_EFFECT': {
        const t = of(e.sourceId);
        if (t) {
          t.gain += e.amount;
          t.targets.push({ id: e.targetId, kind: 'copy' });
        }
        break;
      }
      case 'REPEAT_GAIN': {
        const t = of(e.sourceId);
        if (t) t.gain += e.amount;
        break;
      }
      case 'CHANGE_CURSE': {
        const t = of(e.sourceId);
        if (t) t.curse += e.delta;
        break;
      }
      case 'DESTROY': {
        of(e.sourceId)?.targets.push({ id: e.targetId, kind: 'destroy' });
        const t = of(e.targetId);
        if (t) t.destroyed = true;
        break;
      }
      case 'REACTIVATE':
        of(e.sourceId)?.targets.push({ id: e.targetId, kind: 'reactivate' });
        break;
      case 'NO_EFFECT': {
        const t = of(e.sourceId);
        if (t) t.noEffect = e.reason;
        break;
      }
      default:
        break;
    }
  }
  for (const id of result.idleIds) {
    const t = of(id);
    if (t) {
      t.idle = true;
      t.idleReason = RELICS[t.relic].trigger === 'wake' ? 'not_woken' : null;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Prévia de produção
// ---------------------------------------------------------------------------

export interface ProductionPreview extends Settlement {
  /** Última noite do contrato (pagar = vencer). */
  readonly finalNight: boolean;
  /** Pedido do morto: se seria cumprido e quanto paga. */
  readonly request: RequestOutcome | null;
  /** Penalidade da faixa de maldição se a noite for paga. */
  readonly penalty: Penalty | null;
  /** A resolução bateu em limite técnico (eventos/saldo); o sino recusa a noite. */
  readonly blocked: 'truncated' | 'balance_overflow' | null;
  readonly destroyedIds: readonly InstanceId[];
  readonly idleIds: readonly InstanceId[];
  readonly relics: Readonly<Record<InstanceId, RelicTrace>>;
}

/** Prévia pura: mesmo motor do sino, estado intocado, PRNG intocado. */
export function productionPreview(state: RunState, cfg: RunConfig = configOf(state)): ProductionPreview {
  const fc = forecastNight(state, cfg);
  const r = fc.result;
  return {
    ...fc.settlement,
    finalNight: isFinalNight(state, cfg),
    request: fc.request,
    penalty: fc.settlement.result === 'paid' ? fc.penalty : null,
    blocked: r.outcome === 'truncated' || r.outcome === 'balance_overflow' ? r.outcome : null,
    destroyedIds: r.destroyedIds,
    idleIds: r.idleIds,
    relics: relicTrace(r, state.instances),
  };
}
