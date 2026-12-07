import { BOARD_COLS, BOARD_ROWS, TILE_TYPES } from '../data/levels';
import {
  CellData,
  CellKind,
  GridPos,
  LevelConfig,
  SpecialType,
  TileType,
} from '../types';

let nextCellId = 1;

export function allocateCellId(): number {
  return nextCellId++;
}

export function isTileKind(kind: CellKind): kind is TileType {
  return (
    kind === 'leaf' ||
    kind === 'fruit' ||
    kind === 'wood' ||
    kind === 'furball' ||
    kind === 'flower'
  );
}

export function isImmobileCell(cell: CellData | null | undefined): boolean {
  return !!cell && (cell.kind === 'blocked' || cell.kind === 'crate');
}

export function isArrowSpecial(special: SpecialType): boolean {
  return special === 'arrow_h' || special === 'arrow_v';
}

export function randomTileType(exclude?: Set<TileType>): TileType {
  const pool = exclude
    ? TILE_TYPES.filter((t) => !exclude.has(t))
    : TILE_TYPES;
  const list = pool.length > 0 ? pool : TILE_TYPES;
  return list[Math.floor(Math.random() * list.length)];
}

export function createInitialBoard(level: LevelConfig): (CellData | null)[][] {
  const blockedSet = new Set(level.blockedCells.map(([r, c]) => `${r},${c}`));
  const acornSet = new Set(level.initialAcorns.map(([r, c]) => `${r},${c}`));
  const webMap = new Map<string, number>();
  for (const w of level.initialWebs) {
    webMap.set(`${w.row},${w.col}`, Math.max(1, w.layers));
  }
  const iceMap = new Map<string, number>();
  for (const ic of level.initialIce ?? []) {
    iceMap.set(`${ic.row},${ic.col}`, Math.max(1, Math.min(2, ic.layers)));
  }
  const crateMap = new Map<string, number>();
  for (const cr of level.initialCrates ?? []) {
    crateMap.set(`${cr.row},${cr.col}`, Math.max(1, Math.min(2, cr.layers)));
  }
  const specialMap = new Map<
    string,
    { special: Exclude<SpecialType, 'none'>; kind?: TileType }
  >();
  for (const sp of level.initialSpecials ?? []) {
    specialMap.set(`${sp.row},${sp.col}`, {
      special: sp.special,
      kind: sp.kind,
    });
  }

  const grid: (CellData | null)[][] = [];
  for (let r = 0; r < BOARD_ROWS; r++) {
    const row: (CellData | null)[] = [];
    for (let c = 0; c < BOARD_COLS; c++) {
      const key = `${r},${c}`;
      if (blockedSet.has(key)) {
        row.push({
          id: nextCellId++,
          kind: 'blocked',
          special: 'none',
          webLayers: 0,
          iceLayers: 0,
          crateHp: 0,
        });
        continue;
      }
      if (crateMap.has(key)) {
        row.push({
          id: nextCellId++,
          kind: 'crate',
          special: 'none',
          webLayers: 0,
          iceLayers: 0,
          crateHp: crateMap.get(key)!,
        });
        continue;
      }
      if (acornSet.has(key)) {
        row.push({
          id: nextCellId++,
          kind: 'acorn',
          special: 'none',
          webLayers: 0,
          iceLayers: 0,
          crateHp: 0,
        });
        continue;
      }
      const sp = specialMap.get(key);
      if (sp) {
        if (sp.special === 'rainbow') {
          row.push({
            id: nextCellId++,
            kind: 'rainbow',
            special: 'rainbow',
            webLayers: 0,
            iceLayers: 0,
            crateHp: 0,
          });
        } else {
          row.push({
            id: nextCellId++,
            kind: sp.kind ?? randomTileType(),
            special: sp.special,
            webLayers: 0,
            iceLayers: 0,
            crateHp: 0,
          });
        }
        continue;
      }

      const exclude = new Set<TileType>();
      // Prevent horizontal 3-in-a-row
      if (c >= 2) {
        const a = row[c - 1];
        const b = row[c - 2];
        if (a && b && isTileKind(a.kind) && a.kind === b.kind) {
          exclude.add(a.kind);
        }
      }
      // Prevent vertical 3-in-a-row
      if (r >= 2) {
        const a = grid[r - 1][c];
        const b = grid[r - 2][c];
        if (a && b && isTileKind(a.kind) && a.kind === b.kind) {
          exclude.add(a.kind);
        }
      }
      // Also avoid matching pre-placed colored specials immediately ahead if possible
      const nextRightSp = specialMap.get(`${r},${c + 1}`);
      if (nextRightSp?.kind && c >= 1) {
        const prev = row[c - 1];
        if (prev && prev.kind === nextRightSp.kind) {
          exclude.add(nextRightSp.kind);
        }
      }

      row.push({
        id: nextCellId++,
        kind: randomTileType(exclude),
        special: 'none',
        webLayers: webMap.get(key) ?? 0,
        iceLayers: iceMap.get(key) ?? 0,
        crateHp: 0,
      });
    }
    grid.push(row);
  }

  // Clear any accidental initial matches on non-special tiles
  let safety = 0;
  while (findAllMatches(grid).length > 0 && safety < 20) {
    safety++;
    const matches = findAllMatches(grid);
    for (const m of matches) {
      for (const p of m.cells) {
        const cell = grid[p.row][p.col];
        if (cell && cell.special === 'none' && isTileKind(cell.kind)) {
          const ex = new Set<TileType>([cell.kind]);
          cell.kind = randomTileType(ex);
          break;
        }
      }
    }
  }

  if (level.id === 2 && !findFourInARowMove(grid)) {
    seedFourInARowOpportunity(grid);
  }

  if (!findHintMove(grid)) {
    shuffleBoard(grid);
  }
  return grid;
}

