/**
 * O morto no guichê: o cliente da noite aparece na janela da parede, cobra o fiado, assiste à
 * noite e reage ao resultado. Só apresenta; lê o estado pelos ganchos gc:* de #stage (app.ts)
 * e nunca altera a partida. A escolha do cliente é cosmética (hash da seed, não o PRNG do jogo).
 */
import './guiche.css';
import { tributeFor, type RunState } from '../core';
import { CUSTOMER_IDS, customerFor, customerLine, customerName, type CustomerId, type LineKey } from './dialogue';

export type Mood = 'neutral' | 'happy' | 'angry' | 'scared' | 'talk';

export interface SpeechAction {
  readonly label: string;
  readonly onClick: () => void;
  readonly primary?: boolean;
}

export interface Speech {
  readonly text: string;
  readonly mood?: Mood;
  /** Botões no balão; com botões, a fala só sai quando o jogador clica. */
  readonly actions?: readonly SpeechAction[];
  /** Quem fala: falas do tutorial passam por cima do cliente enquanto ele estiver no controle. */
  readonly owner?: 'customer' | 'tutorial';
}

export interface Guiche {
  /** Fala já, limpando a fila. */
  speak(s: Speech): void;
  /** Fala depois das falas da fila. */
  enqueue(s: Speech): void;
  /** Enquanto travado pelo tutorial, as falas automáticas do cliente são descartadas. */
  setLocked(locked: boolean): void;
  /** Pedido da noite (etapa 4): um bilhete preso ao guichê; null tira. */
  setRequest(text: string | null): void;
  current(): CustomerId | null;
  /** Mantém um cliente no guichê (o tutorial segura a viúva até o fim); null devolve ao normal. */
  hold(id: CustomerId | null): void;
  /** Repete a fala da fase atual (o cliente volta a falar depois do tutorial). */
  resume(): void;
}

type Detail = { run: RunState | null; view: string; events?: readonly unknown[] };

