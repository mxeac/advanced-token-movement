
import { MODULE_ID } from "../constants.mjs";
var ENABLE_OTHERS_PREVIEW = "enableTacticalPreviews";
function registerEnableOthersPreviewSetting() {
  game.settings?.register(MODULE_ID, ENABLE_OTHERS_PREVIEW, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.EnableTacticalPreviews.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.EnableTacticalPreviews.Hint",
    scope: "world",
    config: true,
    default: false,
    type: Boolean
  });
}
function canSeeOthersPreview() {
  return game.settings?.get(MODULE_ID, ENABLE_OTHERS_PREVIEW) ?? false;
}
export {
  ENABLE_OTHERS_PREVIEW,
  canSeeOthersPreview,
  registerEnableOthersPreviewSetting
};
