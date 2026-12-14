
import { MinHeap } from "../../structures/minHeap.mjs";
import { diagonalStepCost } from "../../utils/diagonals.mjs";
import { CUBE_NEIGHBORS, SQ_DIRS } from "../../utils/directions.mjs";
import { maxMovementRange } from "../../utils/movement.mjs";
import { createMovementSearch } from "../pathfinding/movementSearch.mjs";
function costPath(start, goal, token, mode, uncap) {
  const stateKey = (t, p) => `${t.j},${t.i},${p}`;
  const heap = new MinHeap((a, b) => {
    if (a.cost !== b.cost) return a.cost - b.cost;
    return a.parity - b.parity;
  });
  const dist = new Map();
  const prev = new Map();
  const startKey = stateKey(start, start.parity);
  dist.set(startKey, start.cost);
  heap.push({
    coord: start,
    cost: start.cost,
    parity: start.parity
  });
  let foundKey = null;
  const isHexagonal = !!canvas?.grid?.isHexagonal;
  const search = token.pathStateManager?.getMovementSearch?.(mode) ?? createMovementSearch(token, mode);
  if ((start.i !== goal.i || start.j !== goal.j) && search.occupancyAt(goal).blocked)
    return [];
  while (!heap.isEmpty()) {
    const {
      coord: cur,
      cost: curCost,
      parity
    } = heap.pop();
    const curKey = stateKey(cur, parity);
    if (curCost !== dist.get(curKey)) continue;
    if (cur.i === goal.i && cur.j === goal.j) {
      foundKey = curKey;
      break;
    }
    let neighbors;
    if (isHexagonal) {
      const hexGrid = canvas.grid;
      const cube = hexGrid.offsetToCube(cur);
      neighbors = CUBE_NEIGHBORS.map(({ dq, dr, ds }) => {
        const nbCube = {
          q: cube.q + dq,
          r: cube.r + dr,
          s: cube.s + ds
        };
        return hexGrid.cubeToOffset(nbCube);
      });
    } else {
      neighbors = SQ_DIRS.map((d) => ({
        j: cur.j + d.j,
        i: cur.i + d.i
      }));
    }
    for (const nb of neighbors) {
      const isDiag = !isHexagonal && nb.j !== cur.j && nb.i !== cur.i;
      if (!Number.isFinite(diagonalStepCost(isDiag, parity ^ (isDiag ? 1 : 0)))) continue;
      const step = search.stepCost(cur, nb, parity);
      const newParity = step.parity;
      const nbKey = stateKey(nb, newParity);
      const nextCost = curCost + step.cost;
      if (nextCost >= (dist.get(nbKey) ?? Infinity)) {
        continue;
      }
      if (!search.canStep(cur, nb) || search.occupancyAt(nb).blocked) continue;
      dist.set(nbKey, nextCost);
      prev.set(nbKey, curKey);
      heap.push({
        coord: nb,
        cost: nextCost,
        parity: newParity
      });
    }
  }
  if (!foundKey) return [];
  const ranges = token.dragActionHandler.getRangesForMode(mode);
  const max = maxMovementRange(ranges) / (canvas?.grid?.distance ?? 1);
  const path = [];
  let k = foundKey;
  while (k) {
    const [xs, ys, ps] = k.split(",");
    path.unshift({
      j: +xs,
      i: +ys,
      cost: dist.get(k),
      parity: +ps,
      mode,
      validRange: uncap ? true : dist.get(k) <= max
    });
    k = prev.get(k);
  }
  return path;
}
export {
  costPath
};
