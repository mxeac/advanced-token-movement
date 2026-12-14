
import { getRowsCol } from "../utils/rowsCols.mjs";
import { regionCellOffsets } from "./regionCellOffsets.mjs";
import { regionTerrainMultiplier } from "./terrainCost.mjs";
import { getTokenGrid, getTokenGridScale } from "../utils/tokenGrid.mjs";
var RegionIndexManager = class {
  _regionIndex = [];
  _regionToCells = new Map();
  _pendingRegionUpdates = new Set();
  _buildId = 0;
  _isRebuilding = false;
  rebuild() {
    this._rebuild();
  }
  updateRegion(region) {
    if (this._isRebuilding) {
      this._pendingRegionUpdates.add(region);
      return;
    }
    const refs = this._applyRegionUpdate(region);
    if (refs) Hooks.callAll("regionIndexUpdated", refs);
  }
  removeRegion(region) {
    const refs = this._regionToCells.get(region);
    if (!refs) return;
    for (const { k, row: i, col: j } of refs) {
      const bucket = this._regionIndex[k]?.[i]?.[j];
      if (bucket) bucket.splice(bucket.indexOf(region), 1);
    }
    this._regionToCells.delete(region);
    Hooks.callAll("regionIndexUpdated", refs);
    return refs;
  }
  getRegions(k, i, j) {
    return this._regionIndex[k]?.[i]?.[j] ?? [];
  }
  getMultiplier(_k, i, j, mode, token) {
    const regions = getTokenGridScale(token) === 1 ? this.getRegions(0, i, j) : Array.from(canvas.scene.regions);
    if (!regions.length) return 1;
    return regionTerrainMultiplier(
      regions,
      { ...getTokenGrid(token).getCenterPoint({ i, j }), elevation: token.document.elevation },
      mode,
      token.document
    );
  }
  _rebuild() {
    const buildId = ++this._buildId;
    this._isRebuilding = true;
    this._regionIndex = [];
    this._regionToCells.clear();
    for (const regionDoc of canvas.scene?.regions ?? []) {
      const covered = regionCellOffsets(regionDoc);
      const refs = [];
      for (const { i, j, k } of covered) {
        this._ensureSlice(k);
        this._regionIndex[k][i][j].push(regionDoc);
        refs.push({ k, row: i, col: j, region: regionDoc });
      }
      this._regionToCells.set(regionDoc, refs);
      if (buildId !== this._buildId) return;
    }
    while (this._pendingRegionUpdates.size) {
      const batch = new Set(this._pendingRegionUpdates);
      this._pendingRegionUpdates.clear();
      for (const r of batch) this._applyRegionUpdate(r);
    }
    this._isRebuilding = false;
    Hooks.callAll("regionIndexBuilt");
  }
  _applyRegionUpdate(regionDoc) {
    this.removeRegion(regionDoc);
    const covered = regionCellOffsets(regionDoc);
    const refs = [];
    for (const { i, j, k } of covered) {
      this._ensureSlice(k);
      this._regionIndex[k][i][j].push(regionDoc);
      refs.push({ k, row: i, col: j, region: regionDoc });
    }
    this._regionToCells.set(regionDoc, refs);
    return refs;
  }
  _ensureSlice(k) {
    if (this._regionIndex[k]) return;
    const { ROWS, COLS } = getRowsCol();
    this._regionIndex[k] = Array.from(
      { length: ROWS },
      () => Array.from({ length: COLS }, () => [])
    );
  }
};
var regionIndexManager = new RegionIndexManager();
export {
  regionIndexManager
};
