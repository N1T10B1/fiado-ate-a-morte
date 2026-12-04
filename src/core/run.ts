/**
 * Partida: estado serializável e ações puras (P1-004, ampliado para o jogo completo).
 * `applyAction` nunca muta o estado recebido; ação inválida devolve erro e nada muda
 * (nem o PRNG). Compra, venda e renovação são transações explícitas e limpam o desfazer.
 * O contrato (curto/completo) vive no estado; a configuração vem de CONTRACTS[state.contract].
 */
import { canOpen, cellCost, initialOpenCells, isOpen, withOpened } from './bench';
import { CONTRACTS, curseBand, DEFAULT_CONFIG, RULES_VERSION, type ContractId, type RunConfig } from './config';
import type { GameEvent, NightOutcome } from './events';
import { createGrid, findCoord, getAt, inBounds, place, remove, swap, type Coord, type Grid, type InstanceId } from './grid';
import { applyMods, neutralMods, type RunMods } from './meta';
import { OMEN, OMEN_IDS, type OmenId } from './omens';
import { resolveNight, type NightResult, type RelicInstance } from './resolve';
import { RELICS, sellPrice, type RelicId } from './relics';
import { drawRequest, evaluateRequest, type NightRequest, type RequestOutcome } from './requests';
import { err, ok, type Result } from './result';
import { createStreams, hashSeedText, nextInt, type RngState } from './rng';

export type Phase = 'organize' | 'reward' | 'omen' | 'won' | 'lost';
export type LossReason = 'curse' | 'tribute';

export interface MarketOffer {
  readonly relic: RelicId;
  readonly sold: boolean;
}

export type Penalty =
  | { readonly kind: 'block'; readonly cell: Coord }
  | { readonly kind: 'consume'; readonly id: InstanceId; readonly relic: RelicId };

export interface NightSummary {
  readonly night: number;
  readonly events: readonly GameEvent[];
  readonly gain: number;
  readonly tribute: number;
  /** Multa da Auditoria final (0 fora dela). */
  readonly fine: number;
  readonly paid: boolean;
  readonly outcome: NightOutcome;
  readonly destroyedIds: readonly InstanceId[];
  readonly penalty: Penalty | null;
  /** Pedido do morto desta noite e como ele saiu (D041). */
  readonly request: NightRequest | null;
  readonly requestOutcome: RequestOutcome | null;
  /** Instâncias presentes antes da resolução (para a UI nomear destruídos). */
  readonly instancesBefore: Readonly<Record<InstanceId, RelicInstance>>;
  /**
   * Acerto de contas da noite (Alpha 0.3). Opcional só para ler saves antigos;
   * toda noite nova grava. Ver `Settlement`.
   */
  readonly settlement?: Settlement;
}

/**
 * Acerto de contas depois da resolução, calculado num lugar só (motor e prévia usam o mesmo).
 * Ordem: produção → (maldição 100 encerra aqui) → gorjeta → multa → tributo.
 * Saldo nunca fica negativo; quando falta dinheiro, o que falta é `deficit`, não um saldo < 0.
 */
export interface Settlement {
  /** Saldo antes do sino. */
  readonly balanceBefore: number;
  /** Óbolos produzidos pela resolução (até a maldição 100, se houver). */
  readonly production: number;
  /** Gorjeta efetivamente creditada (0 se a noite terminou em maldição 100). */
  readonly tip: number;
  /** Multa da Auditoria cobrada (0 se a noite terminou em maldição 100). */
  readonly fine: number;
  readonly tribute: number;
  /** Saldo disponível para pagar o tributo (produção, gorjeta e multa já aplicadas; 0 a maxBalance). */
  readonly available: number;
  /** Quanto faltou para pagar tributo e multa; 0 se pagou ou se perdeu pela maldição. */
  readonly deficit: number;
  /** Saldo real depois do acerto (o que fica na bolsa). */
  readonly balanceAfter: number;
  readonly curseBefore: number;
  /** Maldição no fim da noite, já com a ofensa do pedido. */
  readonly curseAfter: number;
  readonly paid: boolean;
  /** Como a noite termina: paga, derrota por maldição ou derrota por tributo. */
  readonly result: 'paid' | 'curse' | 'tribute';
}

