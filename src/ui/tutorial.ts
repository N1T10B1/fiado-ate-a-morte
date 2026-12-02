/**
 * Primeira noite guiada: a viúva no guichê ensina fazendo, uma frase por vez, com uma mão que
 * aponta o alvo. Depois dela, cada mecânica nova (presságio, maldição, destruição, última noite)
 * é explicada uma única vez, quando aparece. Só lê o estado (ganchos gc:* de #stage); quem
 * joga é o jogador, e qualquer caminho fora do roteiro é aceito.
 */
import { type Coord, type Grid, type RunConfig, type RunState, tributeFor } from '../core';
import { tutLine, type TutKey } from './dialogue';
import type { Guiche, Mood } from './guiche';

const handArt = Object.values(import.meta.glob<string>('../assets/ui/ui_tutorial_hand.webp', { eager: true, import: 'default' }))[0];

type Step = 'off' | 'hello' | 'candle' | 'bell' | 'night' | 'result' | 'gift' | 'shop' | 'reach';
type Detail = { run: RunState | null; view: string; events?: readonly { type: string; byId?: number | null }[] };

export interface TutorialDeps {
  /** Grava no perfil que a primeira noite guiada terminou (ou foi pulada). */
  done(): void;
}

export interface Tutorial {
  /** Começa a noite guiada na partida atual (deve estar na noite 1, organizando). */
  begin(): void;
  active(): boolean;
  stop(): void;
}

const HINTS_KEY = 'grave-credit.hints';
type HintId = 'omen' | 'curse' | 'destroy' | 'last';

function loadHints(): Set<HintId> {
  try {
    const raw = window.localStorage.getItem(HINTS_KEY);
    const arr: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? (arr.filter((x) => typeof x === 'string') as HintId[]) : []);
  } catch {
    return new Set();
  }
}
function saveHints(h: Set<HintId>): void {
  try {
    window.localStorage.setItem(HINTS_KEY, JSON.stringify([...h]));
  } catch {
    /* sem armazenamento: as dicas podem repetir, sem problema */
  }
}

const dist = (a: Coord, b: Coord) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col);

/**
 * Configuração da partida guiada: a mesma do contrato, com a vela afastada uma casa do crânio,
 * para o primeiro gesto do jogador ser encostar uma na outra. Não muda regra nem número.
 */
export function tutorialConfig(cfg: RunConfig): RunConfig {
  const skull = cfg.startRelics.find((s) => s.relic === 'skull');
  const candleIx = cfg.startRelics.findIndex((s) => s.relic === 'candle');
  if (!skull || candleIx < 0) return cfg;
  // Bancada que cresce (etapa 4): só as casas liberadas no início contam.
  const startOpen = (cfg as { bench?: { startOpen?: readonly Coord[] } }).bench?.startOpen ?? [];
  const isOpen = (r: number, c: number) => startOpen.length === 0 || startOpen.some((o) => o.row === r && o.col === c);
  const used = new Set(cfg.startRelics.filter((_, i) => i !== candleIx).map((s) => `${s.row},${s.col}`));
  const free = (r: number, c: number) => r >= 0 && c >= 0 && r < cfg.gridSize && c < cfg.gridSize && isOpen(r, c) && !used.has(`${r},${c}`);
  // Duas casas do crânio, com uma casa livre no meio do caminho: um arrasto curto resolve.
  const sk = { row: skull.row, col: skull.col };
  for (let r = 0; r < cfg.gridSize; r++)
    for (let c = 0; c < cfg.gridSize; c++) {
      if (!free(r, c) || dist({ row: r, col: c }, sk) !== 2) continue;
      const middle = [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dr, dc]) => {
        const m = { row: r + dr!, col: c + dc! };
        return free(m.row, m.col) && dist(m, sk) === 1;
      });
      if (middle) {
        const startRelics = cfg.startRelics.map((s, i) => (i === candleIx ? { ...s, row: r, col: c } : s));
        return { ...cfg, startRelics };
      }
    }
  return cfg;
}

function cellsOf(grid: Grid, run: RunState, relic: string): Coord[] {
  const out: Coord[] = [];
  grid.cells.forEach((id, i) => {
    if (id != null && run.instances[id]?.relic === relic) out.push({ row: Math.floor(i / grid.cols), col: i % grid.cols });
  });
  return out;
}

function candleTouchesSkull(run: RunState): boolean {
  const skulls = cellsOf(run.grid, run, 'skull');
  return cellsOf(run.grid, run, 'candle').some((c) => skulls.some((s) => dist(c, s) === 1));
}

