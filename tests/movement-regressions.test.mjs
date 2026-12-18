import assert from "node:assert/strict";
import test from "node:test";

class SquareGrid {
  constructor({ size = 100, distance = 5, diagonals, units } = {}) {
    Object.assign(this, { size, sizeX: size, sizeY: size, distance, diagonals, units, isSquare: true });
  }
  getSnappedPoint({ x, y }) {
    return { x: Math.round(x / this.size) * this.size, y: Math.round(y / this.size) * this.size };
  }
  getOffset({ x, y }) {
    return { i: Math.floor(y / this.size), j: Math.floor(x / this.size) };
  }
  getTopLeftPoint({ i, j }) {
    return { x: j * this.size, y: i * this.size };
  }
  getCenterPoint(offset) {
    const point = this.getTopLeftPoint(offset);
    return { x: point.x + this.size / 2, y: point.y + this.size / 2 };
  }
  getOffsetRange({ x, y, width, height }) {
    return [
      Math.floor(y / this.size), Math.floor(x / this.size),
      Math.ceil((y + height) / this.size), Math.ceil((x + width) / this.size)
    ];
  }
}

globalThis.PIXI = new Proxy({
  Texture: { fromBuffer: (data) => ({ data, baseTexture: {}, destroy() {} }) },
  MIPMAP_MODES: { OFF: 0 },
  SCALE_MODES: { NEAREST: 0 }
}, { get: (target, key) => target[key] ?? class {} });
globalThis.foundry = {
  utils: { debounce: (fn) => fn, Color: { from: () => ({ valid: true, valueOf: () => 0 }) } },
  canvas: { geometry: { ClockwiseSweepPolygon: class {} } },
  grid: { SquareGrid }
};
globalThis.CONST = { GRID_SNAPPING_MODES: { TOP_LEFT_CORNER: 1 } };
globalThis.canvas = { grid: new SquareGrid(), dimensions: { width: 400, height: 400 }, tokens: { get: () => null } };
globalThis.game = { settings: { get: (_module, key) => key === "outOfCombatMovementMode" ? "Exploration" : undefined }, user: { isGM: true } };
globalThis.ui = { notifications: { error() {} } };

const { getOccupiedTiles } = await import("../scripts/utils/tiles.mjs");
const { createAdvancedTokenClass } = await import("../scripts/token/advancedToken.mjs");
const { TokenGridPainter } = await import("../scripts/token/graphics/tokenPathGraphicsHandler.mjs");
const { drawHexTilesSmall } = await import("../scripts/pixi/hex/drawHexTilesSmall.mjs");
const { LocalSweepPolygon } = await import("../scripts/localSweepPolygon.mjs");
const { NavGrid } = await import("../scripts/navGrid/navGrid.mjs");

test("navigation builds and updates connections using the grid's neighbors and centers", () => {
  const previousGrid = canvas.grid;
  const previousPlaceables = canvas.tokens.placeables;
  const previousCollision = LocalSweepPolygon.testCollision;
  let blocked = true;
  canvas.grid = new SquareGrid();
  canvas.grid.getAdjacentOffsets = ({ i, j }) => [
    { i: i - 1, j }, { i, j: j + 1 }, { i: i + 1, j }, { i, j: j - 1 }
  ];
  canvas.tokens.placeables = [];
  LocalSweepPolygon.testCollision = (from, to) => blocked &&
    from.y === 150 && to.y === 150 && Math.min(from.x, to.x) < 200 && Math.max(from.x, to.x) > 200;
  try {
    const nav = new NavGrid();
    nav.rebuildNavGrid();
    const connects = (a, b) => nav.getNavCell(a).connections.some(({ i, j }) => i === b.i && j === b.j);
    const left = { i: 1, j: 1 }, right = { i: 1, j: 2 };
    assert.equal(connects(left, right), false);
    assert.equal(connects(right, left), false);
    blocked = false;
    nav.updateNavGridForCells([{ row: 1, col: 1 }]);
    assert.equal(connects(left, right), true);
    assert.equal(connects(right, left), true);
    blocked = true;
    nav.updateNavGridForCells([{ row: 1, col: 1 }]);
    assert.equal(connects(left, right), false);
    assert.equal(connects(right, left), false);
  } finally {
    canvas.grid = previousGrid;
    canvas.tokens.placeables = previousPlaceables;
    LocalSweepPolygon.testCollision = previousCollision;
  }
});

