
var quadrantGrids = new WeakMap();
function isTinyHexToken(token) {
  return !!canvas.grid?.isHexagonal && token?.document?.width === 0.5 && token.document.height === 0.5;
}
function getTokenGridScale(token) {
  return canvas.grid?.isSquare && token?.document?.width === 0.5 && token.document.height === 0.5 ? 0.5 : 1;
}
function getTokenGrid(token) {
  const grid = canvas.grid;
  if (getTokenGridScale(token) === 1) return grid;
  let quadrants = quadrantGrids.get(grid);
  if (!quadrants || quadrants.size !== grid.size / 2 || quadrants.distance !== grid.distance / 2 || quadrants.diagonals !== grid.diagonals || quadrants.units !== grid.units) {
    quadrants = new foundry.grid.SquareGrid({
      size: grid.size / 2,
      distance: grid.distance / 2,
      diagonals: grid.diagonals,
      units: grid.units
    });
    quadrantGrids.set(grid, quadrants);
  }
  return quadrants;
}
export {
  isTinyHexToken,
  getTokenGrid,
  getTokenGridScale
};
