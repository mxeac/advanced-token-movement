
import { compatibilityCheck } from "./compatibility.mjs";
import { LocalSweepPolygon } from "./localSweepPolygon.mjs";
import { navGrid } from "./navGrid/navGrid.mjs";
import { setupNavGridBuild } from "./navGrid/setup.mjs";
import { patchTokenLayer } from "./patches/tokenLayer.mjs";
import { regionIndexManager } from "./regionIndex/regionIndexManager.mjs";
import { setupRegionIndexBuild } from "./regionIndex/setup.mjs";
import { registerSettings } from "./settings/_registerSettings.mjs";
import {
  setupWarmGridTravelCacheOnLogin,
  warmGridTravelCache
} from "./settings/gridSound.mjs";
import { setupSettingsSections } from "./settings/settingsSections.mjs";
import { setupSocket, socketlibSocket } from "./socket/_socket.mjs";
import { MinHeap } from "./structures/minHeap.mjs";
import {
  setupTokenMovement,
  setupBuildReachablesOnCreateToken,
  setupBuildReachablesOnMovementUpdate,
  setupMovementHistoryNotifications,
  setupSupressCanvasPanWhileDragging
} from "./token/setup.mjs";
import { isLegalStep } from "./token/trail/isLegalStep.mjs";
import { getRowsCol } from "./utils/rowsCols.mjs";
import { getOccupiedTiles } from "./utils/tiles.mjs";
import { setupCanvasWallBuild } from "./wallIndex/setup.mjs";
import { wallIndexManager } from "./wallIndex/wallIndexManager.mjs";
import { cameraAPI, registerCameraSettings, setupCamera, panToFitPositions } from "./camera.mjs";
import { MODULE_ID } from "./constants.mjs";
import { setupOverlapProne } from "./token/movementRules.mjs";
import { setupMovementPathCacheInvalidation } from "./token/trail/BacktrableMovementTrail.mjs";
import { localize } from "./utils/i18n.mjs";
Hooks.once("init", () => {
  if (game.release.generation < 14)
    throw new Error(localize("Errors.Foundry14Required"));
  patchTokenLayer();
  registerSettings();
  registerCameraSettings();
  setupSettingsSections();
  setupCamera();
  setupTokenMovement();
  setupBuildReachablesOnMovementUpdate();
  setupBuildReachablesOnCreateToken();
  setupMovementHistoryNotifications();
  setupCanvasWallBuild();
  setupRegionIndexBuild();
  setupNavGridBuild();
  setupSupressCanvasPanWhileDragging();
  setupOverlapProne();
  setupMovementPathCacheInvalidation();
});
Hooks.once("ready", () => {
  setupSocket();
  socketlibSocket.register("panToFitPositions", panToFitPositions);
});
Hooks.on("ready", () => {
  globalThis.advancedTokens = {
    camera: cameraAPI,
    LocalSweepPolygon,
    MinHeap,
    isLegalStep,
    getOccupiedTiles,
    wallIndexManager,
    regionIndexManager,
    navGrid,
    getRowsCol
  };
  game.modules.get(MODULE_ID).api = globalThis.advancedTokens;
});
Hooks.on("ready", () => {
  warmGridTravelCache();
  setupWarmGridTravelCacheOnLogin();
  compatibilityCheck();
});
