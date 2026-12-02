/**
 * UI placeholder do jogo completo (alpha). Só apresenta estado e reproduz o log do motor;
 * toda regra vem de src/core. A animação é cosmética: pular ou acelerar não muda nada.
 */
import {
  applyAction,
  CONTRACTS,
  configOf,
  createGrid,
  createRun,
  curseBand,
  DEFAULT_CONFIG,
  forecastNight,
  hungryFloorTarget,
  inBounds,
  neighbors,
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
import {
  dailySeed,
  finishRun,
  loadProfile,
  observeRun,
  saveProfile,
  type Profile,
  type Settings,
} from '../persistence/profile';
import { clearRun, loadRun, saveRun, type KeyValueStore } from '../persistence/save';
import { noEffectText, omenText, rarityText, relicText, setLang, t, type StringKey } from './strings';
import { curseMeterFill, relicGlyph } from './art';

function browserStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

type View = 'menu' | 'run' | 'lab';
type Modal = null | 'diary' | 'settings' | 'tutorial';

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

const SIZE = DEFAULT_CONFIG.gridSize;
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
  let sel: number | null = null;
  let focusIdx: number | null = null;
  let playing = false;
  let labPick: RelicId = 'candle';
  let playback: Playback | null = null;
  let activeSeq: number | null = null;
  let flashes = new Map<number, string>();
  let notice: string | null = null;
  let record = false;
  let menuContract: ContractId = profile.runs === 0 ? 'short' : 'full';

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
  const sfx = (s: Sfx) => audio.play(s);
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

  // ---------- esqueleto ----------
  root.innerHTML = '';
  const wrap = el('div', 'wrap');
  const header = el('header', 'top');
  const titleBox = el('div');
  const h1 = el('h1');
  const sub = el('p', 'sub');
  titleBox.append(h1, sub);
  const tabs = el('div', 'tabs');
  tabs.setAttribute('role', 'tablist');
  const tabMenu = el('button', 'tab');
  const tabRun = el('button', 'tab');
  const tabLab = el('button', 'tab');
  const gear = el('button', 'tab ico-only ico-settings');
  gear.setAttribute('aria-label', 'settings');
  for (const b of [tabMenu, tabRun, tabLab]) b.setAttribute('role', 'tab');
  tabs.append(tabMenu, tabRun, tabLab, gear);
  header.append(titleBox, tabs);

  const ledger = el('div', 'ledger');
  ledger.setAttribute('aria-live', 'polite');
  const cell = () => {
    const d = el('div');
    const key = el('span', 'k');
    const v = el('span', 'v');
    const extra = el('span', 'band');
    d.append(key, v, extra);
    return { d, key, v, extra };
  };
  const lNight = cell();
  const lBal = cell();
  const lTrib = cell();
  const lCurse = cell();
  const bar = el('div', 'curse-bar');
  const fill = el('i');
  bar.append(fill);
  lCurse.d.insertBefore(bar, lCurse.extra);
  lNight.key.classList.add('ico', 'ico-night');
  lBal.key.classList.add('ico', 'ico-obol');
  lTrib.key.classList.add('ico', 'ico-tribute');
  lCurse.key.classList.add('ico', 'ico-curse');
  ledger.append(lNight.d, lBal.d, lTrib.d, lCurse.d);

  const menuBox = el('div', 'menu');
  const main = el('div', 'main');
  const benchBox = el('div', 'benchbox');
  const banner = el('div');
  const bench = el('div', 'bench');
  bench.setAttribute('role', 'grid');
  const preview = el('div', 'preview');
  const actions = el('div', 'actions');
  const bellBtn = el('button', 'bell main-bell');
  const undoBtn = el('button', 'btn ico ico-undo');
  const sellBtn = el('button', 'btn ico ico-sell');
  const speedLabel = el('label', 'hint ico ico-speed');
  speedLabel.htmlFor = 'speed';
  const speed = el('select', 'btn');
  speed.id = 'speed';
  actions.append(bellBtn, undoBtn, sellBtn, speedLabel, speed);
  const logPanel = el('div', 'panel');
  const logTitle = el('h2');
  const logBox = el('div', 'log');
  logPanel.append(logTitle, logBox);
  benchBox.append(banner, bench, preview, actions, logPanel);
  const side = el('aside', 'panel');
  main.append(benchBox, side);
  const foot = el('p', 'foot');
  const overlay = el('div', 'overlay');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  wrap.append(header, ledger, menuBox, main, foot);
  root.append(wrap, overlay);

  // ---------- helpers de estado ----------
  const inRun = () => view === 'run' && run !== null;
  const curGrid = () => (inRun() ? run!.grid : lab.grid);
  const curInstances = () => (inRun() ? run!.instances : lab.instances);
  const curCurse = () => (inRun() ? run!.curse : lab.curse);
  const relicAt = (i: number): RelicId | null => {
    const id = curGrid().cells[i];
    return id == null ? null : (curInstances()[id]?.relic ?? null);
  };
  const isBlocked = (i: number) => inRun() && run!.blockedCell !== null && idx(run!.blockedCell) === i;
  const labPreview = () =>
    resolveNight({ grid: lab.grid, instances: lab.instances, curse: lab.curse, destroyedThisRun: lab.destroyedThisRun, night: lab.night });

  function track(): void {
    if (!run) return;
    profile = observeRun(profile, run);
    const f = finishRun(profile, run);
    if (f.profile !== profile) {
      profile = f.profile;
      record = f.record;
    }
  }

  function act(a: Action): boolean {
    if (!run) return false;
    const r = applyAction(run, a);
    if (!r.ok) {
      notice = t('action.refused', { e: r.error });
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

  function reachOf(i: number): number[] {
    const relic = relicAt(i);
    if (!relic) return [];
    const c = rc(i);
    const g = curGrid();
    const ok = (r: number, col: number) => inBounds(g, { row: r, col });
    const orth = () => neighbors(g, c).map((n) => idx(n.coord));
    switch (relic) {
      case 'mirror':
        return ok(c.row, c.col - 1) ? [i - 1] : [];
      case 'bell':
        return g.cells.flatMap((id, j) => (id != null && curInstances()[id]?.relic === 'skull' ? [j] : []));
      case 'candle':
      case 'thread':
      case 'ring':
      case 'maw':
      case 'clock':
        return orth();
      case 'lantern':
        return ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).filter(([dr, dc]) => ok(c.row + dr, c.col + dc)).map(([dr, dc]) => idx({ row: c.row + dr, col: c.col + dc }));
      case 'shovel':
        return Array.from({ length: SIZE }, (_, r) => idx({ row: r, col: c.col })).filter((j) => j !== i);
      case 'prism':
        return [c.row - 1, c.row + 1].filter((r) => ok(r, c.col)).map((r) => idx({ row: r, col: c.col }));
      default:
        return [];
    }
  }

  function startOrder(): Map<InstanceId, number> {
    const m = new Map<InstanceId, number>();
    let n = 1;
    for (const id of curGrid().cells) if (id != null && RELICS[curInstances()[id]!.relic].trigger === 'start') m.set(id, n++);
    return m;
  }

  // ---------- render ----------
  function render(): void {
    document.documentElement.lang = profile.settings.lang === 'en' ? 'en' : 'pt-BR';
    document.body.classList.toggle('reduce-motion', reduceMotion());
    document.documentElement.classList.toggle('view-menu', view === 'menu');
    h1.textContent = t('app.title');
    sub.textContent = `${t('app.alpha')} ${t('app.tagline')}`;
    tabMenu.textContent = t('tab.menu');
    tabRun.textContent = t('tab.run');
    tabLab.textContent = t('tab.lab');
    tabMenu.setAttribute('aria-selected', String(view === 'menu'));
    tabRun.setAttribute('aria-selected', String(view === 'run'));
    tabLab.setAttribute('aria-selected', String(view === 'lab'));
    tabRun.disabled = run === null;
    gear.setAttribute('aria-label', t('menu.settings'));
    foot.textContent = t('foot');
    menuBox.hidden = view !== 'menu';
    main.hidden = ledger.hidden = view === 'menu';
    if (view === 'menu') renderMenu();
    else {
      renderLedger();
      renderBench();
      renderPreview();
      renderSide();
      renderBanner();
      renderLog();
      renderActions();
    }
    renderModal();
  }

  function renderLedger(): void {
    const curse = curCurse();
    lNight.extra.textContent = lBal.extra.textContent = lTrib.extra.textContent = '';
    if (inRun()) {
      const r = run!;
      const cfg = configOf(r);
      lNight.key.textContent = t('ledger.night');
      lNight.v.textContent = `${r.night} / ${cfg.tributes.length}`;
      lNight.extra.textContent = t(`contract.${r.contract}`);
      lBal.key.textContent = t('ledger.balance');
      lBal.v.textContent = String(r.balance);
      if (r.freeRerolls > 0) lBal.extra.textContent = t('ledger.freeReroll');
      lTrib.key.textContent = t('ledger.tribute');
      lTrib.v.textContent = String(tributeFor(r));
      if (r.tributeDiscount > 0) lTrib.extra.textContent = t('ledger.discount', { n: r.tributeDiscount });
    } else {
      lNight.key.textContent = t('ledger.mode');
      lNight.v.textContent = 'lab';
      lBal.key.textContent = t('ledger.labGain');
      lBal.v.textContent = lab.result ? String(lab.result.gain) : '–';
      lTrib.key.textContent = t('ledger.tribute');
      lTrib.v.textContent = '–';
    }
    lCurse.key.textContent = t('ledger.curse');
    lCurse.v.textContent = String(curse);
    fill.style.width = `${(curseMeterFill(curse) * 0.77).toFixed(2)}%`;
    const band = curseBand(curse).id;
    const penalties = inRun() && configOf(run!).cursePenalties;
    lCurse.extra.textContent =
      penalties && band === 'torment' ? t('band.tormentPenalty') : penalties && band === 'abyss' ? t('band.abyssPenalty') : t(`band.${band}`);
  }

  function renderActions(): void {
    bellBtn.textContent = t('action.ring');
    undoBtn.textContent = t('action.undo');
    speedLabel.textContent = t('action.speed');
    speed.textContent = '';
    for (const [v, label] of [['1', '1×'], ['2', '2×'], ['0', t('speed.instant')]] as const) {
      const o = el('option', '', label);
      o.value = v;
      speed.append(o);
    }
    speed.value = String(profile.settings.speed);
    const locked = playing || (inRun() && run!.phase !== 'organize');
    bellBtn.disabled = locked;
    undoBtn.hidden = sellBtn.hidden = !inRun();
    undoBtn.disabled = locked || !run || run.undoStack.length === 0;
    const selRelic = sel != null ? relicAt(sel) : null;
    sellBtn.disabled = locked || selRelic == null;
    sellBtn.textContent = selRelic && inRun() ? `${t('action.sell')} (+${sellPrice(selRelic)})` : t('action.sell');
  }

  function renderBench(): void {
    bench.textContent = '';
    bench.setAttribute('aria-label', t('bench.label'));
    const grid = playback && playing ? playback.grid : curGrid();
    const inst = playback && playing ? playback.instances : curInstances();
    const order = startOrder();
    const reach = sel != null ? reachOf(sel) : [];
    grid.cells.forEach((id, i) => {
      const c = rc(i);
      const b = el('button', 'cell');
      b.setAttribute('role', 'gridcell');
      b.dataset['i'] = String(i);
      const where = t('bench.cell', { r: c.row + 1, c: c.col + 1 });
      const relic = id != null ? inst[id]?.relic : undefined;
      if (id != null && relic) {
        const tx = relicText(relic);
        b.classList.add('filled', `tag-${RELICS[relic].tags[0] ?? 'none'}`);
        b.append(relicGlyph(relic, tx.glyph), el('span', 'nm', tx.name));
        const ord = order.get(id);
        if (ord) b.append(el('span', 'ord', ord));
        if (RELICS[relic].trigger === 'start') b.append(el('span', 'trig', t('bench.start')));
        b.setAttribute('aria-label', `${where}: ${tx.name}${ord ? ` (${t('bench.start')} ${ord})` : ''}`);
      } else if (isBlocked(i)) {
        b.classList.add('blocked');
        b.append(el('span', 'glyph', '✕'), el('span', 'nm', t('bench.blocked')));
        b.setAttribute('aria-label', `${where}: ${t('bench.blocked')}`);
      } else b.setAttribute('aria-label', `${where}: ${t('bench.empty')}`);
      if (sel === i) b.classList.add('sel');
      if (reach.includes(i)) b.classList.add('target');
      const fl = flashes.get(i);
      if (fl) b.classList.add('flash', fl);
      b.addEventListener('click', () => onCell(i));
      bench.append(b);
    });
    if (focusIdx != null) {
      (bench.children[focusIdx] as HTMLElement | undefined)?.focus();
      focusIdx = null;
    }
  }

  function renderPreview(): void {
    preview.textContent = '';
    if (playing) {
      preview.append(el('span', '', t('preview.resolving')));
      return;
    }
    if (inRun() && run!.phase !== 'organize') return;
    const add = (label: string, val: string, cls = '') => {
      const s = el('span', '', `${label} `);
      s.append(el('b', cls, val));
      preview.append(s);
    };
    const line = (text: string) => preview.append(el('span', 'warn', text));
    if (inRun()) {
      const fc = forecastNight(run!);
      const res = fc.result;
      const defeat = res.outcome === 'curse_defeat';
      add(t('preview.gain'), `+${res.gain}`);
      add(t('preview.curse'), `${run!.curse} → ${res.curse}`, defeat ? 'bad' : '');
      add(t('preview.after'), defeat ? t('preview.defeat') : String(fc.balanceAfter), defeat || fc.balanceAfter < 0 ? 'bad' : 'ok');
      if (res.destroyedIds.length) add(t('preview.destroyed'), res.destroyedIds.map((id) => relicText(run!.instances[id]!.relic).glyph).join(', '), 'bad');
      if (fc.fine > 0) line(t('preview.fine', { n: fc.fine, k: res.idleIds.length }));
      if (!defeat && fc.balanceAfter >= 0 && fc.penalty?.kind === 'block') line(t('preview.block', { cell: cellName(fc.penalty.cell) }));
      if (!defeat && fc.balanceAfter >= 0 && fc.penalty?.kind === 'consume') line(t('preview.consume', { relic: relicText(fc.penalty.relic).name }));
    } else {
      const res = labPreview();
      add(t('preview.gain'), `+${res.gain}`);
      add(t('preview.curse'), `${lab.curse} → ${res.curse}`, res.outcome === 'curse_defeat' ? 'bad' : '');
      if (res.destroyedIds.length) add(t('preview.destroyed'), res.destroyedIds.map((id) => relicText(lab.instances[id]!.relic).glyph).join(', '), 'bad');
    }
  }

  function offerButton(relic: RelicId, priceLabel: string, disabled: boolean, onClick: () => void, soldOut = false): HTMLButtonElement {
    const tx = relicText(relic);
    const def = RELICS[relic];
    const b = el('button', 'offer');
    b.disabled = disabled;
    const mid = el('div');
    const title = el('div', 't', soldOut ? `${tx.name} (${t('market.sold')})` : tx.name);
    title.append(el('span', `rar ${def.rarity}`, rarityText(def.rarity)));
    mid.append(title, el('div', 'd', tx.desc), el('div', 'tags', def.tags.map((g) => t(`tag.${g}`)).join(' · ')));
    b.append(relicGlyph(relic, tx.glyph), mid, el('span', 'p', priceLabel));
    b.addEventListener('click', onClick);
    return b;
  }

  function renderSide(): void {
    side.textContent = '';
    if (inRun()) {
      const r = run!;
      if (r.phase === 'organize') {
        side.append(el('h2', '', t('market.title')), el('p', 'hint', t('market.hint')));
        const cfgA = configOf(r);
        if (cfgA.finalAudit && r.night === cfgA.tributes.length) side.insertBefore(el('div', 'art-slot screen_audit'), side.firstChild);
        const list = el('div', 'offers');
        const noRoom = !r.grid.cells.some((c, i) => c == null && !isBlocked(i));
        r.market.forEach((o, k) => {
          const price = RELICS[o.relic].price;
          list.append(
            offerButton(o.relic, t('market.price', { n: price }), o.sold || r.balance < price || noRoom || playing, () => {
              const at = sel != null && r.grid.cells[sel] == null && !isBlocked(sel) ? rc(sel) : undefined;
              if (act(at ? { type: 'buy', offer: k, at } : { type: 'buy', offer: k })) {
                sel = null;
                sfx('buy');
              }
              render();
            }, o.sold),
          );
        });
        side.append(list);
        const free = r.freeRerolls > 0;
        side.append(
          button('btn ico ico-reroll', free ? t('market.rerollFree') : `${t('market.reroll')} (${t('market.price', { n: r.rerollCost })})`, () => {
            if (act({ type: 'reroll' })) sfx('click');
            render();
          }, (!free && r.balance < r.rerollCost) || playing),
        );
      } else if (r.phase === 'reward') {
        side.append(el('h2', '', t('reward.title')), el('p', 'hint', r.rewardOptions.length ? t('reward.pick') : t('reward.full')));
        const list = el('div', 'offers');
        r.rewardOptions.forEach((relic, k) =>
          list.append(offerButton(relic, t('reward.free'), playing, () => {
            if (act({ type: 'chooseReward', index: k })) sfx('place');
            playback = null;
            if (run?.phase === 'omen') sfx('omen');
            render();
          })),
        );
        side.append(list);
        side.append(button('btn', t('reward.skip'), () => {
          act({ type: 'skipReward' });
          playback = null;
          if (run?.phase === 'omen') sfx('omen');
          render();
        }, playing));
      } else if (r.phase === 'omen' && r.omen) {
        const o = r.omen;
        const target = o === 'hungry_floor' ? hungryFloorTarget(r) : null;
        const tx = omenText(o);
        const body = tx.body
          .replace('{relic}', target !== null ? relicText(r.instances[target]!.relic).name : '–')
          .replace('{n}', String(target !== null ? RELICS[r.instances[target]!.relic].price * OMEN.hungryFloorMultiplier : 0));
        const card = el('div', 'omen');
        card.append(el('div', `omen-art omen_${o}`), el('h3', '', tx.title), el('p', '', body));
        const can = omenAvailable(r, o);
        if (!can) card.append(el('p', 'hint', t('omen.unavailable')));
        const row = el('div', 'row');
        row.append(
          button('bell', t('omen.accept'), () => {
            if (act({ type: 'omen', accept: true })) sfx('omen');
            render();
          }, !can),
          button('btn', t('omen.refuse'), () => {
            act({ type: 'omen', accept: false });
            sfx('click');
            render();
          }),
        );
        card.append(row);
        side.append(el('h2', '', t('omen.title')), el('p', 'hint', t('omen.hint')), card);
      } else {
        side.append(el('h2', '', t('over.title')), el('p', 'hint', t('over.hint')));
        const row = el('div', 'row');
        row.append(
          button('btn', t('again'), () => startRun(r.contract, randomSeedText())),
          button('btn', t('toMenu'), () => {
            view = 'menu';
            render();
          }),
        );
        side.append(row);
      }
      side.append(el('p', 'hint', `${t('seed.label')}: ${r.seedText}`));
    } else {
      side.append(el('h2', '', t('lab.title')), el('p', 'hint', t('lab.hint')));
      const pal = el('div', 'palette');
      for (const rid of RELIC_IDS) {
        const b = el('button');
        b.setAttribute('aria-pressed', String(labPick === rid));
        b.append(relicGlyph(rid, relicText(rid).glyph), el('span', '', relicText(rid).name));
        b.addEventListener('click', () => {
          labPick = rid;
          sel = null;
          render();
        });
        pal.append(b);
      }
      side.append(pal);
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
      side.append(row);
      const pr = el('div', 'row');
      const ps = el('select', 'btn');
      ps.id = 'preset';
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
      pr.append(ps, button('btn', t('lab.clear'), () => {
        lab = emptyLab();
        sel = null;
        playback = null;
        render();
      }));
      side.append(pr);
    }
    const det = el('div', 'detail');
    const rel = sel != null ? relicAt(sel) : null;
    if (rel) {
      const d = RELICS[rel];
      det.append(
        el('b', '', relicText(rel).name),
        ` · ${rarityText(d.rarity)} · ${t(d.trigger === 'start' ? 'trigger.start' : 'trigger.wake')} · ${d.tags.map((g) => t(`tag.${g}`)).join(', ')}`,
        el('br'),
        relicText(rel).desc,
      );
    } else det.append(el('span', 'hint', t('detail.none')));
    side.append(det);
  }

  function renderBanner(): void {
    banner.textContent = '';
    const box = (title: string, lines: string[], lose: boolean, screen?: string) => {
      const b = el('div', `banner${lose ? ' lose' : ''}`);
      if (screen) b.append(el('div', `screen-art ${screen}`));
      b.append(el('h3', '', title));
      for (const l of lines) if (l) b.append(el('p', 'hint', l));
      banner.append(b);
    };
    if (playing) return;
    if (notice) {
      box(notice, [], true);
      return;
    }
    if (inRun()) {
      const r = run!;
      const n = r.lastNight;
      const extras = (): string[] => {
        if (!n) return [];
        const out: string[] = [];
        if (n.fine > 0) out.push(t('end.fine', { n: n.fine }));
        if (n.penalty?.kind === 'block') out.push(t('end.blocked', { cell: cellName(n.penalty.cell) }));
        if (n.penalty?.kind === 'consume') out.push(t('end.consumed', { relic: relicText(n.penalty.relic).name }));
        return out;
      };
      if (r.phase === 'lost' && n) {
        if (r.lossReason === 'curse') box(t('end.curseTitle'), [t('end.curseBody', { n: n.night, seed: r.seedText }), ...extras()], true, 'end_defeat_curse');
        else
          box(t('end.debtTitle'), [t('end.debtBody', { short: n.tribute + n.fine - r.balance, t: n.tribute, n: n.night, seed: r.seedText }), ...extras()], true, 'end_defeat_debt');
      } else if (r.phase === 'won') {
        box(
          t('end.winTitle'),
          [t('end.winBody', { n: configOf(r).tributes.length, b: r.balance, c: r.curse, seed: r.seedText }), ...extras(), record ? t('end.record') : ''],
          false,
          'end_victory',
        );
      } else if ((r.phase === 'reward' || r.phase === 'omen') && n) {
        box(t('end.paidTitle', { t: n.tribute }), [t('end.paidBody', { g: n.gain, b: r.balance }), ...extras()], false, 'tribute_paid');
      }
    } else if (lab.result) {
      const res = lab.result;
      const lose = res.outcome === 'curse_defeat';
      box(lose ? t('lab.lose') : t('lab.win', { n: res.gain }), [t('lab.summary', { a: lab.curse, b: res.curse, n: res.events.length })], lose);
    }
  }

  function renderLog(): void {
    logTitle.textContent = t('log.title');
    logBox.textContent = '';
    if (!playback) {
      logBox.append(el('div', 'm', t('log.empty')));
      return;
    }
    for (const e of playback.events) {
      if (activeSeq != null && e.seq > activeSeq) break;
      const [cls, txt] = logLine(e, playback.instances);
      const d = el('div', cls, txt);
      if (e.seq === activeSeq) d.classList.add('now');
      logBox.append(d);
    }
    logBox.scrollTop = logBox.scrollHeight;
  }

  function renderMenu(): void {
    menuBox.textContent = '';
    const hero = el('div', 'hero');
    hero.append(el('div', 'screen-art bg_title'), el('p', 'tagline', t('app.tagline')));
    menuBox.append(hero);
    if (notice) {
      const b = el('div', 'banner lose');
      b.append(el('p', 'hint', notice));
      menuBox.append(b);
    }
    const p = profile;
    const firstTime = p.runs === 0 && run == null;
    const resumable = run != null && (run.phase === 'organize' || run.phase === 'reward' || run.phase === 'omen');

    // 1. Uma ação principal, grande, que muda conforme a situação (continuar, primeira vez ou nova partida).
    const main = el('section', 'panel menu-main');
    main.setAttribute('aria-label', t('menu.mainLabel'));
    if (resumable) {
      const r = run!;
      main.append(
        el('h2', '', t('menu.continueTitle')),
        el('p', 'hint', t('menu.continueInfo', { contract: t(`contract.${r.contract}`), night: r.night, total: CONTRACTS[r.contract].tributes.length })),
        button('bell big', t('menu.continue'), () => {
          view = 'run';
          notice = null;
          render();
        }),
      );
    } else if (firstTime) {
      main.append(
        el('h2', '', t('menu.welcomeTitle')),
        el('p', 'lead', t('menu.welcome')),
        button('bell big', t('menu.firstStart'), () => startRun('short', randomSeedText())),
      );
    }

    // 2. Escolha de contrato. Na primeira vez e com partida em andamento fica recolhida.
    const contractBox = el('details', 'contract-pick');
    contractBox.open = !firstTime && !resumable;
    const sum = el('summary', '', firstTime || resumable ? t('menu.newRunOther') : t('menu.newRun'));
    contractBox.append(sum);
    const choices = el('div', 'offers contracts');
    for (const id of ['short', 'full'] as const) {
      const b = el('button', 'offer contract');
      b.setAttribute('aria-pressed', String(menuContract === id));
      const mid = el('div');
      mid.append(el('div', 't', t(`contract.${id}`)), el('div', 'd', t(`contract.${id}Desc` as StringKey)));
      b.append(el('span', 'glyph', id === 'short' ? 'V' : 'VIII'), mid);
      b.addEventListener('click', () => {
        menuContract = id;
        sfx('click');
        render();
      });
      choices.append(b);
    }
    const seedBox = el('details', 'seed-box');
    seedBox.append(el('summary', '', t('menu.seedToggle')));
    const row = el('div', 'row');
    const lbl = el('label', '', t('menu.seed'));
    lbl.htmlFor = 'seed';
    const inp = el('input');
    inp.type = 'text';
    inp.id = 'seed';
    inp.style.width = '11em';
    row.append(lbl, inp);
    seedBox.append(row, el('p', 'hint', t('menu.seedHint')));
    contractBox.append(el('div', 'art-slot screen_contract_select'), choices, seedBox, button(firstTime || resumable ? 'btn' : 'bell big', t('menu.sign'), () => startRun(menuContract, inp.value.trim() || randomSeedText())));
    if (firstTime || resumable) main.append(contractBox);
    else {
      main.append(el('h2', '', t('menu.newRun')));
      contractBox.open = true;
      contractBox.classList.add('flat');
      sum.hidden = true;
      main.append(contractBox);
    }
    const grid = el('div', 'menu-grid');
    grid.append(main);

    // 3. Desafio do dia: mesmo contrato para todos, com data e contagem até o próximo.
    const daily = el('section', 'panel daily');
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const mins = Math.max(1, Math.round((next.getTime() - now.getTime()) / 60000));
    const date = now.toLocaleDateString(p.settings.lang === 'en' ? 'en' : 'pt-BR', { day: 'numeric', month: 'long' });
    daily.append(
      el('div', 'daily-date', date),
      el('h2', '', t('menu.daily')),
      el('p', 'hint', t('menu.dailyInfo')),
      button('btn', t('menu.dailyStart'), () => startRun('full', todaySeed())),
      el('p', 'hint daily-next', t('menu.dailyNext', { h: Math.floor(mins / 60), m: mins % 60 })),
    );
    grid.append(daily);
    menuBox.append(grid);

    // 4. Progresso em uma linha, para o jogador ver que está avançando.
    if (p.runs > 0) {
      const stats = el('div', 'menu-stats');
      stats.append(
        el('span', '', t('menu.statRuns', { n: p.runs })),
        el('span', '', t('menu.statWins', { n: p.wins })),
        el('span', '', t('menu.statRelics', { n: p.seenRelics.length, t: RELIC_IDS.length })),
      );
      menuBox.append(stats);
    }

    // 5. Atalhos discretos.
    const more = el('nav', 'menu-links');
    more.setAttribute('aria-label', t('menu.linksLabel'));
    more.append(
      button('link', t('menu.diary'), () => openModal('diary')),
      button('link', t('menu.settings'), () => openModal('settings')),
      button('link', t('menu.tutorial'), () => {
        tutStep = 0;
        openModal('tutorial');
      }),
    );
    menuBox.append(more);
  }

  function openModal(m: Modal): void {
    modal = m;
    sfx('click');
    render();
    (overlay.querySelector('button') as HTMLElement | null)?.focus();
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
    if (modal === null) return;
    const box = el('div', 'panel modal');
    if (modal === 'tutorial') {
      overlay.setAttribute('aria-label', t('tut.title', { i: tutStep + 1 }));
      box.append(el('h2', '', t('tut.title', { i: tutStep + 1 })), el('p', '', t(`tut.${tutStep + 1}` as StringKey)));
      const row = el('div', 'row');
      if (tutStep < 2) row.append(button('bell', t('tut.next'), () => { tutStep++; render(); }), button('btn', t('tut.skip'), closeModal));
      else row.append(button('bell', t('tut.done'), closeModal));
      box.append(row);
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
        d.title = seen ? relicText(rid).desc : '';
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

  // ---------- interações ----------
  function reduceMotion(): boolean {
    return profile.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function startRun(contract: ContractId, seed: string): void {
    run = createRun(seed, CONTRACTS[contract]);
    record = false;
    track();
    persist();
    view = 'run';
    sel = null;
    playback = null;
    notice = null;
    sfx('click');
    if (!profile.tutorialDone) {
      tutStep = 0;
      modal = 'tutorial';
    }
    render();
  }

  function onCell(i: number): void {
    if (playing) return;
    focusIdx = i;
    notice = null;
    if (inRun() && run!.phase !== 'organize') return;
    const g = curGrid();
    if (view === 'lab' && sel == null && g.cells[i] == null) {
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
    if (sel == null || g.cells[sel] == null) {
      sel = i;
      render();
      return;
    }
    if (sel === i) {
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
    if (inRun()) {
      if (act({ type: 'move', from: rc(sel), to: rc(i) })) sfx('place');
    } else {
      const cells = g.cells.slice();
      [cells[sel], cells[i]] = [cells[i] ?? null, cells[sel] ?? null];
      lab.grid = { ...g, cells };
      lab.result = null;
      sfx('place');
    }
    sel = null;
    render();
  }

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

  async function ringBell(): Promise<void> {
    sel = null;
    notice = null;
    let events: readonly GameEvent[];
    const before: Playback = { events: [], instances: { ...curInstances() }, grid: curGrid() };
    if (inRun()) {
      if (!act({ type: 'ring' })) return render();
      events = run!.lastNight?.events ?? [];
    } else {
      lab.result = labPreview();
      events = lab.result.events;
    }
    sfx('bell');
    playback = { ...before, events };
    const sp = profile.settings.speed;
    if (sp > 0) {
      playing = true;
      const delay = (reduceMotion() ? 120 : 380) / sp;
      let grid = before.grid;
      for (const e of events) {
        activeSeq = e.seq;
        flashes = new Map();
        const hit = (id: InstanceId, cls: string) => {
          const p = grid.cells.indexOf(id);
          if (p >= 0) flashes.set(p, cls);
        };
        if ('sourceId' in e)
          hit(e.sourceId, e.type === 'CHANGE_CURSE' ? 'flash-curse' : /GAIN|COPY|REPEAT|WARD|BLOCKED/.test(e.type) ? 'flash-gain' : 'flash');
        if (e.type === 'COPY_EFFECT' || e.type === 'REACTIVATE') hit(e.targetId, 'flash-gain');
        if (e.type === 'DESTROY') {
          hit(e.targetId, 'flash-destroy');
          playback = { ...playback, grid };
        }
        const s = eventSfx(e);
        if (s) sfx(s);
        render();
        if (e.type === 'DESTROY') {
          const cells = grid.cells.slice();
          cells[cells.indexOf(e.targetId)] = null;
          grid = { ...grid, cells };
          playback = { ...playback, grid };
        }
        await new Promise((r) => setTimeout(r, delay));
      }
      playing = false;
      flashes = new Map();
      activeSeq = null;
    }
    if (inRun() && run!.phase === 'won') sfx('win');
    else if (inRun() && run!.phase === 'lost') sfx('lose');
    render();
  }

  bellBtn.addEventListener('click', () => void ringBell());
  undoBtn.addEventListener('click', () => {
    if (act({ type: 'undo' })) sfx('click');
    sel = null;
    render();
  });
  sellBtn.addEventListener('click', () => {
    if (sel != null && act({ type: 'sell', at: rc(sel) })) {
      sel = null;
      sfx('sell');
    }
    render();
  });
  speed.addEventListener('change', () => setSettings({ speed: Number(speed.value) as 0 | 1 | 2 }));
  const switchView = (v: View) => {
    if (playing) return;
    if (v === 'run' && !run) return;
    view = v;
    sel = null;
    playback = null;
    sfx('click');
    render();
  };
  tabMenu.addEventListener('click', () => switchView('menu'));
  tabRun.addEventListener('click', () => switchView('run'));
  tabLab.addEventListener('click', () => switchView('lab'));
  gear.addEventListener('click', () => openModal('settings'));
  // O áudio só pode nascer num gesto do jogador.
  root.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
  root.addEventListener('keydown', () => audio.unlock(), { capture: true });
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal !== null) closeModal();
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

  if (run && (run.phase === 'organize' || run.phase === 'reward' || run.phase === 'omen')) view = 'run';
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