export interface RunState {
  readonly rulesVersion: string;
  readonly contract: ContractId;
  /** Metaprogressão com que a partida começou (pool, juros, melhorias). Fixa até o fim. */
  readonly mods: RunMods;
  readonly seedText: string;
  readonly rng: RngState;
  readonly night: number;
  readonly balance: number;
  readonly curse: number;
  readonly destroyedThisRun: number;
  readonly nextId: InstanceId;
  readonly grid: Grid;
  /** Casas liberadas da bancada, em ordem de leitura (D040). Trancadas ficam sempre vazias. */
  readonly openCells: readonly boolean[];
  /** Casas compradas nesta partida (define o preço da próxima). */
  readonly cellsBought: number;
  /** Pedido do morto para a noite atual (D041); null se o contrato não tem pedidos. */
  readonly request: NightRequest | null;
  readonly instances: Readonly<Record<InstanceId, RelicInstance>>;
  readonly market: readonly MarketOffer[];
  readonly rerollCost: number;
  readonly freeRerolls: number;
  readonly tributeDiscount: number;
  /** Célula bloqueada pela maldição (60–89) durante esta noite. */
  readonly blockedCell: Coord | null;
  readonly rewardOptions: readonly RelicId[];
  readonly omen: OmenId | null;
  readonly phase: Phase;
  readonly lossReason: LossReason | null;
  readonly undoStack: readonly Grid[];
  readonly lastNight: NightSummary | null;
}

export type Action =
  | { readonly type: 'move'; readonly from: Coord; readonly to: Coord }
  | { readonly type: 'buy'; readonly offer: number; readonly at?: Coord }
  | { readonly type: 'sell'; readonly at: Coord }
  | { readonly type: 'reroll' }
  | { readonly type: 'openCell'; readonly at: Coord }
  | { readonly type: 'undo' }
  | { readonly type: 'ring' }
  | { readonly type: 'chooseReward'; readonly index: number }
  | { readonly type: 'skipReward' }
  | { readonly type: 'omen'; readonly accept: boolean };

export type ActionError =
  | 'wrong_phase'
  | 'invalid_move'
  | 'invalid_offer'
  | 'offer_sold'
  | 'insufficient_funds'
  | 'no_space'
  | 'cell_occupied'
  | 'cell_empty'
  | 'cell_blocked'
  | 'cell_locked'
  | 'cell_not_openable'
  | 'out_of_bounds'
  | 'nothing_to_undo'
  | 'invalid_reward'
  | 'omen_unavailable'
  | 'balance_overflow'
  | 'resolution_truncated';

export function configOf(state: RunState): RunConfig {
  return applyMods(CONTRACTS[state.contract], state.mods);
}

// ---------- PRNG de gameplay ----------
function drawRelic(
  rng: RngState,
  cfg: RunConfig,
  exclude: readonly RelicId[] = [],
  filter: (r: RelicId) => boolean = () => true,
): { relic: RelicId; rng: RngState } {
  const pool = cfg.relicPool.filter((r) => !exclude.includes(r) && filter(r));
  const total = pool.reduce((s, r) => s + cfg.rarityWeights[RELICS[r].rarity], 0);
  const roll = nextInt(rng, total);
  let acc = 0;
  for (const r of pool) {
    acc += cfg.rarityWeights[RELICS[r].rarity];
    if (roll.value < acc) return { relic: r, rng: roll.state };
  }
  return { relic: pool[pool.length - 1] as RelicId, rng: roll.state };
}

function rollMarket(rng: RngState, cfg: RunConfig): { market: MarketOffer[]; rng: RngState } {
  const market: MarketOffer[] = [];
  let cur = rng;
  for (let i = 0; i < cfg.marketOffers; i++) {
    const d = drawRelic(cur, cfg);
    cur = d.rng;
    market.push({ relic: d.relic, sold: false });
  }
  return { market, rng: cur };
}

const sameCell = (a: Coord | null, b: Coord): boolean => a !== null && a.row === b.row && a.col === b.col;

