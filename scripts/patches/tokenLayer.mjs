
import { wrapMethod } from "../utils/wrap.mjs";
import { MODULE_ID } from "../constants.mjs";
function patchTokenLayer() {
  for (const [key, name, reverse, binding] of [
    ["nextMovementTypeKeybind", "NextMovementTypeKeybinding", false, { key: "Tab" }],
    ["previousMovementTypeKeybind", "PreviousMovementTypeKeybinding", true, { key: "Tab", modifiers: ["Shift"] }]
  ]) {
    game.keybindings.register(MODULE_ID, key, {
      name: `ADVANCED_TOKEN_MOVEMENT.Settings.${name}.Name`,
      hint: `ADVANCED_TOKEN_MOVEMENT.Settings.${name}.Hint`,
      editable: [binding],
      precedence: CONST.KEYBINDING_PRECEDENCE.PRIORITY,
      repeat: true,
      onDown: () => {
        const token = canvas.tokens?._draggedToken;
        if (!canvas.ready || canvas.activeLayer !== canvas.tokens || !token?.isAdvancedTokenDrag()) return false;
        token.dragActionHandler.handleTab(reverse);
        return true;
      }
    });
  }
  wrapMethod(foundry.canvas.layers.TokenLayer.prototype, "_onCycleViewKey", function(wrapped, event) {
    // Core cycling must not leave Tab active after the movement bindings are changed.
    if (this._draggedToken?.isAdvancedTokenDrag()) return true;
    return wrapped(event);
  });
}
export {
  patchTokenLayer
};
