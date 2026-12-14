
import { registerAllowPathBeyondRangeSetting } from "./allowOutOfGrid.mjs";
import { registerAutoPathSetting } from "./autoPath.mjs";
import { registerBonusMovementSetting } from "./bonusMovement.mjs";
import { registerCameraPanPaddingSetting } from "./cameraPadding.mjs";
import { registerMovementBehaviourSetting } from "./enableGrid.mjs";
import { registerEnableOthersPreviewSetting } from "./enableOthersPreview.mjs";
import { registerGridColorSettings } from "./gridColor.mjs";
import { registerGridMovementSoundSetting } from "./gridSound.mjs";
import { registerScaleJumpFactorSetting } from "./jumpPercent.mjs";
import { registerMoveCameraOnHoldSetting } from "./moveCameraOnHold.mjs";
import { registerTokenMoveSpeedSetting } from "./tokenSpeed.mjs";
import { registerUncapExplorationSetting } from "./uncapExploration.mjs";
function registerSettings() {
  registerMovementBehaviourSetting();
  registerUncapExplorationSetting();
  registerGridMovementSoundSetting();
  registerGridColorSettings();
  registerBonusMovementSetting();
  registerScaleJumpFactorSetting();
  registerTokenMoveSpeedSetting();
  registerAllowPathBeyondRangeSetting();
  registerAutoPathSetting();
  registerMoveCameraOnHoldSetting();
  registerCameraPanPaddingSetting();
  registerEnableOthersPreviewSetting();
}
export {
  registerSettings
};
