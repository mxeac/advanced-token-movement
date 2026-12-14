
import { MODULE_ID } from "../constants.mjs";
var SCALE_JUMP_FACTOR = "jumpScaling";
function registerScaleJumpFactorSetting() {
  game.settings?.register(MODULE_ID, SCALE_JUMP_FACTOR, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.JumpScaling.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.JumpScaling.Hint",
    scope: "world",
    config: true,
    default: 1.25,
    type: Number,
    range: {
      min: 1,
      max: 2,
      step: 0.05
    }
  });
}
function getScaleJumpFactor() {
  return game.settings?.get(MODULE_ID, SCALE_JUMP_FACTOR) ?? 1.25;
}
export {
  SCALE_JUMP_FACTOR,
  getScaleJumpFactor,
  registerScaleJumpFactorSetting
};
