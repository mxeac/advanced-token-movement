
import {
  getMovementBehaviour
} from "../../settings/enableGrid.mjs";
import { isExplorationUncapped } from "../../settings/uncapExploration.mjs";
import { MinHeap } from "../../structures/minHeap.mjs";
import { diagonalStepCost } from "../../utils/diagonals.mjs";
import { getNeighborOffsets } from "../../utils/getNeighbours.mjs";
import { movementRangesEqual } from "../../utils/movement.mjs";
import { getRowsCol } from "../../utils/rowsCols.mjs";
import {
  getOccupiedTiles,
  getTopLeftTile,
  getTopLeftTileFromToken
} from "../../utils/tiles.mjs";
import { createMovementSearch, getMovementSearchRevision } from "./movementSearch.mjs";
import { isDndMovementActor, jumpTakeoffIndex } from "../dndMovement.mjs";
import { getTokenGrid } from "../../utils/tokenGrid.mjs";
import { format } from "../../utils/i18n.mjs";
var maxDistanceWarned = false;
var ReachData = class {
  anchor;
  movementData = null;
  uncapped = null;
  mode = null;
  parity = 0;
  tiles = [];
  tileKeys = new Set();
  distances = new Map();
  paintedTiles = [];
  paintedKeys = new Set();
  usedMovement = 0;
  clear() {
    this.tiles.length = 0;
    this.tileKeys.clear();
    this.distances.clear();
    this.paintedTiles.length = 0;
    this.paintedKeys.clear();
    this.usedMovement = 0;
  }
  isAnchorValid(newAnchor) {
    return this.anchor?.j === newAnchor.j && this.anchor.i === newAnchor.i;
  }
};
var TokenPathStateManager = class {
  constructor(token) {
    this.token = token;
  }
  _baseReach = new ReachData();
  _pathPreview = new ReachData();
  cachedMovementData = null;
  cachedUncapped = null;
  _movementSearch = null;
  getMovementSearch(mode) {
    const revision = getMovementSearchRevision();
    if (!this.token.isAdvancedTokenDrag() || !this._movementSearch
      || this._movementSearch.mode !== mode || this._movementSearch.revision !== revision) {
      this._movementSearch = { mode, revision, search: createMovementSearch(this.token, mode) };
    }
    return this._movementSearch.search;
  }
  get basePaintedTiles() {
    return this._baseReach.paintedTiles;
  }
  get basePaintedKeys() {
    return this._baseReach.paintedKeys;
  }
  get baseReachableTiles() {
    return this._baseReach.tiles;
  }
  get baseReachableKeys() {
    return this._baseReach.tileKeys;
  }
  get pathPaintedTiles() {
    return this._pathPreview.tiles;
  }
  get PathPaintedKeys() {
    return this._pathPreview.tileKeys;
  }
  get pathDistanceMap() {
    return this._pathPreview.distances;
  }
  invalidateReach() {
    this._movementSearch = null;
    this._baseReach.movementData = null;
    this._pathPreview.movementData = null;
  }
  movementDataHasChanged(data, cache) {
    return !cache.movementData || data.mode !== cache.movementData.mode || !movementRangesEqual(data.ranges, cache.movementData.ranges);
  }
  getCurrentMovementData() {
    const mode = this.token.dragActionHandler.currentAction ?? "walk";
    const ranges = this.token.dragActionHandler.getRangesForMode(mode);
    return { mode, ranges };
  }
  async initBaseReach(context) {
    let { currentTile, force, behaviour, uncap, mode } = context ?? {};
    if (force) this._movementSearch = null;
    const trail = this.token.movementPath?._path ?? [];
    const jumpOrigin = this.token.dragActionHandler.currentAction === "jump" && isDndMovementActor(this.token.actor) ? trail[jumpTakeoffIndex(trail)] : null;
    currentTile ??= jumpOrigin ?? (this.token.isAdvancedTokenDrag() ? this.token.movementPath.first : null) ?? this.token.queuedPositionOffset ?? getTopLeftTileFromToken(this.token);
    if (currentTile.parity === void 0 && currentTile.i === trail[0]?.i && currentTile.j === trail[0]?.j)
      currentTile = trail[0];
    const movementData = this.getCurrentMovementData();
    behaviour ??= getMovementBehaviour();
    uncap ??= behaviour === "Exploration" && isExplorationUncapped();
    mode ??= movementData.mode;
    const cacheIsValid = !this.movementDataHasChanged(movementData, this._baseReach) && this._baseReach.isAnchorValid(currentTile) && this._baseReach.uncapped === uncap && this._baseReach.mode === mode && this._baseReach.parity === (currentTile.parity ?? 0) && this._baseReach.usedMovement === (jumpOrigin?.cost ?? this.token.movementPath.first?.cost ?? 0) && !force;
    if (cacheIsValid) return;
    await this.buildTileCache(this._baseReach, {
      currentTile,
      usedMovement: jumpOrigin?.cost ?? this.token.movementPath.first?.cost ?? 0,
      parity: currentTile.parity ?? 0,
      movementData,
      uncap,
      mode
    });
  }
  async updatePathReach(context) {
    let { currentTile, usedMovement, behaviour, uncap, mode } = context;
    const movementData = this.getCurrentMovementData();
    behaviour ??= getMovementBehaviour();
    uncap ??= behaviour === "Exploration" && isExplorationUncapped();
    mode ??= this.token.dragActionHandler.currentAction;
    const cacheIsValid = !this.movementDataHasChanged(movementData, this._pathPreview) && this._pathPreview.isAnchorValid(currentTile) && this._pathPreview.uncapped === uncap && this._pathPreview.mode === mode && this._pathPreview.usedMovement === usedMovement && this._pathPreview.parity === currentTile.parity;
    if (cacheIsValid) return;
    await this.buildTileCache(this._pathPreview, {
      currentTile,
      usedMovement,
      parity: currentTile.parity,
      movementData,
      uncap,
      mode
    });
  }
  async buildTileCache(cache, options) {
    if (!this.token.isOwner) return;
    cache.clear();
    this.cachedMovementData = options.movementData;
    this.cachedUncapped = options.uncap;
    cache.movementData = options.movementData;
    cache.uncapped = options.uncap;
    cache.mode = options.mode;
    cache.usedMovement = options.usedMovement ?? 0;
    cache.parity = options.parity ?? 0;
    this._computeReach(cache, this.cachedMovementData.ranges, options);
    this.expandForPainting(
      cache.tiles,
      cache.paintedKeys,
      cache.paintedTiles
    );
  }
  expandForPainting(tiles, paintedKeys, paintedTiles, changes) {
    const baseOffsets = getOccupiedTiles(this.token, changes);
    const anchorOffset = getTopLeftTile(baseOffsets);
    if (canvas.grid?.isSquare) {
      const shape = baseOffsets.map((o) => ({
        j: o.j - anchorOffset.j,
        i: o.i - anchorOffset.i
      }));
      for (const { j, i } of tiles) {
        for (const rel of shape) {
          const px = j + rel.j;
          const py = i + rel.i;
          const key = `${px},${py}`;
          if (!paintedKeys.has(key)) {
            paintedKeys.add(key);
            paintedTiles.push({ j: px, i: py });
          }
        }
      }
    } else if (canvas.grid?.isHexagonal) {
      const hexGrid = canvas.grid;
      const anchorCube = hexGrid.offsetToCube(anchorOffset);
      const shapeCubes = baseOffsets.map((o) => {
        const cube = hexGrid.offsetToCube(o);
        return {
          dq: cube.q - anchorCube.q,
          dr: cube.r - anchorCube.r,
          ds: cube.s - anchorCube.s
        };
      });
      for (const { j, i } of tiles) {
        const testCube = hexGrid.offsetToCube({ j, i });
        for (const { dq, dr, ds } of shapeCubes) {
          const cube = {
            q: testCube.q + dq,
            r: testCube.r + dr,
            s: testCube.s + ds
          };
          const tile = hexGrid.cubeToOffset(cube);
          const key = `${tile.j},${tile.i}`;
          if (!paintedKeys.has(key)) {
            paintedKeys.add(key);
            paintedTiles.push(tile);
          }
        }
      }
    }
  }
  _reached;
  _cols = 0;
  _rows = 0;
  ensureReached(rows, cols) {
    const needed = rows * cols;
    if (!this._reached || this._reached.length < needed) {
      this._reached = new Uint8Array(needed);
      this._rows = rows;
      this._cols = cols;
    } else if (rows !== this._rows || cols !== this._cols) {
      this._rows = rows;
      this._cols = cols;
    }
    this._reached.fill(0);
    return this._reached;
  }
  _cost;
  _costRows = 0;
  _costCols = 0;
  ensureCost(rows, cols) {
    const needed = rows * cols * 2;
    if (!this._cost || this._cost.length < needed) {
      this._cost = new Float64Array(needed);
    }
    const INF = Number.POSITIVE_INFINITY;
    this._cost.fill(INF);
    this._costRows = rows;
    this._costCols = cols;
    return this._cost;
  }
  _computeReach(cache, movementRanges, options) {
    if (!this.token.actor) return;
    const isHexagonal = !!canvas.grid?.isHexagonal;
    const { ROWS, COLS } = getRowsCol(getTokenGrid(this.token));
    const baseIdx = (x, y) => y * COLS + x;
    const reached = this.ensureReached(ROWS, COLS);
    const cost = this.ensureCost(ROWS, COLS);
    const costIdx = (x, y, parity) => baseIdx(x, y) << 1 | parity;
    let maxRange;
    if (options.uncap) {
      maxRange = 24;
    } else {
      maxRange = movementRanges.length ? Math.max(...movementRanges.map((r) => r.value)) : 0;
      maxRange /= canvas.grid?.distance ?? 1;
      if (options?.usedMovement) maxRange -= options.usedMovement;
      if (maxRange > 24 && !maxDistanceWarned) {
        ui.notifications?.warn(
          format("Notifications.PathPreviewLimit", { distance: maxRange.toFixed(1) })
        );
        maxDistanceWarned = true;
      }
      maxRange = Math.min(24, maxRange);
    }
    cache.anchor = options.currentTile;
    const { j: originX, i: originY } = cache.anchor;
    const open = new MinHeap((a, b) => {
      if (a.cost !== b.cost) return a.cost - b.cost;
      return a.diag - b.diag;
    });
    open.push({
      j: originX,
      i: originY,
      cost: 0,
      diag: options.parity ?? 0
    });
    cost[costIdx(originX, originY, (options.parity ?? 0) & 1)] = 0;
    const search = this.getMovementSearch(options.mode);
    while (!open.isEmpty()) {
      const current = open.pop();
      if (current.cost > maxRange) continue;
      const parity = isHexagonal ? 0 : current.diag & 1;
      if (current.cost > cost[costIdx(current.j, current.i, parity)])
        continue;
      const tileI = baseIdx(current.j, current.i);
      if (!reached[tileI]) {
        reached[tileI] = 1;
        cache.tiles.push({ j: current.j, i: current.i });
        cache.distances.set(
          `${current.j},${current.i}`,
          (current.cost + (options.usedMovement ?? 0)) * (canvas.grid?.distance ?? 1)
        );
      }
      const neighbors = getNeighborOffsets(
        current.j,
        current.i,
        isHexagonal
      );
      for (const dir of neighbors) {
        const nx = current.j + dir.j;
        const ny = current.i + dir.i;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        const isDiagonal = !isHexagonal && dir.j !== 0 && dir.i !== 0;
        if (!Number.isFinite(diagonalStepCost(isDiagonal, parity ^ (isDiagonal ? 1 : 0)))) continue;
        const destination = { j: nx, i: ny };
        const step = search.stepCost(current, destination, parity);
        const nIdx = costIdx(nx, ny, step.parity);
        const totalCost = current.cost + step.cost;
        if (totalCost > maxRange) continue;
        if (totalCost >= cost[nIdx]) continue;
        if (!search.canStep(current, destination) || search.occupancyAt(destination).blocked) continue;
        cost[nIdx] = totalCost;
        open.push({
          j: nx,
          i: ny,
          cost: totalCost,
          diag: step.parity
        });
      }
    }
    cache.tiles.forEach((t) => {
      if (!cache.tileKeys.has(`${t.j},${t.i}`))
        cache.tileKeys.add(`${t.j},${t.i}`);
    });
  }
};
export {
  TokenPathStateManager
};
