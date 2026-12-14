
import { MODULE_ID } from "../constants.mjs";
var TOKEN_MOVE_SPEED = "tokenSpeed";
function registerTokenMoveSpeedSetting() {
  game.settings?.register(MODULE_ID, TOKEN_MOVE_SPEED, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.TokenSpeed.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.TokenSpeed.Hint",
    scope: "world",
    config: true,
    default: 0.5,
    type: Number,
    range: { min: 0.1, max: 1, step: 0.05 }
  });
}
function getTokenMoveSpeed() {
  return game.settings?.get(MODULE_ID, TOKEN_MOVE_SPEED) ?? 0.5;
}
export {
  TOKEN_MOVE_SPEED,
  getTokenMoveSpeed,
  registerTokenMoveSpeedSetting
};
