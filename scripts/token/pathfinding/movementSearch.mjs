
import { createTokenTopLeftResolver } from "../../utils/tiles.mjs";
import { createMovementRules } from "../movementRules.mjs";
import { isLegalStep } from "../trail/isLegalStep.mjs";
import { createNativeMovementCosts } from "./nativeMovement.mjs";
var movementWorldRevision = 0;
var movementSearchRevision = 0;
function getMovementWorldRevision() {
  return movementWorldRevision;
}
function getMovementSearchRevision() {
  return movementSearchRevision;
}
function invalidateMovementSearch(event) {
  movementWorldRevision++;
  // GM terrain previews and collision checks do not depend on token sight.
  if (event !== "sightRefresh" || !game.user.isGM) movementSearchRevision++;
}
function createMovementSearch(token, mode) {
  const resolvePosition = createTokenTopLeftResolver(token);
  const rules = createMovementRules(token);
  const nativeCost = createNativeMovementCosts(token);
  const cells = new Map();
  const edges = new Map();
  const keyOf = (offset) => `${offset.j},${offset.i}`;
  const cellAt = (offset) => {
    const key = keyOf(offset);
    let cell = cells.get(key);
    if (!cell) {
      cell = { position: resolvePosition(offset) };
      cells.set(key, cell);
    }
    return cell;
  };
  const originAt = (offset) => {
    const cell = cellAt(offset);
    return cell.origin ??= token.document.getMovementOrigin({
      ...token.document._source,
      ...cell.position
    });
  };
  return {
    occupancyAt(offset) {
      const cell = cellAt(offset);
      return cell.occupancy ??= rules.at(cell.position);
    },
    stepCost(from, to, parity) {
      return nativeCost(from, to, mode, parity);
    },
    canStep(from, to) {
      const key = `${keyOf(from)}>${keyOf(to)}`;
      let legal = edges.get(key);
      if (legal === void 0) {
        legal = !!isLegalStep(
          from,
          to,
          token.document.width ?? 1,
          token.document.height ?? 1,
          token,
          originAt
        );
        edges.set(key, legal);
      }
      return legal;
    }
  };
}
export {
  createMovementSearch,
  getMovementSearchRevision,
  getMovementWorldRevision,
  invalidateMovementSearch
};
