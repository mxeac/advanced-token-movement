
import { MODULE_ID } from "../constants.mjs";
var MOVE_CAMERA_ON_HOLD = "moveCameraOnTokenHold";
var ZOOM_IN_ON_HOLD = "zoomInOnTokenHold";
function registerMoveCameraOnHoldSetting() {
  game.settings?.register(MODULE_ID, MOVE_CAMERA_ON_HOLD, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.MoveCameraOnTokenHold.Name",
    scope: "client",
    config: true,
    default: true,
    type: Boolean
  });
  game.settings?.register(MODULE_ID, ZOOM_IN_ON_HOLD, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.ZoomInOnTokenHold.Name",
    scope: "client",
    config: true,
    default: false,
    type: Boolean
  });
}
function isMoveCameraOnHoldEnabled() {
  return game.settings?.get(MODULE_ID, MOVE_CAMERA_ON_HOLD) === true;
}
function isZoomInOnHoldEnabled() {
  return game.settings?.get(MODULE_ID, ZOOM_IN_ON_HOLD) === true;
}
export {
  MOVE_CAMERA_ON_HOLD,
  ZOOM_IN_ON_HOLD,
  isMoveCameraOnHoldEnabled,
  isZoomInOnHoldEnabled,
  registerMoveCameraOnHoldSetting
};
