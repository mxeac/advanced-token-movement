
import { isATAvailable } from "../token/advancedToken.mjs";
import { regionIndexManager } from "./regionIndexManager.mjs";
function setupRegionIndexBuild() {
  const rebuild = () => {
    if (canvas?.ready && isATAvailable()) regionIndexManager.rebuild();
  };
  Hooks.on("canvasReady", () => {
    if (!isATAvailable()) return;
    regionIndexManager.rebuild();
  });
  for (const event of ["createRegion", "updateRegion", "deleteRegion"])
    Hooks.on(event, (region) => {
      if (region.parent === canvas?.scene) rebuild();
    });
  for (const event of ["createRegionBehavior", "updateRegionBehavior", "deleteRegionBehavior"])
    Hooks.on(event, (behavior) => {
      if (behavior.parent?.parent === canvas?.scene) rebuild();
    });
  const refresh = () => {
    for (const token of canvas?.tokens?.placeables ?? []) {
      if (!token.isAdvancedTokenDrag?.()) continue;
      token.movementPath.refreshCosts();
      token.pathStateManager.invalidateReach();
      token.pathStateManager.initBaseReach({ force: true }).then(() => token.updatePathAndPaint()).catch((error) => {
        console.error("Advanced Token Movement | Region movement refresh failed", error);
        ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
      });
    }
  };
  Hooks.on("regionIndexBuilt", refresh);
  Hooks.on("regionIndexUpdated", refresh);
}
export {
  setupRegionIndexBuild
};
