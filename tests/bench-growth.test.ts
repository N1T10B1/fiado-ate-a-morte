import { describe, expect, it } from 'vitest';
import { canOpen, centeredSquare, cellCost, openableCells, openCount } from '../src/core/bench';
import { CONTRACTS, DEFAULT_CONFIG, FULL_CONFIG } from '../src/core/config';
import { getAt } from '../src/core/grid';
import { applyAction, createRun, freeCell, nextCellCost, type Action, type RunState } from '../src/core/run';
import { parse, serialize } from '../src/persistence/save';

const must = (s: RunState, a: Action) => {
  const r = applyAction(s, a);
  if (!r.ok) throw new Error(`${a.type}: ${r.error}`);
  return r.value;
};
const idx = (row: number, col: number) => row * 5 + col;

describe('bancada que cresce (D040)', () => {
  it('começa com o 3×3 central liberado nos dois contratos, com as relíquias iniciais dentro', () => {
    for (const cfg of Object.values(CONTRACTS)) {
      const s = createRun('inicio', cfg);
      expect(openCount(s.openCells)).toBe(9);
      expect(s.cellsBought).toBe(0);
      for (const c of centeredSquare(5, 3)) expect(s.openCells[idx(c.row, c.col)]).toBe(true);
      expect(s.openCells[idx(0, 0)]).toBe(false);
      s.grid.cells.forEach((id, i) => {
        if (id !== null) expect(s.openCells[i]).toBe(true);
      });
    }
  });

  it('casas trancadas não aceitam compra nem movimento', () => {
    const s = { ...createRun('trancada'), balance: 100 };
    expect(applyAction(s, { type: 'buy', offer: 0, at: { row: 0, col: 0 } })).toEqual({ ok: false, error: 'cell_locked' });
    expect(applyAction(s, { type: 'move', from: { row: 2, col: 2 }, to: { row: 4, col: 4 } })).toEqual({ ok: false, error: 'cell_locked' });
  });

  it('comprar casa: vizinha de casa liberada, debita o preço crescente e limpa o desfazer', () => {
    let s = { ...createRun('casa'), balance: 100 };
    const { cellBaseCost: c0, cellCostStep: step } = DEFAULT_CONFIG.bench;
    expect(nextCellCost(s)).toBe(c0);
    s = must(s, { type: 'move', from: { row: 2, col: 2 }, to: { row: 3, col: 3 } });
    s = must(s, { type: 'openCell', at: { row: 0, col: 2 } });
    expect(s.balance).toBe(100 - c0);
    expect(s.openCells[idx(0, 2)]).toBe(true);
    expect(s.cellsBought).toBe(1);
    expect(s.undoStack).toEqual([]);
    expect(nextCellCost(s)).toBe(c0 + step);
    // a casa nova já recebe relíquias
    s = must(s, { type: 'move', from: { row: 3, col: 3 }, to: { row: 0, col: 2 } });
    expect(getAt(s.grid, { row: 0, col: 2 })).not.toBeNull();
    s = must(s, { type: 'openCell', at: { row: 0, col: 1 } }); // vizinha da casa recém-comprada
    expect(s.balance).toBe(100 - c0 - (c0 + step));
  });

  it('cantos só depois de uma vizinha: (0,0) não encosta no 3×3', () => {
    const s = { ...createRun('canto'), balance: 100 };
    expect(canOpen(s.openCells, s.grid, { row: 0, col: 0 })).toBe(false);
    expect(applyAction(s, { type: 'openCell', at: { row: 0, col: 0 } })).toEqual({ ok: false, error: 'cell_not_openable' });
    expect(applyAction(s, { type: 'openCell', at: { row: 2, col: 2 } })).toEqual({ ok: false, error: 'cell_not_openable' });
    expect(applyAction(s, { type: 'openCell', at: { row: 9, col: 0 } })).toEqual({ ok: false, error: 'out_of_bounds' });
    // 3 casas por lado, sem cantos = 12 compráveis
    expect(openableCells(s.openCells, s.grid).length).toBe(12);
  });

  it('sem saldo ou fora da organização: recusado sem mudar nada', () => {
    const s = { ...createRun('pobre'), balance: DEFAULT_CONFIG.bench.cellBaseCost - 1 };
    expect(applyAction(s, { type: 'openCell', at: { row: 0, col: 2 } })).toEqual({ ok: false, error: 'insufficient_funds' });
    const night = must(createRun('fase'), { type: 'ring' });
    expect(applyAction(night, { type: 'openCell', at: { row: 0, col: 2 } })).toEqual({ ok: false, error: 'wrong_phase' });
  });

  it('a bancada inteira custa a soma da progressão e depois não há o que comprar', () => {
    let s = { ...createRun('tudo', FULL_CONFIG), balance: 10_000 };
    let paid = 0;
    for (let k = 0; k < 16; k++) {
      const c = openableCells(s.openCells, s.grid)[0]!;
      paid += cellCost(FULL_CONFIG.bench, k);
      s = must(s, { type: 'openCell', at: c });
    }
    expect(openCount(s.openCells)).toBe(25);
    expect(s.balance).toBe(10_000 - paid);
    expect(openableCells(s.openCells, s.grid)).toEqual([]);
  });

  it('recompensa e compra automática respeitam as casas trancadas', () => {
    // enche o 3×3: sem casa livre, não há recompensa, mesmo com 16 casas trancadas vazias
    let s = createRun('cheio');
    const cells = s.grid.cells.map((c, i) => c ?? (s.openCells[i] ? 100 + i : null));
    const instances = { ...s.instances } as Record<number, { relic: 'coin' }>;
    for (const id of cells) if (id !== null && id >= 100) instances[id] = { relic: 'coin' };
    s = { ...s, grid: { ...s.grid, cells }, instances, nextId: 200, balance: 100 };
    expect(freeCell(s)).toBeNull();
    expect(applyAction(s, { type: 'buy', offer: 0 })).toEqual({ ok: false, error: 'no_space' });
    const t = must(s, { type: 'ring' });
    expect(t.rewardOptions).toEqual([]);
    // comprar uma casa volta a dar espaço
    const u = must(s, { type: 'openCell', at: { row: 0, col: 2 } });
    expect(freeCell(u)).toEqual({ row: 0, col: 2 });
  });

  it('save: casas liberadas fazem parte do estado e são validadas', () => {
    const s = must({ ...createRun('save'), balance: 100 }, { type: 'openCell', at: { row: 1, col: 4 } });
    expect(parse(serialize(s))).toEqual({ status: 'ok', state: s });
    const bad = (patch: Partial<RunState>) => parse(serialize({ ...s, ...patch })).status;
    expect(bad({ openCells: s.openCells.slice(0, 24) })).toBe('corrupt');
    expect(bad({ cellsBought: -1 })).toBe('corrupt');
    // relíquia numa casa trancada é estado impossível
    const cells = s.grid.cells.slice();
    cells[0] = cells[idx(2, 2)] ?? null;
    cells[idx(2, 2)] = null;
    expect(bad({ grid: { ...s.grid, cells } })).toBe('corrupt');
  });
});
