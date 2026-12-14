
import { MODULE_ID } from "../constants.mjs";
var UNCAP_EXPLORATION = "enableUnlimitedExploration";
function registerUncapExplorationSetting() {
  game.settings?.register(MODULE_ID, UNCAP_EXPLORATION, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.EnableUnlimitedExploration.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.EnableUnlimitedExploration.Hint",
    scope: "world",
    config: true,
    default: true,
    type: Boolean
  });
}
function isExplorationUncapped() {
  return game.settings?.get(MODULE_ID, UNCAP_EXPLORATION) ?? true;
}
export {
  isExplorationUncapped,
  registerUncapExplorationSetting
};
