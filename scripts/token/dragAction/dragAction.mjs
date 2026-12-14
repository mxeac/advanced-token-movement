
import { hasJumpRunUp, isDndMovementActor, jumpTakeoffIndex } from "../dndMovement.mjs";
var DragActionHandler = class {
  constructor(token) {
    this.token = token;
  }
  movementData = [];
  _currentAction = null;
  startDrag(provider) {
    this._currentAction = null;
    this.refreshDrag(provider);
  }
  refreshDrag(provider) {
    const data = provider.get(this.token.actor, this.token);
    this.movementData = data.length ? data : [{ mode: "walk", ranges: [] }];
    const selected = this._currentAction ?? this.token.document.movementAction;
    this._currentAction = this.movementData.some((m) => m.mode === selected) ? selected : this.movementData[0].mode;
  }
  endDrag() {
    this.movementData = [];
    this._currentAction = null;
  }
  get currentAction() {
    return this._currentAction ?? this.token.document.movementAction ?? "walk";
  }
  setCurrentAction(mode) {
    this._currentAction = mode;
    this.token.document.update({ movementAction: mode }).catch((error) => {
      console.error("Advanced Token Movement | Movement action update failed", error);
      ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
    });
  }
  handleTab(reverse = false) {
    if (!this.movementData.length) return this.currentAction;
    const modes = this.movementData.map((e) => e.mode);
    let idx = modes.indexOf(this.currentAction);
    if (idx === -1) idx = 0;
    idx = (idx + (reverse ? -1 : 1) + modes.length) % modes.length;
    const nextMode = modes[idx];
    this.setCurrentAction(nextMode);
    this.token.pathStateManager.initBaseReach({ force: true, mode: nextMode }).then(() => this.token.updatePathAndPaint()).catch((error) => {
      console.error("Advanced Token Movement | Movement preview failed", error);
      ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
    });
    return nextMode;
  }
  getRangesForMode(mode) {
    const ranges = this.movementData.find((e) => e.mode === mode)?.ranges ?? [];
    if (mode !== "jump" || !isDndMovementActor(this.token.actor)) return ranges;
    const trail = this.token.movementPath?._path ?? [];
    const takeoff = trail[jumpTakeoffIndex(trail)];
    const spent = (takeoff?.cost ?? 0) * (canvas.grid?.distance ?? 1);
    const multiplier = hasJumpRunUp(trail, this.token) ? 2 : 1;
    return ranges.map((range) => ({ ...range, value: spent + range.value * multiplier }));
  }
  hasSnapshot() {
    return this.movementData.length > 0;
  }
};
export {
  DragActionHandler
};
