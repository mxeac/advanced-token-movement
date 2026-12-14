
import { callGetMovementModes } from "../../api/getMovementModes.mjs";
import { getMovementValue } from "../../utils/movement.mjs";
import { dndMovementModes, isDndMovementActor } from "../dndMovement.mjs";
var MovementDataProvider = class {
  get(actor, token) {
    if (!actor) return [];
    const modes = callGetMovementModes(actor) ?? [];
    const use = modes.length ? modes : token && isDndMovementActor(actor) ? dndMovementModes(token) : ["walk"];
    const unique = Array.from(new Set(use));
    return unique.map((mode) => ({ mode, ranges: getMovementValue(actor, mode) })).filter((x) => x.ranges.length);
  }
};
export {
  MovementDataProvider
};
