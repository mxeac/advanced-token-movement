
import { wallIndexManager } from "./wallIndexManager.mjs";
function setupCanvasWallBuild() {
  Hooks.on("canvasReady", () => {
    wallIndexManager.rebuildNow();
  });
  Hooks.on("createWall", (wallDocument) => {
    const wall = wallDocument.object;
    if (wall?.edge) wallIndexManager.updateWall(wall.edge);
  });
  Hooks.on("updateWall", (wallDocument) => {
    const wall = wallDocument.object;
    if (wall?.edge) wallIndexManager.updateWall(wall.edge);
  });
  Hooks.on("deleteWall", (wallDocument) => {
    wallIndexManager.removeWall(wallDocument);
  });
}
export {
  setupCanvasWallBuild
};
