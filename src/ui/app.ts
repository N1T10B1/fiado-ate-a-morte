/**
 * Interface do jogo. A partida é uma mesa: o balcão de mármore visto de frente, com a bancada no
 * centro, as moedas e a dívida à esquerda, os penhores da noite à direita e o sino. Só apresenta o
 * estado e reproduz o log do motor; toda regra vem de src/core. Animação é cosmética: acelerar ou
 * pular não muda nada.
 */
import {
  applyAction,
  CONTRACTS,
  configOf,
  createGrid,
  createRun,
  curseBand,
  canOpen,
  hungryFloorTarget,
  nextCellCost,
  inBounds,
  productionPreview,
  reachOf as coreReach,
  type ProductionPreview,
  type ReachKind,
  tipFor,
  REQUEST,
  type NightRequest,
  OMEN,
  omenAvailable,
  RELIC_IDS,
  RELICS,
  resolveNight,
  sellPrice,
  tributeFor,
  type Action,
  type ContractId,
  type Coord,
  type GameEvent,
  type Grid,
  type InstanceId,
  type NightResult,
  type RelicId,
  type RelicInstance,
  type RunState,
} from '../core';
import { AudioEngine } from '../audio/engine';
import type { Sfx } from '../audio/mixer';
import { buyPerk, dailySeed, finishRun, loadProfile, modsFor, NO_PAYOUT, observeRun, saveProfile, type Profile, type RunPayout, type Settings } from '../persistence/profile';
import { META, neutralMods, unlockedRelics } from '../core/meta';
import { perkName, renderUnlocks } from './unlocks';
import { clearRun, loadRun, saveRun, type KeyValueStore } from '../persistence/save';
import { noEffectText, omenText, rarityText, relicShort, relicText, setLang, t, type StringKey } from './strings';
import { mountGuiche } from './guiche';
import { mountTutorial, tutorialConfig } from './tutorial';
import { curseMeterFill, relicGlyph } from './art';
import { beam, centerIn, floatText, flyCoins, pulse, rise, shake, shatter, stamp, tweenNumber, wait } from './fx';

function browserStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

type View = 'menu' | 'run' | 'lab';
type Modal = null | 'diary' | 'unlocks' | 'settings' | 'tutorial' | 'pause' | 'log';
type Sel = { readonly kind: 'cell'; readonly i: number } | { readonly kind: 'offer'; readonly k: number } | null;

interface LabState {
  grid: Grid;
  instances: Record<InstanceId, RelicInstance>;
  nextId: number;
  curse: number;
  destroyedThisRun: number;
  night: number;
  result: NightResult | null;
}

interface Playback {
  events: readonly GameEvent[];
  instances: Readonly<Record<InstanceId, RelicInstance>>;
  grid: Grid;
}

const SIZE = 5;
const rc = (i: number): Coord => ({ row: Math.floor(i / SIZE), col: i % SIZE });
const idx = (c: Coord) => c.row * SIZE + c.col;
const cellName = (c: Coord) => `${String.fromCharCode(65 + c.col)}${c.row + 1}`;

const PRESETS: Record<string, { name: string; curse: number; night?: number; destroyed?: number; cells: Record<string, RelicId> }> = {
  combo60: {
    name: 'Combo de 60 (duas velas + fio)',
    curse: 0,
    cells: { '0,0': 'skull', '0,1': 'mirror', '1,0': 'bell', '1,1': 'candle', '1,2': 'skull', '2,1': 'eye', '3,3': 'candle', '3,4': 'thread', '2,4': 'hourglass' },
  },
  tutorial: { name: 'Tutorial: vela ao lado do crânio', curse: 0, cells: { '2,1': 'candle', '2,2': 'skull', '0,4': 'feather' } },
  book30: { name: 'Livro na faixa 30 (+25%) com olho', curse: 30, cells: { '2,2': 'candle', '2,3': 'book', '1,2': 'eye' } },
  ring: { name: 'Anel, moeda e dente', curse: 0, cells: { '2,2': 'candle', '2,3': 'ring', '2,4': 'coin', '3,2': 'tooth', '1,2': 'thread', '0,2': 'skull' } },
  doom: { name: 'Maldição 92 + livro = derrota', curse: 92, cells: { '2,2': 'candle', '2,3': 'book', '2,1': 'skull' } },
  lantern: { name: 'Lanterna nas diagonais + pá', curse: 0, cells: { '2,2': 'lantern', '1,1': 'skull', '1,3': 'skull', '3,1': 'shovel', '0,1': 'skull', '4,1': 'chalice', '3,3': 'clock', '3,4': 'skull' } },
  abyss: { name: 'Abismo: cálice, pacto e água benta', curse: 60, cells: { '2,2': 'candle', '1,2': 'holywater', '2,1': 'chalice', '2,3': 'pact', '3,2': 'rosary' } },
  devour: { name: 'Devoração: boca, urna e dente', curse: 0, destroyed: 3, cells: { '2,2': 'candle', '2,1': 'maw', '2,0': 'book', '1,2': 'urn', '3,2': 'tooth', '2,3': 'prism', '1,3': 'skull', '3,3': 'coin' } },
  calendar: { name: 'Calendário na noite 7', curse: 0, night: 7, cells: { '0,0': 'calendar', '0,1': 'calendar', '0,2': 'coin', '1,0': 'salt' } },
};

function randomSeedText(): string {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return 'noite-' + (a[0] ?? 0).toString(36);
}

function todaySeed(): string {
  const d = new Date();
  return dailySeed(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string | number): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
}

function button(cls: string, text: string, onClick: () => void, disabled = false): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  b.disabled = disabled;
  b.addEventListener('click', onClick);
  return b;
}