/** Primeira célula vazia, liberada e não bloqueada, em ordem de leitura. */
export function firstFreeCell(grid: Grid, blocked: Coord | null = null, open: readonly boolean[] | null = null): Coord | null {
  for (let i = 0; i < grid.cells.length; i++) {
    const c = { row: Math.floor(i / grid.cols), col: i % grid.cols };
    if (grid.cells[i] === null && !sameCell(blocked, c) && (open === null || open[i] === true)) return c;
  }
  return null;
}

/** Primeira casa livre de verdade no estado (liberada, vazia, sem bloqueio). */
export function freeCell(state: RunState): Coord | null {
  return firstFreeCell(state.grid, state.blockedCell, state.openCells);
}

/** Preço da próxima casa da bancada. */
export function nextCellCost(state: RunState, cfg: RunConfig = configOf(state)): number {
  return cellCost(cfg.bench, state.cellsBought);
}

function requestFor(state: Pick<RunState, 'seedText' | 'night' | 'grid' | 'instances' | 'curse'>, cfg: RunConfig): NightRequest | null {
  if (!cfg.nightRequests) return null;
  return drawRequest({ ...state, relicPool: cfg.relicPool });
}

// ---------- criação ----------
export function createRun(seedText: string, base: RunConfig = DEFAULT_CONFIG, mods: RunMods = neutralMods(base.contract)): RunState {
  const cfg = applyMods(base, mods);
  let grid = createGrid(cfg.gridSize);
  const openCells = initialOpenCells(cfg.gridSize, cfg.bench);
  const instances: Record<InstanceId, RelicInstance> = {};
  let nextId = 1;
  for (const s of cfg.startRelics) {
    const r = place(grid, { row: s.row, col: s.col }, nextId);
    if (!r.ok) throw new Error(`Configuração inicial inválida: ${r.error}`);
    if (!isOpen(openCells, grid, s)) throw new Error(`Relíquia inicial fora da bancada liberada: ${s.row},${s.col}`);
    grid = r.value;
    instances[nextId] = { relic: s.relic };
    nextId++;
  }
  const m = rollMarket(createStreams(hashSeedText(seedText)).gameplay, cfg);
  const request = requestFor({ seedText, night: 1, grid, instances, curse: 0 }, cfg);
  return {
    rulesVersion: RULES_VERSION,
    contract: cfg.contract,
    mods,
    seedText,
    rng: m.rng,
    night: 1,
    balance: cfg.startBalance,
    curse: 0,
    destroyedThisRun: 0,
    nextId,
    grid,
    openCells,
    cellsBought: 0,
    request,
    instances,
    market: m.market,
    rerollCost: cfg.rerollBaseCost,
    freeRerolls: cfg.startFreeRerolls ?? 0,
    tributeDiscount: 0,
    blockedCell: null,
    rewardOptions: [],
    omen: null,
    phase: 'organize',
    lossReason: null,
    undoStack: [],
    lastNight: null,
  };
}

export function isFinalNight(state: RunState, cfg: RunConfig = configOf(state)): boolean {
  return state.night >= cfg.tributes.length;
}

export function tributeFor(state: RunState, cfg: RunConfig = configOf(state)): number {
  return Math.max(0, (cfg.tributes[state.night - 1] ?? 0) - state.tributeDiscount);
}

/** Prévia exata da resolução: não altera estado, não consome seed. */
export function previewNight(state: RunState, cfg: RunConfig = configOf(state)): NightResult {
  return resolveNight({
    grid: state.grid,
    instances: state.instances,
    curse: state.curse,
    destroyedThisRun: state.destroyedThisRun,
    night: state.night,
    maxEvents: cfg.maxEventsPerNight,
    maxBalance: cfg.maxBalance,
    balance: state.balance,
  });
}

export interface NightForecast {
  readonly result: NightResult;
  readonly tribute: number;
  readonly fine: number;
  /** Resultado do pedido do morto (gorjeta e maldição extra), ou null sem pedido. */
  readonly request: RequestOutcome | null;
  /** Saldo depois de ganho, gorjeta, multa e tributo; negativo indica dívida. */
  readonly balanceAfter: number;
  /** Penalidade que a faixa congelada aplicará se a noite for paga e não for a última. */
  readonly penalty: Penalty | null;
  /** Acerto de contas exato que o sino fará (mesma função do motor). */
  readonly settlement: Settlement;
}

