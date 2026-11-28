import { describe, expect, it } from 'vitest';
import { busGain } from '../src/audio/mixer';
import { applyAction, createRun, FULL_CONFIG, type RunState } from '../src/core';
import {
  dailySeed,
  DEFAULT_SETTINGS,
  emptyProfile,
  finishRun,
  loadProfile,
  observeRun,
  PROFILE_KEY,
  sanitizeProfile,
  saveProfile,
} from '../src/persistence/profile';
import type { KeyValueStore } from '../src/persistence/save';

function memStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe('perfil', () => {
  it('ida e volta pelo armazenamento', () => {
    const s = memStore();
    const p = { ...emptyProfile(), runs: 3, wins: 1, tutorialDone: true };
    expect(saveProfile(s, p)).toBe(true);
    expect(loadProfile(s)).toEqual(p);
  });

  it('perfil danificado é saneado, não quebra o jogo', () => {
    const s = memStore();
    s.setItem(PROFILE_KEY, '{nao json');
    expect(loadProfile(s)).toEqual(emptyProfile());
    const p = sanitizeProfile({ seenRelics: ['candle', 'xx', 'candle'], runs: -2, wins: 5, settings: { master: 7, speed: 9, lang: 'fr' } });
    expect(p.seenRelics).toEqual(['candle']);
    expect(p.runs).toBe(0);
    expect(p.wins).toBe(0);
    expect(p.settings.master).toBe(1);
    expect(p.settings.speed).toBe(DEFAULT_SETTINGS.speed);
    expect(p.settings.lang).toBe('pt');
  });

  it('observa relíquias do mercado e da bancada', () => {
    const run = createRun('perfil-1', FULL_CONFIG);
    const p = observeRun(emptyProfile(), run);
    for (const o of run.market) expect(p.seenRelics).toContain(o.relic);
    expect(observeRun(p, run)).toBe(p); // nada novo: mesmo objeto
  });

  it('fim de partida conta uma única vez e registra o final', () => {
    let run: RunState = createRun('perfil-derrota');
    // sem comprar nada, a bancada vazia rende 0 e o saldo inicial acaba antes do fim
    while (run.phase !== 'lost' && run.phase !== 'won') {
      const a = run.phase === 'organize' ? { type: 'ring' as const } : { type: 'skipReward' as const };
      const r = applyAction(run, a);
      if (!r.ok) throw new Error(r.error);
      run = r.value;
    }
    expect(run.phase).toBe('lost');
    const a = finishRun(emptyProfile(), run);
    expect(a.profile.runs).toBe(1);
    expect(a.profile.endings).toEqual(['debt']);
    const b = finishRun(a.profile, run);
    expect(b.profile).toBe(a.profile);
  });

  it('seed diária pela data local', () => {
    expect(dailySeed(2026, 11, 28)).toBe('diario-2026-11-28');
    expect(dailySeed(2027, 1, 5)).toBe('diario-2027-01-05');
  });
});

describe('mixagem', () => {
  it('mudo zera todos os buses', () => {
    const s = { ...DEFAULT_SETTINGS, muted: true };
    expect(busGain(s, 'music')).toBe(0);
    expect(busGain(s, 'sfx')).toBe(0);
  });
  it('volume do bus é master × bus, limitado a [0,1]', () => {
    expect(busGain({ ...DEFAULT_SETTINGS, master: 0.5, sfx: 0.5 }, 'sfx')).toBe(0.25);
    expect(busGain({ ...DEFAULT_SETTINGS, master: 2, music: 1 }, 'music')).toBe(1);
    expect(busGain({ ...DEFAULT_SETTINGS, master: 0 }, 'ambience')).toBe(0);
  });
});