const portraits = import.meta.glob<string>('../assets/customers/char_customer_*.webp', { eager: true, import: 'default' });
const PORTRAIT: Partial<Record<CustomerId, string>> = {};
for (const [path, url] of Object.entries(portraits)) {
  const m = /char_customer_([a-z]+)\.webp$/.exec(path);
  if (m && (CUSTOMER_IDS as readonly string[]).includes(m[1] as string)) PORTRAIT[m[1] as CustomerId] = url;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const reduced = () => document.body.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountGuiche(host: HTMLElement, stage: HTMLElement): Guiche {
  host.textContent = '';
  host.classList.add('gq');
  const win = el('div', 'gq-window');
  const portrait = el('div', 'gq-portrait');
  const img = el('img', 'gq-img');
  img.alt = '';
  img.draggable = false;
  const sil = el('div', 'gq-sil');
  portrait.append(sil, img);
  const sill = el('div', 'gq-sill');
  const plate = el('div', 'gq-name');
  win.append(portrait, sill, plate);
  const bubble = el('div', 'gq-bubble');
  bubble.setAttribute('aria-live', 'polite');
  const text = el('p', 'gq-text');
  const row = el('div', 'gq-actions');
  bubble.append(text, row);
  const note = el('div', 'gq-request');
  note.hidden = true;
  host.append(win, bubble, note);

  let who: CustomerId | null = null;
  let locked = false;
  let busy = false;
  let runKey = '';
  let phaseKey = '';
  let reactedNight = 0;
  let queue: Speech[] = [];
  let showing: Speech | null = null;
  let typeTimer = 0;
  let holdTimer = 0;
  let typing = false;
  let held: CustomerId | null = null;
  let lastDetail: Detail | null = null;

  function setCustomer(id: CustomerId | null): void {
    if (id === who) return;
    who = id;
    host.dataset['customer'] = id ?? '';
    host.classList.toggle('empty', id === null);
    plate.textContent = id ? customerName(id) : '';
    const src = id ? PORTRAIT[id] : undefined;
    img.hidden = !src;
    sil.hidden = !!src;
    if (src) img.src = src;
    if (id && !reduced()) {
      portrait.classList.remove('enter');
      void portrait.offsetWidth;
      portrait.classList.add('enter');
    }
  }

  function setMood(m: Mood): void {
    portrait.dataset['mood'] = m;
    if (!reduced() && (m === 'angry' || m === 'scared' || m === 'happy')) {
      portrait.classList.remove('jolt');
      void portrait.offsetWidth;
      portrait.classList.add('jolt');
    }
  }

  function finishTyping(): void {
    window.clearInterval(typeTimer);
    typing = false;
    if (showing) text.textContent = showing.text;
  }

  function show(s: Speech): void {
    showing = s;
    window.clearTimeout(holdTimer);
    window.clearInterval(typeTimer);
    bubble.hidden = false;
    bubble.classList.toggle('tut', s.owner === 'tutorial');
    setMood(s.mood ?? 'talk');
    row.textContent = '';
    for (const a of s.actions ?? []) {
      const b = el('button', a.primary ? 'gq-btn primary' : 'gq-btn', a.label);
      b.type = 'button';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (showing !== s) return;
        showing = null;
        a.onClick();
        if (!showing) next();
        if (!showing) bubble.hidden = true;
      });
      row.append(b);
    }
    row.hidden = !(s.actions && s.actions.length);
    if (reduced()) {
      text.textContent = s.text;
    } else {
      text.textContent = '';
      typing = true;
      let i = 0;
      typeTimer = window.setInterval(() => {
        i += 2;
        text.textContent = s.text.slice(0, i);
        if (i >= s.text.length) finishTyping();
      }, 28);
    }
    if (!s.actions || s.actions.length === 0) {
      // Sem botões: fica o tempo de leitura e passa para a próxima da fila (a última fica no balão).
      const ms = 1600 + s.text.length * 45;
      holdTimer = window.setTimeout(() => {
        if (showing === s && queue.length) next();
      }, ms);
    }
  }

  function next(): void {
    const s = queue.shift();
    if (s) show(s);
    else if (showing === null) setMood('neutral');
  }

  function accept(s: Speech): boolean {
    return !(locked && s.owner !== 'tutorial');
  }

  bubble.addEventListener('click', (e) => {
    e.stopPropagation();
    if (typing) finishTyping();
    else if (showing && !(showing.actions && showing.actions.length) && queue.length) next();
  });

  // ---------------- reações às fases da partida ----------------
  const say = (key: LineKey, mood: Mood, night: number, vars?: Record<string, string | number>, now = false): void => {
    if (!who) return;
    const s: Speech = { text: customerLine(who, key, night, vars), mood, owner: 'customer' };
    if (!accept(s)) return;
    if (now) api.speak(s);
    else api.enqueue(s);
  };

  function phaseLine(r: RunState): void {
    const n = tributeFor(r);
    switch (r.phase) {
      case 'organize': {
        const last = r.night >= (r.contract === 'full' ? 8 : 5);
        say(last ? 'greetLast' : 'greet', 'talk', r.night, { n });
        break;
      }
      case 'reward':
        say('reward', 'happy', r.night);
        break;
      case 'omen':
        say('omen', 'talk', r.night);
        break;
      case 'won':
        say('won', 'happy', r.night);
        break;
      case 'lost':
        break;
    }
  }

  function reaction(r: RunState): void {
    const n = r.lastNight;
    if (!n) return;
    const curseBefore = curseAtStart(r);
    if (n.outcome === 'curse_defeat') return say('curseDoom', 'scared', n.night, undefined, true);
    if (!n.paid) return say('unpaid', 'angry', n.night, undefined, true);
    const left = r.balance;
    if (left >= Math.max(6, n.tribute * 0.5)) say('paidBig', 'happy', n.night, undefined, true);
    else if (left <= 2) say('paidTight', 'scared', n.night, undefined, true);
    else say('paid', 'happy', n.night, undefined, true);
    if (n.destroyedIds.length > 0) say('destroy', 'scared', n.night);
    else if (r.curse - curseBefore >= 8) say('curseUp', 'scared', n.night);
  }

  /** Maldição antes da noite: o último CHANGE_CURSE menos a soma das mudanças da noite. */
  function curseAtStart(r: RunState): number {
    let delta = 0;
    for (const e of r.lastNight?.events ?? []) if (e.type === 'CHANGE_CURSE') delta += e.delta;
    return r.curse - delta;
  }

  function process(d: Detail): void {
    lastDetail = d;
    const r = d.run;
    if (!r || d.view !== 'run') {
      setCustomer(null);
      bubble.hidden = true;
      runKey = '';
      return;
    }
    const key = `${r.contract}:${r.seedText}`;
    // Depois da noite, quem está no guichê ainda é o cliente da noite que acabou.
    const custNight = r.phase === 'organize' || !r.lastNight ? r.night : r.lastNight.night;
    if (key !== runKey) {
      // Partida nova ou carregada do save: não reage a noites antigas.
      runKey = key;
      reactedNight = r.lastNight?.night ?? 0;
      phaseKey = '';
      queue = [];
      showing = null;
      who = null;
    }
    setCustomer(held ?? customerFor(r.seedText, custNight));
    const pk = `${r.night}:${r.phase}`;
    if (r.lastNight && r.lastNight.night > reactedNight) {
      reactedNight = r.lastNight.night;
      phaseKey = pk;
      reaction(r);
      phaseLine(r);
      return;
    }
    if (pk !== phaseKey) {
      phaseKey = pk;
      phaseLine(r);
    }
  }

  stage.addEventListener('gc:render', (e) => {
    const d = (e as CustomEvent<Detail>).detail;
    // O app emite gc:render logo antes de gc:night-start; espera para saber se a noite começou.
    queueMicrotask(() => {
      if (!busy) process(d);
    });
  });
  stage.addEventListener('gc:night-start', (e) => {
    const d = (e as CustomEvent<Detail>).detail;
    busy = true;
    if (d.view !== 'run' || !d.run) return;
    say('watch', 'neutral', d.run.night - 1, undefined, true);
  });
  stage.addEventListener('gc:night-end', (e) => {
    busy = false;
    process((e as CustomEvent<Detail>).detail);
  });
  stage.addEventListener('gc:request', (e) => {
    const t = (e as CustomEvent<{ text?: string | null }>).detail?.text ?? null;
    api.setRequest(t);
  });

  const api: Guiche = {
    speak(s) {
      if (!accept(s)) return;
      queue = [];
      show(s);
    },
    enqueue(s) {
      if (!accept(s)) return;
      const waiting = showing && ((showing.actions && showing.actions.length) || typing || queue.length);
      if (waiting || (showing && showing.owner === 'tutorial')) queue.push(s);
      else if (showing) {
        // A fala atual não tem botões: dá um tempo de leitura antes da próxima.
        queue.push(s);
        window.clearTimeout(holdTimer);
        const cur = showing;
        holdTimer = window.setTimeout(() => {
          if (showing === cur) next();
        }, 1600 + cur.text.length * 45);
      } else show(s);
    },
    setLocked(v) {
      locked = v;
      if (v) queue = queue.filter((s) => s.owner === 'tutorial');
    },
    setRequest(t) {
      // Se a mesa já mostra o pedido numa ficha própria (#pedido), o bilhete do guichê não repete.
      note.hidden = !t || stage.querySelector('#pedido') !== null;
      note.textContent = t ?? '';
    },
    current: () => who,
    hold(id) {
      held = id;
      if (lastDetail) process(lastDetail);
    },
    resume() {
      const r = lastDetail?.run;
      if (!r || lastDetail?.view !== 'run' || busy) return;
      phaseLine(r);
    },
  };
  bubble.hidden = true;
  setCustomer(null);
  return api;
}
