
import { CUBE_NEIGHBORS, SQ_DIRS } from "./directions.mjs";
function getNeighborOffsets(j, i, isHexagonal) {
  let neighbors;
  if (isHexagonal) {
    const hexGrid = canvas.grid;
    const cube = hexGrid.offsetToCube({
      j,
      i
    });
    neighbors = CUBE_NEIGHBORS.map(({ dq, dr, ds }) => {
      const nbCube = {
        q: cube.q + dq,
        r: cube.r + dr,
        s: cube.s + ds
      };
      const tile = hexGrid.cubeToOffset(nbCube);
      return { j: tile.j - j, i: tile.i - i };
    });
  } else {
    neighbors = SQ_DIRS;
  }
  return neighbors;
}
export {
  getNeighborOffsets
};