/** Tudo o que tocar o sino fará, sem alterar nada: base da prévia e do `ring`. */
export function forecastNight(state: RunState, cfg: RunConfig = configOf(state)): NightForecast {
  const result = previewNight(state, cfg);
  const tribute = tributeFor(state, cfg);
  const final = isFinalNight(state, cfg);
  const fine = final && cfg.finalAudit ? cfg.auditFinePerIdle * result.idleIds.length : 0;
  const judged = state.request
    ? evaluateRequest({ request: state.request, result, instances: state.instances, curseBefore: state.curse, tribute })
    : null;
  // Maldição 100 encerra a noite antes de pagamento e recompensas: o pedido não paga gorjeta (Alpha 0.3).
  const request: RequestOutcome | null = judged && result.outcome === 'curse_defeat' ? { fulfilled: false, tip: 0, curse: 0 } : judged;
  const balanceAfter = state.balance + result.gain + (request?.tip ?? 0) - fine - tribute;
  let penalty: Penalty | null = null;
  if (cfg.cursePenalties && !final) {
    const band = curseBand(state.curse).id; // faixa congelada na abertura
    if (band === 'torment') {
      const cell = firstFreeCell(result.grid, null, state.openCells);
      if (cell) penalty = { kind: 'block', cell };
    } else if (band === 'abyss') {
      for (let i = result.grid.cells.length - 1; i >= 0; i--) {
        const id = result.grid.cells[i];
        if (id != null) {
          penalty = { kind: 'consume', id, relic: (state.instances[id] as RelicInstance).relic };
          break;
        }
      }
    }
  }
  const settlement = settle(state, result, tribute, fine, request, cfg);
  return { result, tribute, fine, request, balanceAfter, penalty, settlement };
}

/** Acerto de contas puro (ver `Settlement`). Mesmas regras de antes da Alpha 0.3, sem benefício após maldição 100. */
function settle(
  state: RunState,
  result: NightResult,
  tribute: number,
  fine: number,
  request: RequestOutcome | null,
  cfg: RunConfig,
): Settlement {
  const clamp = (n: number) => Math.max(0, Math.min(cfg.maxBalance, n));
  const curseLoss = result.outcome === 'curse_defeat';
  const curseAfter = Math.min(cfg.curseMax, result.curse + (curseLoss ? 0 : (request?.curse ?? 0)));
  const common = { balanceBefore: state.balance, production: result.gain, tribute, curseBefore: state.curse, curseAfter };
  if (curseLoss || curseAfter >= cfg.curseMax) {
    const available = clamp(state.balance + result.gain);
    return { ...common, tip: 0, fine: 0, available, deficit: 0, balanceAfter: available, paid: false, result: 'curse' };
  }
  const tip = request?.tip ?? 0;
  const gross = state.balance + result.gain + tip;
  const available = clamp(gross - fine);
  const paid = available >= tribute;
  const deficit = paid ? 0 : Math.max(0, tribute + fine - gross);
  return { ...common, tip, fine, available, deficit, balanceAfter: paid ? available - tribute : available, paid, result: paid ? 'paid' : 'tribute' };
}

