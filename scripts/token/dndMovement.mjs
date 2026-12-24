
import { getTokenGrid } from "../utils/tokenGrid.mjs";
import { format, localize } from "../utils/i18n.mjs";
function isDndMovementActor(actor) {
  return game.system.id === "dnd5e" && !!actor?.system?.attributes?.movement?.speeds;
}
function dndMovementModes(token) {
  return Object.entries(CONFIG.Token.movement.actions).filter(([mode, action]) => !action.teleport && (mode === "crawl" || mode in CONFIG.DND5E.movementTypes) && (typeof action.canSelect === "function" ? action.canSelect(token.document) : action.canSelect)).map(([mode]) => mode);
}
function dndMovementSpeed(actor, mode) {
  const movement = actor.system.attributes.movement;
  const speeds = movement.speeds;
  const key = mode === "crawl" ? "walk" : mode;
  let speed = speeds[key];
  if (typeof speed !== "number" || !Number.isFinite(speed) || speed < 0)
    throw new Error(format("Errors.InvalidMovementSpeed", { mode: key }));
  if (CONFIG.DND5E.movementTypes[mode]?.walkFallback && speed === 0) {
    speed = speeds.walk;
    if (typeof speed !== "number" || !Number.isFinite(speed) || speed < 0)
      throw new Error(localize("Errors.InvalidWalkMovementSpeed"));
  }
  // dnd5e derives jump distance from Strength in feet, independently of movement units.
  return toSceneUnits(speed, mode === "jump" ? "ft" : movement.units);
}
function toSceneUnits(value, from) {
  const to = canvas.grid.units;
  if (!CONFIG.DND5E.movementUnits[from] || !CONFIG.DND5E.movementUnits[to]) return value;
  return dnd5e.utils.convertLength(value, from, { to, legacy: false }).value;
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
  return grid.measurePath(points).distance >= toSceneUnits(10, "ft");
}
export {
  dndMovementModes,
  dndMovementSpeed,
  hasJumpRunUp,
  isDndMovementActor,
  jumpTakeoffIndex
};
