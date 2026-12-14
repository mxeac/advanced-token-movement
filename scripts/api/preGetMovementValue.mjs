
import { MODULE_ID } from "../constants.mjs";
import { format, localize } from "../utils/i18n.mjs";
import { getGridColorConfig } from "../settings/gridColor.mjs";
function callPreGetMovementValue(actor, mode) {
  const apiOverride = [];
  Hooks.call(`${MODULE_ID}.preGetMovementValue`, actor, apiOverride, mode);
  const validated = validateOverride(apiOverride);
  if (!validated.length) return null;
  const { available, bonus } = getGridColorConfig();
  return validated.map(({ value, rgb, a, preset }) => {
    if (preset === "available") return { value, rgb: available.rgb, a: available.alpha };
    if (preset === "bonus") return { value, rgb: bonus.rgb, a: bonus.alpha };
    return { value, rgb, a };
  });
}
var _warnedInvalidOverride = false;
function validateOverride(input) {
  const out = [];
  for (const entry of input) {
    const { value, rgb, a, preset } = entry;
    const valNum = typeof value === "number" ? value : typeof value === "string" ? parseFloat(value) : NaN;
    if (!Number.isFinite(valNum)) continue;
    let rgbNum = typeof rgb === "number" ? rgb : typeof rgb === "string" ? parseInt(rgb, 10) : NaN;
    let aNum = typeof a === "number" ? a : typeof a === "string" ? parseFloat(a) : NaN;
    if (preset) {
      const style = resolvePresetStyle(preset);
      rgbNum = style.rgb;
      aNum = style.a;
    }
    if (Number.isFinite(rgbNum) && Number.isFinite(aNum)) {
      out.push({ value: valNum, rgb: rgbNum, a: aNum, preset });
    } else if (!_warnedInvalidOverride) {
      _warnedInvalidOverride = true;
      ui.notifications?.warn(
        localize("Notifications.InvalidMovementRangeOverride")
      );
    }
  }
  return out;
}
var _warnedInvalidPresets = new Set();
function resolvePresetStyle(preset) {
  const { available, bonus } = getGridColorConfig();
  switch (preset) {
    case "available":
      return { rgb: available.rgb, a: available.alpha };
    case "bonus":
      return { rgb: bonus.rgb, a: bonus.alpha };
    default:
      if (preset && !_warnedInvalidPresets.has(preset)) {
        _warnedInvalidPresets.add(preset);
        ui.notifications?.warn(
          format("Notifications.UnknownMovementPreset", { preset })
        );
      }
      return { rgb: available.rgb, a: available.alpha };
  }
}
export {
  callPreGetMovementValue
};