// ---------- ações ----------
export function applyAction(state: RunState, action: Action, cfg: RunConfig = configOf(state)): Result<RunState, ActionError> {
  const organizing = state.phase === 'organize';
  switch (action.type) {
    case 'move': {
      if (!organizing) return err('wrong_phase');
      if (sameCell(state.blockedCell, action.to) || sameCell(state.blockedCell, action.from)) return err('cell_blocked');
      if (inBounds(state.grid, action.to) && !isOpen(state.openCells, state.grid, action.to)) return err('cell_locked');
      const r = swap(state.grid, action.from, action.to);
      if (!r.ok) return err(r.error === 'out_of_bounds' ? 'out_of_bounds' : 'invalid_move');
      return ok({ ...state, grid: r.value, undoStack: [...state.undoStack, state.grid] });
    }
    case 'undo': {
      if (!organizing) return err('wrong_phase');
      const prev = state.undoStack[state.undoStack.length - 1];
      if (!prev) return err('nothing_to_undo');
      return ok({ ...state, grid: prev, undoStack: state.undoStack.slice(0, -1) });
    }
    case 'buy': {
      if (!organizing) return err('wrong_phase');
      const offer = state.market[action.offer];
      if (!offer) return err('invalid_offer');
      if (offer.sold) return err('offer_sold');
      const price = RELICS[offer.relic].price;
      if (state.balance < price) return err('insufficient_funds');
      let at: Coord | null;
      if (action.at) {
        if (!inBounds(state.grid, action.at)) return err('out_of_bounds');
        if (sameCell(state.blockedCell, action.at)) return err('cell_blocked');
        if (!isOpen(state.openCells, state.grid, action.at)) return err('cell_locked');
        if (getAt(state.grid, action.at) !== null) return err('cell_occupied');
        at = action.at;
      } else at = freeCell(state);
      if (!at) return err('no_space');
      const placed = place(state.grid, at, state.nextId);
      if (!placed.ok) return err('no_space');
      return ok({
        ...state,
        balance: state.balance - price,
        grid: placed.value,
        instances: { ...state.instances, [state.nextId]: { relic: offer.relic } },
        nextId: state.nextId + 1,
        market: state.market.map((o, i) => (i === action.offer ? { ...o, sold: true } : o)),
        undoStack: [],
      });
    }
    case 'sell': {
      if (!organizing) return err('wrong_phase');
      const r = remove(state.grid, action.at);
      if (!r.ok) return err(r.error === 'out_of_bounds' ? 'out_of_bounds' : 'cell_empty');
      const inst = state.instances[r.value.id] as RelicInstance;
      const credited = state.balance + sellPrice(inst.relic);
      if (credited > cfg.maxBalance) return err('balance_overflow');
      const instances = { ...state.instances };
      delete instances[r.value.id];
      return ok({ ...state, balance: credited, grid: r.value.grid, instances, undoStack: [] });
    }
    case 'reroll': {
      if (!organizing) return err('wrong_phase');
      const free = state.freeRerolls > 0;
      if (!free && state.balance < state.rerollCost) return err('insufficient_funds');
      const m = rollMarket(state.rng, cfg);
      return ok({
        ...state,
        balance: free ? state.balance : state.balance - state.rerollCost,
        rerollCost: free ? state.rerollCost : state.rerollCost + cfg.rerollCostStep,
        freeRerolls: free ? state.freeRerolls - 1 : state.freeRerolls,
        market: m.market,
        rng: m.rng,
        undoStack: [],
      });
    }
    case 'openCell': {
      if (!organizing) return err('wrong_phase');
      if (!inBounds(state.grid, action.at)) return err('out_of_bounds');
      if (!canOpen(state.openCells, state.grid, action.at)) return err('cell_not_openable');
      const price = nextCellCost(state, cfg);
      if (state.balance < price) return err('insufficient_funds');
      return ok({
        ...state,
        balance: state.balance - price,
        openCells: withOpened(state.openCells, state.grid, action.at),
        cellsBought: state.cellsBought + 1,
        undoStack: [],
      });
    }
    case 'ring': {
      if (!organizing) return err('wrong_phase');
      // Noite truncada ou com overflow é defeito: nada é gravado, o estado fica como antes do sino.
      const fc = forecastNight(state, cfg);
      if (fc.result.outcome === 'truncated') return err('resolution_truncated');
      if (fc.result.outcome === 'balance_overflow') return err('balance_overflow');
      return ok(settleNight(state, fc, cfg));
    }
    case 'chooseReward':
    case 'skipReward': {
      if (state.phase !== 'reward') return err('wrong_phase');
      let next: RunState = state;
      if (action.type === 'chooseReward') {
        const relic = state.rewardOptions[action.index];
        if (!relic) return err('invalid_reward');
        const added = addRelic(state, relic);
        if (!added) return err('no_space');
        next = added;
      }
      return ok(afterReward({ ...next, rewardOptions: [] }, cfg));
    }
    case 'omen': {
      if (state.phase !== 'omen' || !state.omen) return err('wrong_phase');
      if (!action.accept) return ok(startNextNight({ ...state, omen: null }, cfg));
      const applied = applyOmen(state, state.omen, cfg);
      if (!applied) return err('omen_unavailable');
      if (applied.curse >= cfg.curseMax) return ok({ ...applied, omen: null, phase: 'lost', lossReason: 'curse' });
      return ok(startNextNight({ ...applied, omen: null }, cfg));
    }
  }
}

