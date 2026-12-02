/**
 * Pedido da noite (D041). O morto que vem pagar a noite faz um pedido. Cumprir rende uma
 * gorjeta em óbolos, que entra junto com o ganho da noite (conta para pagar o tributo).
 * Só a aversão castiga: se a relíquia que o morto detesta ativar, ele sai ofendido e a
 * maldição sobe. O pedido é sorteado ao abrir a noite, com uma seed derivada de
 * (seed da partida, noite), sem consumir o PRNG de gameplay: mercado e recompensas
 * continuam iguais com ou sem pedidos. Avaliado só a partir do log da noite.
 * Textos ficam em src/ui/strings.ts (`request.<kind>.*`).
 */
import type { GameEvent } from './events';
import type { Grid, InstanceId } from './grid';
import { RELICS, type RelicId, type Tag } from './relics';
import type { NightResult, RelicInstance } from './resolve';
import { createRng, hashSeedText, nextInt, type RngState } from './rng';

export const REQUEST_KINDS = ['favorite', 'aversion', 'busy', 'quiet', 'no_idle', 'variety', 'lighter', 'offering'] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];

export interface NightRequest {
  readonly kind: RequestKind;
  /** favorite/aversion: a relíquia citada. */
  readonly relic: RelicId | null;
  /** busy: mínimo de ativações; quiet: máximo; variety: famílias distintas. */
  readonly target: number;
}

export interface RequestOutcome {
  readonly fulfilled: boolean;
  /** Óbolos pagos a mais pelo morto. */
  readonly tip: number;
  /** Maldição somada (só a aversão violada). */
  readonly curse: number;
}

export const REQUEST = {
  /** Gorjeta = esta porcentagem do tributo da noite, arredondada para cima. */
  tipPct: 30,
  tipMin: 3,
  /** "Quero ver algo quebrar" paga gorjeta maior. */
  offeringTipMultiplier: 2,
  /** A relíquia preferida paga em dobro, até este múltiplo da gorjeta. */
  favoriteCapMultiplier: 2,
  aversionCurse: 6,
  quietMax: 3,
  varietyTags: 3,
  /** "Saio daqui mais leve" só aparece com maldição a partir disto. */
  lighterMinCurse: 10,
  /** "Nada parado" só vale com pelo menos isto de relíquias na bancada. */
  noIdleMinRelics: 3,
} as const;

/** Mínimo de ativações de "Quero ver movimento" na noite `night`. */
export function busyTarget(night: number): number {
  return 3 + Math.floor(night / 2);
}

export function tipFor(tribute: number): number {
  return Math.max(REQUEST.tipMin, Math.ceil((tribute * REQUEST.tipPct) / 100));
}

/** Primeira noite: pedido fixo e didático (vela + crânio já cumprem). */
export const FIRST_NIGHT_REQUEST: NightRequest = { kind: 'busy', relic: null, target: 2 };

const DESTROYERS: readonly RelicId[] = ['ring', 'maw'];

export interface RequestContext {
  readonly seedText: string;
  readonly night: number;
  readonly grid: Grid;
  readonly instances: Readonly<Record<InstanceId, RelicInstance>>;
  readonly curse: number;
  readonly relicPool: readonly RelicId[];
}

function pick<T>(rng: RngState, items: readonly T[]): { value: T; rng: RngState } {
  const r = nextInt(rng, items.length);
  return { value: items[r.value] as T, rng: r.state };
}

/**
 * Sorteia o pedido da noite. Só entram pedidos que fazem sentido com a bancada atual:
 * aversão só a relíquias de despertar que o jogador tem (dá para evitar rearrumando),
 * oferenda só com Anel ou Bocarra na bancada, alma leve só com maldição.
 */
