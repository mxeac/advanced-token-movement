
import { callResetMovement } from "../../api/resetMovement.mjs";
var MovementBudgetContext = class {
  constructor(token) {
    this.token = token;
  }
  get priorTurnCost() {
    if (!game.combat?.started || game.combat.combatant?.token !== this.token.document) return 0;
    return this.token.document.movementHistory.reduce((total, waypoint) => total + waypoint.cost, 0)
      / canvas.grid.distance;
  }
  async reset() {
    await this.token.document.clearMovementHistory();
    if (this.token.actor) await callResetMovement(this.token.actor);
  }
};
export {
  MovementBudgetContext
};
