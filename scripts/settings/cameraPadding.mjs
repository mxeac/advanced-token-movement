
import { MODULE_ID } from "../constants.mjs";
var CAMERA_PAN_PADDING = "cameraPanPadding";
var CAMERA_PAN_PADDING_CHANGED = "cameraPanPaddingChanged";
function registerCameraPanPaddingSetting() {
  game.settings?.register(MODULE_ID, CAMERA_PAN_PADDING, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.CameraPanPadding.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.CameraPanPadding.Hint",
    scope: "client",
    config: true,
    default: 1,
    type: Number,
    range: {
      min: 0,
      max: 5,
      step: 0.1
    }
  });
}
export {
  CAMERA_PAN_PADDING,
  CAMERA_PAN_PADDING_CHANGED,
  registerCameraPanPaddingSetting
};