function seedFourInARowOpportunity(grid: (CellData | null)[][]): void {
  // Row 5 & 6 have no initial ice/specials on Level 2; place a clean 4-in-a-row swap: (6,3) <-> (5,3)
  const target: TileType = 'wood';
  const filler: TileType = 'fruit';
  const alt: TileType = 'leaf';
  const coords: Array<[number, number]> = [
    [5, 1],
    [5, 2],
    [5, 3],
    [5, 4],
    [6, 3],
  ];
  for (const [r, c] of coords) {
    const cell = grid[r]?.[c];
    if (
      !cell ||
      cell.special !== 'none' ||
      cell.iceLayers > 0 ||
      cell.webLayers > 0 ||
      !isTileKind(cell.kind)
    ) {
      return;
    }
  }
  grid[5][1]!.kind = target;
  grid[5][2]!.kind = target;
  grid[5][3]!.kind = filler;
  grid[5][4]!.kind = target;
  grid[6][3]!.kind = target;
  // Break any accidental match created above/below
  if (grid[5][0] && grid[5][0]!.kind === target && grid[5][0]!.special === 'none') {
    grid[5][0]!.kind = alt;
  }
  if (grid[5][5] && grid[5][5]!.kind === target && grid[5][5]!.special === 'none') {
    grid[5][5]!.kind = alt;
  }
  if (grid[6][2] && grid[6][2]!.kind === target && grid[6][2]!.special === 'none') {
    grid[6][2]!.kind = alt;
  }
  if (grid[6][4] && grid[6][4]!.kind === target && grid[6][4]!.special === 'none') {
    grid[6][4]!.kind = alt;
  }
}

export function isAdjacent(a: GridPos, b: GridPos): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function canSwapCells(
  grid: (CellData | null)[][],
  a: GridPos,
  b: GridPos
): boolean {
  if (!isAdjacent(a, b)) return false;
  const ca = grid[a.row]?.[a.col];
  const cb = grid[b.row]?.[b.col];
  if (!ca || !cb) return false;
  if (isImmobileCell(ca) || isImmobileCell(cb)) return false;
  // Webbed or frozen (ice) tiles cannot be dragged/swapped directly
  if (ca.webLayers > 0 || cb.webLayers > 0) return false;
  if (ca.iceLayers > 0 || cb.iceLayers > 0) return false;
  return true;
}

export function isSpecialSwap(
  grid: (CellData | null)[][],
  a: GridPos,
  b: GridPos
): boolean {
  if (!canSwapCells(grid, a, b)) return false;
  const ca = grid[a.row]?.[a.col];
  const cb = grid[b.row]?.[b.col];
  if (!ca || !cb) return false;
  if (ca.special !== 'none' && cb.special !== 'none') return true;
  if (ca.special === 'rainbow' || cb.special === 'rainbow') return true;
  return false;
}

