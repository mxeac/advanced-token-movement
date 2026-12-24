
import { wrapMethod } from "./utils/wrap.mjs";
import { socketlibSocket } from "./socket/_socket.mjs";
import { localize } from "./utils/i18n.mjs";
import { MODULE_ID as ID } from "./constants.mjs";
var animation = null;
var internalPan = false;
var rightDragOrigin = null;
function dampingFactor(speed, deltaMS) {
  return 1 - Math.exp(-speed * Math.min(deltaMS, 100) / 1e3);
}
function cancelCamera() {
  if (!animation) return;
  const { ticker, callback, resolve } = animation;
  animation = null;
  ticker.remove(callback);
  resolve(null);
}
function setting(key) {
  return game.settings.get(ID, key);
}
function requireCanvas() {
  if (!canvas.ready || !canvas.app || !canvas.stage) throw new Error(localize("Errors.CanvasNotReady"));
}
function applyPan(position) {
  internalPan = true;
  try {
    canvas.pan(position);
  } finally {
    internalPan = false;
  }
}
function interpolate(target, speed, anchor) {
  requireCanvas();
  cancelCamera();
  foundry.canvas.animation.CanvasAnimation.terminateAnimation("canvas.animatePan");
  const constrained = canvas._constrainView(target);
  return new Promise((resolve) => {
    const ticker = canvas.app.ticker;
    const callback = () => {
      const { x, y } = canvas.stage.pivot;
      const scale = canvas.stage.scale.x;
      const factor = dampingFactor(speed, ticker.deltaMS || 16.666);
      const nextScale = scale + (constrained.scale - scale) * factor;
      const done = Math.abs(constrained.scale - nextScale) < 1e-4 && (anchor || Math.abs(constrained.x - x) < 0.5 && Math.abs(constrained.y - y) < 0.5);
      const position = anchor ? {
        x: x + (anchor.x - x) * (1 - scale / nextScale),
        y: y + (anchor.y - y) * (1 - scale / nextScale),
        scale: nextScale
      } : { x: x + (constrained.x - x) * factor, y: y + (constrained.y - y) * factor, scale: nextScale };
      if (done) {
        if (anchor) {
          position.x = x + (anchor.x - x) * (1 - scale / constrained.scale);
          position.y = y + (anchor.y - y) * (1 - scale / constrained.scale);
          position.scale = constrained.scale;
        } else Object.assign(position, constrained);
      }
      applyPan(position);
      if (done) {
        ticker.remove(callback);
        animation = null;
        resolve({ pivot: { x: canvas.stage.pivot.x, y: canvas.stage.pivot.y }, scale: canvas.stage.scale.x });
      }
    };
    animation = { ticker, callback, resolve, target: constrained };
    ticker.add(callback);
  });
}
function panToTargetLerpViaTicker(target, options = {}) {
  for (const value of [target.x, target.y, target.scale]) {
    if (!Number.isFinite(value)) throw new Error(localize("Errors.CameraCoordinatesMustBeFinite"));
  }
  return interpolate(target, options.dampingPerSecond ?? setting("cinematicCameraPanSpeed"));
}
function panToTargetScaleViaTicker(anchor, scale) {
  if (!Number.isFinite(anchor.x) || !Number.isFinite(anchor.y) || !Number.isFinite(scale) || scale <= 0) {
    throw new Error(localize("Errors.InvalidCameraZoom"));
  }
  return interpolate({ scale }, setting("cameraZoomSpeed"), anchor);
}
function fitPositions(positions, width, height) {
  if (!Array.isArray(positions) || !positions.length) throw new Error(localize("Errors.CameraFramingNeedsPositions"));
  for (const position of positions) {
    if (!Array.isArray(position) || position.length !== 4 || !position.every(Number.isFinite) || position[2] <= 0 || position[3] <= 0)
      throw new Error(localize("Errors.InvalidFramingRectangle"));
  }
  const left = Math.min(...positions.map((p) => p[0]));
  const top = Math.min(...positions.map((p) => p[1]));
  const right = Math.max(...positions.map((p) => p[0] + p[2]));
  const bottom = Math.max(...positions.map((p) => p[1] + p[3]));
  return { x: (left + right) / 2, y: (top + bottom) / 2, scale: Math.min(width / (right - left), height / (bottom - top)) };
}
function panToFitPositions(positions, options = {}) {
  requireCanvas();
  if (!positions.length) return Promise.resolve(null);
  const [width, height] = canvas.screenDimensions;
  const target = fitPositions(positions, width, height);
  target.scale = options.targetScale ?? target.scale;
  return panToTargetLerpViaTicker(target);
}
async function panToFitPositionsForEveryone(positions, options = {}) {
  if (!game.user.isGM) throw new Error(localize("Errors.OnlyGMMayBroadcastCameraFraming"));
  return socketlibSocket.executeForEveryone("panToFitPositions", positions, options);
}
function panKeepEventViewportPosition(anchor, positions, { zoomIn = true, zoomOut = true } = {}) {
  requireCanvas();
  if (!positions.length) return Promise.resolve(null);
  const [width, height] = canvas.screenDimensions;
  const scale = canvas._constrainView({ scale: fitPositions(positions, width, height).scale }).scale;
  const currentScale = canvas.stage.scale.x;
  if (scale === currentScale) return Promise.resolve(null);
  if ((scale > currentScale && !zoomIn) || (scale < currentScale && !zoomOut)) return Promise.resolve(null);
  return panToTargetScaleViaTicker(anchor, scale);
}
function scope() {
  return setting(game.combat?.started ? "cameraPanScopeInCombat" : "cameraPanScopeOutOfCombat");
}
function panCameraAroundToken(document, changes = {}, options = {}) {
  requireCanvas();
  const token = document.object;
  if (!token?.visible || document.parent?.id !== canvas.scene.id || scope() === "None") return Promise.resolve(null);
  if (scope() === "Controlled" && !token.controlled) return Promise.resolve(null);
  const x = changes.x ?? document.x;
  const y = changes.y ?? document.y;
  const scale = options.targetScale ?? canvas.stage.scale.x;
  const fraction = setting("viewportDetectionFraction");
  const [width, height] = canvas.screenDimensions;
  const center = { x: x + token.w / 2, y: y + token.h / 2 };
  const rectangles = canvas.tokens.placeables.filter((other) => other !== token && other.visible && (scope() === "All" || other.controlled) && Math.abs(other.center.x - center.x) < width * fraction / (2 * scale) && Math.abs(other.center.y - center.y) < height * fraction / (2 * scale)).map((other) => [other.document.x, other.document.y, other.w, other.h]);
  rectangles.push([x, y, token.w, token.h]);
  return panToFitPositions(rectangles, { targetScale: scale });
}
function registerCameraSettings() {
  for (const [key, name, value, min, max, hint] of [
    [
      "manualCameraPanSpeed", "ADVANCED_TOKEN_MOVEMENT.Settings.ManualCameraPanSpeed.Name", 5, 0.1, 20,
      "ADVANCED_TOKEN_MOVEMENT.Settings.ManualCameraPanSpeed.Hint"
    ],
    [
      "cameraZoomSpeed", "ADVANCED_TOKEN_MOVEMENT.Settings.CameraZoomSpeed.Name", 4, 0.1, 10,
      "ADVANCED_TOKEN_MOVEMENT.Settings.CameraZoomSpeed.Hint"
    ],
    [
      "cinematicCameraPanSpeed", "ADVANCED_TOKEN_MOVEMENT.Settings.CinematicCameraPanSpeed.Name", 2, 0.1, 10,
      "ADVANCED_TOKEN_MOVEMENT.Settings.CinematicCameraPanSpeed.Hint"
    ],
    [
      "viewportDetectionFraction", "ADVANCED_TOKEN_MOVEMENT.Settings.ViewportDetectionFraction.Name", 0.6, 0.1, 1,
      "ADVANCED_TOKEN_MOVEMENT.Settings.ViewportDetectionFraction.Hint"
    ]
  ]) {
    game.settings.register(ID, key, {
      name,
      hint,
      scope: "client",
      config: true,
      type: Number,
      default: value,
      range: { min, max, step: key === "viewportDetectionFraction" ? 0.01 : 0.1 }
    });
  }
  for (const [key, name, value, hint] of [
    [
      "enableSmoothCameraMovement", "ADVANCED_TOKEN_MOVEMENT.Settings.EnableSmoothCameraMovement.Name", true,
      "ADVANCED_TOKEN_MOVEMENT.Settings.EnableSmoothCameraMovement.Hint"
    ],
    [
      "ignoreOtherPlayersMovement", "ADVANCED_TOKEN_MOVEMENT.Settings.IgnoreOtherPlayersMovement.Name", false
    ]
  ]) {
    game.settings.register(ID, key, {
      name,
      hint,
      scope: "client",
      config: true,
      type: Boolean,
      default: value
    });
  }
  for (const [key, name, hint] of [
    [
      "cameraPanScopeInCombat", "ADVANCED_TOKEN_MOVEMENT.Settings.CameraPanScopeInCombat.Name",
      "ADVANCED_TOKEN_MOVEMENT.Settings.CameraPanScopeInCombat.Hint"
    ],
    [
      "cameraPanScopeOutOfCombat", "ADVANCED_TOKEN_MOVEMENT.Settings.CameraPanScopeOutOfCombat.Name",
      "ADVANCED_TOKEN_MOVEMENT.Settings.CameraPanScopeOutOfCombat.Hint"
    ]
  ]) {
    game.settings.register(ID, key, {
      name,
      hint,
      scope: "client",
      config: true,
      type: String,
      default: "All",
      choices: {
        All: "ADVANCED_TOKEN_MOVEMENT.Settings.CameraPanScopeChoices.AllTokens",
        Controlled: "ADVANCED_TOKEN_MOVEMENT.Settings.CameraPanScopeChoices.ControlledTokens",
        None: "ADVANCED_TOKEN_MOVEMENT.Settings.CameraPanScopeChoices.None"
      }
    });
  }
}
function setupCamera() {
  const prototype = foundry.canvas.Canvas.prototype;
  wrapMethod(prototype, "pan", function(wrapped, position) {
    if (!internalPan) cancelCamera();
    return wrapped(position);
  });
  wrapMethod(prototype, "_onDragRightStart", function(wrapped, event) {
    const point = this.stage.toGlobal(event.interactionData.origin);
    rightDragOrigin = {
      x: point.x,
      y: point.y,
      viewX: this.stage.pivot.x,
      viewY: this.stage.pivot.y,
      scale: this.stage.scale.x
    };
    return wrapped(event);
  });
  wrapMethod(prototype, "_onDragRightMove", function(wrapped, event) {
    if (!setting("enableSmoothCameraMovement")) return wrapped(event);
    if (!rightDragOrigin) return wrapped(event);
    const origin = rightDragOrigin;
    interpolate({
      x: origin.viewX - (event.global.x - origin.x) / origin.scale * CONFIG.Canvas.dragSpeedModifier,
      y: origin.viewY - (event.global.y - origin.y) / origin.scale * CONFIG.Canvas.dragSpeedModifier,
      scale: this.stage.scale.x
    }, setting("manualCameraPanSpeed"));
    this.tokens._tabIndex = null;
  });
  for (const key of ["_onDragRightDrop", "_onDragRightCancel"]) {
    wrapMethod(prototype, key, function(wrapped, event) {
      rightDragOrigin = null;
      return wrapped(event);
    });
  }
  wrapMethod(prototype, "_onMouseWheel", function(wrapped, event) {
    if (!setting("enableSmoothCameraMovement")) return wrapped(event);
    const scale = (animation?.target.scale ?? this.stage.scale.x) * (event.delta < 0 ? 1.05 : 0.95);
    const anchor = this.canvasCoordinatesFromClient({ x: event.clientX, y: event.clientY });
    panToTargetScaleViaTicker(anchor, scale);
  });
  wrapMethod(prototype, "animatePan", function(wrapped, ...args) {
    if (animation) return Promise.resolve(null);
    return wrapped(...args);
  });
  Hooks.on("canvasTearDown", () => {
    cancelCamera();
    rightDragOrigin = null;
  });
  Hooks.on("canvasReady", () => {
    canvas.stage.on("pointerdown", cancelCamera);
  });
  Hooks.on("updateToken", (document, changes, options, userId) => {
    if (!canvas.ready || !("x" in changes) && !("y" in changes) || options.panCamera === false || setting("ignoreOtherPlayersMovement") && userId !== game.userId || !canvas.tokens.controlled.length) return;
    panCameraAroundToken(document, changes).catch((error) => {
      console.error("Advanced Token Movement | Camera failure", error);
      ui.notifications.error(`Advanced Token Movement: ${error.message}`);
    });
  });
}
var cameraAPI = {
  panToFitPositions,
  panToFitPositionsForEveryone,
  panToTargetLerpViaTicker,
  panToTargetScaleViaTicker,
  panCameraAroundToken,
  panKeepEventViewportPosition,
  cancel: cancelCamera
};
export {
  cameraAPI,
  cancelCamera,
  dampingFactor,
  fitPositions,
  panCameraAroundToken,
  panKeepEventViewportPosition,
  panToFitPositions,
  panToFitPositionsForEveryone,
  panToTargetLerpViaTicker,
  panToTargetScaleViaTicker,
  registerCameraSettings,
  setupCamera
};
