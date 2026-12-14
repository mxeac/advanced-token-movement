
import { MODULE_ID } from "../constants.mjs";
function callResetMovement(actor) {
  Hooks.callAll(`${MODULE_ID}.resetMovement`, actor);
}
export {
  callResetMovement
};