function addRelic(state: RunState, relic: RelicId): RunState | null {
  const at = freeCell(state);
  if (!at) return null;
  const placed = place(state.grid, at, state.nextId);
  if (!placed.ok) return null;
  return {
    ...state,
    grid: placed.value,
    instances: { ...state.instances, [state.nextId]: { relic } },
    nextId: state.nextId + 1,
  };
}

function settleNight(state: RunState, fc: NightForecast, cfg: RunConfig): RunState {
  const res = fc.result;
  const st = fc.settlement;
  const instances = { ...state.instances };
  for (const id of res.destroyedIds) delete instances[id];
  // Aversão violada: o morto sai ofendido e a maldição sobe depois da noite (D041).
  const curse = st.curseAfter;
  const base: RunState = {
    ...state,
    grid: res.grid,
    instances,
    curse,
    destroyedThisRun: res.destroyedThisRun,
    tributeDiscount: 0,
    undoStack: [],
  };
  const summary = (paid: boolean, penalty: Penalty | null): NightSummary => ({
    night: state.night,
    events: res.events,
    gain: res.gain,
    tribute: fc.tribute,
    fine: fc.fine,
    paid,
    outcome: res.outcome,
    destroyedIds: res.destroyedIds,
    penalty,
    request: state.request,
    requestOutcome: fc.request,
    instancesBefore: state.instances,
    settlement: st,
  });

  // Maldição em 100 tem precedência sobre o pagamento.
  // Nada depois dela: sem gorjeta, multa, pagamento, penalidade, recompensa ou nova noite.
  if (st.result === 'curse') {
    return { ...base, balance: st.balanceAfter, phase: 'lost', lossReason: 'curse', lastNight: summary(false, null) };
  }
  if (st.result === 'tribute') {
    return { ...base, balance: st.balanceAfter, phase: 'lost', lossReason: 'tribute', lastNight: summary(false, null) };
  }
  const balance = st.balanceAfter;
  if (isFinalNight(state, cfg)) {
    return { ...base, balance, phase: 'won', blockedCell: null, lastNight: summary(true, null) };
  }

  // Penalidade da faixa congelada (D029): bloqueio vale para a próxima noite; consumo é imediato.
  let next: RunState = { ...base, balance, blockedCell: null };
  if (fc.penalty?.kind === 'block') next = { ...next, blockedCell: fc.penalty.cell };
  if (fc.penalty?.kind === 'consume') {
    const pos = findCoord(next.grid, fc.penalty.id);
    if (pos) {
      const r = remove(next.grid, pos);
      if (r.ok) {
        const inst = { ...next.instances };
        delete inst[fc.penalty.id];
        next = { ...next, grid: r.value.grid, instances: inst, destroyedThisRun: next.destroyedThisRun + 1 };
      }
    }
  }

  // Recompensa: relíquias distintas, só se houver espaço (D006); recusar sempre é possível.
  let rng = next.rng;
  const rewardOptions: RelicId[] = [];
  if (freeCell(next)) {
    for (let i = 0; i < cfg.rewardChoices; i++) {
      const d = drawRelic(rng, cfg, rewardOptions);
      rng = d.rng;
      rewardOptions.push(d.relic);
    }
  }
  return { ...next, rng, rewardOptions, phase: 'reward', lastNight: summary(true, fc.penalty) };
}

/** Depois da recompensa: talvez um presságio (contrato completo, a partir da noite 2), senão a próxima noite. */
function afterReward(state: RunState, cfg: RunConfig): RunState {
  const upcoming = state.night + 1;
  if (cfg.omenChancePct > 0 && state.night >= 2 && upcoming < cfg.tributes.length) {
    const roll = nextInt(state.rng, 100);
    if (roll.value < cfg.omenChancePct) {
      const pick = nextInt(roll.state, OMEN_IDS.length);
      return { ...state, rng: pick.state, omen: OMEN_IDS[pick.value] as OmenId, phase: 'omen' };
    }
    return startNextNight({ ...state, rng: roll.state }, cfg);
  }
  return startNextNight(state, cfg);
}

