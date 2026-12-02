/**
 * Bancada que cresce (D040). A grade física continua com `gridSize`×`gridSize`, mas só as
 * casas liberadas aceitam relíquias. A partida começa com um quadrado central e o jogador
 * compra casas novas, sempre vizinhas (N, L, S, O) de uma casa já liberada, a preço crescente.
 * Casas trancadas ficam sempre vazias, então o resolvedor não precisa conhecê-las.
 */
import { inBounds, neighbors, type Coord, type Grid } from './grid';

export interface BenchConfig {
  /** Casas liberadas no início. Vazio = bancada inteira liberada (regra antiga). */
  readonly startOpen: readonly Coord[];
  /** Preço da primeira casa comprada. */
  readonly cellBaseCost: number;
  /** Quanto cada casa comprada encarece a próxima. */
  readonly cellCostStep: number;
}

/** Quadrado `size`×`size` centralizado numa grade `gridSize`×`gridSize`. */
export function centeredSquare(gridSize: number, size: number): Coord[] {
  const start = Math.floor((gridSize - size) / 2);
  const out: Coord[] = [];
  for (let row = start; row < start + size; row++) for (let col = start; col < start + size; col++) out.push({ row, col });
  return out;
}

export function initialOpenCells(gridSize: number, bench: BenchConfig): boolean[] {
  if (bench.startOpen.length === 0) return new Array<boolean>(gridSize * gridSize).fill(true);
  const open = new Array<boolean>(gridSize * gridSize).fill(false);
  for (const c of bench.startOpen) open[c.row * gridSize + c.col] = true;
  return open;
}

export function isOpen(open: readonly boolean[], grid: Grid, c: Coord): boolean {
  return inBounds(grid, c) && open[c.row * grid.cols + c.col] === true;
}

export function openCount(open: readonly boolean[]): number {
  return open.reduce((n, o) => n + (o ? 1 : 0), 0);
}

/** Preço da próxima casa, dado quantas já foram compradas nesta partida. */
export function cellCost(bench: BenchConfig, cellsBought: number): number {
  return bench.cellBaseCost + bench.cellCostStep * cellsBought;
}

/** Uma casa pode ser comprada se está trancada e encosta (N, L, S, O) numa casa liberada. */
export function canOpen(open: readonly boolean[], grid: Grid, c: Coord): boolean {
  if (!inBounds(grid, c) || isOpen(open, grid, c)) return false;
  return neighbors(grid, c).some((n) => isOpen(open, grid, n.coord));
}

/** Casas que podem ser compradas agora, em ordem de leitura. */
export function openableCells(open: readonly boolean[], grid: Grid): Coord[] {
  const out: Coord[] = [];
  for (let i = 0; i < grid.cells.length; i++) {
    const c = { row: Math.floor(i / grid.cols), col: i % grid.cols };
    if (canOpen(open, grid, c)) out.push(c);
  }
  return out;
}

export function withOpened(open: readonly boolean[], grid: Grid, c: Coord): boolean[] {
  const next = open.slice();
  next[c.row * grid.cols + c.col] = true;
  return next;
}
