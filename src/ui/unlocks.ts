/**
 * Livro de desbloqueios (metaprogressão, etapa 6). Só apresenta o perfil; quem compra e grava
 * é o app, pelo callback `onBuy`. O modal 'unlocks' em app.ts monta este elemento.
 */
import { BASE_RELICS, RELIC_IDS, type RelicId } from '../core';
import { META, milestoneDone, PERK_COST, PERK_IDS, STARTER_FULL_RELICS, UNLOCKS, unlockedRelics, type PerkId } from '../core/meta';
import type { Profile } from '../persistence/profile';
import { relicGlyph } from './art';
import { relicShort, relicText, t, type StringKey } from './strings';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string | number): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
}

export function perkName(p: PerkId): string {
  return t(`perk.${p}.name` as StringKey);
}

function perkDesc(p: PerkId): string {
  return t(`perk.${p}.desc` as StringKey, { n: META.reserveBalance });
}

export interface UnlocksCallbacks {
  readonly onBuy: (perk: PerkId) => void;
}

export function renderUnlocks(p: Profile, cb: UnlocksCallbacks): HTMLElement {
  const box = el('div', 'unlocks');
  const head = el('div', 'unlocks-head');
  const purse = el('div', 'memento-purse');
  purse.append(el('i', 'icon_memento'), el('span', '', t('unlocks.mementos', { n: p.meta.mementos })));
  head.append(el('h2', '', t('unlocks.title')), purse);
  box.append(head, el('p', 'hint', t('unlocks.intro')));

  // Relíquias do completo: abertas, iniciais e trancadas com o marco e o progresso.
  const open = new Set(unlockedRelics(p.meta.stats));
  box.append(el('h3', '', t('unlocks.relicsTitle')), el('p', 'hint', t('unlocks.relicsHint')));
  const list = el('ul', 'unlock-list');
  const fullOnly = RELIC_IDS.filter((r) => !BASE_RELICS.includes(r));
  for (const relic of fullOnly) list.append(relicRow(relic, open.has(relic), p));
  box.append(list);

  // Melhorias.
  box.append(el('h3', '', t('unlocks.perksTitle')));
  const perks = el('ul', 'perk-list');
  for (const perk of PERK_IDS) {
    const owned = p.meta.perks.includes(perk);
    const li = el('li', owned ? 'perk owned' : 'perk');
    const txt = el('div', 'perk-text');
    txt.append(el('strong', '', perkName(perk)), el('span', '', perkDesc(perk)));
    li.append(el('i', `perk-icon icon_perk_${perk}`), txt);
    if (owned) li.append(el('span', 'perk-owned', t('unlocks.owned')));
    else {
      const b = el('button', 'btn perk-buy', t('unlocks.buy', { n: PERK_COST[perk] }));
      b.type = 'button';
      b.disabled = p.meta.mementos < PERK_COST[perk];
      b.addEventListener('click', () => cb.onBuy(perk));
      li.append(b);
    }
    perks.append(li);
  }
  box.append(perks);

  // Juros.
  const ih = el('h3');
  ih.append(el('i', 'perk-icon icon_perk_interest'), document.createTextNode(t('unlocks.interestTitle')));
  box.append(ih);
  box.append(
    el(
      'p',
      'hint',
      p.meta.maxInterest > 0
        ? t('unlocks.interestOpen', { n: p.meta.maxInterest, p: META.interestPct, m: META.mementoPerInterest })
        : t('unlocks.interestLocked'),
    ),
  );
  return box;
}

function relicRow(relic: RelicId, isOpen: boolean, p: Profile): HTMLLIElement {
  const li = el('li', isOpen ? 'unlock open' : 'unlock locked');
  const tx = relicText(relic);
  const obj = el('span', 'obj');
  obj.append(relicGlyph(relic, tx.glyph));
  if (!isOpen) obj.append(el('i', 'lock-seal'));
  const txt = el('div', 'unlock-text');
  const def = UNLOCKS.find((u) => u.relic === relic);
  if (isOpen) {
    txt.append(el('strong', '', tx.name), el('span', '', relicShort(relic)));
    txt.append(el('span', 'unlock-cond', STARTER_FULL_RELICS.includes(relic) ? t('unlocks.starter') : t('unlocks.open')));
  } else if (def) {
    const m = def.milestone;
    txt.append(el('strong', '', tx.name), el('span', 'unlock-cond', t(`unlock.${m.stat}` as StringKey, { need: m.need })));
    if (!milestoneDone(p.meta.stats, m) && m.need > 1) {
      const have = Math.min(p.meta.stats[m.stat], m.need);
      const bar = el('span', 'unlock-bar');
      bar.style.setProperty('--p', String(have / m.need));
      bar.setAttribute('aria-hidden', 'true');
      txt.append(bar, el('span', 'unlock-progress', t('unlocks.progress', { have, need: m.need })));
    }
  }
  li.append(obj, txt);
  return li;
}
