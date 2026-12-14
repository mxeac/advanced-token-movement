
import { MODULE_ID } from "../constants.mjs";
var ALLOW_PATH_BEYOND_RANGE = "allowMovementBeyondRange";
function registerAllowPathBeyondRangeSetting() {
  game.settings?.register(MODULE_ID, ALLOW_PATH_BEYOND_RANGE, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.AllowMovementBeyondRange.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.AllowMovementBeyondRange.Hint",
    scope: "world",
    config: true,
    default: false,
    type: Boolean
  });
}
function isPathBeyondRangeAllowed() {
  return game.settings?.get(MODULE_ID, ALLOW_PATH_BEYOND_RANGE) ?? false;
}
export {
  ALLOW_PATH_BEYOND_RANGE,
  isPathBeyondRangeAllowed,
  registerAllowPathBeyondRangeSetting
};