export interface MatchGroup {
  cells: GridPos[];
  kind: TileType;
  maxHorizontal: number;
  maxVertical: number;
  hasBothAxes: boolean;
  intersection: GridPos | null;
  spawnSpecial: SpecialType;
}

interface RawRun {
  cells: GridPos[];
  axis: 'h' | 'v';
  kind: TileType;
}

export function findAllMatches(
  grid: (CellData | null)[][],
  swapDir?: 'h' | 'v'
): MatchGroup[] {
  const rawRuns: RawRun[] = [];

  // Horizontal runs
  for (let r = 0; r < BOARD_ROWS; r++) {
    let runStart = 0;
    while (runStart < BOARD_COLS) {
      const startCell = grid[r][runStart];
      if (!startCell || !isTileKind(startCell.kind)) {
        runStart++;
        continue;
      }
      let runEnd = runStart + 1;
      while (
        runEnd < BOARD_COLS &&
        grid[r][runEnd] &&
        grid[r][runEnd]!.kind === startCell.kind
      ) {
        runEnd++;
      }
      if (runEnd - runStart >= 3) {
        const cells: GridPos[] = [];
        for (let c = runStart; c < runEnd; c++) {
          cells.push({ row: r, col: c });
        }
        rawRuns.push({ cells, axis: 'h', kind: startCell.kind });
      }
      runStart = runEnd;
    }
  }

  // Vertical runs
  for (let c = 0; c < BOARD_COLS; c++) {
    let runStart = 0;
    while (runStart < BOARD_ROWS) {
      const startCell = grid[runStart][c];
      if (!startCell || !isTileKind(startCell.kind)) {
        runStart++;
        continue;
      }
      let runEnd = runStart + 1;
      while (
        runEnd < BOARD_ROWS &&
        grid[runEnd][c] &&
        grid[runEnd][c]!.kind === startCell.kind
      ) {
        runEnd++;
      }
      if (runEnd - runStart >= 3) {
        const cells: GridPos[] = [];
        for (let r = runStart; r < runEnd; r++) {
          cells.push({ row: r, col: c });
        }
        rawRuns.push({ cells, axis: 'v', kind: startCell.kind });
      }
      runStart = runEnd;
    }
  }

  // Merge overlapping runs of same kind (L/T/+ shapes)
  const merged: MatchGroup[] = [];
  const used = new Array(rawRuns.length).fill(false);

  for (let i = 0; i < rawRuns.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const kind = rawRuns[i].kind;
    const cellMap = new Map<string, GridPos>();
    let maxH = rawRuns[i].axis === 'h' ? rawRuns[i].cells.length : 0;
    let maxV = rawRuns[i].axis === 'v' ? rawRuns[i].cells.length : 0;
    let intersection: GridPos | null = null;

    for (const p of rawRuns[i].cells) cellMap.set(`${p.row},${p.col}`, p);

    let changed = true;
    while (changed) {
      changed = false;
      for (let j = 0; j < rawRuns.length; j++) {
        if (used[j]) continue;
        if (rawRuns[j].kind !== kind) continue;
        const overlapPos = rawRuns[j].cells.find((p) =>
          cellMap.has(`${p.row},${p.col}`)
        );
        if (overlapPos) {
          used[j] = true;
          if (!intersection) intersection = overlapPos;
          if (rawRuns[j].axis === 'h') {
            maxH = Math.max(maxH, rawRuns[j].cells.length);
          } else {
            maxV = Math.max(maxV, rawRuns[j].cells.length);
          }
          for (const p of rawRuns[j].cells) {
            cellMap.set(`${p.row},${p.col}`, p);
          }
          changed = true;
        }
      }
    }

    const cells = Array.from(cellMap.values());
    const hasBothAxes = maxH >= 3 && maxV >= 3;

    let spawnSpecial: SpecialType = 'none';
    if (maxH >= 5 || maxV >= 5) {
      spawnSpecial = 'rainbow';
    } else if (hasBothAxes && cells.length >= 5) {
      spawnSpecial = 'bomb';
    } else if (maxH === 4 || maxV === 4) {
      if (swapDir === 'h') {
        spawnSpecial = 'arrow_h';
      } else if (swapDir === 'v') {
        spawnSpecial = 'arrow_v';
      } else {
        spawnSpecial = maxH >= maxV ? 'arrow_v' : 'arrow_h';
      }
    }

    merged.push({
      kind,
      cells,
      maxHorizontal: maxH,
      maxVertical: maxV,
      hasBothAxes,
      intersection,
      spawnSpecial,
    });
  }

  return merged;
}

