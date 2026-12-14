
import { navGrid } from "./navGrid.mjs";
function setupNavGridBuild() {
  Hooks.on("wallIndexBuilt", () => {
    navGrid.rebuildNavGrid();
  });
  Hooks.on("wallIndexUpdated", (cells) => {
    navGrid.updateNavGridForCells(cells);
  });
}
export {
  setupNavGridBuild
};
