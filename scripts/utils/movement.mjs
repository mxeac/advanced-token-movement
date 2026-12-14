
import { callPreGetMovementValue } from "../api/preGetMovementValue.mjs";
import { getGridColorConfig } from "../settings/gridColor.mjs";
import { isBonusMovementEnabled } from "../settings/bonusMovement.mjs";
import { dndMovementSpeed, isDndMovementActor } from "../token/dndMovement.mjs";
import { localize } from "./i18n.mjs";
var warnedMissingWalkSpeed = false;
function getMovementValue(actor, mode) {
  if (actor === null) return [];
  const override = callPreGetMovementValue(actor, mode);
  if (override) return override;
  const { available, bonus } = getGridColorConfig();
  const rangesForSpeed = (value) => {
    const ranges = [{ value, rgb: available.rgb, a: available.alpha }];
    if (isBonusMovementEnabled() && mode !== "jump" && value > 0)
      ranges.push({ value: value * 2, rgb: bonus.rgb, a: bonus.alpha });
    return ranges;
  };
  if (isDndMovementActor(actor)) {
    return rangesForSpeed(dndMovementSpeed(actor, mode));
  }
  const movementValue = actor.system?.attributes?.movement?.walk;
  if (typeof movementValue !== "number") {
    if (!warnedMissingWalkSpeed) {
      warnedMissingWalkSpeed = true;
      ui.notifications?.warn(localize("Notifications.MissingWalkSpeed"));
    }
    return rangesForSpeed(6);
  }
  return rangesForSpeed(movementValue);
}
function movementRangesEqual(a, b) {
  if (a.length !== b.length) return false;
  return a.every(
    (r, i) => r.value === b[i].value && r.rgb === b[i].rgb && r.a === b[i].a
  );
}
function maxMovementRange(ranges) {
  if (!ranges.length) return 0;
  return Math.max(...ranges.map((r) => r.value));
}
export {
  getMovementValue,
  maxMovementRange,
  movementRangesEqual
};