export function findMostPopularColor(grid: (CellData | null)[][]): TileType {
  const counts = new Map<TileType, number>();
  for (const t of TILE_TYPES) counts.set(t, 0);

  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const cell = grid[r][c];
      if (cell && isTileKind(cell.kind) && cell.special === 'none') {
        counts.set(cell.kind, (counts.get(cell.kind) ?? 0) + 1);
      }
    }
  }

  let best: TileType = TILE_TYPES[0];
  let bestCount = -1;
  for (const [t, cnt] of counts.entries()) {
    if (cnt > bestCount) {
      bestCount = cnt;
      best = t;
    }
  }
  return best;
}

export function findHintMove(
  grid: (CellData | null)[][]
): [GridPos, GridPos] | null {
  // Prefer suggesting an exciting special combo first if available
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const a: GridPos = { row: r, col: c };
      const neighbors: GridPos[] = [];
      if (c + 1 < BOARD_COLS) neighbors.push({ row: r, col: c + 1 });
      if (r + 1 < BOARD_ROWS) neighbors.push({ row: r + 1, col: c });
      for (const b of neighbors) {
        if (isSpecialSwap(grid, a, b)) {
          return [a, b];
        }
      }
    }
  }

  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const a: GridPos = { row: r, col: c };
      const neighbors: GridPos[] = [];
      if (c + 1 < BOARD_COLS) neighbors.push({ row: r, col: c + 1 });
      if (r + 1 < BOARD_ROWS) neighbors.push({ row: r + 1, col: c });

      for (const b of neighbors) {
        if (!canSwapCells(grid, a, b)) continue;
        // Temporarily swap
        const tmp = grid[a.row][a.col];
        grid[a.row][a.col] = grid[b.row][b.col];
        grid[b.row][b.col] = tmp;

        const hasMatch = findAllMatches(grid).length > 0;

        // Swap back
        grid[b.row][b.col] = grid[a.row][a.col];
        grid[a.row][a.col] = tmp;

        if (hasMatch) {
          return [a, b];
        }
      }
    }
  }
  return null;
}

export function findFourInARowMove(
  grid: (CellData | null)[][]
): [GridPos, GridPos] | null {
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const a: GridPos = { row: r, col: c };
      const neighbors: GridPos[] = [];
      if (c + 1 < BOARD_COLS) neighbors.push({ row: r, col: c + 1 });
      if (r + 1 < BOARD_ROWS) neighbors.push({ row: r + 1, col: c });

      for (const b of neighbors) {
        if (!canSwapCells(grid, a, b)) continue;
        const tmp = grid[a.row][a.col];
        grid[a.row][a.col] = grid[b.row][b.col];
        grid[b.row][b.col] = tmp;

        const matches = findAllMatches(grid);
        const makesFour = matches.some(
          (m) => m.maxHorizontal >= 4 || m.maxVertical >= 4
        );

        grid[b.row][b.col] = grid[a.row][a.col];
        grid[a.row][a.col] = tmp;

        if (makesFour) {
          return [a, b];
        }
      }
    }
  }
  return null;
}

export function findMoveNearAcorn(
  grid: (CellData | null)[][]
): { acorn: GridPos; move: [GridPos, GridPos] | null } | null {
  const acorns: GridPos[] = [];
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      if (grid[r][c]?.kind === 'acorn') {
        acorns.push({ row: r, col: c });
      }
    }
  }
  if (acorns.length === 0) return null;

  // Prefer a move that clears tiles directly in an acorn's column below it
  let bestMove: [GridPos, GridPos] | null = null;
  let bestAcorn = acorns[0];
  let bestScore = -1;

  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const a: GridPos = { row: r, col: c };
      const neighbors: GridPos[] = [];
      if (c + 1 < BOARD_COLS) neighbors.push({ row: r, col: c + 1 });
      if (r + 1 < BOARD_ROWS) neighbors.push({ row: r + 1, col: c });

      for (const b of neighbors) {
        if (!canSwapCells(grid, a, b)) continue;
        const tmp = grid[a.row][a.col];
        grid[a.row][a.col] = grid[b.row][b.col];
        grid[b.row][b.col] = tmp;

        const matches = findAllMatches(grid);

        grid[b.row][b.col] = grid[a.row][a.col];
        grid[a.row][a.col] = tmp;

        if (matches.length === 0) continue;
        for (const ac of acorns) {
          let score = 0;
          for (const m of matches) {
            for (const p of m.cells) {
              if (p.col === ac.col && p.row > ac.row) score += 10;
              else if (Math.abs(p.col - ac.col) <= 1 && p.row >= ac.row)
                score += 2;
            }
          }
          if (score > bestScore) {
            bestScore = score;
            bestMove = [a, b];
            bestAcorn = ac;
          }
        }
      }
    }
  }

  return {
    acorn: bestAcorn,
    move: bestMove ?? findHintMove(grid),
  };
}

