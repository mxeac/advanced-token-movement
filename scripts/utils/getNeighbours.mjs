
function getNeighborOffsets(j, i) {
  return canvas.grid.getAdjacentOffsets({ j, i }).map((tile) => ({
    j: tile.j - j,
    i: tile.i - i
  }));
}
export {
  getNeighborOffsets
};
