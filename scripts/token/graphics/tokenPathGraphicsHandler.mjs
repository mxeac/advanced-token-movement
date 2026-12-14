
import { MODULE_ID } from "../../constants.mjs";
import { drawFloatingTokenLabel } from "../../pixi/floatingDistanceLabel.mjs";
import { drawHexTilesLarge } from "../../pixi/hex/drawHexTilesLarge.mjs";
import { drawHexTilesSmall } from "../../pixi/hex/drawHexTilesSmall.mjs";
import { drawHexStroke } from "../../pixi/hex/hexStroke.mjs";
import { MovementIconRenderer } from "../../pixi/movementIcons.mjs";
import { PathRenderer } from "../../pixi/path.mjs";
import { ReticuleFilter } from "../../pixi/recticuleFilter.mjs";
import { drawSquareStroke } from "../../pixi/square/drawSquareStroke.mjs";
import { drawSquareTilesLarge } from "../../pixi/square/drawSquareTilesLarge.mjs";
import { drawSquareTilesSmall } from "../../pixi/square/drawSquareTilesSmall.mjs";
import { TileRegionFilter } from "../../pixi/tileRegionFilter.mjs";
import { TileStrokeFilter } from "../../pixi/tileStrokeFilter.mjs";
import { WaveBandsFilter } from "../../pixi/waveBandsFilter.mjs";
import {
  DEFAULT_STROKE_COLOR,
  DEFAULT_STROKE_OPACITY,
  getGridColorConfig,
  getGridColorSetting,
  OTHERS_ALPHA_MULTIPLIER,
  rgbIntToRGBA,
  SHOW_OTHERS_PATHS,
  STROKE_COLOR,
  STROKE_OPACITY
} from "../../settings/gridColor.mjs";
import { socketlibSocket } from "../../socket/_socket.mjs";
import { getFillColorAlpha } from "../../utils/color.mjs";
import { getTokenGrid, getTokenGridScale } from "../../utils/tokenGrid.mjs";
import {
  getOccupiedTiles,
  getTokenCenterFromAnchorOffset,
  getTopLeftTile,
  getTopLeftTileFromToken
} from "../../utils/tiles.mjs";
import { MovementPathTracker } from "../trail/BacktrableMovementTrail.mjs";
import { formatTrailDistance } from "../trail/formatTrailSegmets.mjs";
var TokenGridPainter = class {
  constructor(token) {
    this.token = token;
  }
  _strokeGraphics = null;
  _fillGraphics = null;
  _textContainer = null;
  _reticuleSprites = [];
  _movementIcons = null;
  _tileSprite = null;
  _tileFilter = null;
  _strokeSprite = null;
  _strokeFilter = null;
  _fillTextures = [];
  _labelPosition = null;
  _teleportPreview = false;
  _pathRenderer;
  _pathGridSize;
  paintAndBroadcast() {
    if (!this.token.isAdvancedTokenDrag() || this.token._dragStartState.ending) return;
    const pathTiles = this.token.movementPath.getPaintedTiles();
    const colorConfig = getGridColorConfig();
    const movementData = this.token.pathStateManager.cachedMovementData;
    const sorted = movementData?.ranges.slice().sort((a, b) => a.value - b.value);
    const data = {
      mode: movementData?.mode ?? "walk",
      ranges: sorted ?? []
    };
    if (!game.user?.isGM)
      socketlibSocket?.executeForOthers(
        "handleBroadcastPaint",
        this.token.id,
        colorConfig,
        pathTiles,
        data
      );
    this.paint(colorConfig, pathTiles, data, {
      basePaintedTiles: this.token.pathStateManager.basePaintedTiles,
      basePaintedKeys: this.token.pathStateManager.basePaintedKeys,
      previewPaintedTiles: this.token.pathStateManager.pathPaintedTiles,
      previewDistMap: this.token.pathStateManager.pathDistanceMap,
      currentMode: this.token.dragActionHandler.currentAction,
      uncapped: this.token.pathStateManager.cachedUncapped
    });
  }
  paint(colorConfig, path, movementData, localData, isOtherUser = !localData) {
    const showOthers = game.settings?.get(MODULE_ID, SHOW_OTHERS_PATHS) ?? true;
    if (isOtherUser && !showOthers) return;
    if (localData) {
      localData.basePaintedKeys = new Set(localData.basePaintedKeys);
      localData.basePaintedTiles = [...localData.basePaintedTiles];
      appendPathWithFootprintToLocalData(localData, path, this.token);
      localData.previewDistMap = expandPreviewDistTopLeft(
        localData.previewDistMap,
        this.token
      );
    }
    const alphaMultiplier = game.settings?.get(MODULE_ID, OTHERS_ALPHA_MULTIPLIER) ?? 0.5;
    const effectiveAlpha = isOtherUser ? alphaMultiplier : 1;
    const gridSize = getTokenGrid(this.token).size;
    const centers = path.map((anchor) => getTokenCenterFromAnchorOffset(this.token, anchor));
    const layer = canvas.layers.find((l) => l.options?.name === "grid");
    if (!layer) {
      console.warn("Could not find grid layer");
      return;
    }
    if (!layer.sortableChildren) layer.sortableChildren = true;
    const { ranges } = movementData;
    const text = formatTrailDistance(path);
    if (canvas?.grid?.isHexagonal)
      this._paintFill(
        layer,
        colorConfig,
        gridSize,
        path,
        ranges,
        localData
      );
    else
      this._paintFillShader(
        layer,
        colorConfig,
        gridSize,
        path,
        ranges,
        localData
      );
    this._paintReticuleShader(
      layer,
      colorConfig,
      gridSize,
      effectiveAlpha,
      centers,
      {drawConnectors: !localData?.pathOnly}
    );
    this._movementIcons ??= new MovementIconRenderer(layer);
    this._movementIcons.update(path, centers, gridSize, colorConfig.reticule.rgb,
      colorConfig.reticule.alpha * effectiveAlpha);
    if (text)
      this._paintLabel(text, localData?.currentMode ?? path.at(-1)?.mode, centers.at(-1));
    else this.clearLabel();
  }
  refreshTeleportPreview(plannedMovement, isOtherUser = false) {
    const foundPath = plannedMovement?.foundPath ?? [];
    const unreachableWaypoints = plannedMovement?.unreachableWaypoints ?? [];
    const waypoints = [...foundPath, ...unreachableWaypoints];
    const mode = waypoints.find((waypoint) =>
      CONFIG.Token.movement.actions[waypoint.action]?.teleport
    )?.action;
    if (!mode || !foundPath.length || waypoints.length < 2) {
      if (this._teleportPreview) this.removePaint();
      return false;
    }
    const endpoints = foundPath.length > 1 ? [foundPath[0], foundPath.at(-1)] : foundPath;
    const path = endpoints.map((waypoint) => ({
      ...getTopLeftTileFromToken(this.token, waypoint),
      cost: waypoint.cost ?? 0,
      parity: waypoint.parity ?? 0,
      mode: waypoint.action ?? mode,
      validRange: true
    }));
    const localData = {
      basePaintedTiles: [],
      basePaintedKeys: new Set(),
      previewDistMap: new Map(),
      currentMode: mode,
      uncapped: true,
      pathOnly: true
    };
    this.paint(getGridColorConfig(), path, { mode, ranges: [] }, localData, isOtherUser);
    this.clearLabel();
    this._teleportPreview = true;
    return true;
  }
  _paintStroke() {
    const gridSize = getTokenGrid(this.token).size;
    if (!this._strokeGraphics) {
      this._strokeGraphics = new PIXI.Graphics();
      this._strokeGraphics.filters = [
        foundry.canvas.rendering.filters.VisionMaskFilter.create()
      ];
    }
    const { rgb, alpha } = getGridColorSetting(
      STROKE_COLOR,
      STROKE_OPACITY,
      DEFAULT_STROKE_COLOR,
      DEFAULT_STROKE_OPACITY
    );
    const isHexagonal = !!canvas.grid?.isHexagonal;
    const strokeFn = isHexagonal ? drawHexStroke : drawSquareStroke;
    const strokeGfx = strokeFn(
      this.token.pathStateManager.basePaintedTiles,
      this.token.pathStateManager.basePaintedKeys,
      gridSize,
      rgb,
      alpha,
      this._strokeGraphics
    );
    strokeGfx.zIndex = -1;
    const layer = canvas.layers.find((l) => l.options?.name === "grid");
    if (!layer) {
      console.warn("Could not find grid layer");
      return;
    }
    layer.addChild(strokeGfx);
  }
  _paintReticuleShader(layer, colorConfig, gridSize, effectiveAlpha, centers, {skipFirst = false, firstGridSize = gridSize, drawConnectors = true} = {}) {
    const app = canvas?.app;
    if (!app) return;
    const dimensions = canvas?.dimensions;
    if (!dimensions) return;
    const stage = canvas?.stage;
    if (!stage) return;
    const count = centers.length ? Math.max(1, Math.ceil((centers.length - 1) / 127)) : 0;
    const { rgb, alpha } = colorConfig.reticule;
    for (let batch = 0; batch < count; batch++) {
      let sprite = this._reticuleSprites[batch];
      if (!sprite) {
        sprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
        sprite.filters = [
          new ReticuleFilter(),
          foundry.canvas.rendering.filters.VisionMaskFilter.create()
        ];
        sprite.filterArea = app.renderer.screen;
        sprite.zIndex = 100;
        layer.addChild(sprite);
        this._reticuleSprites.push(sprite);
      }
      sprite.position.set(0, 0);
      sprite.width = dimensions.width;
      sprite.height = dimensions.height;
      const u = sprite.filters[0].uniforms;
      u.uColor[0] = (rgb >> 16 & 255) / 255;
      u.uColor[1] = (rgb >> 8 & 255) / 255;
      u.uColor[2] = (rgb & 255) / 255;
      u.uColor[3] = alpha * effectiveAlpha;
      u.uOuter = gridSize * 0.26;
      u.uFirstOuter = (batch === 0 ? firstGridSize : gridSize) * 0.26;
      u.uStroke = gridSize * 0.02;
      u.uCount = Math.min(centers.length - batch * 127, 128);
      u.uSkipFirst = batch > 0 || skipFirst;
      for (let i = 0; i < u.uCount; i++) {
        u.uCenters[i * 2] = centers[batch * 127 + i].x;
        u.uCenters[i * 2 + 1] = centers[batch * 127 + i].y;
      }
      u.uDrawConnectors = drawConnectors && u.uCount > 1;
      sprite.visible = true;
    }
    for (let i = count; i < this._reticuleSprites.length; i++) this._reticuleSprites[i].visible = false;
  }
  _paintLabel(text, mode, position) {
    this._labelPosition = position;
    if (!this._textContainer) {
      const measurement = document.querySelector("#hud #measurement");
      if (!measurement) {
        console.error("Advanced Token Movement | Cannot display movement label: measurement HUD is unavailable.");
        return;
      }
      this._textContainer = document.createElement("div");
      this._textContainer.className = "ruler-labels token-ruler-labels";
      measurement.appendChild(this._textContainer);
    }
    drawFloatingTokenLabel(this._textContainer, text, { mode });
    if (!this._updateLabelTransform) {
      this._updateLabelTransform = () => this.updateLabelPosition();
      // Follow normal-priority movement animations before the canvas renders.
      canvas.app.ticker.add(this._updateLabelTransform, undefined, PIXI.UPDATE_PRIORITY.LOW + 1);
    }
    this.updateLabelPosition();
  }
  _paintFill(layer, colorConfig, gridSize, path, ranges, localData) {
    if (!this._fillGraphics) {
      this._fillGraphics = new PIXI.Graphics();
      this._fillGraphics.filters = [
        foundry.canvas.rendering.filters.VisionMaskFilter.create()
      ];
    }
    const pathKeys = MovementPathTracker.tileset(path);
    const isHexagonal = !!canvas.grid?.isHexagonal;
    const w = (this.token.document.width ?? 1) / getTokenGridScale(this.token);
    const maxRangeFromArrs = ranges && ranges.length ? ranges[ranges.length - 1].value : 0;
    const priorMovement = this.token.movementBudgetHandler.priorTurnCost;
    const maxRange = Math.max(0, maxRangeFromArrs - priorMovement);
    const fillFn = isHexagonal ? w > 1 ? drawHexTilesLarge : drawHexTilesSmall : w > 1 ? drawSquareTilesLarge : drawSquareTilesSmall;
    const fillGfx = fillFn(
      gridSize,
      this.token,
      colorConfig,
      this._fillGraphics,
      w,
      path,
      pathKeys,
      ranges,
      maxRange,
      localData
    );
    fillGfx.zIndex = -2;
    layer.addChild(fillGfx);
  }
  _initTileSprite(layer) {
    this._tileFilter ??= new TileRegionFilter();
    this._tileSprite ??= (() => {
      const s = new PIXI.Sprite(PIXI.Texture.EMPTY);
      s.filters = [
        this._tileFilter,
        new WaveBandsFilter(),
        foundry.canvas.rendering.filters.VisionMaskFilter.create()
      ];
      s.filterArea = canvas.app.renderer.screen;
      layer.addChild(s);
      s.zIndex = -2;
      return s;
    })();
  }
  _initStrokeSprite(layer) {
    this._strokeFilter ??= new TileStrokeFilter();
    this._strokeSprite ??= (() => {
      const s = new PIXI.Sprite(PIXI.Texture.EMPTY);
      s.filters = [
        this._strokeFilter,
        foundry.canvas.rendering.filters.VisionMaskFilter.create()
      ];
      s.filterArea = canvas.app.renderer.screen;
      layer.addChild(s);
      s.zIndex = -1;
      return s;
    })();
  }
  _paintFillShader(layer, colorConfig, gridSize, path, ranges, localData) {
    this._initTileSprite(layer);
    this._initStrokeSprite(layer);
    if (!this._tileSprite || !this._tileFilter || !this._strokeSprite || !this._strokeFilter)
      return;
    const maxRangeFromArrs = ranges && ranges.length ? ranges[ranges.length - 1].value : 0;
    const priorMovement = this.token.movementBudgetHandler.priorTurnCost;
    const maxRange = Math.max(0, maxRangeFromArrs - priorMovement);
    const w = (this.token.document.width ?? 1) / getTokenGridScale(this.token);
    const { costMap, tileSet } = buildPaintedCostMap(path, w);
    const has = (x, y) => tileSet.has(`${x},${y}`);
    const dims = canvas.dimensions;
    this._tileSprite.position.set(0, 0);
    this._tileSprite.width = dims.width;
    this._tileSprite.height = dims.height;
    const cols = Math.ceil(dims.width / gridSize);
    const rows = Math.ceil(dims.height / gridSize);
    const reachableMaskBuf = new Uint8Array(cols * rows * 4);
    const reachableColorBuf = new Uint8Array(cols * rows * 4);
    const strokeMaskBuf = new Uint8Array(cols * rows * 4);
    const getIdx = (j, i) => (i * cols + j) * 4;
    const combinedTiles = localData?.basePaintedTiles ?? path;
    const base = localData?.pathOnly ? [] : this.token.pathStateManager.basePaintedTiles;
    for (const { j, i } of base) {
      const idx = getIdx(j, i);
      strokeMaskBuf[idx + 0] = 255;
      strokeMaskBuf[idx + 1] = 0;
      strokeMaskBuf[idx + 2] = 0;
      strokeMaskBuf[idx + 3] = 255;
    }
    const pathIndex = new Map();
    path.forEach((p, idx) => pathIndex.set(`${p.j},${p.i}`, idx));
    const idxOf = (jj, ii) => pathIndex.get(`${jj},${ii}`) ?? -1;
    const consec = (a, b) => a >= 0 && b >= 0 && Math.abs(a - b) === 1;
    const tilesForPath = path.map((p) => {
      const entry = costMap.get(`${p.j},${p.i}`);
      const cost = entry?.cost ?? Infinity;
      const valid = entry?.validRange ?? false;
      const iTop = idxOf(p.j, p.i - 1);
      const iRight = idxOf(p.j + 1, p.i);
      const iBottom = idxOf(p.j, p.i + 1);
      const iLeft = idxOf(p.j - 1, p.i);
      let cornerMask = 0;
      if (consec(iTop, iLeft)) cornerMask |= 1;
      if (consec(iTop, iRight)) cornerMask |= 2;
      if (consec(iBottom, iLeft)) cornerMask |= 4;
      if (consec(iBottom, iRight)) cornerMask |= 8;
      return {
        j: p.j,
        i: p.i,
        wx: (p.j + 0.5) * gridSize,
        wy: (p.i + 0.5) * gridSize,
        cost,
        valid,
        cornerMask
      };
    });
    for (const { j, i } of combinedTiles) {
      const inTrail = has(j, i);
      const idx = getIdx(j, i);
      const key = `${j},${i}`;
      const cost = costMap.get(key)?.cost ?? null;
      const validRange = costMap.get(key)?.validRange ?? false;
      const dist = localData?.previewDistMap?.get(key) ?? null;
      const uncapped = localData?.uncapped ?? false;
      const { rgb, alpha } = getFillColorAlpha(
        dist,
        cost,
        ranges,
        maxRange,
        colorConfig,
        validRange,
        uncapped
      );
      const iTop = idxOf(j, i - 1);
      const iRight = idxOf(j + 1, i);
      const iBottom = idxOf(j, i + 1);
      const iLeft = idxOf(j - 1, i);
      let cornerMask = 0;
      if (consec(iTop, iLeft)) cornerMask |= 1;
      if (consec(iTop, iRight)) cornerMask |= 2;
      if (consec(iBottom, iLeft)) cornerMask |= 4;
      if (consec(iBottom, iRight)) cornerMask |= 8;
      if (!inTrail) {
        reachableMaskBuf[idx + 0] = 255;
        reachableMaskBuf[idx + 1] = w > 1 ? 0 : cornerMask;
        reachableMaskBuf[idx + 2] = 0;
        reachableMaskBuf[idx + 3] = 255;
        reachableColorBuf[idx + 0] = rgb >> 16 & 255;
        reachableColorBuf[idx + 1] = rgb >> 8 & 255;
        reachableColorBuf[idx + 2] = rgb & 255;
        reachableColorBuf[idx + 3] = Math.round(alpha * 255);
      }
    }
    const maskTex = PIXI.Texture.fromBuffer(reachableMaskBuf, cols, rows);
    const colorTex = PIXI.Texture.fromBuffer(reachableColorBuf, cols, rows);
    const strokeMaskTex = PIXI.Texture.fromBuffer(
      strokeMaskBuf,
      cols,
      rows
    );
    for (const texture of this._fillTextures) texture.destroy(true);
    this._fillTextures = [maskTex, colorTex, strokeMaskTex];
    this._fillTextures.forEach(
      (t) => {
        t.baseTexture.mipmap = PIXI.MIPMAP_MODES.OFF;
        t.baseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
      }
    );
    const strokeU = this._strokeFilter.uniforms;
    this._strokeFilter.setMask(strokeMaskTex, cols, rows);
    strokeU.uGrid = gridSize;
    strokeU.uPad = 0.05;
    strokeU.uRadius = 0.08;
    strokeU.uStroke = 3;
    const { rgb: strokeRgb, alpha: strokeAlpha } = getGridColorSetting(
      STROKE_COLOR,
      STROKE_OPACITY,
      DEFAULT_STROKE_COLOR,
      DEFAULT_STROKE_OPACITY
    );
    strokeU.uStrokeColor[0] = (strokeRgb >> 16 & 255) / 255;
    strokeU.uStrokeColor[1] = (strokeRgb >> 8 & 255) / 255;
    strokeU.uStrokeColor[2] = (strokeRgb & 255) / 255;
    strokeU.uStrokeColor[3] = strokeAlpha;
    const u = this._tileFilter.uniforms;
    this._tileFilter.setMask(maskTex, cols, rows);
    this._tileFilter.setColorTex(colorTex);
    u.uGrid = gridSize;
    u.uPad = 0.03;
    u.uRadius = 0.08;
    u.uStroke = gridSize * 0.03;
    u.uInset = gridSize * 0.02;
    const pathOffset = (w - 1) * gridSize / 2;
    const tileInstances = tilesForPath.map((t) => ({
      cx: t.wx + pathOffset,
      cy: t.wy + pathOffset,
      valid: t.valid,
      cornerMask: w > 1 ? 0 : t.cornerMask
    }));
    const segments = tilesForPath.map((t) => ({
      x: t.wx + pathOffset,
      y: t.wy + pathOffset,
      valid: t.valid
    }));
    const colorValid = rgbIntToRGBA(
      colorConfig.active.rgb,
      colorConfig.active.alpha
    );
    const colorInvalid = rgbIntToRGBA(
      colorConfig.invalid.rgb,
      colorConfig.invalid.alpha
    );
    if (!this._pathRenderer || this._pathGridSize !== gridSize) {
      this._pathRenderer?.destroy();
      this._pathRenderer = new PathRenderer(layer, gridSize, {
        colorValid,
        colorInvalid,
        tokenSize: w
      });
      this._pathGridSize = gridSize;
      this._pathRenderer.attach(layer);
    }
    this._pathRenderer.update(localData?.pathOnly ? [] : segments, tileInstances);
    this._tileSprite.visible = combinedTiles.length > 0;
    this._strokeSprite.visible = combinedTiles.length > 0;
  }
  _updateLabelTransform = null;
  updateLabelPosition() {
    if (!this._textContainer || !this._labelPosition) return;
    const { x, y } = this.token.mesh?.position ?? this._labelPosition;
    this._textContainer.style.setProperty("--position-x", `${x}px`);
    this._textContainer.style.setProperty("--position-y", `${y + this.token.h / 2 + 16 * canvas.dimensions.uiScale}px`);
    this._textContainer.style.setProperty("--ui-scale", canvas.dimensions.uiScale);
  }
  clearLabel() {
    this._labelPosition = null;
    if (this._updateLabelTransform) {
      canvas.app?.ticker.remove(this._updateLabelTransform);
      this._updateLabelTransform = null;
    }
    this._textContainer?.remove();
    this._textContainer = null;
  }
  removePaint() {
    this._teleportPreview = false;
    this.clearLabel();
    this._fillGraphics?.destroy();
    this._fillGraphics = null;
    this._strokeGraphics?.destroy();
    this._strokeGraphics = null;
    this._pathRenderer?.destroy();
    this._pathRenderer = null;
    this._pathGridSize = null;
    for (const texture of this._fillTextures) texture.destroy(true);
    this._fillTextures = [];
    for (const sprite of this._reticuleSprites) sprite.destroy();
    this._reticuleSprites = [];
    this._movementIcons?.destroy();
    this._movementIcons = null;
    this._tileSprite?.destroy();
    this._tileSprite = null;
    this._strokeSprite?.destroy();
    this._strokeSprite = null;
  }
};
function handleBroadcastPaint(tokenId, colorConfig, tiles, data) {
  const token = canvas.tokens?.get(tokenId);
  if (!token) return;
  token.gridPainter.paint(colorConfig, tiles, data);
}
function buildPaintedCostMap(trail, size) {
  const costMap = new Map();
  for (const {
    j: baseJ,
    i: baseI,
    cost,
    parity,
    mode,
    validRange
  } of trail) {
    for (let dx = 0; dx < size; dx++) {
      for (let dy = 0; dy < size; dy++) {
        const j = baseJ + dx;
        const i = baseI + dy;
        const key = `${j},${i}`;
        costMap.set(key, {
          j,
          i,
          cost,
          parity,
          mode,
          validRange
        });
      }
    }
  }
  return { costMap, tileSet: new Set(costMap.keys()) };
}
function expandPreviewDistTopLeft(src, token) {
  const baseOffsets = getOccupiedTiles(token);
  const anchorOffset = getTopLeftTile(baseOffsets);
  const out = new Map();
  if (canvas.grid?.isSquare) {
    const shape = baseOffsets.map((o) => ({
      j: o.j - anchorOffset.j,
      i: o.i - anchorOffset.i
    }));
    for (const [key, dist] of src) {
      const [j0, i0] = key.split(",").map(Number);
      for (const r of shape) {
        const k = `${j0 + r.j},${i0 + r.i}`;
        const prev = out.get(k);
        if (prev === void 0 || dist < prev) out.set(k, dist);
      }
    }
    return out;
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
    for (const [key, dist] of src) {
      const [j0, i0] = key.split(",").map(Number);
      const c0 = hexGrid.offsetToCube({ j: j0, i: i0 });
      for (const d of shapeCubes) {
        const tile = hexGrid.cubeToOffset({
          q: c0.q + d.dq,
          r: c0.r + d.dr,
          s: c0.s + d.ds
        });
        const k = `${tile.j},${tile.i}`;
        const prev = out.get(k);
        if (prev === void 0 || dist < prev) out.set(k, dist);
      }
    }
    return out;
  }
  return out;
}
function appendPathWithFootprintToLocalData(localData, path, token) {
  const grid = getTokenGrid(token);
  const baseOffsets = getOccupiedTiles(token);
  if (!baseOffsets.length) return;
  if (grid.isSquare) {
    const anchor = getTopLeftTile(baseOffsets);
    const shape = baseOffsets.map((o) => ({
      j: o.j - anchor.j,
      i: o.i - anchor.i
    }));
    for (const { j: j0, i: i0 } of path) {
      for (const r of shape) {
        const j = j0 + r.j, i = i0 + r.i;
        const key = `${j},${i}`;
        if (!localData.basePaintedKeys.has(key)) {
          localData.basePaintedKeys.add(key);
          localData.basePaintedTiles.push({ j, i });
        }
      }
    }
    return;
  }
  if (grid.isHexagonal) {
    const hex = grid;
    const anchor = getTopLeftTile(baseOffsets);
    const aC = hex.offsetToCube(anchor);
    const shapeCubes = baseOffsets.map((o) => {
      const c = hex.offsetToCube(o);
      return { dq: c.q - aC.q, dr: c.r - aC.r, ds: c.s - aC.s };
    });
    for (const { j: j0, i: i0 } of path) {
      const c0 = hex.offsetToCube({ j: j0, i: i0 });
      for (const d of shapeCubes) {
        const tile = hex.cubeToOffset({
          q: c0.q + d.dq,
          r: c0.r + d.dr,
          s: c0.s + d.ds
        });
        const key = `${tile.j},${tile.i}`;
        if (!localData.basePaintedKeys.has(key)) {
          localData.basePaintedKeys.add(key);
          localData.basePaintedTiles.push(tile);
        }
      }
    }
  }
}
export {
  TokenGridPainter,
  handleBroadcastPaint
};
