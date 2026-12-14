
import { navGrid } from "../../navGrid/navGrid.mjs";
import { getEdgeTiles } from "./edgeTiles.mjs";
import { getTokenTopLeftFromAnchorOffset } from "../../utils/tiles.mjs";
import { getTokenGrid, getTokenGridScale } from "../../utils/tokenGrid.mjs";
function isLegalStep(from, to, width, height, token, movementOrigin) {
  if (token) {
    if (getTokenGridScale(token) !== 1) {
      const point = getTokenGrid(token).getCenterPoint(to);
      if (!navGrid.getNavCell(canvas.grid.getOffset(point))) return false;
    }
    const getOrigin = movementOrigin ?? ((offset) => token.document.getMovementOrigin({
      ...token.document._source,
      ...getTokenTopLeftFromAnchorOffset(token, offset)
    }));
    const origin = getOrigin(from);
    const destination = getOrigin(to);
    if (token.checkCollision(destination, { origin, type: "move", mode: "any" })) return false;
    if (getTokenGridScale(token) !== 1) return true;
  }
  const edgeTiles = getEdgeTiles(from, to, Math.ceil(width), Math.ceil(height));
  if (canvas.grid?.isHexagonal) return isLegalStepHex(from, to, edgeTiles);
  const dx = to.j - from.j;
  const dy = to.i - from.i;
  for (const tile of edgeTiles) {
    const navCell = navGrid.getNavCell(tile);
    if (!navCell) return void 0;
    if (!navCell.connections.find((c) => c.i == tile.i + dy && c.j == tile.j + dx)) {
      return false;
    }
  }
  return true;
}
function isLegalStepHex(from, to, edgeTiles) {
  const grid = canvas.grid;
  const cubeFrom = grid.offsetToCube({ j: from.j, i: from.i });
  const cubeTo = grid.offsetToCube({ j: to.j, i: to.i });
  const deltaCube = {
    q: cubeTo.q - cubeFrom.q,
    r: cubeTo.r - cubeFrom.r,
    s: cubeTo.s - cubeFrom.s
  };
  for (const tile of edgeTiles) {
    const navCell = navGrid.getNavCell(tile);
    if (!navCell) return void 0;
    const cubeTile = grid.offsetToCube({ j: tile.j, i: tile.i });
    const neighborCube = {
      q: cubeTile.q + deltaCube.q,
      r: cubeTile.r + deltaCube.r,
      s: cubeTile.s + deltaCube.s
    };
    const neighborOffset = grid.cubeToOffset(neighborCube);
    const found = navCell.connections.some(
      (c) => c.j === neighborOffset.j && c.i === neighborOffset.i
    );
    if (!found) return false;
  }
  return true;
}
export {
  isLegalStep,
  isLegalStepHex
};