export function shuffleBoard(grid: (CellData | null)[][]): void {
  const freePositions: GridPos[] = [];
  const freeKinds: TileType[] = [];

  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const cell = grid[r][c];
      if (
        cell &&
        cell.webLayers === 0 &&
        cell.iceLayers === 0 &&
        cell.special === 'none' &&
        isTileKind(cell.kind)
      ) {
        freePositions.push({ row: r, col: c });
        freeKinds.push(cell.kind);
      }
    }
  }

  for (let attempt = 0; attempt < 25; attempt++) {
    // Fisher-Yates shuffle
    for (let i = freeKinds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = freeKinds[i];
      freeKinds[i] = freeKinds[j];
      freeKinds[j] = tmp;
    }

    for (let i = 0; i < freePositions.length; i++) {
      const p = freePositions[i];
      const cell = grid[p.row][p.col];
      if (cell) {
        cell.kind = freeKinds[i];
      }
    }

    if (findAllMatches(grid).length === 0 && findHintMove(grid) !== null) {
      return;
    }
  }

  // Fallback: guarantee at least one horizontal or vertical match opportunity
  if (freePositions.length >= 4) {
    const kind = TILE_TYPES[0];
    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS - 3; c++) {
        const c0 = grid[r][c];
        const c1 = grid[r][c + 1];
        const c2 = grid[r][c + 2];
        const c3 = grid[r][c + 3];
        if (
          c0 &&
          c1 &&
          c2 &&
          c3 &&
          c0.webLayers === 0 &&
          c1.webLayers === 0 &&
          c2.webLayers === 0 &&
          c3.webLayers === 0 &&
          c0.iceLayers === 0 &&
          c1.iceLayers === 0 &&
          c2.iceLayers === 0 &&
          c3.iceLayers === 0 &&
          c0.special === 'none' &&
          c1.special === 'none' &&
          c2.special === 'none' &&
          c3.special === 'none' &&
          isTileKind(c0.kind) &&
          isTileKind(c1.kind) &&
          isTileKind(c2.kind) &&
          isTileKind(c3.kind)
        ) {
          c0.kind = kind;
          c1.kind = kind;
          c2.kind = TILE_TYPES[1];
          c3.kind = kind;
          return;
        }
      }
    }
  }
}

export interface GravityStep {
  cell: CellData;
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  isNew: boolean;
}

export interface GravityResult {
  movements: GravityStep[];
  acornsSpawned: number;
}

function dropVertical(grid: (CellData | null)[][]): boolean {
  let moved = false;
  for (let c = 0; c < BOARD_COLS; c++) {
    let writeRow = BOARD_ROWS - 1;
    for (let r = BOARD_ROWS - 1; r >= 0; r--) {
      const cell = grid[r][c];
      if (!cell) continue;
      if (isImmobileCell(cell)) {
        writeRow = r - 1;
        continue;
      }
      if (r !== writeRow) {
        grid[writeRow][c] = cell;
        grid[r][c] = null;
        moved = true;
      }
      writeRow--;
    }
  }
  return moved;
}

