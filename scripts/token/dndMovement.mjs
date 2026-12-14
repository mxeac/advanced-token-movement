
import { getTokenGrid } from "../utils/tokenGrid.mjs";
import { format, localize } from "../utils/i18n.mjs";
function isDndMovementActor(actor) {
  return game.system.id === "dnd5e" && !!actor?.system?.attributes?.movement?.speeds;
}
function dndMovementModes(token) {
  return Object.entries(CONFIG.Token.movement.actions).filter(([mode, action]) => !action.teleport && (mode === "crawl" || mode in CONFIG.DND5E.movementTypes) && (typeof action.canSelect === "function" ? action.canSelect(token.document) : action.canSelect)).map(([mode]) => mode);
}
function dndMovementSpeed(actor, mode) {
  const speeds = actor.system.attributes.movement.speeds;
  const key = mode === "crawl" ? "walk" : mode;
  const speed = speeds[key];
  if (typeof speed !== "number" || !Number.isFinite(speed) || speed < 0)
    throw new Error(format("Errors.InvalidMovementSpeed", { mode: key }));
  if (hasWalkFallback(mode) && speed === 0) {
    const walk = speeds.walk;
    if (typeof walk !== "number" || !Number.isFinite(walk) || walk < 0)
      throw new Error(localize("Errors.InvalidWalkMovementSpeed"));
    return walk;
  }
  return speed;
}
function hasWalkFallback(mode) {
  return mode === "swim" || mode === "climb" || !!CONFIG.DND5E.movementTypes?.[mode]?.walkFallback;
}
function jumpTakeoffIndex(trail) {
  let index = trail.length - 1;
  while (index > 0 && trail[index].mode === "jump") index--;
  return index;
}
function hasJumpRunUp(trail, token) {
  const end = jumpTakeoffIndex(trail);
  let start = end;
  while (start > 0 && trail[start].mode === "walk") start--;
  if (start === end) return false;
  const grid = getTokenGrid(token);
  const points = trail.slice(start, end + 1).map((offset) => grid.getCenterPoint(offset));
  return grid.measurePath(points).distance >= 10;
}
export {
  dndMovementModes,
  dndMovementSpeed,
  hasJumpRunUp,
  isDndMovementActor,
  jumpTakeoffIndex
};
