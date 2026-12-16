
function getRowsCol(grid = canvas.grid) {
  const [, , ROWS, COLS] = grid.getOffsetRange({
    x: 0,
    y: 0,
    width: canvas.dimensions.width,
    height: canvas.dimensions.height
  });
  return { COLS, ROWS };
}
export {
  getRowsCol
};
