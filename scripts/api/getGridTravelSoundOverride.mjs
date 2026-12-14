
import { MODULE_ID } from "../constants.mjs";
import { localize } from "../utils/i18n.mjs";
var _warnedInvalidSoundOverride = false;
function callGetGridTravelSoundOverride(actor, mode, index) {
  const unvalidated = [];
  Hooks.call(
    `${MODULE_ID}.getGridTravelSoundOverride`,
    actor,
    mode,
    index,
    unvalidated
  );
  return validateSoundOverride(unvalidated);
}
function validateSoundOverride(input) {
  for (const entry of input) {
    if (typeof entry === "string" && entry.trim()) {
      return entry.trim();
    }
  }
  if (!_warnedInvalidSoundOverride && input.length > 0) {
    _warnedInvalidSoundOverride = true;
    ui.notifications?.warn(
      localize("Notifications.InvalidGridTravelSoundOverride")
    );
  }
  return void 0;
}
export {
  callGetGridTravelSoundOverride
};
