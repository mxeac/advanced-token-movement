
function getEdgeTiles(from, to, width, height) {
  if (width === height && width === 1) return [from];
  const dx = to.j - from.j;
  const dy = to.i - from.i;
  const tiles = [];
  const isDiagonal = dx !== 0 && dy !== 0;
  if (dx !== 0) {
    const edgeX = dx > 0 ? from.j + width - 1 : from.j;
    for (let y = from.i; y < from.i + height; y++) {
      tiles.push({ j: edgeX, i: y });
    }
  }
  if (dy !== 0) {
    const edgeY = dy > 0 ? from.i + height - 1 : from.i;
    for (let x = from.j; x < from.j + width; x++) {
      const skipCorner = isDiagonal && (dx > 0 && x === from.j + width - 1 || dx < 0 && x === from.j);
      if (!skipCorner) {
        tiles.push({ j: x, i: edgeY });
      }
    }
  }
  return tiles;
}
export {
  getEdgeTiles
};
