// Arte aprovada (docs/ASSET_MANIFEST.json). Relíquias sem arte continuam com o glifo placeholder.
import type { RelicId } from '../core';
// Todas as relíquias com arte aprovada (src/assets/relics/relic_<id>_256.webp).
const files = import.meta.glob<string>('../assets/relics/relic_*_256.webp', { eager: true, import: 'default' });
const RELIC_ART: Partial<Record<RelicId, string>> = {};
for (const [path, url] of Object.entries(files)) {
  const m = /relic_([a-z]+)_256\.webp$/.exec(path);
  if (m) RELIC_ART[m[1] as RelicId] = url;
}

/** Glifo de uma relíquia: a imagem aprovada, se houver, ou o texto placeholder. O nome vai ao lado, por isso alt vazio. */
export function relicGlyph(id: RelicId, fallback: string): HTMLElement {
  const src = RELIC_ART[id];
  if (!src) {
    const s = document.createElement('span');
    s.className = 'glyph';
    s.textContent = fallback;
    return s;
  }
  const img = document.createElement('img');
  img.className = 'glyph art';
  img.src = src;
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  return img;
}

/**
 * Posição do líquido no tubo do medidor (ui_curse_meter). As marcas pintadas no tubo ficam em
 * 20%, 52% e 91% do comprimento; o mapeamento por trechos faz as faixas 30/60/90 caírem nelas.
 */
export function curseMeterFill(curse: number): number {
  const pts: ReadonlyArray<readonly [number, number]> = [[0, 0], [30, 20], [60, 52.5], [90, 91.1], [100, 100]];
  const c = Math.max(0, Math.min(100, curse));
  for (let k = 1; k < pts.length; k++) {
    const [x0, y0] = pts[k - 1]!;
    const [x1, y1] = pts[k]!;
    if (c <= x1) return y0 + ((c - x0) / (x1 - x0)) * (y1 - y0);
  }
  return 100;
}
