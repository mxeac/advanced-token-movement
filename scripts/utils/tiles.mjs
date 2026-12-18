
import { getTokenGrid, getTokenGridScale, isTinyHexToken } from "./tokenGrid.mjs";
import { format, localize } from "./i18n.mjs";
function getOccupiedTiles(token, pos) {
  const grid = getTokenGrid(token);
  const sizeX = grid.sizeX;
  const sizeY = grid.sizeY;
  const position = {
    x: pos?.x ?? token.x,
    y: pos?.y ?? token.y
  };
  if (getTokenGridScale(token) !== 1 || isTinyHexToken(token))
    return [grid.getOffset({ x: position.x + token.w / 2, y: position.y + token.h / 2 })];
  const { x: baseX, y: baseY } = grid.getSnappedPoint(position, {
    mode: CONST.GRID_SNAPPING_MODES.TOP_LEFT_CORNER,
    resolution: 1
  });
  let { width, height } = token.bounds;
  width = Math.max(width, sizeX);
  height = Math.max(height, sizeY);
  if (grid.isSquare) {
    width = Math.ceil(width / sizeX) * sizeX;
    height = Math.ceil(height / sizeY) * sizeY;
  }
  const minX = baseX - 1, minY = baseY - 1;
  const maxX = baseX + width + 1, maxY = baseY + height + 1;
  const [startI, startJ, endI, endJ] = grid.getOffsetRange({
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY
  });
  const out = [];
  for (let j = startJ; j < endJ; j++) {
    for (let i = startI; i < endI; i++) {
      const { x, y } = grid.getTopLeftPoint({ j, i });
      if (x >= minX && x + sizeX <= maxX && y >= minY && y + sizeY <= maxY) {
        out.push({ j, i });
      }
    }
  }
  return out;
}
function getTopLeftTile(offsets) {
  const minRow = Math.min(...offsets.map((o) => o.i));
  const topRow = offsets.filter((o) => o.i === minRow);
  const minCol = Math.min(...topRow.map((o) => o.j));
  const offset = topRow.find((o) => o.j === minCol);
  if (!offset) throw new Error(localize("Errors.OffsetNotFound"));
  return offset;
}
function getTopLeftTileFromToken(token, pos) {
  const offsets = getOccupiedTiles(token, pos);
  if (!offsets.length)
    throw new Error(format("Errors.NoTokenOffsets", {
      x: pos?.x ?? token.x,
      y: pos?.y ?? token.y
    }));
  return getTopLeftTile(offsets);
}
function getTopLeftTileRelativeCoords(token) {
  const testPos = {
    x: canvas?.grid?.size ?? 200,
    y: canvas?.grid?.size ?? 200
  };
  const topLeftOffset = getTopLeftTileFromToken(token, testPos);
  const tileTopLeft = canvas?.grid.getTopLeftPoint(topLeftOffset);
  const { x: sDx, y: sDy } = token.document.getSnappedPosition(testPos);
  return {
    x: (tileTopLeft.x ?? 0) - sDx,
    y: (tileTopLeft.y ?? 0) - sDy
  };
}
function getTokenTopLeftFromAnchorOffset(token, newAnchor) {
  return createTokenTopLeftResolver(token)(newAnchor);
}
function createTokenTopLeftResolver(token) {
  const grid = getTokenGrid(token);
  if (isTinyHexToken(token)) {
    return (anchor) => {
      const center = grid.getCenterPoint(anchor);
      return { x: center.x - token.w / 2, y: center.y - token.h / 2 };
    };
  }
  if (getTokenGridScale(token) !== 1)
    return (anchor) => grid.getTopLeftPoint(anchor);
  const rel = getTopLeftTileRelativeCoords(token);
  return (anchor) => {
    const tileTL = grid.getTopLeftPoint(anchor);
    return {
      x: tileTL.x - rel.x,
      y: tileTL.y - rel.y
    };
  };
}
function getTokenCenterFromAnchorOffset(token, newAnchor) {
  if (isTinyHexToken(token)) return getTokenGrid(token).getCenterPoint(newAnchor);
  const topLeft = getTokenTopLeftFromAnchorOffset(token, newAnchor);
  const grid = getTokenGrid(token);
  const centerW = Math.max(grid.sizeX, token.w);
  const centerH = Math.max(grid.sizeY, token.h);
  return {
    x: topLeft.x + centerW / 2,
    y: topLeft.y + centerH / 2
  };
}
export {
  createTokenTopLeftResolver,
  getOccupiedTiles,
  getTokenCenterFromAnchorOffset,
  getTokenTopLeftFromAnchorOffset,
  getTopLeftTile,
  getTopLeftTileFromToken
};
