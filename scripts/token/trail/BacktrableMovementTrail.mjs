
import { navGrid } from "../../navGrid/navGrid.mjs";
import { isAutoPathEnabled } from "../../settings/autoPath.mjs";
import { diagonalStepCost } from "../../utils/diagonals.mjs";
import { maxMovementRange } from "../../utils/movement.mjs";
import {
  getTokenTopLeftFromAnchorOffset,
  getTopLeftTileFromToken
} from "../../utils/tiles.mjs";
import { createMovementRules } from "../movementRules.mjs";
import { isDndMovementActor, jumpTakeoffIndex } from "../dndMovement.mjs";
import { createMovementSearch, getMovementWorldRevision, invalidateMovementSearch } from "../pathfinding/movementSearch.mjs";
import { historyDiagonalParity } from "../pathfinding/nativeMovement.mjs";
import { costPath } from "./costPath.mjs";
import { isLegalStep } from "./isLegalStep.mjs";
import { getTokenGrid, getTokenGridScale } from "../../utils/tokenGrid.mjs";
function setupMovementPathCacheInvalidation() {
  for (const event of [
    "canvasReady",
    "wallIndexBuilt",
    "wallIndexUpdated",
    "regionIndexBuilt",
    "regionIndexUpdated",
    "controlToken",
    "sightRefresh",
    "createToken",
    "updateToken",
    "deleteToken",
    "createWall",
    "updateWall",
    "deleteWall",
    "createActor",
    "updateActor",
    "deleteActor",
    "createItem",
    "updateItem",
    "deleteItem",
    "createActiveEffect",
    "updateActiveEffect",
    "deleteActiveEffect",
    "createRegion",
    "updateRegion",
    "deleteRegion",
    "createRegionBehavior",
    "updateRegionBehavior",
    "deleteRegionBehavior",
    "updateSetting",
    "updateScene",
    "updateCombat"
  ]) Hooks.on(event, () => invalidateMovementSearch(event));
}
var MovementPathTracker = class {
  _path = [];
  _recentTileIndexMap = new Map();
  _token;
  uncapped = null;
  failedSearch = null;
  get first() {
    return this._path[0];
  }
  get last() {
    return this._path.at(-1);
  }
  constructor(token) {
    this._token = token;
  }
  update(target, mode) {
    let last = this._path.at(-1);
    if (!last) return false;
    last = { ...last };
    if (last.j === target.j && last.i === target.i) return false;
    const stepScale = getTokenGridScale(this._token);
    const canvasTarget = stepScale === 1 ? target : canvas.grid.getOffset(getTokenGrid(this._token).getCenterPoint(target));
    if (!navGrid.getNavCell(canvasTarget)) return false;
    const autoPath = isAutoPathEnabled();
    const jump = mode === "jump" && isDndMovementActor(this._token.actor);
    const startIndex = jump ? jumpTakeoffIndex(this._path) : 0;
    const start = autoPath ? this._path[startIndex] : last;
    const key = [
      start.i,
      start.j,
      start.parity,
      start.cost,
      target.i,
      target.j,
      mode,
      this.uncapped,
      autoPath,
      this._token.document.width,
      this._token.document.height
    ].join(",");
    const revision = getMovementWorldRevision();
    if (this.failedSearch?.key === key && this.failedSearch.revision === revision)
      return false;
    if (stepScale === 1 && Math.ceil(this._token.document.width ?? 1) === 1 && Math.ceil(this._token.document.height ?? 1) === 1 && !navGrid.mayConnect(start, target)) {
      this.failedSearch = { key, revision };
      return false;
    }
    const path = costPath(
      start,
      target,
      this._token,
      mode,
      this.uncapped ?? false
    );
    this.failedSearch = path.length ? null : { key, revision };
    if (autoPath) {
      if (path.length) {
        if (jump) path[0].mode = start.mode;
        this._path = [...this._path.slice(0, startIndex), ...path];
        this._recentTileIndexMap.clear();
        this._reindexMapFrom(0);
      }
    } else {
      for (const step of path) this._update(step);
    }
    if (last.j === this.last?.j && last.i === this.last?.i)
      return false;
    return this.last;
  }
  _update(step) {
    const key = `${step.j},${step.i}`;
    const last = this._path.at(-1);
    if (last && last.j === step.j && last.i === step.i) return;
    const back = this._recentTileIndexMap.get(key);
    if (back !== void 0 && back < this._path.length - 1) {
      this._trailSplice(back + 1);
      return;
    }
    const rules = createMovementRules(this._token);
    if (canvas.grid?.type === CONST.GRID_TYPES.SQUARE) {
      const width = this._token.document.width ?? 1;
      const height = this._token.document.height ?? 1;
      while (this._path.length >= 2) {
        if (this.last?.mode !== step.mode) break;
        const prev = this._path.at(-2);
        const dx = step.j - prev.j;
        const dy = step.i - prev.i;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) break;
        if (!Number.isFinite(diagonalStepCost(dx !== 0 && dy !== 0, prev.parity ^ 1))) break;
        if (!isLegalStep(prev, { ...step }, width, height, this._token) || rules.at(getTokenTopLeftFromAnchorOffset(this._token, step)).blocked) {
          break;
        }
        this._trailPop();
      }
    }
    if (canvas.grid?.isHexagonal) {
      const width = this._token.document.width ?? 1;
      const height = this._token.document.height ?? 1;
      const hexGrid = canvas.grid;
      while (this._path.length >= 2) {
        if (this.last?.mode !== step.mode) break;
        const prev = this._path.at(-2);
        const a = hexGrid.offsetToCube(prev);
        const b = hexGrid.offsetToCube(step);
        const dist = Math.max(
          Math.abs(a.q - b.q),
          Math.abs(a.r - b.r),
          Math.abs(a.s - b.s)
        );
        if (dist !== 1) break;
        if (!isLegalStep(prev, { ...step }, width, height, this._token) || rules.at(getTokenTopLeftFromAnchorOffset(this._token, step)).blocked) {
          break;
        }
        this._trailPop();
      }
    }
    this._trailPush(step);
  }
  _trailPush(step) {
    const idx = this._path.length;
    this._path.push(step);
    this._touchMap(step, idx);
    if (this._path.length >= 2)
      this._recalcTrail(this._path.length - 1);
  }
  _trailPop() {
    const removed = this._path.pop();
    if (removed) this._touchMap(removed);
    const newLast = this._path.at(-1);
    if (newLast) this._touchMap(newLast, this._path.length - 1);
    return removed;
  }
  _trailSplice(start) {
    const removed = this._path.splice(start);
    for (const r of removed) this._touchMap(r);
    this._reindexMapFrom(start);
    return removed;
  }
  _touchMap(tile, idx) {
    const key = `${tile.j},${tile.i}`;
    if (idx === void 0) this._recentTileIndexMap.delete(key);
    else this._recentTileIndexMap.set(key, idx);
  }
  _reindexMapFrom(start) {
    for (let i = start; i < this._path.length; i++) {
      this._touchMap(this._path[i], i);
    }
  }
  refreshCosts() {
    this.failedSearch = null;
    this._recalcTrail(1);
  }
  _recalcTrail(start) {
    const searches = new Map();
    for (let k = start; k < this._path.length; k++) {
      const prev = k ? this._path[k - 1] : { cost: 0, parity: 0, j: 0, i: 0 };
      const cur = this._path[k];
      const mode = cur.mode;
      const ranges = this._token.dragActionHandler.getRangesForMode(mode);
      const max = maxMovementRange(ranges) / (canvas.grid?.distance ?? 1);
      if (!searches.has(mode)) searches.set(mode, createMovementSearch(this._token, mode));
      const step = searches.get(mode).stepCost(prev, cur, prev.parity);
      cur.parity = step.parity;
      cur.cost = prev.cost + step.cost;
      cur.validRange = this.uncapped ? true : cur.cost <= max;
    }
  }
  reset(context) {
    const { start, uncap = false } = context ?? {};
    this.uncapped = uncap;
    this.failedSearch = null;
    const origin = start ?? getTopLeftTileFromToken(this._token) ?? { i: 0, j: 0 };
    this._path = [
      {
        ...origin,
        cost: this._token.movementBudgetHandler.priorTurnCost,
        parity: historyDiagonalParity(this._token),
        mode: this._token.dragActionHandler.currentAction,
        validRange: true
      }
    ];
    this._recentTileIndexMap.clear();
    this._recentTileIndexMap.set(`${origin.j},${origin.i}`, 0);
  }
  getPaintedTiles() {
    const seen = new Set();
    return this._path.filter((t) => {
      const k = `${t.j},${t.i}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  static tileset(tiles) {
    return new Set(tiles.map((t) => `${t.j},${t.i}`));
  }
};
export {
  MovementPathTracker,
  setupMovementPathCacheInvalidation
};