/** Casa livre ao lado de um crânio mais perto da vela, para a mão mostrar o arrasto. */
function dragHint(run: RunState): { from: number; to: number } | null {
  const g = run.grid;
  const candle = cellsOf(g, run, 'candle')[0];
  if (!candle) return null;
  let best: Coord | null = null;
  for (const s of cellsOf(g, run, 'skull'))
    for (const [dr, dc] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const c = { row: s.row + dr, col: s.col + dc };
      if (c.row < 0 || c.col < 0 || c.row >= g.rows || c.col >= g.cols) continue;
      if (g.cells[c.row * g.cols + c.col] != null) continue;
      const open = (run as { openCells?: readonly boolean[] }).openCells;
      if (open && open[c.row * g.cols + c.col] !== true) continue;
      if (run.blockedCell && run.blockedCell.row === c.row && run.blockedCell.col === c.col) continue;
      if (!best || dist(c, candle) < dist(best, candle)) best = c;
    }
  return best ? { from: candle.row * g.cols + candle.col, to: best.row * g.cols + best.col } : null;
}

export function mountTutorial(stage: HTMLElement, guiche: Guiche, deps: TutorialDeps): Tutorial {
  let step: Step = 'off';
  let run: RunState | null = null;
  let view = 'menu';
  const hints = loadHints();
  let hintNight = -1;

  // ---------- mão que aponta ----------
  const hand = document.createElement('div');
  hand.className = 'tut-hand';
  hand.hidden = true;
  hand.setAttribute('aria-hidden', 'true');
  if (handArt) {
    hand.classList.add('has-img');
    hand.style.setProperty('--tut-hand-img', `url("${handArt}")`);
  }
  stage.append(hand);
  let target: { sel: string; to?: string } | null = null;
  let raf = 0;

  function rectIn(sel: string): DOMRect | null {
    const e = stage.querySelector(sel) as HTMLElement | null;
    if (!e || e.offsetParent === null) return null;
    return e.getBoundingClientRect();
  }

  function place(): void {
    raf = 0;
    if (!target) return;
    const a = rectIn(target.sel);
    if (!a) {
      hand.hidden = true;
      return;
    }
    const s = stage.getBoundingClientRect();
    const b = target.to ? rectIn(target.to) : null;
    hand.hidden = false;
    hand.classList.toggle('drag', !!b);
    const x1 = a.left - s.left + a.width / 2;
    const y1 = a.top - s.top + a.height / 2;
    hand.style.setProperty('--x1', `${x1}px`);
    hand.style.setProperty('--y1', `${y1}px`);
    hand.style.setProperty('--x2', `${b ? b.left - s.left + b.width / 2 : x1}px`);
    hand.style.setProperty('--y2', `${b ? b.top - s.top + b.height / 2 : y1}px`);
  }
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(place);
  };
  window.addEventListener('resize', schedule);

  function point(sel: string | null, to?: string): void {
    stage.querySelectorAll('.tut-glow').forEach((e) => e.classList.remove('tut-glow'));
    target = sel ? { sel, ...(to ? { to } : {}) } : null;
    if (!target) {
      hand.hidden = true;
      return;
    }
    glow();
    schedule();
  }
  function glow(): void {
    if (!target) return;
    stage.querySelector(target.sel)?.classList.add('tut-glow');
    if (target.to) stage.querySelector(target.to)?.classList.add('tut-glow');
  }

  // ---------- falas ----------
  function talk(key: TutKey, opts: { mood?: Mood; next?: () => void; nextLabel?: TutKey; vars?: Record<string, string | number> } = {}): void {
    const actions = [];
    if (opts.next) actions.push({ label: tutLine(opts.nextLabel ?? 'next'), onClick: opts.next, primary: true });
    if (step !== 'off' && step !== 'reach') actions.push({ label: tutLine('skip'), onClick: finish });
    guiche.speak({ text: tutLine(key, opts.vars), mood: opts.mood ?? 'talk', owner: 'tutorial', actions });
  }

  function go(s: Step): void {
    step = s;
    const r = run;
    switch (s) {
      case 'hello':
        point('.receipt');
        talk('hello', { vars: { n: r ? tributeFor(r) : 10 }, next: () => go(r && candleTouchesSkull(r) ? 'bell' : 'candle') });
        break;
      case 'candle': {
        const h = r ? dragHint(r) : null;
        point(h ? `.cell[data-i="${h.from}"]` : '.bench', h ? `.cell[data-i="${h.to}"]` : undefined);
        talk('candle');
        break;
      }
      case 'bell':
        point('.bellobj');
        talk('bell');
        break;
      case 'night':
        point(null);
        break;
      case 'result':
        break;
      case 'gift':
        point('.gift');
        talk('gift');
        break;
      case 'shop':
        point('.ware');
        talk('shop', { next: () => go('reach') });
        break;
      case 'reach':
        point('.cell.filled');
        talk('reach', { next: finish, nextLabel: 'gotIt' });
        break;
      case 'off':
        point(null);
        break;
    }
  }

  function finish(): void {
    const was = step;
    step = 'off';
    point(null);
    guiche.setLocked(false);
    guiche.hold(null);
    if (was !== 'off') {
      deps.done();
      guiche.resume();
    }
  }

  function afterNight(r: RunState): void {
    const n = r.lastNight;
    if (!n) return;
    step = 'result';
    point(null);
    if (!n.paid || r.phase === 'lost') {
      talk('unpaid', { mood: 'angry', next: finish, nextLabel: 'gotIt' });
      return;
    }
    talk('paid', {
      mood: 'happy',
      next: () => {
        if (run?.phase === 'reward') go('gift');
        else if (run?.phase === 'organize') go('shop');
        else finish();
      },
    });
  }

  // ---------- dicas de primeira vez (depois do tutorial) ----------
  function hint(id: HintId, key: TutKey, sel: string | null): void {
    if (hints.has(id)) return;
    hints.add(id);
    saveHints(hints);
    guiche.enqueue({
      text: tutLine(key),
      mood: 'talk',
      owner: 'tutorial',
      actions: [{ label: tutLine('gotIt'), primary: true, onClick: () => point(null) }],
    });
    if (sel) window.setTimeout(() => point(sel), 50);
  }

  function contextual(r: RunState): void {
    const key = r.night * 10 + ['organize', 'reward', 'omen', 'won', 'lost'].indexOf(r.phase);
    if (key === hintNight) return;
    hintNight = key;
    const n = r.lastNight;
    if (r.phase === 'omen') hint('omen', 'firstOmen', '.scene-card');
    if (n && n.destroyedIds.length > 0) hint('destroy', 'firstDestroy', null);
    if (n && r.curse > 0 && n.events.some((e) => e.type === 'CHANGE_CURSE' && e.delta > 0)) hint('curse', 'firstCurse', '.cursebox');
    const total = r.contract === 'full' ? 8 : 5;
    if (r.phase === 'organize' && r.night === total && r.night > 1) hint('last', 'firstLast', '.receipt');
  }

  // ---------- ganchos ----------
  let busy = false;
  stage.addEventListener('gc:render', (e) => {
    const d = (e as CustomEvent<Detail>).detail;
    queueMicrotask(() => {
      run = d.run;
      view = d.view;
      if (view !== 'run' || !run) {
        if (step !== 'off') point(null);
        return;
      }
      if (busy) return;
      if (step === 'off') {
        contextual(run);
        glow();
        schedule();
        return;
      }
      glow();
      schedule();
      // Velocidade instantânea: não há gc:night-start/end, a noite já passou.
      if ((step === 'candle' || step === 'bell' || step === 'hello') && run.lastNight?.night === 1) return afterNight(run);
      if (step === 'candle' && candleTouchesSkull(run)) go('bell');
      else if (step === 'bell' && !candleTouchesSkull(run) && run.phase === 'organize') go('candle');
      else if (step === 'candle') {
        // A vela pode ter mudado de casa sem encostar: a mão acompanha.
        const h = dragHint(run);
        if (h) point(`.cell[data-i="${h.from}"]`, `.cell[data-i="${h.to}"]`);
      } else if (step === 'gift' && run.phase !== 'reward') go(run.phase === 'organize' ? 'shop' : 'off');
      else if (step === 'result' && run.phase === 'organize' && run.night >= 2 && !run.lastNight?.paid) finish();
    });
  });
  stage.addEventListener('gc:night-start', (e) => {
    busy = true;
    const d = (e as CustomEvent<Detail>).detail;
    if (step === 'off') return;
    const woke = (d.events ?? []).some((ev) => ev.type === 'ACTIVATE' && ev.byId != null);
    go('night');
    talk(woke ? 'watchGood' : 'watchBad', { mood: woke ? 'happy' : 'scared' });
  });
  stage.addEventListener('gc:night-end', (e) => {
    busy = false;
    const d = (e as CustomEvent<Detail>).detail;
    run = d.run;
    if (step !== 'off' && run) afterNight(run);
    else if (run) contextual(run);
  });

  return {
    begin() {
      guiche.setLocked(true);
      guiche.hold('widow');
      step = 'hello';
      // O primeiro render da partida pode ainda não ter chegado: espera um quadro.
      requestAnimationFrame(() => go('hello'));
    },
    active: () => step !== 'off',
    stop() {
      step = 'off';
      point(null);
      guiche.setLocked(false);
      guiche.hold(null);
    },
  };
}