test("small hex paths retain tile colors and connector rendering", () => {
  const previousGrid = canvas.grid;
  canvas.grid = {
    columns: false,
    getShape: () => [{ x: 0, y: -10 }, { x: 9, y: -5 }, { x: 9, y: 5 }, { x: 0, y: 10 }, { x: -9, y: 5 }, { x: -9, y: -5 }],
    getCenterPoint: ({ i, j }) => ({ x: j * 20, y: i * 20 }),
    offsetToCube: ({ i, j }) => ({ q: j, r: i, s: -j - i })
  };
  const colors = { active: { rgb: 1, alpha: 0.5 }, invalid: { rgb: 2, alpha: 0.75 } };
  const path = [{ i: 0, j: 0, cost: 0, validRange: true }, { i: 0, j: 1, cost: 5, validRange: false }];
  const fills = [];
  const graphics = {
    clear() { fills.length = 0; return this; },
    beginFill(rgb, alpha) { fills.push({ rgb, alpha }); return this; },
    drawPolygon() { return this; },
    endFill() { return this; },
    lineStyle() { return this; }
  };
  try {
    drawHexTilesSmall(100, {}, colors, graphics, 1, path, new Set(), [], 0);
    assert.deepEqual(fills, [colors.active, colors.invalid, colors.active]);
    const localData = { basePaintedTiles: path, previewDistMap: new Map(), pathOnly: true };
    drawHexTilesSmall(100, {}, colors, graphics, 1, path, new Set(), [], 0, localData);
    assert.deepEqual(fills, [colors.active, colors.invalid]);
  } finally {
    canvas.grid = previousGrid;
  }
});

test("fractional square footprints include partial cells without changing tiny tokens", () => {
  for (const [width, height, expected] of [
    [0.5, 0.5, 1], [1, 1, 1], [1.5, 1.5, 4], [1, 1.5, 2], [2, 2, 4]
  ]) {
    const token = {
      x: 113, y: 121, w: width * 100, h: height * 100,
      bounds: { width: width * 100, height: height * 100 },
      document: { width, height }
    };
    assert.equal(getOccupiedTiles(token).length, expected, `${width} x ${height}`);
  }
});

test("rectangular fractional paths use both token dimensions", () => {
  for (const [width, height] of [[1, 1.5], [1.5, 1]]) {
    let mask;
    let instances;
    const tileFilter = {
      uniforms: {},
      setMask(texture) { mask = texture.data; },
      setColorTex() {}
    };
    const painter = {
      token: {
        document: { width, height },
        movementBudgetHandler: { priorTurnCost: 0 },
        pathStateManager: { basePaintedTiles: [] }
      },
      _initTileSprite() {},
      _initStrokeSprite() {},
      _tileSprite: { position: { set() {} } },
      _strokeSprite: {},
      _tileFilter: tileFilter,
      _strokeFilter: { uniforms: { uStrokeColor: [] }, setMask() {} },
      _fillTextures: [],
      _pathGridSize: 100,
      _pathRenderer: {
        style: { tokenSize: width, tokenHeight: height },
        update(_segments, tiles) { instances = tiles; }
      }
    };
    const color = { rgb: 0, alpha: 1 };
    const localData = {
      basePaintedTiles: [{ j: 1, i: 1 }, { j: 2, i: 1 }, { j: 1, i: 2 }],
      previewDistMap: new Map()
    };
    TokenGridPainter.prototype._paintFillShader.call(
      painter, {}, { active: color, invalid: color, unreachable: color },
      100, [{ j: 1, i: 1, cost: 0, validRange: true }], [], localData
    );
    const at = (j, i) => mask[(i * 4 + j) * 4];
    assert.equal(at(2, 1), width > 1 ? 0 : 255);
    assert.equal(at(1, 2), height > 1 ? 0 : 255);
    assert.equal(instances[0].cx, 100 + width * 50);
    assert.equal(instances[0].cy, 100 + height * 50);
  }
});

class BaseToken {
  _onDragLeftCancel() { return true; }
  _finalizeDragLeft() { this.layer._draggedToken = null; }
}
const AdvancedToken = createAdvancedTokenClass(BaseToken);

