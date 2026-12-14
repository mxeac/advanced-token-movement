
import { getGridIntersections, hexLineOffsets } from "../utils/hexLineOffsets.mjs";
import { getRowsCol } from "../utils/rowsCols.mjs";
var WallIndexManager = class {
  _wallIndex = [];
  _wallToCells = new Map();
  _pendingWallUpdates = new Set();
  _buildId = 0;
  _isRebuilding = false;
  rebuild() {
    this._debouncedRebuild();
  }
  rebuildNow() {
    this._rebuild();
  }
  _debouncedRebuild = foundry.utils.debounce(() => this._rebuild(), 1e3);
  _rebuild() {
    const buildId = ++this._buildId;
    this._isRebuilding = true;
    const { ROWS, COLS } = getRowsCol();
    const rows = ROWS;
    const cols = COLS;
    const index = Array.from(
      { length: rows },
      () => Array.from({ length: cols }, () => [])
    );
    const map = new Map();
    const isHexagonal = canvas.grid?.isHexagonal;
    for (const edge of canvas.edges.values()) {
      const { a, b } = edge;
      const walk = isHexagonal ? hexLineOffsets(a, b, canvas.grid) : getGridIntersections(a, b, canvas.grid?.size ?? 100);
      const segments = [];
      for (const { i, j } of walk) {
        if (!index[i]?.[j]) continue;
        const segment = { a: edge.a, b: edge.b, edge };
        index[i][j].push(segment);
        segments.push({ row: i, col: j, segment });
      }
      const doc = edge.object?.document;
      if (doc && edge.type === "wall") map.set(doc, segments);
      if (buildId !== this._buildId) return;
    }
    if (buildId === this._buildId) {
      this._wallIndex = index;
      this._wallToCells = map;
      while (this._pendingWallUpdates.size > 0) {
        const updates = new Set(this._pendingWallUpdates);
        this._pendingWallUpdates.clear();
        for (const edge of updates) {
          this._applyWallUpdate(edge);
        }
      }
      Hooks.callAll("wallIndexBuilt");
      this._isRebuilding = false;
    }
  }
  updateWall(edge) {
    if (this._isRebuilding) {
      this._pendingWallUpdates.add(edge);
      return;
    }
    const updates = this._applyWallUpdate(edge);
    if (updates) Hooks.callAll("wallIndexUpdated", updates);
  }
  _applyWallUpdate(edge) {
    const doc = edge.object?.document;
    if (!doc) return;
    const old = this._wallToCells.get(doc);
    if (old) {
      for (const { row, col, segment } of old) {
        const cell = this._wallIndex[row]?.[col];
        const i = cell?.indexOf(segment);
        if (cell && i >= 0) cell.splice(i, 1);
      }
    }
    const { a, b } = edge;
    const walk = canvas.grid?.isHexagonal ? hexLineOffsets(a, b, canvas.grid) : getGridIntersections(a, b, canvas.grid?.size ?? 100);
    const newRefs = [];
    for (const { i, j } of walk) {
      if (!this._wallIndex[i]?.[j]) continue;
      const segment = { a, b, edge };
      this._wallIndex[i][j].push(segment);
      newRefs.push({ row: i, col: j, segment });
    }
    this._wallToCells.set(doc, newRefs);
    return [...old ?? [], ...newRefs];
  }
  removeWall(wall) {
    const old = this._wallToCells.get(wall);
    if (!old) return;
    for (const { row, col, segment } of old) {
      const cell = this._wallIndex[row]?.[col];
      const i = cell?.indexOf(segment);
      if (cell && i >= 0) cell.splice(i, 1);
    }
    this._wallToCells.delete(wall);
    Hooks.callAll("wallIndexUpdated", old);
    return old;
  }
  getIndex() {
    return this._wallIndex;
  }
  getSegmentsForWall(doc) {
    return this._wallToCells.get(doc)?.map((ref) => ref.segment) ?? [];
  }
};
var wallIndexManager = new WallIndexManager();
export {
  wallIndexManager
};
