
var CUBE_NEIGHBORS = [
  { dq: 1, dr: -1, ds: 0 },
  { dq: 1, dr: 0, ds: -1 },
  { dq: 0, dr: 1, ds: -1 },
  { dq: -1, dr: 1, ds: 0 },
  { dq: -1, dr: 0, ds: 1 },
  { dq: 0, dr: -1, ds: 1 }
];
function getHexNeighborOffsets(j, i) {
  const grid = canvas.grid;
  const cube = grid.offsetToCube({ j, i });
  return CUBE_NEIGHBORS.map(({ dq, dr, ds }) => {
    const neighbor = grid.cubeToOffset({
      q: cube.q + dq,
      r: cube.r + dr,
      s: cube.s + ds
    });
    return { j: neighbor.j - j, i: neighbor.i - i };
  });
}
export {
  CUBE_NEIGHBORS,
  getHexNeighborOffsets
};