export function mountApp(root: HTMLElement): void {
  const store = browserStore();
  let profile: Profile = store ? loadProfile(store) : loadProfile({ getItem: () => null, setItem() {}, removeItem() {} });
  setLang(profile.settings.lang);
  const audio = new AudioEngine(profile.settings);
  let view: View = 'menu';
  let modal: Modal = null;
  let tutStep = 0;
  let run: RunState | null = null;
  let lab: LabState = emptyLab();
  let sel: Sel = null;
  let focusIdx: number | null = null;
  let playing = false;
  let hurry = false;
  let labPick: RelicId = 'candle';
  let playback: Playback | null = null;
  let notice: string | null = null;
  let record = false;
  /** O que a última partida terminada rendeu na metaprogressão (cena de fim). */
  let payout: RunPayout = NO_PAYOUT;
  /** Nível de juros escolhido na página de contrato. */
  let menuInterest = 0;
  let menuContract: ContractId = profile.runs === 0 ? 'short' : 'full';
  let menuPage: 'title' | 'contract' = 'title';
  let menuIntroDone = false;
  /** Cena revelada (recompensa, presságio, fim) só depois que a animação da noite termina. */
  let sceneReady = true;

  if (store) {
    const loaded = loadRun(store);
    if (loaded.status === 'ok') run = loaded.state;
    else if (loaded.status === 'incompatible') notice = t('save.incompatible');
    else if (loaded.status === 'corrupt') notice = t('save.corrupt');
  }
  const persist = () => {
    if (!store) return;
    if (run) saveRun(store, run);
    else clearRun(store);
    saveProfile(store, profile);
  };
  const setSettings = (s: Partial<Settings>) => {
    profile = { ...profile, settings: { ...profile.settings, ...s } };
    setLang(profile.settings.lang);
    audio.apply(profile.settings);
    persist();
  };
  const sfx = (s: Sfx, pitch = 1) => audio.play(s, pitch);
  loadPreset('combo60');

  function emptyLab(): LabState {
    return { grid: createGrid(SIZE), instances: {}, nextId: 1, curse: 0, destroyedThisRun: 0, night: 1, result: null };
  }
  function loadPreset(key: string): void {
    const p = PRESETS[key];
    if (!p) return;
    lab = emptyLab();
    lab.curse = p.curse;
    lab.night = p.night ?? 1;
    lab.destroyedThisRun = p.destroyed ?? 0;
    const cells = lab.grid.cells.slice();
    for (const [k, relic] of Object.entries(p.cells)) {
      const [row, col] = k.split(',').map(Number) as [number, number];
      const id = lab.nextId++;
      lab.instances[id] = { relic };
      cells[idx({ row, col })] = id;
    }
    lab.grid = { ...lab.grid, cells };
  }

  // =====================================================================
  // Esqueleto
  // =====================================================================
  root.innerHTML = '';

  // --- Menu (tela de título) ---
  const menuScreen = el('div', 'menu-screen');
  const menuBox = el('div', 'menu');
  menuScreen.append(menuBox);

  // --- Mesa ---
  const stage = el('div', 'stage');
  stage.id = 'stage';
  const wall = el('div', 'wall');
  const nightCard = el('div', 'nightcard');
  const nightTitle = el('div', 'night-title');
  const calendar = el('div', 'calendar');
  nightCard.append(nightTitle, calendar);
  const windowBox = el('div', 'guiche');
  windowBox.id = 'guiche';
  const menuBtn = el('button', 'tool round ico-only ico-settings');
  menuBtn.type = 'button';
  wall.append(nightCard, windowBox, menuBtn);

  const counter = el('div', 'counter');
  // coluna esquerda: moedas, recibo da dívida, maldição, ficha da relíquia
  const left = el('div', 'left');
  const purse = el('div', 'purse');
  const pile = el('div', 'pile');
  const purseNum = el('div', 'purse-num');
  const purseLabel = el('div', 'purse-label');
  const purseExtra = el('div', 'purse-extra');
  purse.append(pile, purseNum, purseLabel, purseExtra);
  const receipt = el('div', 'receipt');
  const receiptLabel = el('div', 'r-label');
  const receiptNum = el('div', 'r-num');
  const receiptExtra = el('div', 'r-extra');
  const receiptStamp = el('div', 'r-stamp');
  receipt.append(receiptLabel, receiptNum, receiptExtra, receiptStamp);
  const curseBox = el('div', 'cursebox');
  const curseLabel = el('div', 'c-label');
  const curseNum = el('span', 'c-num');
  const bar = el('div', 'curse-bar');
  const fill = el('i');
  // Onde a maldição vai parar se o sino tocar agora (prévia, Alpha 0.3).
  const fillNext = el('i', 'next');
  bar.append(fill, fillNext);
  const curseBandEl = el('div', 'c-band');
  curseBox.append(curseLabel, bar, curseBandEl);
  // pedido do morto da noite (D041); o guichê pode reposicionar esta ficha
  const order = el('div', 'order');
  order.id = 'pedido';
  const orderTitle = el('div', 'o-title');
  const orderText = el('div', 'o-text');
  const orderReward = el('div', 'o-reward');
  // ícone do tipo de pedido (máscara icon_order_<tipo>, cor pelo CSS)
  const orderIcon = el('span', 'o-icon');
  orderIcon.setAttribute('aria-hidden', 'true');
  order.append(orderIcon, orderTitle, orderText, orderReward);
  const tip = el('div', 'tip');
  // Prévia do sino (Alpha 0.3): números do motor (productionPreview), a UI só apresenta.
  const forecast = el('div', 'forecast');
  forecast.setAttribute('role', 'status');
  left.append(purse, receipt, forecast, order, curseBox, tip);
  // No computador a prévia fica acima da bancada (onde a noite mostra o ganho); no celular, na faixa de cima.
  const narrow = matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5)');
  const headline = el('div', 'headline');

  // centro: bancada
  const center = el('div', 'center');
  const gainCounter = el('div', 'gain-counter');
  const benchWrap = el('div', 'benchwrap');
  const bench = el('div', 'bench');
  bench.setAttribute('role', 'grid');
  benchWrap.append(bench);
  const tools = el('div', 'tools');
  const undoBtn = el('button', 'tool ico ico-undo');
  undoBtn.type = 'button';
  const bookBtn = el('button', 'tool ico ico-help');
  bookBtn.type = 'button';
  tools.append(undoBtn, bookBtn);
  headline.append(gainCounter);
  center.append(headline, benchWrap, tools);
  function placeForecast(): void {
    if (narrow.matches) {
      if (forecast.parentElement !== left) left.insertBefore(forecast, order);
    } else if (forecast.parentElement !== headline) headline.append(forecast);
  }
  placeForecast();
  narrow.addEventListener('change', placeForecast);

  // direita: penhores e sino
  const right = el('div', 'right');
  const shop = el('div', 'shop');
  const bellBtn = el('button', 'bellobj');
  bellBtn.type = 'button';
  const bellImg = el('span', 'bell-img');
  const bellLabel = el('span', 'bell-label');
  bellBtn.append(bellImg, bellLabel);
  right.append(shop, bellBtn);

  counter.append(left, center, right);
  const scene = el('div', 'scene');
  const toast = el('div', 'toast');
  toast.setAttribute('aria-live', 'polite');
  const fxLayer = el('div', 'fx');
  const dim = el('div', 'dim');
  stage.append(wall, counter, dim, scene, fxLayer, toast);

  const overlay = el('div', 'overlay');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  root.append(menuScreen, stage, overlay);

  // Morto no guichê e primeira noite guiada (src/ui/guiche.ts, src/ui/tutorial.ts): só ouvem os ganchos gc:*.
  const guiche = mountGuiche(windowBox, stage);
  const tutorial = mountTutorial(stage, guiche, {
    done: () => {
      profile = { ...profile, tutorialDone: true };
      persist();
    },
  });

  // =====================================================================
  // Estado auxiliar
  // =====================================================================
  const inRun = () => view === 'run' && run !== null;
  const curGrid = () => (playback && playing ? playback.grid : inRun() ? run!.grid : lab.grid);
  const curInstances = () => (playback && playing ? playback.instances : inRun() ? run!.instances : lab.instances);
  const curCurse = () => (inRun() ? run!.curse : lab.curse);
  const relicAt = (i: number): RelicId | null => {
    const id = curGrid().cells[i];
    return id == null ? null : (curInstances()[id]?.relic ?? null);
  };
  const isBlocked = (i: number) => inRun() && run!.blockedCell !== null && idx(run!.blockedCell) === i;
  /** Casa trancada da bancada que cresce (só na partida; o laboratório usa a bancada inteira). */
  const isLocked = (i: number) => inRun() && run!.openCells[i] !== true;
  /** Casa trancada que o jogador tocou uma vez: o segundo toque compra. */
  let pendingOpen: number | null = null;
  const organizing = () => !playing && (view === 'lab' || (inRun() && run!.phase === 'organize'));
  const labPreview = () =>
    resolveNight({ grid: lab.grid, instances: lab.instances, curse: lab.curse, destroyedThisRun: lab.destroyedThisRun, night: lab.night });
  const reduceMotion = () => profile.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;

  function track(): void {
    if (!run) return;
    profile = observeRun(profile, run);
    const f = finishRun(profile, run);
    if (f.profile !== profile) {
      profile = f.profile;
      record = f.record;
      payout = f.payout;
    }
  }

  let toastTimer = 0;
  function say(text: string): void {
    toast.textContent = text;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2600);
  }

  function act(a: Action): boolean {
    if (!run) return false;
    const r = applyAction(run, a);
    if (!r.ok) {
      const key = `err.${r.error}` as StringKey;
      let msg: string;
      try {
        msg = t(key);
      } catch {
        msg = t('err.generic');
      }
      say(msg && msg !== key ? msg : t('err.generic'));
      shake(stage, reduceMotion(), 4, 260);
      return false;
    }
    run = r.value;
    notice = null;
    track();
    persist();
    return true;
  }

  function nameOf(id: InstanceId, inst: Readonly<Record<InstanceId, RelicInstance>>): string {
    const r = inst[id];
    return r ? `${relicText(r.relic).name} #${id}` : `#${id}`;
  }

  function logLine(e: GameEvent, inst: Readonly<Record<InstanceId, RelicInstance>>): [string, string] {
    const n = (id: InstanceId) => nameOf(id, inst);
    switch (e.type) {
      case 'START_NIGHT':
        return ['m', t('log.start', { n: e.night })];
      case 'ACTIVATE':
        return ['', e.byId !== null ? t('log.activateBy', { a: n(e.sourceId), b: n(e.byId) }) : t('log.activate', { a: n(e.sourceId) })];
      case 'GAIN_CURRENCY': {
        const parts = [`${e.base}`];
        if (e.abyssBonus) parts.push(t('log.abyss', { n: e.abyssBonus }));
        if (e.doubledBy !== null) parts.push(t('log.doubled', { id: e.doubledBy }));
        return ['g', t('log.gain', { n: e.amount, parts: parts.join(' ') })];
      }
      case 'COPY_EFFECT':
        return ['g', t('log.copy', { n: e.amount, a: n(e.targetId) })];
      case 'REPEAT_GAIN':
        return ['g', t('log.repeat', { n: e.amount })];
      case 'CHANGE_CURSE':
        return ['c', t('log.curse', { d: `${e.delta >= 0 ? '+' : ''}${e.delta}`, c: e.curse })];
      case 'ARM_MULTIPLIER':
        return ['c', t('log.arm')];
      case 'ARM_WARD':
        return ['g', t('log.ward')];
      case 'CURSE_BLOCKED':
        return ['g', t('log.blocked', { b: n(e.byId), n: e.delta })];
      case 'REACTIVATE':
        return ['', t('log.reactivate', { a: n(e.sourceId), b: n(e.targetId) })];
      case 'DESTROY':
        return ['x', t('log.destroy', { a: n(e.targetId) })];
      case 'NO_EFFECT':
        return ['m', t('log.noEffect', { r: noEffectText(e.reason) })];
      case 'END_NIGHT':
        return e.outcome === 'curse_defeat'
          ? ['x', t('log.endDoom')]
          : e.outcome === 'truncated'
            ? ['x', t('log.endTrunc')]
            : e.outcome === 'balance_overflow'
              ? ['x', t('log.endOverflow')]
              : ['m', t('log.end')];
    }
  }

  /** Alcance vindo do motor (src/core/preview.ts), em índices de casa. */
  function reachOf(i: number, relicOverride?: RelicId): { cells: number[]; kind: ReachKind | null; first: boolean } {
    const relic = relicOverride ?? relicAt(i);
    if (!relic) return { cells: [], kind: null, first: false };
    const r = coreReach(curGrid(), curInstances(), rc(i), relic);
    return { cells: r.cells.map(idx), kind: r.kind, first: r.pick === 'first' };
  }

  const REACH_CLASSES = ['target', 't-wake', 't-copy', 't-destroy', 't-reactivate', 't-hit', 't-first'];
  /**
   * Pinta o alcance da relíquia da casa `i` (ou de `relic` se ela estivesse em `i`). Seleção, hover,
   * foco do teclado e arrasto usam esta mesma função. Com a prévia ligada, a casa que o motor
   * realmente vai atingir ganha `t-hit`.
   */
  function paintReach(i: number | null, relic?: RelicId): void {
    for (const c of Array.from(bench.children)) {
      c.classList.remove(...REACH_CLASSES);
      c.removeAttribute('data-reach');
    }
    if (i == null) return;
    const r = reachOf(i, relic);
    if (!r.kind) return;
    const id = relic ? null : curGrid().cells[i];
    const hits = new Set<number>();
    if (id != null && pv && !relic) {
      for (const tg of pv.relics[id]?.targets ?? []) {
        const at = curGrid().cells.indexOf(tg.id);
        if (at >= 0) hits.add(at);
      }
    }
    for (const j of r.cells) {
      const c = bench.children[j] as HTMLElement | undefined;
      if (!c) continue;
      c.classList.add('target', `t-${r.kind}`);
      if (r.first) c.classList.add('t-first');
      if (hits.has(j)) c.classList.add('t-hit');
      c.dataset['reach'] = t(`reach.${r.kind}` as StringKey);
    }
  }

  /** Prévia do sino da noite atual (null fora da organização, durante a animação ou se desligada). */
  let pv: ProductionPreview | null = null;
  function computePreview(): void {
    pv = inRun() && run!.phase === 'organize' && !playing && profile.settings.preview ? productionPreview(run!) : null;
  }

  const selCell = (): number | null => (sel?.kind === 'cell' ? sel.i : null);
  const selOffer = (): number | null => (sel?.kind === 'offer' ? sel.k : null);
  const selRelic = (): RelicId | null => {
    const i = selCell();
    if (i != null) return relicAt(i);
    const k = selOffer();
    if (k != null && inRun()) return run!.market[k]?.relic ?? null;
    return null;
  };

  // =====================================================================
  // Render
  // =====================================================================
  function render(): void {
    document.documentElement.lang = profile.settings.lang === 'en' ? 'en' : 'pt-BR';
    document.body.classList.toggle('reduce-motion', reduceMotion());
    document.documentElement.classList.toggle('view-menu', view === 'menu');
    document.documentElement.classList.toggle('view-table', view !== 'menu');
    menuScreen.hidden = view !== 'menu';
    stage.hidden = view === 'menu';
    stage.classList.toggle('is-lab', view === 'lab');
    if (view === 'menu') renderMenu();
    else {
      computePreview();
      renderWall();
      renderHud();
      renderForecast();
      renderBench();
      renderShop();
      renderTip();
      renderTools();
      renderScene();
      emit('gc:render', {});
    }
    renderModal();
  }

  // Celular: o balão do morto começa logo abaixo da etiqueta da noite (altura medida, muda com 5 ou 8 noites).
  new ResizeObserver(() => stage.style.setProperty('--nc-h', `${Math.round(nightCard.offsetHeight)}px`)).observe(nightCard);

  function renderWall(): void {
    calendar.textContent = '';
    menuBtn.setAttribute('aria-label', t('tool.menu'));
    if (inRun()) {
      const r = run!;
      const cfg = configOf(r);
      nightTitle.textContent = t('hud.night', { n: r.night, t: cfg.tributes.length }) + (r.mods.interest > 0 ? ` · ${t('interest.tag', { n: r.mods.interest })}` : '');
      calendar.setAttribute('aria-label', t('hud.calendar'));
      cfg.tributes.forEach((v, k) => {
        const n = k + 1;
        const chip = el('span', `day${n < r.night ? ' past' : n === r.night ? ' now' : ''}${n === cfg.tributes.length ? ' last' : ''}`, v);
        calendar.append(chip);
      });
    } else {
      nightTitle.textContent = t('lab.title');
    }
  }

  function setPurse(n: number): void {
    purseNum.textContent = String(n);
    // Pilha de moedas em 4 alturas (ui_coin_pile_1..4); vazia sem óbolos.
    pile.dataset['level'] = String(n <= 0 ? 0 : n < 10 ? 1 : n < 30 ? 2 : n < 70 ? 3 : 4);
  }

  function setCurse(curse: number, next: number | null = null): void {
    curseNum.textContent = String(curse);
    fill.style.width = `${(curseMeterFill(curse) * 0.77).toFixed(2)}%`;
    const showNext = next !== null && next !== curse;
    fillNext.hidden = !showNext;
    if (showNext) {
      const a = curseMeterFill(Math.min(curse, next)) * 0.77;
      const b = curseMeterFill(Math.max(curse, next)) * 0.77;
      fillNext.style.left = `${(17 + a).toFixed(2)}%`;
      fillNext.style.width = `${(b - a).toFixed(2)}%`;
      fillNext.classList.toggle('down', next < curse);
    }
    const band = curseBand(curse).id;
    const penalties = inRun() && configOf(run!).cursePenalties;
    curseBandEl.textContent =
      penalties && band === 'torment' ? t('band.tormentPenalty') : penalties && band === 'abyss' ? t('band.abyssPenalty') : t(`band.${band}`);
    stage.dataset['band'] = band;
  }

  function renderHud(): void {
    purseLabel.textContent = t('hud.purse');
    curseLabel.textContent = t('hud.curse') + ' ';
    curseLabel.append(curseNum);
    receiptStamp.className = 'r-stamp';
    receiptStamp.textContent = '';
    purseExtra.textContent = '';
    receiptExtra.textContent = '';
    if (inRun()) {
      const r = run!;
      setPurse(r.balance);
      if (r.freeRerolls > 0) purseExtra.textContent = t('ledger.freeReroll');
      receipt.hidden = false;
      receiptLabel.textContent = t('hud.debt');
      receiptNum.textContent = String(r.phase === 'organize' ? tributeFor(r) : (r.lastNight?.tribute ?? tributeFor(r)));
      if (r.tributeDiscount > 0) receiptExtra.textContent = t('ledger.discount', { n: r.tributeDiscount });
      renderOrder(r.phase === 'organize' ? r.request : (r.lastNight?.request ?? null), r);
      const n = r.lastNight;
      if (sceneReady && n && r.phase !== 'organize') {
        if (n.paid) {
          receiptStamp.className = 'r-stamp paid';
          receiptStamp.textContent = t('scene.paid');
        } else if (r.lossReason === 'tribute') {
          receiptStamp.className = 'r-stamp unpaid';
          // Déficit real do acerto de contas; saves antigos (sem settlement) caem na conta de antes.
          receiptStamp.textContent = t('scene.unpaid', { n: n.settlement?.deficit ?? Math.max(0, n.tribute + n.fine - r.balance) });
        }
      }
    } else {
      setPurse(lab.result ? lab.result.gain : 0);
      purseLabel.textContent = t('ledger.labGain');
      receipt.hidden = true;
      order.hidden = true;
      if (announcedOrder !== null) {
        announcedOrder = null;
        emit('gc:request', { text: null, kind: null });
      }
    }
    setCurse(curCurse(), pv ? pv.curseAfter : null);
    gainCounter.textContent = '';
    gainCounter.classList.remove('on');
  }

  /** Prévia do sino: saldo, produção, gorjeta, multa, dívida, sobra ou déficit, maldição antes/depois. */
  function renderForecast(): void {
    forecast.textContent = '';
    forecast.className = 'forecast';
    forecast.hidden = pv === null;
    stage.classList.toggle('has-forecast', pv !== null);
    if (!pv) return;
    const p = pv;
    forecast.classList.add(`fc-${p.blocked ? 'blocked' : p.result}`);
    forecast.append(el('div', 'fc-title', t('fc.title')));
    const rows = el('div', 'fc-rows');
    const row = (label: string, value: string, cls = '') => {
      const r = el('div', `fc-row ${cls}`);
      r.append(el('span', 'fc-l', label), el('span', 'fc-v', value));
      rows.append(r);
    };
    row(t('fc.balance'), String(p.balanceBefore), 'fc-bal');
    row(t('fc.production'), `+${p.production}`, 'fc-gain');
    if (p.request?.tip) row(t('fc.tip'), `+${p.tip}`, 'fc-gain');
    if (p.fine) row(t('fc.fine'), `−${p.fine}`, 'fc-cost');
    row(t('fc.tribute'), `−${p.tribute}`, 'fc-cost');
    forecast.append(rows);
    let verdict: string;
    let icon: string;
    if (p.blocked) {
      verdict = t('fc.blocked');
      icon = '⚠';
    } else if (p.result === 'curse') {
      verdict = t('fc.curseLoss');
      icon = '☠';
    } else if (p.result === 'tribute') {
      verdict = t('fc.short', { n: p.deficit });
      icon = '✕';
    } else {
      verdict = p.finalNight ? t('fc.leftWin', { n: p.balanceAfter }) : t('fc.left', { n: p.balanceAfter });
      icon = '✓';
    }
    const v = el('div', 'fc-verdict');
    const ic = el('span', 'fc-icon', icon);
    ic.setAttribute('aria-hidden', 'true');
    v.append(ic, el('span', '', verdict));
    forecast.append(v);
    if (p.curseAfter !== p.curseBefore) forecast.append(el('div', `fc-curse${p.curseAfter > p.curseBefore ? ' up' : ' down'}`, t('fc.curse', { a: p.curseBefore, b: p.curseAfter })));
  }

  function orderText_(q: NightRequest): string {
    const relic = q.relic ? relicText(q.relic).name : '';
    return t(`order.${q.kind}` as StringKey, { relic, n: q.target });
  }

  /** Último pedido anunciado ao guichê (o morto mostra no bilhete dele; texto null esconde). */
  let announcedOrder: string | null = null;

  function renderOrder(q: NightRequest | null, r: RunState): void {
    const say = q && r.phase === 'organize' ? orderText_(q) : null;
    if (say !== announcedOrder) {
      announcedOrder = say;
      emit('gc:request', { text: say, kind: q?.kind ?? null });
    }
    order.hidden = q === null;
    order.className = 'order';
    if (!q) return;
    order.dataset['kind'] = q.kind;
    orderTitle.textContent = t('order.title');
    orderText.textContent = orderText_(q);
    const tipN = tipFor(r.phase === 'organize' ? tributeFor(r) : (r.lastNight?.tribute ?? tributeFor(r)));
    const reward =
      q.kind === 'favorite'
        ? t('order.rewardUpTo', { n: tipN * REQUEST.favoriteCapMultiplier })
        : t('order.reward', { n: q.kind === 'offering' ? tipN * REQUEST.offeringTipMultiplier : tipN });
    orderReward.textContent = q.kind === 'aversion' ? `${reward} · ${t('order.risk', { n: REQUEST.aversionCurse })}` : reward;
    const o = r.lastNight?.requestOutcome;
    if (sceneReady && r.phase !== 'organize' && o) order.classList.add(o.fulfilled ? 'done' : o.curse > 0 ? 'offended' : 'failed');
  }

  function renderTools(): void {
    bellLabel.textContent = t('bell.ring');
    const locked = !organizing();
    bellBtn.disabled = locked;
    bellBtn.classList.toggle('ready', !locked);
    undoBtn.textContent = t('tool.undo');
    undoBtn.hidden = !inRun();
    undoBtn.disabled = locked || !run || run.undoStack.length === 0;
    bookBtn.textContent = t('tool.book');
    bookBtn.disabled = playing || !(inRun() ? run!.lastNight : lab.result);
  }

  function renderBench(): void {
    bench.textContent = '';
    bench.setAttribute('aria-label', t('bench.label'));
    const grid = curGrid();
    const inst = curInstances();
    const si = selCell();
    const offerSel = selOffer() != null;
    grid.cells.forEach((id, i) => {
      const c = rc(i);
      const b = el('button', 'cell');
      b.type = 'button';
      b.setAttribute('role', 'gridcell');
      b.dataset['i'] = String(i);
      const where = t('bench.cell', { r: c.row + 1, c: c.col + 1 });
      const relic = id != null ? inst[id]?.relic : undefined;
      if (id != null && relic) {
        const tx = relicText(relic);
        b.classList.add('filled', `tag-${RELICS[relic].tags[0] ?? 'none'}`);
        const obj = el('span', 'obj');
        obj.append(relicGlyph(relic, tx.glyph));
        b.append(obj);
        if (RELICS[relic].trigger === 'start') b.append(el('span', 'trig', '✦'));
        // Prévia: ordem de ação e quem fica parada nesta noite (forma + texto, não só cor).
        const tr = pv?.relics[id];
        let extra = '';
        if (tr?.order != null) {
          b.append(el('span', 'ord', tr.order));
          extra = `, ${t('bench.order', { n: tr.order })}`;
        } else if (tr?.idle) {
          b.classList.add('idle');
          b.append(el('span', 'idle-mark', 'z'));
          extra = `, ${t('bench.idle')}`;
        }
        if (tr?.destroyed) {
          b.classList.add('doomed');
          extra += `, ${t('bench.doomed')}`;
        }
        b.setAttribute('aria-label', `${where}: ${tx.name}${RELICS[relic].trigger === 'start' ? ` (${t('bench.start')})` : ''}${extra}`);
        const show = () => {
          if (!drag) paintReach(i);
        };
        const back = () => {
          if (!drag) paintReach(selCell());
        };
        b.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'mouse') show();
        });
        b.addEventListener('pointerleave', (e) => {
          if (e.pointerType === 'mouse') back();
        });
        b.addEventListener('focus', show);
        b.addEventListener('blur', back);
        b.title = tx.name;
        attachDrag(b, { kind: 'cell', i });
      } else if (isLocked(i)) {
        b.classList.add('locked');
        const r = run!;
        if (r.phase === 'organize' && canOpen(r.openCells, r.grid, c)) {
          const price = nextCellCost(r);
          b.classList.add('buyable');
          if (pendingOpen === i) b.classList.add('confirm');
          if (r.balance < price) b.classList.add('poor');
          b.append(el('span', 'price', price));
          b.setAttribute('aria-label', `${where}: ${t('bench.locked')}, ${t('bench.buyCell', { n: price })}`);
        } else b.setAttribute('aria-label', `${where}: ${t('bench.locked')}`);
      } else if (isBlocked(i)) {
        b.classList.add('blocked');
        b.append(el('span', 'glyph', '✕'));
        b.setAttribute('aria-label', `${where}: ${t('bench.blocked')}`);
      } else {
        b.setAttribute('aria-label', `${where}: ${t('bench.empty')}`);
        if (offerSel && organizing()) {
          b.classList.add('drop-ok');
          // Com uma oferta escolhida, passar o mouse/foco numa casa vazia mostra o alcance que ela teria ali.
          const k = selOffer();
          const offerRelic = k != null && inRun() ? run!.market[k]?.relic : undefined;
          if (offerRelic) {
            const show = () => {
              if (!drag) paintReach(i, offerRelic);
            };
            b.addEventListener('pointerenter', (e) => {
              if (e.pointerType === 'mouse') show();
            });
            b.addEventListener('focus', show);
            b.addEventListener('pointerleave', () => {
              if (!drag) paintReach(null);
            });
          }
        }
      }
      if (si === i) b.classList.add('sel');
      b.addEventListener('click', () => onCell(i));
      bench.append(b);
    });
    paintReach(si);
    if (focusIdx != null) {
      (bench.children[focusIdx] as HTMLElement | undefined)?.focus();
      focusIdx = null;
    }
  }

  function renderShop(): void {
    shop.textContent = '';
    if (view === 'lab') return renderLabShop();
    const r = run!;
    shop.append(el('h2', 'shop-title', t('shop.title')));
    const cfgA = configOf(r);
    if (cfgA.finalAudit && r.night === cfgA.tributes.length && r.phase === 'organize') shop.append(el('div', 'art-slot screen_audit'));
    const row = el('div', 'wares');
    const noRoom = !r.grid.cells.some((c, i) => c == null && !isBlocked(i));
    r.market.forEach((o, k) => {
      const price = RELICS[o.relic].price;
      const ware = el('button', `ware rar-${RELICS[o.relic].rarity}`);
      ware.type = 'button';
      const tx = relicText(o.relic);
      const objBox = el('span', 'obj');
      objBox.append(relicGlyph(o.relic, tx.glyph));
      const tag = el('span', 'tag', price);
      ware.append(objBox, tag, el('span', 'wname', tx.name));
      ware.setAttribute('aria-label', `${tx.name}, ${t('market.price', { n: price })}. ${relicShort(o.relic)}`);
      if (o.sold) {
        ware.classList.add('sold');
        ware.disabled = true;
        tag.textContent = t('market.sold');
      } else {
        if (r.balance < price) ware.classList.add('poor');
        if (selOffer() === k) ware.classList.add('sel');
        if (r.phase !== 'organize' || playing) ware.disabled = true;
        else {
          attachDrag(ware, { kind: 'offer', k });
          ware.addEventListener('click', () => {
            if (consumeDragClick()) return;
            sel = selOffer() === k ? null : { kind: 'offer', k };
            sfx('click');
            render();
          });
        }
      }
      if (noRoom && !o.sold) ware.classList.add('noroom');
      row.append(ware);
    });
    shop.append(row);
    const free = r.freeRerolls > 0;
    const reroll = button('reroll ico ico-reroll', '', () => {
      if (act({ type: 'reroll' })) {
        sel = null;
        sfx('buy');
        render();
        if (!reduceMotion()) for (const w of Array.from(shop.querySelectorAll('.ware'))) void rise(w as HTMLElement, false);
      }
    }, (!free && r.balance < r.rerollCost) || r.phase !== 'organize' || playing);
    // Rótulo em duas partes: no celular só o ícone e o preço aparecem.
    reroll.append(el('span', 'lbl', `${t('shop.rerollLabel')} · `), free ? t('shop.rerollFreeShort') : String(r.rerollCost));
    reroll.setAttribute('aria-label', free ? t('shop.rerollFree') : t('shop.reroll', { n: r.rerollCost }));
    shop.append(reroll);
    const ci = selCell();
    const drop = el('div', 'sell-drop', ci != null && relicAt(ci) ? t('shop.sellDrop', { n: sellPrice(relicAt(ci)!) }) : '');
    shop.append(drop);
  }

  function renderLabShop(): void {
    shop.append(el('h2', 'shop-title', t('lab.title')), el('p', 'hint', t('lab.hint')));
    const pal = el('div', 'palette');
    for (const rid of RELIC_IDS) {
      const b = el('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(labPick === rid));
      b.title = relicText(rid).name;
      b.append(relicGlyph(rid, relicText(rid).glyph));
      b.addEventListener('click', () => {
        labPick = rid;
        sel = null;
        render();
      });
      pal.append(b);
    }
    shop.append(pal);
    const row = el('div', 'row');
    const num = (id: string, label: string, value: number, min: number, max: number, set: (n: number) => void) => {
      const l = el('label', '', label);
      l.htmlFor = id;
      const i = el('input');
      i.type = 'number';
      i.id = id;
      i.min = String(min);
      i.max = String(max);
      i.value = String(value);
      i.addEventListener('change', () => {
        set(Math.max(min, Math.min(max, Math.floor(Number(i.value) || 0))));
        lab.result = null;
        render();
      });
      row.append(l, i);
    };
    num('labcurse', t('lab.curse'), lab.curse, 0, 99, (n) => (lab.curse = n));
    num('labdes', t('lab.destroyed'), lab.destroyedThisRun, 0, 50, (n) => (lab.destroyedThisRun = n));
    num('labnight', t('lab.night'), lab.night, 1, 8, (n) => (lab.night = n));
    shop.append(row);
    const pr = el('div', 'row');
    const ps = el('select', 'btn');
    const o0 = el('option', '', t('lab.preset'));
    o0.value = '';
    ps.append(o0);
    for (const [k, p] of Object.entries(PRESETS)) {
      const o = el('option', '', p.name);
      o.value = k;
      ps.append(o);
    }
    ps.addEventListener('change', () => {
      if (ps.value) {
        loadPreset(ps.value);
        sel = null;
        playback = null;
        render();
      }
    });
    pr.append(
      ps,
      button('btn', t('lab.clear'), () => {
        lab = emptyLab();
        sel = null;
        playback = null;
        render();
      }),
      button('btn', t('toMenu'), () => switchView('menu')),
    );
    shop.append(pr);
    if (lab.result) {
      const res = lab.result;
      shop.append(el('p', 'hint', res.outcome === 'curse_defeat' ? t('lab.lose') : t('lab.win', { n: res.gain })));
    }
  }

  /** Uma linha sobre o que a relíquia faz nesta noite, a partir do rastro da prévia. */
  function traceText(tr: ProductionPreview['relics'][number]): string {
    const parts: string[] = [];
    if (tr.order == null) {
      parts.push(tr.idleReason === 'not_woken' ? t('trace.idle') : t('trace.idleStart'));
    } else {
      parts.push(t('trace.order', { n: tr.order }));
      if (tr.wokenBy != null) {
        const by = run?.instances[tr.wokenBy];
        if (by) parts.push(t('trace.wokenBy', { a: relicText(by.relic).name }));
      }
      if (tr.gain) parts.push(t('trace.gain', { n: tr.gain }));
      if (tr.curse) parts.push(t('trace.curse', { d: `${tr.curse > 0 ? '+' : ''}${tr.curse}` }));
      if (tr.noEffect) parts.push(t('trace.noEffect', { r: noEffectText(tr.noEffect) }));
    }
    if (tr.destroyed) parts.push(t('trace.destroyed'));
    return `${t('trace.head')}: ${parts.join(' · ')}`;
  }

  function renderTip(): void {
    tip.textContent = '';
    tip.classList.remove('on');
    const rel = selRelic();
    if (!rel) {
      if (organizing() && inRun()) tip.append(el('p', 'tip-empty', t('tip.empty')));
      return;
    }
    tip.classList.add('on');
    const d = RELICS[rel];
    const tx = relicText(rel);
    const head = el('div', 'tip-head');
    head.append(relicGlyph(rel, tx.glyph));
    const names = el('div');
    names.append(el('div', 'tip-name', tx.name), el('div', `tip-rar rar ${d.rarity}`, `${rarityText(d.rarity)} · ${t(d.trigger === 'start' ? 'tip.start' : 'tip.wake')}`));
    head.append(names);
    const close = button('tip-close', '✕', () => {
      sel = null;
      render();
    });
    close.setAttribute('aria-label', t('diary.close'));
    tip.append(close, head, el('p', 'tip-short', relicShort(rel)));
    const more = el('details', 'tip-more');
    more.append(el('summary', '', t('tip.more')), el('p', '', tx.desc), el('p', 'tags', d.tags.map((g) => t(`tag.${g}`)).join(' · ')));
    tip.append(more);
    if (!inRun() || !organizing()) return;
    const r = run!;
    const k = selOffer();
    const ci = selCell();
    if (k != null) {
      const price = d.price;
      const noRoom = !r.grid.cells.some((c, i) => c == null && !isBlocked(i));
      tip.append(el('p', 'hint', t('tip.shopHint')));
      const label = r.balance < price ? t('tip.short', { n: price - r.balance }) : noRoom ? t('tip.full') : t('tip.buy', { n: price });
      tip.append(
        button('btn tip-act', label, () => buyOffer(k), r.balance < price || noRoom),
      );
    } else if (ci != null) {
      const id = r.grid.cells[ci];
      const tr = id != null ? pv?.relics[id] : undefined;
      if (tr) tip.append(el('p', 'tip-trace', traceText(tr)));
      tip.append(el('p', 'hint', t('tip.benchHint')));
      tip.append(
        button('btn tip-act ico ico-sell', t('tip.sell', { n: sellPrice(rel) }), () => {
          if (act({ type: 'sell', at: rc(ci) })) {
            sfx('sell');
            const from = centerIn(bench.children[ci] as HTMLElement, fxLayer);
            sel = null;
            render();
            void flyCoins(fxLayer, from, centerIn(pile, fxLayer), 3, reduceMotion(), () => sfx('gain', 1.2));
          } else render();
        }),
      );
    }
  }

  function renderScene(): void {
    scene.textContent = '';
    scene.className = 'scene';
    dim.classList.remove('on');
    if (!inRun() || !sceneReady) return;
    const r = run!;
    if (r.phase === 'organize') return;
    dim.classList.add('on');
    scene.classList.add('on');
    const card = el('div', 'scene-card');
    const n = r.lastNight;
    if (r.phase === 'reward') {
      card.classList.add('reward');
      if (n) card.append(el('div', 'seal'), el('h2', '', t('end.paidTitle', { t: n.tribute })), el('p', 'lead', t('end.paidBody', { g: n.gain, b: r.balance })));
      for (const x of endExtras()) card.append(el('p', 'hint warn', x));
      card.append(el('h3', '', t('reward.title')), el('p', 'hint', r.rewardOptions.length ? t('scene.rewardHint') : t('reward.full')));
      const gifts = el('div', 'gifts');
      r.rewardOptions.forEach((relic, k) => {
        const tx = relicText(relic);
        const g = el('button', `gift rar-${RELICS[relic].rarity}`);
        g.type = 'button';
        const objBox = el('span', 'obj');
        objBox.append(relicGlyph(relic, tx.glyph));
        g.append(objBox, el('span', 'g-name', tx.name), el('span', `g-rar rar ${RELICS[relic].rarity}`, rarityText(RELICS[relic].rarity)), el('span', 'g-short', relicShort(relic)));
        g.addEventListener('click', () => {
          if (act({ type: 'chooseReward', index: k })) sfx('place');
          afterBetweenNights();
        });
        gifts.append(g);
      });
      card.append(gifts);
      card.append(
        button('btn', t('reward.skip'), () => {
          act({ type: 'skipReward' });
          sfx('click');
          afterBetweenNights();
        }),
      );
    } else if (r.phase === 'omen' && r.omen) {
      card.classList.add('omen');
      const o = r.omen;
      const target = o === 'hungry_floor' ? hungryFloorTarget(r) : null;
      const tx = omenText(o);
      const body = tx.body
        .replace('{relic}', target !== null ? relicText(r.instances[target]!.relic).name : '–')
        .replace('{n}', String(target !== null ? RELICS[r.instances[target]!.relic].price * OMEN.hungryFloorMultiplier : 0));
      card.append(el('div', `omen-art omen_${o}`), el('div', 'kicker', t('omen.title')), el('h2', '', tx.title), el('p', 'lead', body));
      const can = omenAvailable(r, o);
      if (!can) card.append(el('p', 'hint', t('omen.unavailable')));
      const row = el('div', 'row center');
      row.append(
        button('bell', t('omen.accept'), () => {
          if (act({ type: 'omen', accept: true })) sfx('omen');
          afterBetweenNights();
        }, !can),
        button('btn', t('omen.refuse'), () => {
          act({ type: 'omen', accept: false });
          sfx('click');
          afterBetweenNights();
        }),
      );
      card.append(row);
    } else if (n) {
      card.classList.add('end');
      const won = r.phase === 'won';
      const art = won ? 'end_victory' : r.lossReason === 'curse' ? 'end_defeat_curse' : 'end_defeat_debt';
      card.classList.toggle('lose', !won);
      card.append(el('div', `screen-art ${art}`));
      if (won) {
        card.append(el('h2', '', t('end.winTitle')), el('p', 'lead', t('end.winBody', { n: configOf(r).tributes.length, b: r.balance, c: r.curse, seed: '' }).replace(/\s*Seed\s*\.?$/, '')));
        if (record) card.append(el('p', 'record', t('end.record')));
      } else if (r.lossReason === 'curse') {
        card.append(el('h2', '', t('end.curseTitle')), el('p', 'lead', t('end.curseBody', { n: n.night, seed: '' }).replace(/\s*Seed\s*\.?$/, '')));
      } else {
        card.append(
          el('h2', '', t('end.debtTitle')),
          el('p', 'lead', t('end.debtBody', { short: n.settlement?.deficit ?? n.tribute + n.fine - r.balance, t: n.tribute, n: n.night, seed: '' }).replace(/\s*Seed\s*\.?$/, '')),
        );
      }
      for (const x of endExtras()) card.append(el('p', 'hint warn', x));
      card.append(...payoutLines());
      const row = el('div', 'row center');
      row.append(
        button('bell', t('again'), () => startRun(r.contract, randomSeedText(), r.mods.interest)),
        button('btn', t('toMenu'), () => switchView('menu')),
      );
      card.append(row);
    }
    scene.append(card);
  }

  /** Lembranças ganhas e o que a partida liberou (metaprogressão). */
  function payoutLines(): HTMLElement[] {
    const out: HTMLElement[] = [];
    if (payout.mementos > 0) {
      const m = el('p', 'payout mementos');
      m.append(el('i', 'icon_memento'), el('span', '', t('end.mementos', { n: payout.mementos })));
      out.push(m);
    }
    if (payout.unlocked.length) out.push(el('p', 'payout unlocked', t('end.unlocked', { list: payout.unlocked.map((x) => relicText(x).name).join(', ') })));
    if (payout.interest !== null) out.push(el('p', 'payout interest', t('end.interest', { n: payout.interest })));
    return out;
  }

  function endExtras(): string[] {
    const n = run?.lastNight;
    if (!n) return [];
    const out: string[] = [];
    const o = n.requestOutcome;
    // Noite encerrada pela maldição 100: não houve acerto, então nada de gorjeta ou multa para relatar.
    const cursed = n.settlement?.result === 'curse' || n.outcome === 'curse_defeat';
    if (o && !cursed) out.push(o.fulfilled ? t('end.orderDone', { n: o.tip }) : o.curse > 0 ? t('end.orderOffended', { n: o.curse }) : t('end.orderFailed'));
    const fine = n.settlement ? n.settlement.fine : n.fine;
    if (fine > 0) out.push(t('end.fine', { n: fine }));
    if (n.penalty?.kind === 'block') out.push(t('end.blocked', { cell: cellName(n.penalty.cell) }));
    if (n.penalty?.kind === 'consume') out.push(t('end.consumed', { relic: relicText(n.penalty.relic).name }));
    return out;
  }

  /** Depois de recompensa ou presságio: talvez venha outro presságio, senão começa a próxima noite. */
  function afterBetweenNights(): void {
    playback = null;
    sel = null;
    if (run?.phase === 'omen') sfx('omen');
    render();
    const card = scene.querySelector('.scene-card') as HTMLElement | null;
    if (card) void rise(card, reduceMotion());
    else if (run?.phase === 'organize') void nightIntro();
  }

  /** Cartão curto de abertura da noite. */
  async function nightIntro(): Promise<void> {
    if (!run || reduceMotion() || profile.settings.speed === 0) return;
    const r = run;
    const card = el('div', 'night-intro');
    card.append(el('div', 'ni-title', t('hud.night', { n: r.night, t: configOf(r).tributes.length })), el('div', 'ni-debt', `${t('hud.debt')}: ${tributeFor(r)}`));
    stage.append(card);
    await rise(card, false);
    await wait(900);
    const a = card.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
    await a.finished.catch(() => undefined);
    card.remove();
  }

  // ---------- menu (tela de título) ----------
  // Duas páginas: a tela de título (lista de itens, como num jogo) e a escolha de contrato.
  function renderMenu(): void {
    menuBox.textContent = '';
    if (!menuScreen.querySelector('.title-bg')) menuScreen.prepend(titleBackdrop());
    menuBox.classList.toggle('intro', !menuIntroDone);
    menuBox.classList.toggle('page-contract', menuPage === 'contract');
    menuIntroDone = true;

    const hero = el('header', 'hero');
    hero.append(el('div', 'emblem'), el('h1', 'title', t('app.title')), el('p', 'tagline', t('app.tagline')));
    menuBox.append(hero);
    if (notice) {
      const b = el('div', 'banner lose');
      b.append(el('p', 'hint', notice));
      menuBox.append(b);
    }
    if (menuPage === 'contract') return renderContractPage();

    const p = profile;
    const firstTime = p.runs === 0 && run == null;
    const resumable = run != null && (run.phase === 'organize' || run.phase === 'reward' || run.phase === 'omen');
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const mins = Math.max(1, Math.round((next.getTime() - now.getTime()) / 60000));
    const date = now.toLocaleDateString(p.settings.lang === 'en' ? 'en' : 'pt-BR', { day: 'numeric', month: 'long' });

    type Item = { label: string; meta?: string | undefined; primary?: boolean; action: () => void };
    const items: Item[] = [];
    if (resumable) {
      const r = run!;
      items.push({
        label: t('menu.continue'),
        meta: t('menu.continueInfo', { contract: t(`contract.${r.contract}`), night: r.night, total: CONTRACTS[r.contract].tributes.length }),
        primary: true,
        action: () => {
          notice = null;
          switchView('run');
        },
      });
    }
    if (firstTime) items.push({ label: t('menu.firstStart'), meta: t('menu.firstMeta'), primary: true, action: () => startRun('short', randomSeedText()) });
    items.push({
      label: t('menu.newRun'),
      meta: t('menu.newRunMeta'),
      primary: !resumable && !firstTime,
      action: () => {
        menuPage = 'contract';
        sfx('click');
        render();
        (menuBox.querySelector('.contract[aria-pressed="true"]') as HTMLElement | null)?.focus();
      },
    });
    items.push({ label: t('menu.daily'), meta: t('menu.dailyMeta', { date, h: Math.floor(mins / 60), m: mins % 60 }), action: () => startRun('full', todaySeed(), 0, true) });
    items.push({ label: t('menu.diary'), meta: p.runs > 0 ? t('menu.statRelics', { n: p.seenRelics.length, t: RELIC_IDS.length }) : undefined, action: () => openModal('diary') });
    items.push({
      label: t('menu.unlocks'),
      meta: t('menu.unlocksMeta', { m: p.meta.mementos, n: unlockedRelics(p.meta.stats).length, t: RELIC_IDS.length }),
      action: () => openModal('unlocks'),
    });
    items.push({
      label: t('menu.tutorial'),
      action: () => {
        // Sem partida em andamento: joga de novo a noite guiada (PR #15). Com partida: só o resumo.
        if (run && (run.phase === 'organize' || run.phase === 'reward' || run.phase === 'omen')) {
          tutStep = 0;
          openModal('tutorial');
          return;
        }
        profile = { ...profile, tutorialDone: false };
        startRun('short', randomSeedText());
      },
    });
    items.push({ label: t('menu.settings'), action: () => openModal('settings') });

    const nav = el('nav', 'title-menu');
    nav.setAttribute('aria-label', t('menu.mainLabel'));
    for (const [k, it] of items.entries()) {
      const b = el('button', it.primary ? 'ti primary' : 'ti');
      b.type = 'button';
      b.style.setProperty('--i', String(k));
      b.append(el('span', 'ti-label', it.label));
      if (it.meta) b.append(el('span', 'ti-meta', it.meta));
      b.addEventListener('click', it.action);
      nav.append(b);
    }
    menuBox.append(nav);

    if (p.runs > 0) {
      const stats = el('footer', 'title-foot');
      stats.append(el('span', '', t('menu.statRuns', { n: p.runs })), el('span', '', t('menu.statWins', { n: p.wins })));
      menuBox.append(stats);
    }
  }

  function renderContractPage(): void {
    const resumable = run != null && (run.phase === 'organize' || run.phase === 'reward' || run.phase === 'omen');
    const page = el('section', 'panel contract-page');
    page.setAttribute('aria-label', t('menu.contractTitle'));
    const choices = el('div', 'contracts');
    for (const id of ['short', 'full'] as const) {
      const b = el('button', 'contract');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(menuContract === id));
      b.append(el('span', 'numeral', id === 'short' ? 'V' : 'VIII'), el('span', 'c-name', t(`contract.${id}`)), el('span', 'c-desc', t(`contract.${id}Desc` as StringKey)));
      b.addEventListener('click', () => {
        menuContract = id;
        sfx('click');
        render();
        (menuBox.querySelector('.contract[aria-pressed="true"]') as HTMLElement | null)?.focus();
      });
      choices.append(b);
    }
    // Espaço para opções extras do contrato (ex.: juros da metaprogressão).
    const extra = el('div', 'contract-extra');
    if (menuContract === 'full' && profile.meta.maxInterest > 0) extra.append(interestPicker());
    const seedBox = el('details', 'seed-box');
    seedBox.append(el('summary', '', t('menu.seedToggle')));
    const row = el('div', 'row');
    const lbl = el('label', '', t('menu.seed'));
    lbl.htmlFor = 'seed';
    const inp = el('input');
    inp.type = 'text';
    inp.id = 'seed';
    inp.autocomplete = 'off';
    inp.spellcheck = false;
    row.append(lbl, inp);
    seedBox.append(row, el('p', 'hint', t('menu.seedHint')));
    page.append(el('div', 'art-slot screen_contract_select'), el('h2', '', t('menu.contractTitle')), el('p', 'hint', t('menu.contractHint')), choices, extra, seedBox);
    if (resumable) page.append(el('p', 'hint warn', t('menu.contractReplace')));
    const acts = el('div', 'contract-acts');
    acts.append(
      button('btn back', t('menu.back'), () => {
        menuPage = 'title';
        sfx('click');
        render();
        (menuBox.querySelector('.ti') as HTMLElement | null)?.focus();
      }),
      button('bell big', t('menu.sign'), () => {
        menuPage = 'title';
        startRun(menuContract, inp.value.trim() || randomSeedText(), menuInterest);
      }),
    );
    page.append(acts);
    menuBox.append(page);
  }

  /** Seletor de juros (metaprogressão): só no contrato completo e depois de vencê-lo. */
  function interestPicker(): HTMLElement {
    menuInterest = Math.min(menuInterest, profile.meta.maxInterest);
    const box = el('fieldset', 'interest');
    const lg = el('legend');
    lg.append(el('i', 'perk-icon icon_perk_interest'), document.createTextNode(t('interest.label')));
    box.append(lg);
    const row = el('div', 'interest-levels');
    for (let i = 0; i <= profile.meta.maxInterest; i++) {
      const b = el('button', 'btn interest-level', i === 0 ? t('interest.none') : t('interest.level', { n: i }));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(menuInterest === i));
      b.addEventListener('click', () => {
        menuInterest = i;
        sfx('click');
        render();
        (menuBox.querySelector('.interest-level[aria-pressed="true"]') as HTMLElement | null)?.focus();
      });
      row.append(b);
    }
    box.append(row, el('p', 'hint', t('interest.hint', { p: META.interestPct })));
    return box;
  }

  /** Fundo vivo da tela de título: fachada, luz da porta e da vela, névoa rasteira. Só CSS anima. */
  function titleBackdrop(): HTMLElement {
    const bg = el('div', 'title-bg');
    bg.setAttribute('aria-hidden', 'true');
    const art = el('div', 'title-art');
    art.append(el('i', 'door-light'), el('i', 'candle-light'), el('i', 'floor-light'));
    bg.append(art, el('i', 'fog fog-a'), el('i', 'fog fog-b'), el('i', 'title-shade'));
    return bg;
  }

  // Setas para cima/baixo andam pelos itens do menu; Esc volta da escolha de contrato.
  document.addEventListener('keydown', (e) => {
    if (view !== 'menu' || modal !== null) return;
    if (e.key === 'Escape' && menuPage === 'contract') {
      menuPage = 'title';
      render();
      (menuBox.querySelector('.ti') as HTMLElement | null)?.focus();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const list = Array.from(menuBox.querySelectorAll<HTMLElement>(menuPage === 'contract' ? '.contract, .contract-acts button' : '.ti'));
    if (!list.length) return;
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    e.preventDefault();
    const cur = list.indexOf(document.activeElement as HTMLElement);
    const nxt = cur < 0 ? 0 : (cur + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
    list[nxt]!.focus();
  });

  // ---------- modais ----------
  function openModal(m: Modal): void {
    modal = m;
    sfx('click');
    render();
    // Livro de desbloqueios é longo: foca a caixa para abrir no topo, não no primeiro botão lá embaixo.
    const long = m === 'unlocks' ? (overlay.querySelector('.modal') as HTMLElement | null) : null;
    if (long) {
      long.tabIndex = -1;
      long.focus();
      long.scrollTop = 0;
    } else (overlay.querySelector('button') as HTMLElement | null)?.focus();
  }
  function closeModal(): void {
    if (modal === 'tutorial') profile = { ...profile, tutorialDone: true };
    modal = null;
    persist();
    render();
  }

  function renderModal(): void {
    overlay.textContent = '';
    overlay.hidden = modal === null;
    overlay.classList.toggle('unlocks-open', modal === 'unlocks');
    if (modal === null) return;
    const box = el('div', 'panel modal');
    if (modal === 'tutorial') {
      overlay.setAttribute('aria-label', t('tut.title', { i: tutStep + 1 }));
      box.append(el('h2', '', t('tut.title', { i: tutStep + 1 })), el('p', '', t(`tut.${tutStep + 1}` as StringKey)));
      const row = el('div', 'row');
      if (tutStep < 2)
        row.append(
          button('bell', t('tut.next'), () => {
            tutStep++;
            render();
          }),
          button('btn', t('tut.skip'), closeModal),
        );
      else row.append(button('bell', t('tut.done'), closeModal));
      box.append(row);
    } else if (modal === 'pause') {
      overlay.setAttribute('aria-label', t('pause.title'));
      box.classList.add('pause');
      box.append(el('h2', '', t('pause.title')));
      const col = el('div', 'col');
      col.append(
        button('bell', t('pause.resume'), closeModal),
        button('btn', t('menu.tutorial'), () => {
          tutStep = 0;
          openModal('tutorial');
        }),
        button('btn', t('menu.settings'), () => openModal('settings')),
        button('btn', t('menu.diary'), () => openModal('diary')),
        button('btn', t('pause.quit'), () => {
          modal = null;
          switchView('menu');
        }),
      );
      box.append(col);
    } else if (modal === 'log') {
      overlay.setAttribute('aria-label', t('log.title'));
      box.append(el('h2', '', t('log.title')));
      const logBox = el('div', 'log');
      const events = inRun() ? (run!.lastNight?.events ?? []) : (lab.result?.events ?? []);
      const inst = inRun() ? (run!.lastNight?.instancesBefore ?? run!.instances) : lab.instances;
      if (!events.length) logBox.append(el('div', 'm', t('log.empty')));
      for (const e of events) {
        const [cls, txt] = logLine(e, inst);
        logBox.append(el('div', cls, txt));
      }
      box.append(logBox, button('btn', t('diary.close'), closeModal));
    } else if (modal === 'unlocks') {
      overlay.setAttribute('aria-label', t('unlocks.title'));
      box.classList.add('unlocks-modal');
      box.append(
        renderUnlocks(profile, {
          onBuy: (perk) => {
            const r = buyPerk(profile, perk);
            if (!r.ok) return;
            profile = r.profile;
            persist();
            sfx('place');
            say(t('unlocks.bought', { name: perkName(perk) }));
            render();
          },
        }),
        button('btn', t('diary.close'), closeModal),
      );
    } else if (modal === 'diary') {
      overlay.setAttribute('aria-label', t('diary.title'));
      const p = profile;
      box.append(
        el('h2', '', t('diary.title')),
        el('p', '', t('diary.runs', { n: p.runs, w: p.wins })),
        el('p', '', t('diary.best', { contract: t('contract.short'), n: p.bestBalance.short })),
        el('p', '', t('diary.best', { contract: t('contract.full'), n: p.bestBalance.full })),
        el('p', '', t('diary.bestNight', { n: p.bestNight })),
        el('p', '', t('diary.endings', { list: p.endings.length ? p.endings.map((e) => t(`ending.${e}`)).join(', ') : t('diary.none') })),
        el('h3', '', t('diary.relics', { n: p.seenRelics.length, t: RELIC_IDS.length })),
      );
      const pal = el('div', 'palette');
      for (const rid of RELIC_IDS) {
        const seen = p.seenRelics.includes(rid);
        const d = el('div', `dia${seen ? '' : ' unknown'}`);
        d.title = seen ? relicShort(rid) : '';
        d.append(seen ? relicGlyph(rid, relicText(rid).glyph) : el('span', 'glyph', '?'), el('span', '', seen ? relicText(rid).name : t('diary.unknown')));
        pal.append(d);
      }
      box.append(pal, el('h3', '', t('diary.omens', { n: p.seenOmens.length, t: 6 })));
      const ul = el('ul');
      for (const o of p.seenOmens) ul.append(el('li', '', omenText(o).title));
      box.append(ul, button('btn', t('diary.close'), closeModal));
    } else {
      overlay.setAttribute('aria-label', t('settings.title'));
      const s = profile.settings;
      box.append(el('h2', '', t('settings.title')));
      const form = el('div', 'settings');
      const lang = el('select', 'btn');
      lang.id = 'set-lang';
      for (const [v, l] of [['pt', 'Português (Brasil)'], ['en', 'English']] as const) {
        const o = el('option', '', l);
        o.value = v;
        lang.append(o);
      }
      lang.value = s.lang;
      lang.addEventListener('change', () => {
        setSettings({ lang: lang.value === 'en' ? 'en' : 'pt' });
        render();
      });
      const field = (id: string, label: string, input: HTMLElement) => {
        const l = el('label', '', label);
        l.htmlFor = id;
        form.append(l, input);
      };
      field('set-lang', t('settings.lang'), lang);
      for (const k of ['master', 'music', 'ambience', 'sfx'] as const) {
        const r = el('input');
        r.type = 'range';
        r.id = `set-${k}`;
        r.min = '0';
        r.max = '100';
        r.value = String(Math.round(s[k] * 100));
        r.addEventListener('input', () => setSettings({ [k]: Number(r.value) / 100 }));
        r.addEventListener('change', () => sfx('click'));
        field(r.id, t(`settings.${k}`), r);
      }
      const check = (id: string, label: string, value: boolean, set: (v: boolean) => void) => {
        const c = el('input');
        c.type = 'checkbox';
        c.id = id;
        c.checked = value;
        c.addEventListener('change', () => {
          set(c.checked);
          render();
        });
        field(id, label, c);
      };
      check('set-mute', t('settings.mute'), s.muted, (v) => setSettings({ muted: v }));
      check('set-motion', t('settings.motion'), s.reducedMotion, (v) => setSettings({ reducedMotion: v }));
      check('set-preview', t('settings.preview'), s.preview, (v) => setSettings({ preview: v }));
      const sp = el('select', 'btn');
      sp.id = 'set-speed';
      for (const [v, label] of [['1', '1×'], ['2', '2×'], ['0', t('speed.instant')]] as const) {
        const o = el('option', '', label);
        o.value = v;
        sp.append(o);
      }
      sp.value = String(s.speed);
      sp.addEventListener('change', () => setSettings({ speed: Number(sp.value) as 0 | 1 | 2 }));
      field('set-speed', t('settings.speed'), sp);
      box.append(form, button('btn', t('settings.close'), closeModal));
    }
    overlay.append(box);
  }

  // =====================================================================
  // Interações
  // =====================================================================
  /** Partida nova. O desafio do dia ignora a metaprogressão (mesmas regras para todos). */
  function startRun(contract: ContractId, seed: string, interest = 0, daily = false): void {
    const guided = !profile.tutorialDone;
    run = createRun(seed, guided ? tutorialConfig(CONTRACTS[contract]) : CONTRACTS[contract], daily ? neutralMods(contract) : modsFor(profile, contract, interest));
    if (!guided) tutorial.stop();
    record = false;
    payout = NO_PAYOUT;
    sceneReady = true;
    track();
    persist();
    view = 'run';
    sel = null;
    playback = null;
    notice = null;
    sfx('click');
    render();
    void nightIntro().then(() => {
      if (guided && run?.night === 1) tutorial.begin();
    });
  }

  function buyOffer(k: number, at?: Coord): void {
    if (!run) return;
    const ware = shop.querySelectorAll('.ware')[k] as HTMLElement | undefined;
    const from = ware ? centerIn(ware, fxLayer) : null;
    if (!act(at ? { type: 'buy', offer: k, at } : { type: 'buy', offer: k })) return render();
    sel = null;
    sfx('buy');
    // A relíquia comprada cai na casa: descobre qual é pela instância nova.
    const newId = run.nextId - 1;
    const pos = run.grid.cells.indexOf(newId);
    render();
    const cellEl = pos >= 0 ? (bench.children[pos] as HTMLElement) : null;
    if (cellEl && from && !reduceMotion()) {
      const to = centerIn(cellEl, fxLayer);
      const obj = cellEl.querySelector('.obj') as HTMLElement | null;
      obj?.animate(
        [
          { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(.8)`, opacity: 0.6 },
          { transform: 'translate(0,0) scale(1.15)', opacity: 1, offset: 0.8 },
          { transform: 'translate(0,0) scale(1)' },
        ],
        { duration: 420, easing: 'cubic-bezier(.3,.7,.4,1)' },
      );
      window.setTimeout(() => sfx('place'), 380);
    }
  }

  function onCell(i: number): void {
    if (consumeDragClick()) return;
    if (playing) return;
    focusIdx = i;
    notice = null;
    if (!organizing()) return;
    if (isLocked(i)) {
      tryOpenCell(i);
      return;
    }
    pendingOpen = null;
    const g = curGrid();
    const k = selOffer();
    if (k != null && inRun()) {
      if (g.cells[i] == null && !isBlocked(i)) buyOffer(k, rc(i));
      else {
        sel = g.cells[i] != null ? { kind: 'cell', i } : null;
        render();
      }
      return;
    }
    if (view === 'lab' && selCell() == null && g.cells[i] == null) {
      const id = lab.nextId++;
      lab.instances[id] = { relic: labPick };
      const cells = g.cells.slice();
      cells[i] = id;
      lab.grid = { ...g, cells };
      lab.result = null;
      sfx('place');
      render();
      return;
    }
    const si = selCell();
    if (si == null || g.cells[si] == null) {
      if (g.cells[i] != null) {
        sel = { kind: 'cell', i };
        sfx('click');
      }
      render();
      return;
    }
    if (si === i) {
      if (view === 'lab') {
        const id = g.cells[i]!;
        delete lab.instances[id];
        const cells = g.cells.slice();
        cells[i] = null;
        lab.grid = { ...g, cells };
        lab.result = null;
      }
      sel = null;
      render();
      return;
    }
    moveRelic(si, i);
  }

  /** Primeiro toque numa casa trancada mostra o preço; o segundo compra (D040). */
  function tryOpenCell(i: number): void {
    if (!run) return;
    const c = rc(i);
    if (!canOpen(run.openCells, run.grid, c)) {
      pendingOpen = null;
      say(t('err.cell_not_openable'));
      return render();
    }
    if (pendingOpen !== i) {
      pendingOpen = i;
      sel = null;
      sfx('click');
      say(t('bench.confirmCell', { n: nextCellCost(run) }));
      return render();
    }
    pendingOpen = null;
    if (!act({ type: 'openCell', at: c })) return render();
    sfx('buy');
    say(t('bench.cellBought', { n: nextCellCost(run) }));
    render();
    const cellEl = bench.children[i] as HTMLElement | undefined;
    if (cellEl && !reduceMotion())
      cellEl.animate([{ transform: 'scale(.6)', opacity: 0.3 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)' }], {
        duration: 380,
        easing: 'cubic-bezier(.3,.7,.4,1)',
      });
  }

  function moveRelic(from: number, to: number): void {
    const g = curGrid();
    if (inRun()) {
      if (act({ type: 'move', from: rc(from), to: rc(to) })) sfx('place');
    } else {
      const cells = g.cells.slice();
      [cells[from], cells[to]] = [cells[to] ?? null, cells[from] ?? null];
      lab.grid = { ...g, cells };
      lab.result = null;
      sfx('place');
    }
    sel = null;
    render();
    const obj = (bench.children[to] as HTMLElement | undefined)?.querySelector('.obj') as HTMLElement | null;
    if (obj && !reduceMotion()) obj.animate([{ transform: 'scale(1.18)' }, { transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
  }

  // ---------- arrastar (mouse e toque) ----------
  interface Drag {
    from: Exclude<Sel, null>;
    src: HTMLElement;
    x0: number;
    y0: number;
    ghost: HTMLElement | null;
    pointerId: number;
  }
  let drag: Drag | null = null;
  let suppressClick = false;
  function consumeDragClick(): boolean {
    if (!suppressClick) return false;
    suppressClick = false;
    return true;
  }

  function attachDrag(elm: HTMLElement, from: Exclude<Sel, null>): void {
    elm.classList.add('draggable');
    elm.addEventListener('pointerdown', (e) => {
      if (!organizing() || e.button > 0) return;
      drag = { from, src: elm, x0: e.clientX, y0: e.clientY, ghost: null, pointerId: e.pointerId };
    });
  }

  function dropTargetAt(x: number, y: number): { cell: number } | { shop: true } | null {
    const hit = document.elementFromPoint(x, y);
    const c = hit?.closest('.cell') as HTMLElement | null;
    if (c && c.dataset['i'] !== undefined) return { cell: Number(c.dataset['i']) };
    if (hit?.closest('.shop')) return { shop: true };
    return null;
  }

  function highlightDrop(x: number, y: number): void {
    for (const c of Array.from(bench.querySelectorAll('.cell.hover'))) c.classList.remove('hover');
    shop.classList.remove('sell-hover');
    const tg = dropTargetAt(x, y);
    if (!tg || !drag) return;
    if ('cell' in tg) {
      bench.children[tg.cell]?.classList.add('hover');
      // Alcance que a relíquia teria na casa de destino (mesmo cálculo da seleção).
      const relic = drag.from.kind === 'cell' ? relicAt(drag.from.i) : inRun() ? run!.market[drag.from.k]?.relic : undefined;
      if (relic) paintReach(tg.cell, relic);
    }
    else if (drag.from.kind === 'cell' && inRun()) shop.classList.add('sell-hover');
  }

  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.ghost) {
      if (Math.hypot(dx, dy) < 7) return;
      const img = drag.src.querySelector('.obj') ?? drag.src;
      const g = el('div', 'drag-ghost');
      g.append(img.cloneNode(true));
      const box = img.getBoundingClientRect();
      g.style.width = `${box.width}px`;
      g.style.height = `${box.height}px`;
      document.body.append(g);
      drag.ghost = g;
      drag.src.classList.add('lifted');
      sel = drag.from;
      document.body.classList.add('dragging');
      if (drag.from.kind === 'cell') {
        paintReach(drag.from.i);
        const r = relicAt(drag.from.i);
        if (r && inRun()) {
          const d = shop.querySelector('.sell-drop');
          if (d) d.textContent = t('shop.sellDrop', { n: sellPrice(r) });
        }
      } else for (const c of Array.from(bench.children)) if (!(c as HTMLElement).classList.contains('filled') && !(c as HTMLElement).classList.contains('blocked') && !(c as HTMLElement).classList.contains('locked')) c.classList.add('drop-ok');
      sfx('click');
    }
    drag.ghost.style.left = `${e.clientX}px`;
    drag.ghost.style.top = `${e.clientY}px`;
    highlightDrop(e.clientX, e.clientY);
    e.preventDefault();
  });

  const endDrag = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const d = drag;
    drag = null;
    if (!d.ghost) return;
    suppressClick = true;
    window.setTimeout(() => (suppressClick = false), 0);
    d.ghost.remove();
    document.body.classList.remove('dragging');
    d.src.classList.remove('lifted');
    const tg = e.type === 'pointerup' ? dropTargetAt(e.clientX, e.clientY) : null;
    if (!tg) {
      sel = null;
      render();
      return;
    }
    if (d.from.kind === 'offer') {
      if ('cell' in tg && curGrid().cells[tg.cell] == null && !isBlocked(tg.cell)) buyOffer(d.from.k, rc(tg.cell));
      else {
        sel = null;
        render();
      }
      return;
    }
    if ('cell' in tg) {
      if (tg.cell !== d.from.i) moveRelic(d.from.i, tg.cell);
      else render();
    } else if (inRun()) {
      const i = d.from.i;
      if (act({ type: 'sell', at: rc(i) })) {
        sfx('sell');
        sel = null;
        render();
        void flyCoins(fxLayer, centerIn(shop, fxLayer), centerIn(pile, fxLayer), 3, reduceMotion(), () => sfx('gain', 1.2));
      } else render();
    }
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  // =====================================================================
  // A noite: sino, resolução animada e acerto de contas
  // =====================================================================
  function eventSfx(e: GameEvent): Sfx | null {
    switch (e.type) {
      case 'ACTIVATE':
      case 'REACTIVATE':
        return 'activate';
      case 'GAIN_CURRENCY':
      case 'COPY_EFFECT':
      case 'REPEAT_GAIN':
        return 'gain';
      case 'CHANGE_CURSE':
        return e.delta > 0 ? 'curse' : 'ward';
      case 'ARM_WARD':
      case 'CURSE_BLOCKED':
        return 'ward';
      case 'DESTROY':
        return 'destroy';
      default:
        return null;
    }
  }

  const cellOfId = (grid: Grid, id: InstanceId): HTMLElement | null => {
    const p = grid.cells.indexOf(id);
    return p >= 0 ? ((bench.children[p] as HTMLElement | undefined) ?? null) : null;
  };

  let ringAt = 0;
  async function ringBell(): Promise<void> {
    if (!organizing()) return;
    ringAt = performance.now();
    sel = null;
    notice = null;
    hurry = false;
    const beforeBalance = inRun() ? run!.balance : 0;
    const beforeCurse = curCurse();
    const before: Playback = { events: [], instances: { ...curInstances() }, grid: curGrid() };
    let events: readonly GameEvent[];
    if (inRun()) {
      if (!act({ type: 'ring' })) return render();
      events = run!.lastNight?.events ?? [];
    } else {
      lab.result = labPreview();
      events = lab.result.events;
    }
    playback = { ...before, events };
    const sp = profile.settings.speed;
    sfx('bell');
    if (sp === 0) {
      playback = null;
      sceneReady = true;
      finishSounds();
      render();
      revealScene();
      return;
    }
    playing = true;
    sceneReady = false;
    render();
    emit('gc:night-start', { events });
    setPurse(inRun() ? beforeBalance : 0);
    setCurse(beforeCurse);
    const reduced = () => reduceMotion() || hurry;
    const base = (reduceMotion() ? 140 : 520) / sp;
    const pause = (f = 1) => (hurry ? Promise.resolve() : wait(base * f));

    // O sino: sala escurece, a mesa treme.
    stage.classList.add('night-on');
    bellBtn.classList.add('ringing');
    void shake(stage, reduced(), 5, 500);
    gainCounter.classList.add('on');
    gainCounter.innerHTML = '';
    const gcLabel = el('span', 'gc-label', t('hud.gainNight'));
    const gcNum = el('span', 'gc-num', '0');
    gainCounter.append(gcLabel, gcNum);
    await pause(1.2);

    let grid = before.grid;
    let shown = inRun() ? beforeBalance : 0;
    let nightGain = 0;
    let chain = 0;
    for (const e of events) {
      const s = eventSfx(e);
      const srcEl = 'sourceId' in e ? cellOfId(grid, e.sourceId) : null;
      const srcObj = (srcEl?.querySelector('.obj') as HTMLElement | null) ?? srcEl;
      switch (e.type) {
        case 'ACTIVATE':
        case 'REACTIVATE': {
          chain++;
          srcEl?.classList.add('awake');
          if (e.type === 'ACTIVATE' && e.byId !== null) {
            const by = cellOfId(grid, e.byId);
            if (by && srcEl) void beam(fxLayer, centerIn(by, fxLayer), centerIn(srcEl, fxLayer), 'wake', reduced());
          }
          if (e.type === 'REACTIVATE') {
            const tg = cellOfId(grid, e.targetId);
            if (tg && srcEl) void beam(fxLayer, centerIn(srcEl, fxLayer), centerIn(tg, fxLayer), 'wake', reduced());
          }
          if (s) sfx(s, 1 + Math.min(chain, 12) * 0.06);
          void pulse(srcObj, reduced());
          await pause(0.8);
          break;
        }
        case 'GAIN_CURRENCY':
        case 'COPY_EFFECT':
        case 'REPEAT_GAIN': {
          const amount = e.amount;
          if (srcEl) {
            const from = centerIn(srcEl, fxLayer);
            void floatText(fxLayer, from, `+${amount}`, e.type === 'GAIN_CURRENCY' && e.doubledBy !== null ? 'gain big' : 'gain', reduced());
            if (e.type === 'COPY_EFFECT') {
              const tg = cellOfId(grid, e.targetId);
              if (tg) void beam(fxLayer, centerIn(tg, fxLayer), from, 'copy', reduced());
            }
            const coins = Math.min(8, Math.max(1, Math.ceil(amount / 4)));
            const per = amount / coins;
            let landed = 0;
            const startShown = shown;
            const startGain = nightGain;
            const job = flyCoins(fxLayer, from, centerIn(pile, fxLayer), coins, reduced(), (k) => {
              landed = k + 1;
              const add = landed === coins ? amount : Math.round(per * landed);
              shown = startShown + add;
              nightGain = startGain + add;
              purseNum.textContent = String(shown);
              gcNum.textContent = String(nightGain);
              if (!reduced()) {
                purseNum.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 160 });
                gcNum.animate([{ transform: 'scale(1.3)', color: '#ffe08a' }, { transform: 'scale(1)' }], { duration: 200 });
              }
              sfx('gain', 1 + Math.min(chain, 14) * 0.05 + k * 0.03);
            });
            void pulse(srcObj, reduced(), 1.1);
            await (hurry ? job : Promise.race([job, wait(base * 1.4)]));
            shown = startShown + amount;
            nightGain = startGain + amount;
          } else {
            shown += amount;
            nightGain += amount;
          }
          purseNum.textContent = String(shown);
          gcNum.textContent = String(nightGain);
          break;
        }
        case 'CHANGE_CURSE': {
          if (srcEl) void floatText(fxLayer, centerIn(srcEl, fxLayer), `${e.delta > 0 ? '+' : ''}${e.delta}`, e.delta > 0 ? 'curse' : 'ward', reduced());
          setCurse(e.curse);
          if (s) sfx(s);
          if (e.delta > 0 && !reduced()) {
            stage.classList.add('curse-pulse');
            window.setTimeout(() => stage.classList.remove('curse-pulse'), 500);
            void shake(curseBox, false, 4, 300);
          }
          await pause(0.9);
          break;
        }
        case 'DESTROY': {
          const tg = cellOfId(grid, e.targetId);
          if (tg && srcEl) void beam(fxLayer, centerIn(srcEl, fxLayer), centerIn(tg, fxLayer), 'kill', reduced());
          if (s) sfx(s);
          void shake(stage, reduced(), 7, 420);
          await shatter(tg?.querySelector('.obj'), reduced());
          const cells = grid.cells.slice();
          const p = cells.indexOf(e.targetId);
          if (p >= 0) cells[p] = null;
          grid = { ...grid, cells };
          tg?.classList.remove('filled', 'awake');
          await pause(0.5);
          break;
        }
        case 'ARM_MULTIPLIER':
        case 'ARM_WARD':
        case 'CURSE_BLOCKED': {
          if (srcEl) void floatText(fxLayer, centerIn(srcEl, fxLayer), e.type === 'ARM_MULTIPLIER' ? '×2' : '✚', e.type === 'ARM_MULTIPLIER' ? 'arm' : 'ward', reduced());
          if (s) sfx(s);
          await pause(0.7);
          break;
        }
        case 'NO_EFFECT': {
          if (srcEl) {
            void floatText(fxLayer, centerIn(srcEl, fxLayer), '…', 'none', reduced(), 800);
            srcEl.classList.add('fizzle');
          }
          await pause(0.5);
          break;
        }
        default:
          break;
      }
    }
    await pause(0.6);

    // Acerto de contas: as moedas da dívida saem da bolsa para o recibo; o carimbo cai.
    if (inRun() && run!.lastNight) {
      const n = run!.lastNight;
      const r = run!;
      // Pedido do morto: a gorjeta voa da ficha para a bolsa; a ofensa sobe a maldição.
      const o = n.requestOutcome;
      if (o && n.outcome !== 'curse_defeat') {
        order.classList.add(o.fulfilled ? 'done' : o.curse > 0 ? 'offended' : 'failed');
        if (o.tip > 0) {
          void floatText(fxLayer, centerIn(order, fxLayer), t('order.tip', { n: o.tip }), 'gain', reduced());
          const coins = Math.min(8, Math.max(1, Math.ceil(o.tip / 4)));
          const startShown = shown;
          await flyCoins(fxLayer, centerIn(order, fxLayer), centerIn(pile, fxLayer), coins, reduced(), (k) => {
            shown = startShown + Math.round((o.tip * (k + 1)) / coins);
            purseNum.textContent = String(shown);
            sfx('gain');
          });
          await pause(0.5);
        } else if (o.curse > 0) {
          void floatText(fxLayer, centerIn(curseBox, fxLayer), `+${o.curse}`, 'curse', reduced());
          setCurse(r.curse);
          void shake(order, reduced(), 5, 260);
          await pause(0.8);
        } else await pause(0.3);
      }
      if (n.fine > 0) {
        void floatText(fxLayer, centerIn(receipt, fxLayer), `−${n.fine}`, 'curse', reduced());
        shown = Math.max(0, shown - n.fine);
        purseNum.textContent = String(shown);
        await pause(0.8);
      }
      if (n.outcome !== 'curse_defeat') {
        const pay = n.paid ? n.tribute : Math.min(shown, n.tribute);
        const coins = Math.min(10, Math.max(1, Math.ceil(pay / 6)));
        const startShown = shown;
        await flyCoins(fxLayer, centerIn(pile, fxLayer), centerIn(receiptNum, fxLayer), coins, reduced(), (k) => {
          shown = Math.max(0, startShown - Math.round((pay * (k + 1)) / coins));
          purseNum.textContent = String(shown);
          sfx('click');
        });
        await tweenNumber(purseNum, shown, r.balance, 250, reduced());
        receiptStamp.className = `r-stamp ${n.paid ? 'paid' : 'unpaid'}`;
        receiptStamp.textContent = n.paid ? t('scene.paid') : t('scene.unpaid', { n: Math.max(0, n.tribute + n.fine - r.balance) });
        sfx(n.paid ? 'stamp' : 'lose');
        await stamp(receiptStamp, reduced());
        void shake(receipt, reduced(), 5, 260);
      }
      await pause(1.4);
    }

    stage.classList.remove('night-on');
    bellBtn.classList.remove('ringing');
    playing = false;
    hurry = false;
    sceneReady = true;
    if (view === 'lab') playback = null;
    finishSounds();
    render();
    revealScene();
    emit('gc:night-end', {});
  }

  function finishSounds(): void {
    if (inRun() && run!.phase === 'won') sfx('win');
    else if (inRun() && run!.phase === 'lost') sfx('lose');
  }

  /**
   * Ganchos para módulos de fora da mesa (cliente no guichê, tutorial): eventos no elemento #stage.
   * gc:render (toda renderização da mesa), gc:night-start (sino tocado, antes da animação, com os
   * eventos do motor), gc:night-end (animação e acerto de contas terminados; a cena já está na tela).
   */
  function emit(name: string, detail: Record<string, unknown>): void {
    stage.dispatchEvent(new CustomEvent(name, { detail: { ...detail, run, view } }));
  }

  function revealScene(): void {
    // No celular a mesa pode rolar (B007): volta ao topo para o morto e a cena aparecerem juntos.
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
    const card = scene.querySelector('.scene-card') as HTMLElement | null;
    if (card) {
      void rise(card, reduceMotion());
      for (const [k, g] of Array.from(card.querySelectorAll('.gift')).entries()) void rise(g as HTMLElement, reduceMotion(), 120 + k * 90);
    }
  }

  // =====================================================================
  // Ligações
  // =====================================================================
  bellBtn.addEventListener('click', () => void ringBell());
  undoBtn.addEventListener('click', () => {
    if (act({ type: 'undo' })) sfx('place');
    sel = null;
    render();
  });
  bookBtn.addEventListener('click', () => openModal('log'));
  menuBtn.addEventListener('click', () => {
    if (view === 'lab') switchView('menu');
    else openModal('pause');
  });
  stage.addEventListener('click', (e) => {
    if (playing) {
      // Tocar a mesa durante a noite acelera o resto (o clique do próprio sino não conta).
      if (performance.now() - ringAt > 300) hurry = true;
      return;
    }
    const tgt = e.target as HTMLElement;
    if (sel && !tgt.closest('.cell, .ware, .tip, .shop, button')) {
      sel = null;
      render();
    }
  });
  function switchView(v: View): void {
    if (playing) return;
    if (v === 'run' && !run) return;
    view = v;
    sel = null;
    playback = null;
    sceneReady = true;
    sfx('click');
    render();
  }
  // O áudio só pode nascer num gesto do jogador.
  root.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
  root.addEventListener('keydown', () => audio.unlock(), { capture: true });
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modal !== null) closeModal();
      else if (sel) {
        sel = null;
        render();
      } else if (view === 'run') openModal('pause');
    }
  });
  bench.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    const i = Number(target.dataset['i']);
    if (Number.isNaN(i)) return;
    const c = rc(i);
    const delta: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const d = delta[e.key];
    if (!d) return;
    const n = { row: c.row + d[0], col: c.col + d[1] };
    if (!inBounds(curGrid(), n)) return;
    e.preventDefault();
    (bench.children[idx(n)] as HTMLElement).focus();
  });

  // Abrir o jogo sempre passa pela tela de título; uma partida salva aparece como "Continuar".
  if (location.hash === '#lab') view = 'lab';
  render();
  // Gancho para testes E2E/inspeção manual; não é API do jogo.
  (window as unknown as { __graveCredit?: unknown }).__graveCredit = {
    get run() {
      return run;
    },
    get profile() {
      return profile;
    },
  };
}
