
import { MODULE_ID } from "../constants.mjs";
import { localize } from "../utils/i18n.mjs";
function callGetMovementModes(actor) {
  const unvalidated = [];
  Hooks.call(`${MODULE_ID}.getMovementModes`, actor, unvalidated);
  return validateMovementModes(unvalidated);
}
var _warnedInvalidModes = false;
function validateMovementModes(input) {
  const out = [];
  for (const entry of input) {
    if (typeof entry === "string" && entry.trim()) {
      out.push(entry.trim());
    } else if (!_warnedInvalidModes) {
      _warnedInvalidModes = true;
      ui.notifications?.warn(
        localize("Notifications.InvalidMovementMode")
      );
    }
  }
  return out;
}
export {
  callGetMovementModes
};
