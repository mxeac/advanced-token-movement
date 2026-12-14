
import { MODULE_ID } from "../../constants.mjs";
import { isMoveCameraOnHoldEnabled, isZoomInOnHoldEnabled } from "../../settings/moveCameraOnHold.mjs";
import { nearlyEqual } from "../../utils/nearlyEqual.mjs";
import { cameraAPI } from "../../camera.mjs";
import { getTokenGrid } from "../../utils/tokenGrid.mjs";
var TokenZoomHandler = class {
  constructor(token) {
    this.token = token;
  }
  _initialCanvasScale = null;
  _destCanvasData = null;
  _zoomPromise = null;
  async zoomOut(origin) {
    this._initialCanvasScale = null;
    this._destCanvasData = null;
    this._zoomPromise = null;
    const zoomOut = isMoveCameraOnHoldEnabled();
    const zoomIn = isZoomInOnHoldEnabled();
    if (!zoomIn && !zoomOut) return;
    const gridSize = canvas?.grid?.size ?? 100;
    const grid = getTokenGrid(this.token);
    const padding = gridSize * (game.settings?.get(MODULE_ID, "cameraPanPadding") ?? 1);
    this._initialCanvasScale = canvas.stage.scale.x;
    this._destCanvasData = null;
    this._zoomPromise = cameraAPI.panKeepEventViewportPosition(
      origin,
      this.token.pathStateManager.basePaintedTiles.map((r) => [
        grid.getTopLeftPoint(r).x - padding,
        grid.getTopLeftPoint(r).y - padding,
        grid.sizeX + padding * 2,
        grid.sizeY + padding * 2
      ]),
      { zoomIn, zoomOut }
    );
    this._destCanvasData = await this._zoomPromise;
  }
  async zoomBackIn() {
    if (this._zoomPromise) await this._zoomPromise;
    if (!this._destCanvasData || !this._initialCanvasScale) return;
    const {
      pivot: { x, y },
      scale
    } = this._destCanvasData;
    if (!nearlyEqual(x, canvas.stage.pivot.x) || !nearlyEqual(y, canvas.stage.pivot.y) || !nearlyEqual(scale, canvas.stage.scale.x))
      return;
    await cameraAPI.panToTargetScaleViaTicker(
      this.token.center,
      this._initialCanvasScale
    );
  }
};
export {
  TokenZoomHandler
};
