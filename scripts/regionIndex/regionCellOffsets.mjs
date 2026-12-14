
import { getRowsCol } from "../utils/rowsCols.mjs";
function regionCellOffsets(regionDoc) {
  const grid = canvas.grid;
  const [i0, j0, i1, j1] = grid.getOffsetRange(regionDoc.polygonTree.bounds);
  const { ROWS, COLS } = getRowsCol();
  const hits = [];
  for (let j = Math.max(0, j0); j < Math.min(COLS, j1); j++) {
    for (let i = Math.max(0, i0); i < Math.min(ROWS, i1); i++) {
      if (regionDoc.polygonTree.testPoint(grid.getCenterPoint({ i, j })))
        hits.push({ i, j, k: 0 });
    }
  }
  return hits;
}
export {
  regionCellOffsets
};
