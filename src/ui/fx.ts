/**
 * Efeitos visuais da mesa (cosméticos): moedas voando, números flutuando, fios de luz, tremores e
 * contadores. Tudo usa a Web Animations API e nunca toca no estado do jogo. Com movimento reduzido,
 * as funções encurtam ou pulam a animação e resolvem na hora.
 */
export interface Point {
  readonly x: number;
  readonly y: number;
}

export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, Math.max(0, ms)));

/** Centro de um elemento em coordenadas da camada de efeitos. */
export function centerIn(el: Element, layer: HTMLElement): Point {
  const a = el.getBoundingClientRect();
  const b = layer.getBoundingClientRect();
  return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2 };
}

function spawn(layer: HTMLElement, cls: string, at: Point, text?: string): HTMLElement {
  const e = document.createElement('div');
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  e.style.left = `${at.x}px`;
  e.style.top = `${at.y}px`;
  layer.append(e);
  return e;
}

async function done(a: Animation, e?: HTMLElement): Promise<void> {
  try {
    await a.finished;
  } catch {
    /* animação cancelada */
  }
  e?.remove();
}

/** Texto que sobe e some ("+10", "+3 maldição"). */
export function floatText(layer: HTMLElement, at: Point, text: string, cls: string, reduced: boolean, ms = 1100): Promise<void> {
  const e = spawn(layer, `fx-float ${cls}`, at, text);
  const a = e.animate(
    reduced
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [
          { transform: 'translate(-50%, -50%) scale(.6)', opacity: 0 },
          { transform: 'translate(-50%, -110%) scale(1.25)', opacity: 1, offset: 0.2 },
          { transform: 'translate(-50%, -160%) scale(1)', opacity: 1, offset: 0.7 },
          { transform: 'translate(-50%, -220%) scale(.9)', opacity: 0 },
        ],
    { duration: reduced ? 500 : ms, easing: 'ease-out', fill: 'forwards' },
  );
  return done(a, e);
}

/**
 * Moedas que saltam de `from` e voam em arco até `to`. `onLand` roda a cada moeda que chega,
 * para o contador subir no ritmo das moedas.
 */
export async function flyCoins(
  layer: HTMLElement,
  from: Point,
  to: Point,
  count: number,
  reduced: boolean,
  onLand: (k: number) => void,
  cls = 'fx-coin',
): Promise<void> {
  const n = Math.max(1, count);
  if (reduced) {
    for (let k = 0; k < n; k++) onLand(k);
    return;
  }
  const jobs: Promise<void>[] = [];
  for (let k = 0; k < n; k++) {
    const e = spawn(layer, cls, from);
    const spread = (k - (n - 1) / 2) * 14;
    const lift = 60 + ((k * 37) % 40);
    const mid: Point = { x: (from.x + to.x) / 2 + spread, y: Math.min(from.y, to.y) - lift };
    const dx1 = mid.x - from.x;
    const dy1 = mid.y - from.y;
    const dx2 = to.x - from.x;
    const dy2 = to.y - from.y;
    const a = e.animate(
      [
        { transform: 'translate(-50%, -50%) scale(.4)', opacity: 0 },
        { transform: `translate(calc(-50% + ${spread * 0.5}px), calc(-50% - 24px)) scale(1.1)`, opacity: 1, offset: 0.15 },
        { transform: `translate(calc(-50% + ${dx1}px), calc(-50% + ${dy1}px)) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx2}px), calc(-50% + ${dy2}px)) scale(.7)`, opacity: 0.9 },
      ],
      { duration: 620 + k * 40, delay: k * 55, easing: 'cubic-bezier(.3,.1,.4,1)', fill: 'forwards' },
    );
    jobs.push(done(a, e).then(() => onLand(k)));
  }
  await Promise.all(jobs);
}

