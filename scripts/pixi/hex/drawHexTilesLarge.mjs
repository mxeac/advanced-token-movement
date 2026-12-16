
import { getFillColorAlpha } from "../../utils/color.mjs";
import { getOccupiedTiles, getTopLeftTile } from "../../utils/tiles.mjs";
import { getHexNeighborOffsets } from "../../utils/directions.mjs";
function drawHexTilesLarge(_gridSize, token, colorConfig, g, _size, path, _pathSet, ranges, maxRange, localData) {
  const shapeCubes = computeShapeCubes(token);
  const { costMap, tileSet } = buildHexCostMap(path, shapeCubes);
  return drawHexFootprint(colorConfig, g, path, ranges, maxRange, localData, costMap, tileSet);
}
function drawHexHistoryTiles(token, colorConfig, g, path) {
  const costMap = new Map();
  for (const point of path) {
    for (const { i, j } of token.document.getOccupiedGridSpaceOffsets(point.waypoint)) {
      costMap.set(`${j},${i}`, { i, j, cost: 0, validRange: true });
    }
  }
  const tiles = [...costMap.values()];
  return drawHexFootprint(colorConfig, g, tiles, [], 0, null, costMap, new Set(costMap.keys()));
}
function drawHexFootprint(colorConfig, g, path, ranges, maxRange, localData, costMap, tileSet) {
  g.clear();
  const grid = canvas.grid;
  const padding = 0.1;
  const flatTop = !!grid?.columns;
  const size = flatTop ? grid.sizeX : grid.sizeY;
  const fullRadius = size / 2;
  const paddedRadius = (1 - padding) * size / 2;
  const hasTile = (x, y) => tileSet.has(`${x},${y}`);
  const getAngle = (a) => Math.PI / 180 * (60 * a + (flatTop ? 0 : -30));
  function corner(k, cx, cy, radius) {
    const \u03B8 = getAngle(k);
    return { x: cx + radius * Math.cos(\u03B8), y: cy + radius * Math.sin(\u03B8) };
  }
  const getAdjacents = (cx, cy, a, radius) => {
    const c = corner(a, cx, cy, radius);
    const cPrev = corner((a + 5) % 6, cx, cy, radius);
    const cNext = corner((a + 1) % 6, cx, cy, radius);
    const cNext2 = corner((a + 2) % 6, cx, cy, radius);
    const cNextOuter = corner((a + 1) % 6, cx, cy, fullRadius);
    const cNext2Outer = corner((a + 2) % 6, cx, cy, fullRadius);
    const cNextEdge = extendAlong(c, cNext, cNextOuter, cNext2Outer);
    const cOuter = corner(a, cx, cy, fullRadius);
    const cPrevOuter = corner((a + 5) % 6, cx, cy, fullRadius);
    const cCenterOuterL = extendAlong(c, cNext, cOuter, cPrevOuter);
    const cCenterOuterR = extendAlong(cPrev, c, cOuter, cNextOuter);
    const cNextOuterL = extendAlong(cNext2, cNext, cOuter, cNextOuter);
    return [
      c,
      cPrev,
      cNext,
      cNextEdge,
      cCenterOuterL,
      cCenterOuterR,
      cOuter,
      cNextOuter,
      cNextOuterL
    ];
  };
  const combinedTiles = localData ? localData.basePaintedTiles : path;
  for (const { j, i } of combinedTiles) {
    const inTrail = hasTile(j, i);
    const key = `${j},${i}`;
    const dist = localData?.previewDistMap?.get(key) ?? null;
    const cost = costMap.get(key)?.cost ?? null;
    const validRange = costMap.get(key)?.validRange ?? false;
    const uncapped = localData?.uncapped ?? false;
    const fill = getFillColorAlpha(
      dist,
      cost,
      ranges,
      maxRange,
      colorConfig,
      validRange,
      uncapped
    );
    g.beginFill(fill.rgb, fill.alpha);
    g.lineStyle(0);
    const dirs = getHexNeighborOffsets(j, i);
    const { x: cx, y: cy } = canvas.grid.getCenterPoint({ i, j });
    for (let a = 0; a < 6; a++) {
      const { j: dj0, i: di0 } = dirs[a];
      const { j: dj1, i: di1 } = dirs[(a + 1) % 6];
      const { j: dj2, i: di2 } = dirs[(a + 2) % 6];
      const hasPrev = hasTile(j + dj0, i + di0);
      const hasNext = hasTile(j + dj1, i + di1);
      const hasSecond = hasTile(j + dj2, i + di2);
      const [
        c,
        ,
        next,
        nextEdge,
        cCenterOuterL,
        cCenterOuterR,
        cOuter,
        cNextOuter,
        cNextOuterL
      ] = getAdjacents(cx, cy, a, paddedRadius);
      if (a === 0) {
        if (!inTrail || !hasPrev && !hasNext) g.moveTo(c.x, c.y);
        else if (hasPrev && hasNext) g.moveTo(cOuter.x, cOuter.y);
        else if (!hasPrev && hasNext)
          g.moveTo(cCenterOuterR.x, cCenterOuterR.y);
        else if (hasPrev && !hasNext)
          g.moveTo(cCenterOuterL.x, cCenterOuterL.y);
      }
      if (hasPrev && hasNext) {
        if (inTrail && hasSecond) g.lineTo(cNextOuter.x, cNextOuter.y);
        else if (inTrail && !hasSecond)
          g.lineTo(cNextOuterL.x, cNextOuterL.y);
        else g.lineTo(next.x, next.y);
      } else if (!hasPrev && !hasNext) {
        if (inTrail && hasSecond) g.lineTo(nextEdge.x, nextEdge.y);
        else g.lineTo(next.x, next.y);
      } else if (hasPrev && !hasNext) {
        if (inTrail && hasSecond) g.lineTo(nextEdge.x, nextEdge.y);
        else g.lineTo(next.x, next.y);
      } else if (!hasPrev && hasNext) {
        if (inTrail && hasSecond) g.lineTo(cNextOuter.x, cNextOuter.y);
        else g.lineTo(next.x, next.y);
      }
    }
    g.closePath();
    g.endFill();
  }
  return g;
}
function computeShapeCubes(token) {
  const hexGrid = canvas.grid;
  const baseOffsets = getOccupiedTiles(token);
  const anchorOffset = getTopLeftTile(baseOffsets);
  const anchorCube = hexGrid.offsetToCube(anchorOffset);
  return baseOffsets.map((o) => {
    const c = hexGrid.offsetToCube(o);
    return {
      dq: c.q - anchorCube.q,
      dr: c.r - anchorCube.r,
      ds: c.s - anchorCube.s
    };
  });
}
function buildHexCostMap(trail, shapeCubes) {
  const hexGrid = canvas.grid;
  const costMap = new Map();
  for (const base of trail) {
    const baseCube = hexGrid.offsetToCube({ j: base.j, i: base.i });
    for (const { dq, dr, ds } of shapeCubes) {
      const cube = {
        q: baseCube.q + dq,
        r: baseCube.r + dr,
        s: baseCube.s + ds
      };
      const ofs = hexGrid.cubeToOffset(cube);
      const key = `${ofs.j},${ofs.i}`;
      costMap.set(key, {
        j: ofs.j,
        i: ofs.i,
        cost: base.cost,
        parity: base.parity,
        mode: base.mode,
        validRange: base.validRange
      });
    }
  }
  return { costMap, tileSet: new Set(costMap.keys()) };
}
function extendAlong(C, Cnext, CnextOuter, Cnext2Outer) {
  const dx1 = Cnext.x - C.x;
  const dy1 = Cnext.y - C.y;
  const dx2 = Cnext2Outer.x - CnextOuter.x;
  const dy2 = Cnext2Outer.y - CnextOuter.y;
  const denom = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(denom) < 1e-6) return null;
  const rx = CnextOuter.x - C.x;
  const ry = CnextOuter.y - C.y;
  const t = (rx * dy2 - ry * dx2) / denom;
  return {
    x: C.x + t * dx1,
    y: C.y + t * dy1
  };
}
export {
  drawHexHistoryTiles,
  drawHexTilesLarge
};