function dragFixture(initBaseReach) {
  const interactionData = { origin: { x: 100, y: 100 } };
  const token = {
    layer: { _draggedToken: null },
    document: { width: 1, height: 1 },
    queuedPositionOffset: { i: 1, j: 1 },
    _shouldUseAdvancedTokenDrag: () => true,
    stopAnimation() {},
    setDragStartData(state) { this._dragStartState = state; },
    isAdvancedTokenDrag() { return !!this._dragStartState; },
    dragActionHandler: { startDrag() {}, endDrag() { this.ended = true; } },
    movementPath: { reset() {} },
    pathStateManager: { initBaseReach },
    zoomHandler: { zoomBackIn: async () => {}, zoomOut: async () => {} },
    gridPainter: { paintAndBroadcast() { this.painted = true; } },
    async updatePathAndPaint() { this.pathUpdated = true; }
  };
  token.mouseInteractionManager = {
    interactionData,
    cancel() {
      this.cancelled = true;
      AdvancedToken.prototype._onDragLeftCancel.call(token, { interactionData });
      AdvancedToken.prototype._finalizeDragLeft.call(token, { interactionData });
      this.interactionData = {};
    }
  };
  return { token, interactionData };
}

test("failed drag initialization cancels and cleans up", async (t) => {
  t.mock.method(console, "error", () => {});
  const { token, interactionData } = dragFixture(async () => { throw new Error("test failure"); });
  await AdvancedToken.prototype._initializeDragLeft.call(token, { interactionData });
  assert.equal(token.mouseInteractionManager.cancelled, true);
  assert.equal(token.layer._draggedToken, null);
  assert.equal(token._dragStartState, null);
  assert.equal(token.dragActionHandler.ended, true);
});

test("cancelled initialization does not resume painting", async () => {
  let resolveReach;
  const { token, interactionData } = dragFixture(() => new Promise((resolve) => { resolveReach = resolve; }));
  const initializing = AdvancedToken.prototype._initializeDragLeft.call(token, { interactionData });
  token.mouseInteractionManager.cancel();
  resolveReach();
  await initializing;
  assert.equal(token.layer._draggedToken, null);
  assert.equal(token._dragStartState, null);
  assert.equal(token.pathUpdated, undefined);
  assert.equal(token.gridPainter.painted, undefined);
});

test("a pending path update does not paint after cancellation", async () => {
  let resolveReach;
  const token = {
    _dragStartState: {},
    movementPath: { _path: [{ i: 1, j: 1 }], last: { i: 1, j: 1, cost: 0 } },
    dragActionHandler: { currentAction: "walk" },
    pathStateManager: { updatePathReach: () => new Promise((resolve) => { resolveReach = resolve; }) },
    gridPainter: { paintAndBroadcast() { this.painted = true; } }
  };
  const updating = AdvancedToken.prototype.updatePathAndPaint.call(token);
  token._dragStartState = null;
  resolveReach();
  await updating;
  assert.equal(token.gridPainter.painted, undefined);
});

test("a stale initialization failure does not cancel a newer interaction", async (t) => {
  t.mock.method(console, "error", () => {});
  let rejectReach;
  const { token, interactionData } = dragFixture(() => new Promise((_, reject) => { rejectReach = reject; }));
  const initializing = AdvancedToken.prototype._initializeDragLeft.call(token, { interactionData });
  token.mouseInteractionManager.cancel();
  token.mouseInteractionManager.cancelled = false;
  token.mouseInteractionManager.interactionData = { origin: { x: 200, y: 200 } };
  rejectReach(new Error("test failure"));
  await initializing;
  assert.equal(token.mouseInteractionManager.cancelled, false);
});

test("successful initialization paints the movement preview", async () => {
  const { token, interactionData } = dragFixture(async () => {});
  await AdvancedToken.prototype._initializeDragLeft.call(token, { interactionData });
  assert.equal(token.pathUpdated, true);
  assert.equal(token.gridPainter.painted, true);
});

test("failure before drag state is set still cancels", async (t) => {
  t.mock.method(console, "error", () => {});
  const { token, interactionData } = dragFixture(async () => {});
  token.stopAnimation = () => { throw new Error("test failure"); };
  await AdvancedToken.prototype._initializeDragLeft.call(token, { interactionData });
  assert.equal(token.mouseInteractionManager.cancelled, true);
  assert.equal(token.layer._draggedToken, null);
});