/** Fio de luz entre duas relíquias (quem acordou quem). */
export function beam(layer: HTMLElement, from: Point, to: Point, cls: string, reduced: boolean): Promise<void> {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  const e = spawn(layer, `fx-beam ${cls}`, from);
  e.style.width = `${len}px`;
  e.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
  const a = e.animate(
    reduced
      ? [{ opacity: 0.9 }, { opacity: 0 }]
      : [
          { clipPath: 'inset(0 100% 0 0)', opacity: 1 },
          { clipPath: 'inset(0 0 0 0)', opacity: 1, offset: 0.45 },
          { clipPath: 'inset(0 0 0 100%)', opacity: 0.2 },
        ],
    { duration: reduced ? 300 : 650, easing: 'ease-in-out', fill: 'forwards' },
  );
  return done(a, e);
}

/** Pulso de uma relíquia que age. */
export function pulse(el: Element | null | undefined, reduced: boolean, scale = 1.16): Promise<void> {
  if (!el || reduced) return Promise.resolve();
  const a = (el as HTMLElement).animate(
    [
      { transform: 'scale(1)', filter: 'brightness(1)' },
      { transform: `scale(${scale}) translateY(-4px)`, filter: 'brightness(1.6) drop-shadow(0 0 10px #e5b56b)', offset: 0.35 },
      { transform: 'scale(1)', filter: 'brightness(1)' },
    ],
    { duration: 420, easing: 'cubic-bezier(.2,1.6,.4,1)' },
  );
  return done(a);
}

/** Tremor (sino, carimbo, destruição). */
export function shake(el: Element | null | undefined, reduced: boolean, px = 6, ms = 380): Promise<void> {
  if (!el || reduced) return Promise.resolve();
  const k = [0, -px, px * 0.8, -px * 0.6, px * 0.4, -px * 0.2, 0];
  const a = (el as HTMLElement).animate(
    k.map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? -x / 3 : x / 4}px)` })),
    { duration: ms, easing: 'ease-out' },
  );
  return done(a);
}

/** Desaparecimento de uma relíquia destruída. */
export function shatter(el: Element | null | undefined, reduced: boolean): Promise<void> {
  if (!el) return Promise.resolve();
  const a = (el as HTMLElement).animate(
    reduced
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [
          { transform: 'scale(1) rotate(0)', opacity: 1, filter: 'brightness(1)' },
          { transform: 'scale(1.15) rotate(-6deg)', opacity: 1, filter: 'brightness(2) sepia(1) hue-rotate(-40deg)', offset: 0.3 },
          { transform: 'scale(.2) rotate(25deg)', opacity: 0, filter: 'brightness(.4)' },
        ],
    { duration: reduced ? 250 : 600, easing: 'ease-in', fill: 'forwards' },
  );
  return done(a);
}

/** Contador que sobe ou desce até o valor, número a número. */
export function tweenNumber(el: HTMLElement, from: number, to: number, ms: number, reduced: boolean): Promise<void> {
  if (reduced || from === to || ms <= 0) {
    el.textContent = String(to);
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(from + (to - from) * eased));
      if (p < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

/** Carimbo que cai sobre a mesa. */
export function stamp(el: HTMLElement, reduced: boolean): Promise<void> {
  const a = el.animate(
    reduced
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { transform: 'scale(2.6) rotate(-18deg)', opacity: 0 },
          { transform: 'scale(.92) rotate(-8deg)', opacity: 1, offset: 0.7 },
          { transform: 'scale(1) rotate(-8deg)', opacity: 1 },
        ],
    { duration: reduced ? 200 : 360, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' },
  );
  return done(a);
}

/** Entrada suave de um elemento (cenas, cartas). */
export function rise(el: HTMLElement, reduced: boolean, delay = 0): Promise<void> {
  const a = el.animate(
    reduced
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { transform: 'translateY(24px) scale(.96)', opacity: 0 },
          { transform: 'translateY(0) scale(1)', opacity: 1 },
        ],
    { duration: reduced ? 150 : 420, delay, easing: 'cubic-bezier(.2,.9,.3,1.2)', fill: 'backwards' },
  );
  return done(a);
}
