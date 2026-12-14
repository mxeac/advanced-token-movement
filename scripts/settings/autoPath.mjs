
import { MODULE_ID } from "../constants.mjs";
import { format, localize } from "../utils/i18n.mjs";
var AUTO_PATH = "enableAutoPathing";
var autoPathOn = false;
function registerAutoPathSetting() {
  game.keybindings?.register(MODULE_ID, "autoPathKeybind", {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.AutoPathKeybinding.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.AutoPathKeybinding.Hint",
    editable: [{ key: "KeyP" }],
    onDown: () => {
      const enabled = !autoPathOn;
      game.settings.set(MODULE_ID, AUTO_PATH, enabled).then(() => {
        ui.notifications?.info(format("Notifications.AutoPathToggled", {
          state: localize(enabled ? "Common.On" : "Common.Off")
        }));
      }).catch((error) => {
        console.error("Advanced Token Movement | Auto path toggle failed", error);
        ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
      });
    }
  });
  game.settings?.register(MODULE_ID, AUTO_PATH, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.EnableAutoPathing.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.EnableAutoPathing.Hint",
    scope: "client",
    config: false,
    default: false,
    type: Boolean,
    onChange: (value) => {
      autoPathOn = value;
      for (const token of canvas?.tokens?.placeables ?? []) {
        if (token.isAdvancedTokenDrag?.()) token.gridPainter.paintAndBroadcast();
      }
    }
  });
  autoPathOn = game.settings?.get(MODULE_ID, AUTO_PATH) ?? false;
}
function isAutoPathEnabled() {
  return autoPathOn;
}
export {
  AUTO_PATH,
  isAutoPathEnabled,
  registerAutoPathSetting
};
