
import { MODULE_ID } from "../constants.mjs";
import { format, localize } from "../utils/i18n.mjs";

var BONUS_MOVEMENT = "bonusMovement";
var bonusMovementOn = false;
var changing = false;

async function refreshMovement(token) {
  token.dragActionHandler.refreshDrag(token.movementDataProvider);
  token.movementPath.refreshCosts();
  token.pathStateManager.invalidateReach();
  await token.pathStateManager.initBaseReach({ force: true });
  await token.updatePathAndPaint();
}

function registerBonusMovementSetting() {
  game.settings.register(MODULE_ID, BONUS_MOVEMENT, {
    scope: "client",
    config: false,
    type: Boolean,
    default: false,
    onChange: (value) => {
      bonusMovementOn = value;
      for (const token of canvas?.tokens?.placeables ?? []) {
        if (!token.isAdvancedTokenDrag?.()) continue;
        refreshMovement(token).catch((error) => {
          console.error("Advanced Token Movement | Bonus movement refresh failed", error);
          ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
        });
      }
    }
  });
  bonusMovementOn = game.settings.get(MODULE_ID, BONUS_MOVEMENT);
  game.keybindings.register(MODULE_ID, "bonusMovementKeybind", {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.BonusMovementKeybinding.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.BonusMovementKeybinding.Hint",
    editable: [{ key: "KeyB" }],
    onDown: () => {
      if (changing) return true;
      changing = true;
      const enabled = !bonusMovementOn;
      game.settings.set(MODULE_ID, BONUS_MOVEMENT, enabled).then(() => {
        ui.notifications?.info(format("Notifications.BonusMovementToggled", {
          state: localize(enabled ? "Common.On" : "Common.Off")
        }));
      }).catch((error) => {
        console.error("Advanced Token Movement | Bonus movement toggle failed", error);
        ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
      }).finally(() => {
        changing = false;
      });
      return true;
    }
  });
}

function isBonusMovementEnabled() {
  return bonusMovementOn;
}

export {
  isBonusMovementEnabled,
  registerBonusMovementSetting
};