export function applyGravityAndRefill(
  grid: (CellData | null)[][],
  acornSpawnBudget = 0
): GravityResult {
  // Record initial positions of all existing movable cells
  const origPos = new Map<number, { row: number; col: number }>();
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const cell = grid[r][c];
      if (cell && !isImmobileCell(cell)) {
        origPos.set(cell.id, { row: r, col: c });
      }
    }
  }

  // 1. Vertical drop + diagonal slide around blocked knots and crates
  dropVertical(grid);
  for (let pass = 0; pass < BOARD_ROWS * 2; pass++) {
    let slid = false;
    for (let r = BOARD_ROWS - 1; r >= 1; r--) {
      for (let c = 0; c < BOARD_COLS; c++) {
        if (grid[r][c] !== null) continue;
        // Only slide diagonally if directly above is immobile or null
        const above = grid[r - 1][c];
        if (above && !isImmobileCell(above)) continue;

        const candidates = pass % 2 === 0 ? [c - 1, c + 1] : [c + 1, c - 1];
        for (const sc of candidates) {
          if (sc < 0 || sc >= BOARD_COLS) continue;
          const diag = grid[r - 1][sc];
          if (diag && !isImmobileCell(diag)) {
            grid[r][c] = diag;
            grid[r - 1][sc] = null;
            slid = true;
            break;
          }
        }
      }
    }
    if (slid) {
      dropVertical(grid);
    } else {
      break;
    }
  }

  // 2. Identify clear columns (no blocked cells or crates) for safe acorn spawns
  const colHasBlocker = new Array(BOARD_COLS).fill(false);
  for (let c = 0; c < BOARD_COLS; c++) {
    for (let r = 0; r < BOARD_ROWS; r++) {
      if (isImmobileCell(grid[r][c])) {
        colHasBlocker[c] = true;
        break;
      }
    }
  }

  // 3. Refill remaining empty slots from top
  let acornsSpawned = 0;

  for (let c = 0; c < BOARD_COLS; c++) {
    let spawnedAcornInCol = false;
    for (let r = BOARD_ROWS - 1; r >= 0; r--) {
      if (grid[r][c] !== null) continue;
      let kind: CellData['kind'] = randomTileType();
      if (
        !colHasBlocker[c] &&
        !spawnedAcornInCol &&
        acornsSpawned < acornSpawnBudget &&
        r <= 2 &&
        Math.random() < 0.45
      ) {
        kind = 'acorn';
        spawnedAcornInCol = true;
        acornsSpawned++;
      }
      grid[r][c] = {
        id: nextCellId++,
        kind,
        special: 'none',
        webLayers: 0,
        iceLayers: 0,
        crateHp: 0,
      };
    }
  }

  // 4. Build movement list
  const movements: GravityStep[] = [];
  const colNewSeen = new Array(BOARD_COLS).fill(0);
  for (let c = 0; c < BOARD_COLS; c++) {
    for (let r = BOARD_ROWS - 1; r >= 0; r--) {
      const cell = grid[r][c];
      if (!cell || isImmobileCell(cell)) continue;
      const orig = origPos.get(cell.id);
      if (orig) {
        if (orig.row !== r || orig.col !== c) {
          movements.push({
            cell,
            fromRow: orig.row,
            fromCol: orig.col,
            toRow: r,
            toCol: c,
            isNew: false,
          });
        }
      } else {
        colNewSeen[c]++;
        movements.push({
          cell,
          fromRow: -colNewSeen[c],
          fromCol: c,
          toRow: r,
          toCol: c,
          isNew: true,
        });
      }
    }
  }

  return { movements, acornsSpawned };
}

export function findBottomAcorns(grid: (CellData | null)[][]): GridPos[] {
  const found: GridPos[] = [];
  const bottom = BOARD_ROWS - 1;
  for (let c = 0; c < BOARD_COLS; c++) {
    const cell = grid[bottom][c];
    if (cell && cell.kind === 'acorn') {
      found.push({ row: bottom, col: c });
    }
  }
  return found;
}

export function pickBestBunnyRow(
  grid: (CellData | null)[][],
  neededKinds: Set<string>
): number {
  let bestRow = Math.floor(BOARD_ROWS / 2);
  let bestScore = -1;

  for (let r = 0; r < BOARD_ROWS; r++) {
    let score = 0;
    for (let c = 0; c < BOARD_COLS; c++) {
      const cell = grid[r][c];
      if (!cell || cell.kind === 'blocked') continue;
      if (cell.webLayers > 0) score += 6 * cell.webLayers;
      if (cell.iceLayers > 0) score += 6 * cell.iceLayers;
      if (cell.kind === 'crate') score += 7 * cell.crateHp;
      if (cell.kind === 'acorn') score += 8;
      if (cell.special !== 'none') score += 5;
      if (neededKinds.has(cell.kind)) score += 3;
      else score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRow = r;
    }
  }
  return bestRow;
}
