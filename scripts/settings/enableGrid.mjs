
import { MODULE_ID } from "../constants.mjs";
var SCOPE_OUT_OF_COMBAT = "outOfCombatMovementMode";
var SCOPE_IN_COMBAT = "inCombatMovementMode";
function registerMovementBehaviourSetting() {
  game.settings.register(MODULE_ID, SCOPE_OUT_OF_COMBAT, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.OutOfCombat.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.OutOfCombat.Hint",
    scope: "world",
    config: true,
    default: "Exploration",
    type: String,
    choices: {
      Tactical: "ADVANCED_TOKEN_MOVEMENT.Modes.Tactical",
      Exploration: "ADVANCED_TOKEN_MOVEMENT.Modes.Exploration",
      Disabled: "ADVANCED_TOKEN_MOVEMENT.Modes.Disabled"
    }
  });
  game.settings.register(MODULE_ID, SCOPE_IN_COMBAT, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.InCombat.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.InCombat.Hint",
    scope: "world",
    config: true,
    default: "Tactical",
    type: String,
    choices: {
      Tactical: "ADVANCED_TOKEN_MOVEMENT.Modes.Tactical",
      Exploration: "ADVANCED_TOKEN_MOVEMENT.Modes.Exploration",
      Disabled: "ADVANCED_TOKEN_MOVEMENT.Modes.Disabled"
    }
  });
}
function getMovementBehaviour() {
  const mode = game.combat?.started ? game.settings?.get(MODULE_ID, SCOPE_IN_COMBAT) ?? "Tactical" : game.settings?.get(MODULE_ID, SCOPE_OUT_OF_COMBAT) ?? "Exploration";
  return mode;
}
function isModuleFunctional() {
  const mode = getMovementBehaviour();
  return mode !== "Disabled";
}
export {
  SCOPE_IN_COMBAT,
  SCOPE_OUT_OF_COMBAT,
  getMovementBehaviour,
  isModuleFunctional,
  registerMovementBehaviourSetting
};
