
import { callResetMovement } from "../api/resetMovement.mjs";
import {
  createAdvancedTokenRulerClass,
  createAdvancedTokenClass
} from "./advancedToken.mjs";
function setupTokenMovement() {
  CONFIG.Token.objectClass = createAdvancedTokenClass(CONFIG.Token.objectClass);
  CONFIG.Token.rulerClass = createAdvancedTokenRulerClass(CONFIG.Token.rulerClass);
}
function setupSupressCanvasPanWhileDragging() {
  const originalPan = foundry.canvas.Canvas.prototype._onDragCanvasPan;
  foundry.canvas.Canvas.prototype._onDragCanvasPan = function(event) {
    const interactionData = event.interactionData;
    const dragTarget = interactionData?.targets?.[0];
    if (dragTarget?.isAdvancedTokenDrag()) return;
    return originalPan.call(this, event);
  };
}
function setupBuildReachablesOnCreateToken() {
  Hooks.on(
    "createToken",
    (tokenDoc, _createOptions, _userId) => {
      const token = tokenDoc.object;
      if (!token) return;
      token.pathStateManager.initBaseReach();
    }
  );
}
function setupBuildReachablesOnMovementUpdate() {
  const refresh = async (token) => {
    if (!token.isAdvancedTokenDrag()) return;
    token.dragActionHandler.refreshDrag(token.movementDataProvider);
    await token.pathStateManager.initBaseReach({ force: true });
    await token.updatePathAndPaint();
  };
  const refreshMatching = (actor) => {
    for (const token of canvas?.tokens?.placeables ?? []) {
      if (actor && token.actor !== actor) continue;
      refresh(token).catch((error) => {
        console.error("Advanced Token Movement | Movement refresh failed", error);
        ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
      });
    }
  };
  Hooks.on("updateActor", (actor) => refreshMatching(actor));
  for (const event of ["createItem", "updateItem", "deleteItem"])
    Hooks.on(event, (item) => {
      if (item.actor) refreshMatching(item.actor);
    });
  for (const event of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"])
    Hooks.on(event, (effect) => {
      const parent = effect.parent;
      const actor = parent instanceof Actor ? parent : parent instanceof Item ? parent.actor : null;
      if (actor) refreshMatching(actor);
    });
}
function setupMovementHistoryNotifications() {
  const starting = new WeakSet();
  Hooks.on("combatStart", (combat) => {
    if (game.user?.isGM) starting.add(combat);
  });
  Hooks.on("combatTurnChange", (combat, previous) => {
    if (!game.user?.isGM) return;
    if (starting.delete(combat)) {
      combat.combatants.forEach((combatant) => {
        const token = combatant.token?.object;
        if (token?.actor) callResetMovement(token.actor);
      });
    }
    if (!previous.combatantId) return;
    const token = combat.combatants.get(previous.combatantId)?.token?.object;
    if (token?.actor) callResetMovement(token.actor);
  });
}
export {
  setupTokenMovement,
  setupBuildReachablesOnCreateToken,
  setupBuildReachablesOnMovementUpdate,
  setupMovementHistoryNotifications,
  setupSupressCanvasPanWhileDragging
};
