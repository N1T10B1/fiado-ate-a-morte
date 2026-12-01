/**
 * Mixagem pura: volumes efetivos por bus a partir das configurações. Sem Web Audio aqui,
 * para poder testar mudo e volume sem navegador.
 */
import type { Settings } from '../persistence/profile';

export type Bus = 'music' | 'ambience' | 'sfx';
export const BUSES: readonly Bus[] = ['music', 'ambience', 'sfx'];

export function busGain(s: Settings, bus: Bus): number {
  if (s.muted) return 0;
  return clamp01(s.master) * clamp01(s[bus]);
}

export function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

export type Sfx = 'click' | 'place' | 'buy' | 'sell' | 'bell' | 'activate' | 'gain' | 'curse' | 'destroy' | 'ward' | 'omen' | 'win' | 'lose' | 'stamp';

/** Notas de cada efeito: [frequência Hz, início s, duração s, forma]. Sintetizado, sem arquivos. */
export const SFX_NOTES: Readonly<Record<Sfx, readonly (readonly [number, number, number, OscillatorKind])[]>> = {
  click: [[660, 0, 0.04, 'square']],
  place: [[220, 0, 0.08, 'triangle'], [330, 0.04, 0.08, 'triangle']],
  buy: [[523, 0, 0.08, 'triangle'], [784, 0.07, 0.12, 'triangle']],
  sell: [[784, 0, 0.08, 'triangle'], [523, 0.07, 0.12, 'triangle']],
  bell: [[196, 0, 1.6, 'sine'], [392, 0, 1.2, 'sine'], [587, 0, 0.8, 'sine']],
  activate: [[440, 0, 0.07, 'sine']],
  gain: [[880, 0, 0.06, 'triangle'], [1175, 0.05, 0.08, 'triangle']],
  curse: [[110, 0, 0.25, 'sawtooth']],
  destroy: [[90, 0, 0.3, 'square'], [60, 0.05, 0.35, 'sawtooth']],
  ward: [[1046, 0, 0.3, 'sine'], [1318, 0.05, 0.3, 'sine']],
  omen: [[147, 0, 0.9, 'sine'], [156, 0, 0.9, 'sine']],
  win: [[392, 0, 0.25, 'triangle'], [494, 0.2, 0.25, 'triangle'], [587, 0.4, 0.6, 'triangle']],
  stamp: [[70, 0, 0.18, 'square'], [140, 0, 0.12, 'triangle'], [880, 0.02, 0.05, 'triangle']],
  lose: [[294, 0, 0.35, 'sawtooth'], [220, 0.3, 0.35, 'sawtooth'], [147, 0.6, 0.8, 'sawtooth']],
};
export type OscillatorKind = 'sine' | 'square' | 'sawtooth' | 'triangle';
