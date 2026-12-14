
function getRowsCol(grid = canvas.grid) {
  const isHexagonal = !!grid?.isHexagonal;
  const gridWidth = grid?.sizeX ?? 100;
  const gridHeight = grid?.sizeY ?? 100;
  const sceneWpx = canvas?.dimensions?.width ?? 3e3;
  const sceneHpx = canvas?.dimensions?.height ?? 3e3;
  const { columns: hasColumns } = grid;
  const SQUEEZE = 0.75;
  const xFactor = isHexagonal && hasColumns ? SQUEEZE : 1;
  const yFactor = isHexagonal && !hasColumns ? SQUEEZE : 1;
  const COLS = Math.ceil(sceneWpx / (gridWidth * xFactor));
  const ROWS = Math.ceil(sceneHpx / (gridHeight * yFactor));
  return { COLS, ROWS };
}
export {
  getRowsCol
};
