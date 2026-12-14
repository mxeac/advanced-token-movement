import { createTokenTopLeftResolver } from "../../utils/tiles.mjs";

function historyDiagonalParity(token) {
  const history = token.document.movementHistory;
  return canvas.grid.isSquare && history.length
    ? token.document.measureMovementPath(history).diagonals % 2 : 0;
}

function createNativeMovementCosts(token) {
  const position = createTokenTopLeftResolver(token);
  const cache = new Map();
  return (from, to, mode, parity) => {
    const key = `${from.i},${from.j}:${to.i},${to.j}:${mode}:${parity}`;
    if (cache.has(key)) return cache.get(key);
    const path = token.createTerrainMovementPath([
      { ...position(from), action: mode },
      { ...position(to), action: mode }
    ], { preview: true });
    const complete = token.document.getCompleteMovementPath(path);
    if (parity && canvas.grid.isSquare) {
      // Preserve alternating-diagonal state without remeasuring earlier terrain.
      const start = complete[0];
      complete.unshift({
        ...start,
        x: start.x - canvas.grid.size,
        y: start.y - canvas.grid.size,
        cost: 0
      });
      start.cost = 0;
    }
    const measurement = token.measureMovementPath(complete, { preview: true });
    const result = {
      cost: measurement.cost / canvas.grid.distance,
      parity: canvas.grid.isSquare ? measurement.diagonals % 2 : 0
    };
    cache.set(key, result);
    return result;
  };
}

export { createNativeMovementCosts, historyDiagonalParity };
