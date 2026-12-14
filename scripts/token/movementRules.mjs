
import { localize } from "../utils/i18n.mjs";

function createMovementRules(token) {
  const spaces = new Map();
  const dnd5e = game.system.id === "dnd5e" && token.actor?.system.isCreature;
  const layer = canvas.tokens;
  function offsets(position) {
    const key = `${position.x},${position.y}`;
    if (!spaces.has(key)) {
      spaces.set(key, token.document.getOccupiedGridSpaceOffsets({
        ...token.document._source,
        ...position
      }));
    }
    return spaces.get(key);
  }
  return {
    at(position) {
      if (!dnd5e) return { blocked: false, multiplier: 1 };
      const occupied = offsets(position);
      const blocked = occupied.some((space) => layer.isOccupiedGridSpaceBlocking(space, token));
      const difficult = occupied.some((space) => layer.isOccupiedGridSpaceDifficult(space, token));
      return { blocked, multiplier: difficult ? 2 : 1 };
    }
  };
}
function occupyingCreatures(token, position) {
  if (game.system.id !== "dnd5e" || !token.actor?.system.isCreature) return [];
  const document = token.document ?? token;
  const spaces = new Set(document.getOccupiedGridSpaceOffsets({
    ...document._source,
    ...position
  }).map((space) => `${space.i},${space.j},${space.k}`));
  return document.parent.tokens.contents.filter((other) => {
    if (other.id === document.id || !other.actor?.system.isCreature || other._source.level !== document._source.level) return false;
    return other.getOccupiedGridSpaceOffsets(other._source).some((space) => spaces.has(`${space.i},${space.j},${space.k}`));
  });
}
async function applyOverlapProne(token) {
  const actor = token.actor;
  if (game.system.id !== "dnd5e" || !actor?.system.isCreature) return;
  const size = CONFIG.DND5E.actorSizes[actor.system.traits.size]?.numerical;
  if (size === void 0) throw new Error(localize("Errors.UnknownCreatureSize"));
  if (size === 0) return;
  const occupied = occupyingCreatures(token, token._source);
  if (occupied.some((other) => {
    const otherSize = CONFIG.DND5E.actorSizes[other.actor.system.traits.size]?.numerical;
    if (otherSize === void 0)
      throw new Error(localize("Errors.UnknownOccupyingCreatureSize"));
    return size <= otherSize;
  })) await actor.toggleStatusEffect("prone", { active: true });
}
function setupOverlapProne() {
  Hooks.on("combatTurnChange", (combat, previous, current) => {
    if (!game.user.isActiveGM || !combat.started || !previous.combatantId || previous.combatantId === current.combatantId && previous.round === current.round) return;
    const token = combat.combatants.get(previous.combatantId)?.token;
    if (token) applyOverlapProne(token).catch((error) => {
      console.error("Advanced Token Movement | Overlap condition failed", error);
      ui.notifications.error(`Advanced Token Movement: ${error.message}`);
    });
  });
}
export {
  applyOverlapProne,
  createMovementRules,
  occupyingCreatures,
  setupOverlapProne
};