export function drawRequest(ctx: RequestContext): NightRequest {
  if (ctx.night === 1) return FIRST_NIGHT_REQUEST;
  let rng = createRng(hashSeedText(`${ctx.seedText}#pedido#${ctx.night}`));
  const owned = [...new Set(ctx.grid.cells.flatMap((id) => (id === null ? [] : [(ctx.instances[id] as RelicInstance).relic])))].sort(
    (a, b) => ctx.relicPool.indexOf(a) - ctx.relicPool.indexOf(b),
  );
  const favorites = ctx.relicPool.filter((r) => RELICS[r].baseGain !== undefined);
  const wakers = owned.filter((r) => RELICS[r].trigger === 'wake');
  const kinds = REQUEST_KINDS.filter((k) => {
    switch (k) {
      case 'favorite':
        return favorites.length > 0;
      case 'aversion':
        return wakers.length > 0;
      case 'offering':
        return owned.some((r) => DESTROYERS.includes(r));
      case 'lighter':
        return ctx.curse >= REQUEST.lighterMinCurse;
      case 'no_idle':
        return owned.length > 0 && ctx.grid.cells.filter((c) => c !== null).length >= REQUEST.noIdleMinRelics;
      default:
        return true;
    }
  });
  const k = pick(rng, kinds);
  rng = k.rng;
  switch (k.value) {
    case 'favorite':
      return { kind: 'favorite', relic: pick(rng, favorites).value, target: 0 };
    case 'aversion':
      return { kind: 'aversion', relic: pick(rng, wakers).value, target: 0 };
    case 'busy':
      return { kind: 'busy', relic: null, target: busyTarget(ctx.night) };
    case 'quiet':
      return { kind: 'quiet', relic: null, target: REQUEST.quietMax };
    case 'variety':
      return { kind: 'variety', relic: null, target: REQUEST.varietyTags };
    default:
      return { kind: k.value, relic: null, target: 0 };
  }
}

export interface EvaluateInput {
  readonly request: NightRequest;
  readonly result: NightResult;
  /** Instâncias antes da noite (destruídas ainda aparecem aqui). */
  readonly instances: Readonly<Record<InstanceId, RelicInstance>>;
  readonly curseBefore: number;
  readonly tribute: number;
}

const activations = (events: readonly GameEvent[]): InstanceId[] =>
  events.flatMap((e) => (e.type === 'ACTIVATE' ? [e.sourceId] : []));

/** Avalia o pedido a partir do resultado da noite. Puro e determinístico. */
export function evaluateRequest(input: EvaluateInput): RequestOutcome {
  const { request, result, instances } = input;
  const relicOf = (id: InstanceId): RelicId => (instances[id] as RelicInstance).relic;
  const tip = tipFor(input.tribute);
  const acts = activations(result.events);
  const done = (ok: boolean, amount = tip): RequestOutcome => ({ fulfilled: ok, tip: ok ? amount : 0, curse: 0 });
  switch (request.kind) {
    case 'favorite': {
      const extra = result.events.reduce(
        (s, e) => s + (e.type === 'GAIN_CURRENCY' && relicOf(e.sourceId) === request.relic ? e.amount : 0),
        0,
      );
      return done(extra > 0, Math.min(extra, tip * REQUEST.favoriteCapMultiplier));
    }
    case 'aversion': {
      const offended = acts.some((id) => relicOf(id) === request.relic);
      return offended ? { fulfilled: false, tip: 0, curse: REQUEST.aversionCurse } : done(true);
    }
    case 'busy':
      return done(acts.length >= request.target);
    case 'quiet':
      return done(acts.length > 0 && acts.length <= request.target);
    case 'no_idle': {
      const relics = Object.keys(instances).length;
      return done(relics >= REQUEST.noIdleMinRelics && result.idleIds.length === 0);
    }
    case 'variety': {
      const tags = new Set<Tag>(acts.flatMap((id) => RELICS[relicOf(id)].tags));
      return done(tags.size >= request.target);
    }
    case 'lighter':
      return done(result.curse < input.curseBefore);
    case 'offering':
      return done(
        result.events.some((e) => e.type === 'DESTROY'),
        tip * REQUEST.offeringTipMultiplier,
      );
  }
}

export function isRequestKind(v: unknown): v is RequestKind {
  return typeof v === 'string' && (REQUEST_KINDS as readonly string[]).includes(v);
}