function startNextNight(state: RunState, cfg: RunConfig): RunState {
  const m = rollMarket(state.rng, cfg);
  const night = state.night + 1;
  return {
    ...state,
    night,
    request: requestFor({ ...state, night }, cfg),
    market: m.market,
    rng: m.rng,
    rerollCost: cfg.rerollBaseCost,
    rewardOptions: [],
    phase: 'organize',
    undoStack: [],
  };
}

/** Se a oferta do presságio pode ser aceita agora. */
export function omenAvailable(state: RunState, omen: OmenId): boolean {
  switch (omen) {
    case 'candle_gift':
    case 'bone_auction':
      return freeCell(state) !== null;
    case 'creditor':
      return state.balance >= OMEN.creditorCost;
    case 'confession':
      return state.balance >= OMEN.confessionCost;
    case 'rumor':
      return true;
    case 'hungry_floor':
      return state.grid.cells.some((c) => c !== null);
  }
}

/** Relíquia que o "assoalho com fome" devoraria: a de menor preço, empate pela ordem de leitura. */
export function hungryFloorTarget(state: RunState): InstanceId | null {
  let best: InstanceId | null = null;
  for (const id of state.grid.cells) {
    if (id === null) continue;
    if (best === null || RELICS[state.instances[id]!.relic].price < RELICS[state.instances[best]!.relic].price) best = id;
  }
  return best;
}

function applyOmen(state: RunState, omen: OmenId, cfg: RunConfig): RunState | null {
  if (!omenAvailable(state, omen)) return null;
  const curse = (d: number) => Math.max(0, Math.min(cfg.curseMax, state.curse + d));
  switch (omen) {
    case 'candle_gift': {
      const s = addRelic(state, 'candle');
      return s && { ...s, curse: curse(OMEN.candleGiftCurse) };
    }
    case 'creditor':
      return { ...state, balance: state.balance - OMEN.creditorCost, tributeDiscount: state.tributeDiscount + OMEN.creditorDiscount };
    case 'confession':
      return { ...state, balance: state.balance - OMEN.confessionCost, curse: curse(OMEN.confessionCurse) };
    case 'bone_auction': {
      const d = drawRelic(state.rng, cfg, [], (r) => RELICS[r].rarity === 'rare');
      const s = addRelic({ ...state, rng: d.rng }, d.relic);
      return s && { ...s, curse: curse(OMEN.boneAuctionCurse) };
    }
    case 'rumor':
      return { ...state, freeRerolls: state.freeRerolls + 1 };
    case 'hungry_floor': {
      const id = hungryFloorTarget(state);
      if (id === null) return null;
      const pos = findCoord(state.grid, id)!;
      const r = remove(state.grid, pos);
      if (!r.ok) return null;
      const price = RELICS[state.instances[id]!.relic].price;
      const balance = state.balance + price * OMEN.hungryFloorMultiplier;
      if (balance > cfg.maxBalance) return null;
      const instances = { ...state.instances };
      delete instances[id];
      return { ...state, grid: r.value.grid, instances, balance, destroyedThisRun: state.destroyedThisRun + 1 };
    }
  }
}

/** Replay determinístico: mesma seed + mesmas ações + mesma versão ⇒ mesmo estado. */
export function replay(
  seedText: string,
  actions: readonly Action[],
  cfg: RunConfig = DEFAULT_CONFIG,
): { state: RunState; rejected: number[] } {
  let state = createRun(seedText, cfg);
  const rejected: number[] = [];
  actions.forEach((a, i) => {
    const r = applyAction(state, a, cfg);
    if (r.ok) state = r.value;
    else rejected.push(i);
  });
  return { state, rejected };
}

export function coordOfInstance(state: RunState, id: InstanceId): Coord | null {
  return findCoord(state.grid, id);
}
