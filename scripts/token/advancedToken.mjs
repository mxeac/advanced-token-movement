
import { isPathBeyondRangeAllowed } from "../settings/allowOutOfGrid.mjs";
import { isAutoPathEnabled } from "../settings/autoPath.mjs";
import {
  getMovementBehaviour,
  isModuleFunctional
} from "../settings/enableGrid.mjs";
import { canSeeOthersPreview } from "../settings/enableOthersPreview.mjs";
import {
  getGridSelectSound,
  getGridTravelSound
} from "../settings/gridSound.mjs";
import { socketlibSocket } from "../socket/_socket.mjs";
import { getTokenGrid, getTokenGridScale, isTinyHexToken } from "../utils/tokenGrid.mjs";
import { getGameInterfaceVolume } from "../utils/volume.mjs";
import { movementRotation } from "../utils/rotation.mjs";
import { isAutoRotateEnabled } from "../utils/settings.mjs";
import {
  getTokenCenterFromAnchorOffset,
  getTokenTopLeftFromAnchorOffset,
  getTopLeftTileFromToken
} from "../utils/tiles.mjs";
import { TokenJumpHandler } from "./animation/jumpTokenTo.mjs";
import { MovementDataProvider } from "./dataProvider/dataProvider.mjs";
import { DragActionHandler } from "./dragAction/dragAction.mjs";
import { explorationBroadcastJumpTo } from "./exploration.mjs";
import { TokenGridPainter } from "./graphics/tokenPathGraphicsHandler.mjs";
import { HoverMovementHistory } from "./graphics/hoverMovementHistory.mjs";
import { MovementBudgetContext } from "./movementBudget/movementBudget.mjs";
import { TokenPathStateManager } from "./pathfinding/tokenPathfinder.mjs";
import {
  tacticsBroadcastStartPreview,
  TokenPreviewAnimator
} from "./preview/tokenPreviewPathHandler.mjs";
import { tacticsBroadcastSetQueuedPositionOffset } from "./tactics.mjs";
import { MovementPathTracker } from "./trail/BacktrableMovementTrail.mjs";
import { TokenZoomHandler } from "./zoom/tokenZoomHandler.mjs";
import { animateTeleportMovement } from "./animation/teleport.mjs";
import { createMovementRules } from "./movementRules.mjs";
import { isLegalStep } from "./trail/isLegalStep.mjs";
import { dndMovementModes, isDndMovementActor } from "./dndMovement.mjs";
import { localize } from "../utils/i18n.mjs";
function createAdvancedTokenRulerClass(BaseRulerClass) {
  return class AdvancedTokenRuler extends BaseRulerClass {
    get visible() {
      return super.visible;
    }
    set visible(value) {
      super.visible = value && !this.token.gridPainter?._teleportPreview;
    }
  };
}
function createAdvancedTokenClass(BaseTokenClass = CONFIG.Token.objectClass) {
  return class AdvancedToken extends BaseTokenClass {
    _dragStartState = null;
    _draggerUserId = null;
    _draggedWarnFlag = null;
    setDragStartData(state) {
      this._dragStartState = state;
      this.hoverMovementHistory.clear();
      this.renderFlags.set({ refreshState: true });
      this._draggerUserId = state ? game.userId : null;
      this._draggedWarnFlag = null;
      broadcastSetDraggerUserId(this.id, state ? game.userId : null);
    }
    movementPath = new MovementPathTracker(this);
    previewAnimator = new TokenPreviewAnimator(this);
    gridPainter = new TokenGridPainter(this);
    hoverMovementHistory = new HoverMovementHistory(this);
    pathStateManager = new TokenPathStateManager(this);
    jumpHandler = new TokenJumpHandler(this);
    zoomHandler = new TokenZoomHandler(this);
    movementBudgetHandler = new MovementBudgetContext(this);
    dragActionHandler = new DragActionHandler(this);
    movementDataProvider = new MovementDataProvider();
    isJumping = false;
    queuedPositionOffset = null;
    _refreshState() {
      super._refreshState();
      this.hoverMovementHistory.refresh(isATAvailable());
      if (this.gridPainter._teleportPreview && this.ruler) this.ruler.visible = false;
    }
    _refreshVisibility() {
      super._refreshVisibility();
      this.hoverMovementHistory.refresh(isATAvailable());
    }
    _refreshRuler() {
      super._refreshRuler();
      const wasTeleportPreview = this.gridPainter._teleportPreview;
      const teleportMovement = isATAvailable() && this.ruler?.isVisible
        ? getTeleportMovement(this) : null;
      if (this.gridPainter.refreshTeleportPreview(
        teleportMovement?.movement,
        teleportMovement?.isOtherUser
      )) this.ruler.visible = false;
      else if (wasTeleportPreview && this.ruler) this.ruler.visible = this.ruler.isVisible;
      this.hoverMovementHistory.refresh(isATAvailable());
    }
    _clear() {
      this.hoverMovementHistory.clear();
      this.gridPainter.removePaint();
      super._clear();
    }
    _destroy(options) {
      this.hoverMovementHistory.clear();
      this.gridPainter.removePaint();
      super._destroy(options);
    }
    animate(to, options = {}) {
      return animateTeleportMovement(
        this,
        to,
        options,
        (target, animationOptions) => super.animate(target, animationOptions)
      );
    }
    setQueuedPositionOffset(offset, notify) {
      this.queuedPositionOffset = offset;
      if (notify)
        tacticsBroadcastSetQueuedPositionOffset(this.id, offset);
    }
    get queuedPositionTopLeft() {
      if (!this.queuedPositionOffset) return null;
      if (isTinyHexToken(this)) return getTokenTopLeftFromAnchorOffset(this, this.queuedPositionOffset);
      return getTokenGrid(this).getTopLeftPoint(this.queuedPositionOffset);
    }
    isAdvancedTokenDrag() {
      return !!this._dragStartState;
    }
    _onDragLeftStart(event) {
      const result = super._onDragLeftStart(event);
      if (result === false) return result;
      if (this.document.locked) return false;
      if (!this._canDrag(game.user, event)) return false;
      if (this._draggerUserId !== null) {
        if (this._draggedWarnFlag === null) {
          this._draggedWarnFlag = this._draggerUserId;
          ui.notifications?.warn(
            localize("Notifications.CannotDragToken")
          );
        }
        return false;
      }
      return true;
    }
    _shouldUseAdvancedTokenDrag(event) {
      return isATAvailable() && canvas.tokens?.controlled.length === 1 && !CONFIG.Token.movement.actions[this.document.movementAction]?.teleport && (!isDndMovementActor(this.actor) || dndMovementModes(this).includes(this.document.movementAction)) && !event.shiftKey;
    }
    async _initializeDragLeft(event) {
      if (!this._shouldUseAdvancedTokenDrag(event)) {
        return super._initializeDragLeft(event);
      }
      const interactionData = event.interactionData;
      interactionData.targets = [this];
      interactionData.contexts = {};
      interactionData.clones = [];
      interactionData.cancelled = false;
      interactionData.dropped = false;
      try {
        this.layer._draggedToken = this;
        this.stopAnimation();
        const { origin } = interactionData;
        const anchorOffset = this.queuedPositionOffset ?? getTopLeftTileFromToken(this);
        const dragStartState = {
          anchorOffset,
          anchorCenter: getTokenGrid(this).getCenterPoint(anchorOffset),
          pointerOrigin: {
            x: origin.x,
            y: origin.y
          }
        };
        this.setDragStartData(dragStartState);
        if (getTokenGridScale(this) !== 1)
          this.setQueuedPositionOffset(anchorOffset, true);
        this.dragActionHandler.startDrag(this.movementDataProvider);
        const behaviour = getMovementBehaviour();
        interactionData.behaviour = behaviour;
        this.movementPath.reset();
        await this.pathStateManager.initBaseReach({
          currentTile: anchorOffset,
          force: true
        });
        if (this._dragStartState !== dragStartState || interactionData.dropped || interactionData.cancelled) return;
        await this.updatePathAndPaint();
        if (this._dragStartState !== dragStartState || interactionData.dropped || interactionData.cancelled) return;
        this.gridPainter.paintAndBroadcast();
        this.zoomHandler.zoomOut(this.center).catch((error) => {
          console.error("Advanced Token Movement | Drag zoom failed", error);
          ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
        });
        if (behaviour === "Tactical") {
          if (!game.user?.isGM && canSeeOthersPreview())
            tacticsBroadcastStartPreview(this.id);
          else this.previewAnimator.startPreview();
        }
      } catch (error) {
        console.error("Advanced Token Movement | Drag initialization failed", error);
        ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
        if (this.mouseInteractionManager.interactionData === interactionData && !interactionData.dropped)
          this.mouseInteractionManager.cancel();
      }
    }
    addToMovementTrail(offset) {
      const mode = this.dragActionHandler.currentAction ?? "walk";
      const last = this.movementPath.update(offset, mode);
      if (!last) return;
      const sound = getGridSelectSound();
      if (sound.trim()) {
        game.audio?.play(sound, {
          volume: getGameInterfaceVolume()
        });
      }
      this.updatePathAndPaint({ last });
      return last;
    }
    async updatePathAndPaint(context) {
      const dragStartState = this._dragStartState;
      let { last } = context ?? {};
      last ??= this.movementPath.last;
      if (!last) return;
      if (this.movementPath._path.length === 1) {
        last.mode = this.dragActionHandler.currentAction;
      }
      if (this.dragActionHandler.currentAction === "jump")
        await this.pathStateManager.initBaseReach();
      if (dragStartState && (this._dragStartState !== dragStartState || dragStartState.ending)) return;
      await this.pathStateManager.updatePathReach({
        currentTile: last,
        usedMovement: last.cost,
        mode: this.dragActionHandler.currentAction
      });
      if (dragStartState && (this._dragStartState !== dragStartState || dragStartState.ending)) return;
      this.gridPainter.paintAndBroadcast();
    }
    recalculatePlannedMovementPath() {
      if (!this.isAdvancedTokenDrag()) super.recalculatePlannedMovementPath();
      else this.updatePathAndPaint();
    }
    _onDragLeftMove(event) {
      if (!this.isAdvancedTokenDrag()) {
        return super._onDragLeftMove(event);
      }
      const dragStartState = this._dragStartState;
      const {
        destination = { x: 0, y: 0 },
        targets = [],
        behaviour
      } = event.interactionData ?? {};
      canvas._onDragCanvasPan(event);
      const origin = dragStartState.pointerOrigin;
      const dx = destination.x - origin.x;
      const dy = destination.y - origin.y;
      for (const advancedToken of targets) {
        const newAnchorPx = {
          ...dragStartState.anchorCenter
        };
        newAnchorPx.x += dx;
        newAnchorPx.y += dy;
        const newAnchor = getTokenGrid(advancedToken).getOffset(newAnchorPx);
        if (!game.user?.isGM) {
          const key = `${newAnchor.j},${newAnchor.i}`;
          const reachable = isAutoPathEnabled() ? this.pathStateManager.baseReachableKeys.has(key) : this.pathStateManager.PathPaintedKeys.has(key) || this.movementPath._path.some((p) => p.j === newAnchor.j && p.i === newAnchor.i);
          if (!reachable && !isPathBeyondRangeAllowed())
            continue;
        }
        const lastAnchor = advancedToken.addToMovementTrail(newAnchor);
        if (lastAnchor) {
          if (behaviour === "Exploration" && isAutoRotateEnabled()) {
            const previous = advancedToken.queuedPositionOffset ?? dragStartState.anchorOffset;
            const rotation = movementRotation(
              getTokenCenterFromAnchorOffset(advancedToken, previous),
              getTokenCenterFromAnchorOffset(advancedToken, lastAnchor)
            );
            if (rotation !== null) dragStartState.explorationRotation = rotation;
          }
          advancedToken.setQueuedPositionOffset(lastAnchor, true);
          if (behaviour === "Exploration")
            explorationBroadcastJumpTo(this.id, lastAnchor);
        }
      }
    }
    get isDragged() {
      return this.isAdvancedTokenDrag() || super.isDragged;
    }
    _onDragLeftDrop(event) {
      if (!this.isAdvancedTokenDrag()) return super._onDragLeftDrop(event);
      const {
        destination = { x: 0, y: 0 },
        targets = [],
        behaviour
      } = event.interactionData ?? {};
      if (!targets.length) return false;
      const invalidPath = targets.some((token) => {
        const rules = createMovementRules(token);
        return token.movementPath._path.some((step, index, path) => index > 0 && (!isLegalStep(path[index - 1], step, token.document.width, token.document.height, token) || rules.at(getTokenTopLeftFromAnchorOffset(token, step)).blocked));
      });
      if (invalidPath) {
        ui.notifications?.warn(localize("Notifications.PathBlocked"));
        event.preventDefault();
        return false;
      }
      if (!game.user?.isGM && !isPathBeyondRangeAllowed() && targets.some((token) => token.movementPath.last?.validRange === false)) {
        ui.notifications?.warn(localize("Notifications.PathExceedsMovementRange"));
        event.preventDefault();
        return false;
      }
      const willDrop = canvas.dimensions?.rect.contains(
        destination.x,
        destination.y
      );
      if (event.interactionData)
        event.interactionData.clearPreviewContainer = false;
      const updates = willDrop ? this._prepareDragLeftDropUpdates(event) : null;
      if (!updates?.length) {
        this._onDragLeftCancel(event);
        return false;
      }
      event.interactionData.dropped = true;
      this._dragStartState.ending = true;
      for (const advancedToken of targets) {
        (async () => {
          let commitStarted = false;
          try {
            const trail = advancedToken.movementPath._path;
            const completed = await broadcastDragEnd(
              advancedToken.id,
              advancedToken._dragStartState.anchorOffset,
              trail,
              behaviour
            );
            this.zoomHandler.zoomBackIn().catch((error) => {
              console.error("Advanced Token Movement | Zoom restoration failed", error);
              ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
            });
            if (completed) {
              commitStarted = true;
              const committed = await this._commitDragLeftDropUpdates(updates, trail, behaviour);
              if (!committed) await broadcastMovementInterrupted(advancedToken);
            } else await broadcastMovementInterrupted(advancedToken);
          } catch (error) {
            try {
              await broadcastMovementInterrupted(advancedToken);
            } catch (restoreError) {
              console.error("Advanced Token Movement | Movement restoration failed", restoreError);
              ui.notifications?.error(`Advanced Token Movement: ${restoreError.message}`);
            }
            throw error;
          } finally {
            if (!commitStarted) this.layer.clearPreviewContainer();
            this.setDragStartData(null);
            this.dragActionHandler.endDrag();
          }
        })().catch((error) => {
          console.error("Advanced Token Movement | Token drop failed", error);
          ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
        });
      }
    }
    async _commitDragLeftDropUpdates(updates, trail, behaviour) {
      try {
        for (const u of updates) {
          const d = this.document.collection?.get(u._id);
          if (d) d.locked = d._source.locked;
        }
        if (behaviour === "Exploration" && trail.length > 1) {
          const waypoints = trail.slice(1).map((step) => ({
            ...getTokenTopLeftFromAnchorOffset(this, step),
            action: step.mode
          }));
          const completed = await this.document.move(waypoints, {
            supressPaint: true,
            animate: false,
            panCamera: false,
            method: "dragging",
            autoRotate: false,
            showRuler: false
          });
          if (!completed) return false;
        }
        const rotation = updates.find((update) => update._id === this.id)?.rotation;
        if (rotation !== void 0) await this.document.update({ rotation });
        return true;
      } finally {
        this.layer.clearPreviewContainer();
      }
    }
    _prepareDragLeftDropUpdates(event) {
      if (!this.isAdvancedTokenDrag())
        return super._prepareDragLeftDropUpdates(event);
      const { targets = [], behaviour } = event.interactionData;
      const updates = [];
      for (const advancedToken of targets) {
        const { document } = advancedToken;
        const dest = advancedToken.queuedPositionTopLeft ?? advancedToken.getSnappedPosition() ?? {
          x: document.x,
          y: document.y
        };
        const tokenWidth = advancedToken.w;
        const tokenHeight = advancedToken.h;
        const bounds = canvas.dimensions?.sceneRect;
        if (!bounds) continue;
        const fitsWithinScene = dest.x >= bounds.x && dest.y >= bounds.y && dest.x + tokenWidth <= bounds.x + bounds.width && dest.y + tokenHeight <= bounds.y + bounds.height;
        if (!fitsWithinScene) continue;
        const rotation = behaviour === "Exploration" && isAutoRotateEnabled()
          ? advancedToken._dragStartState?.explorationRotation : null;
        updates.push({
          _id: advancedToken.id, x: dest.x, y: dest.y,
          ...rotation != null && { rotation }
        });
      }
      return updates;
    }
    _onUpdate(changed, options, userId) {
      super._onUpdate(changed, options, userId);
      if (this.ruler && options?._movement?.[this.id]) this._refreshRuler();
      this._playTeleportSounds(options);
      if (options.supressPaint) {
        this.renderFlags.clear();
      }
    }
    _playTeleportSounds(options) {
      if (options?.animate === false) return;
      const waypoints = options?._movement?.[this.id]?.passed?.waypoints ?? [];
      for (const waypoint of waypoints) {
        if (!CONFIG.Token.movement.actions[waypoint.action]?.teleport) continue;
        const sound = getGridTravelSound(this.actor, waypoint.action);
        if (!sound) continue;
        const playback = game.audio?.play(sound, { volume: getGameInterfaceVolume() });
        playback?.catch?.((error) => {
          console.error("Advanced Token Movement | Teleport sound failed", error);
          ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
        });
      }
    }
    _onDragLeftCancel(event) {
      if (!this.isAdvancedTokenDrag()) return super._onDragLeftCancel(event);
      const { behaviour } = event.interactionData ?? {};
      if (!event.interactionData.dropped) {
        event.interactionData.cancelled = true;
        broadcastTokenDragCancel(
          this.id,
          this._dragStartState?.anchorOffset,
          behaviour
        ).catch((error) => {
          console.error("Advanced Token Movement | Token cancellation failed", error);
          ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
        });
        this.setDragStartData(null);
        this.dragActionHandler.endDrag();
        this.zoomHandler.zoomBackIn().catch((error) => {
          console.error("Advanced Token Movement | Zoom restoration failed", error);
          ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
        });
      }
      return true;
    }
    _finalizeDragLeft(event) {
      if (!this.isAdvancedTokenDrag()) return super._finalizeDragLeft(event);
      this.layer._draggedToken = null;
      if (event.interactionData?.clearPreviewContainer !== false) {
        this.layer.clearPreviewContainer();
      }
    }
  };
}
function isATAvailable() {
  return (!!canvas.grid?.isSquare || !!canvas.grid?.isHexagonal) && isModuleFunctional();
}
function getTeleportMovement(token) {
  for (const [userId, movement] of Object.entries(token._plannedMovement ?? {})) {
    if (movement.hidden && userId !== game.user?.id) continue;
    const waypoints = [
      ...(movement.foundPath ?? []),
      ...(movement.unreachableWaypoints ?? [])
    ];
    if (waypoints.some((waypoint) => CONFIG.Token.movement.actions[waypoint.action]?.teleport))
      return { movement, isOtherUser: userId !== game.user?.id };
  }
  const movement = token.document.movement;
  const active = movement?.showRuler && (!["completed", "stopped"].includes(movement.state)
    || token.animationContexts?.has(token.movementAnimationName));
  if (!active) return null;
  const origin = movement.history.unrecorded.waypoints.at(-1)
    ?? movement.history.recorded.waypoints.at(-1);
  const foundPath = [
    ...origin ? [origin] : [],
    ...movement.passed.waypoints,
    ...movement.pending.waypoints
  ];
  if (foundPath.some((waypoint) => CONFIG.Token.movement.actions[waypoint.action]?.teleport))
    return {
      movement: { foundPath, unreachableWaypoints: [] },
      isOtherUser: movement.user.id !== game.user?.id
    };
  return null;
}
async function broadcastSetDraggerUserId(tokenId, userId) {
  await socketlibSocket?.executeForEveryone(
    "handleSetDraggerUserId",
    tokenId,
    userId
  );
}
function handleSetDraggerUserId(tokenId, userId) {
  const token = canvas.tokens?.get(tokenId);
  if (!token) return;
  token._draggerUserId = userId;
  token._draggedWarnFlag = null;
  token.renderFlags.set({ refreshState: true });
}
async function broadcastDragEnd(tokenId, initialAnchorOffset, trail, behaviour) {
  await socketlibSocket?.executeForOthers(
    "handleDragEnd",
    tokenId,
    initialAnchorOffset,
    trail,
    false,
    behaviour
  );
  return handleDragEnd(tokenId, initialAnchorOffset, trail, true, behaviour);
}
async function handleDragEnd(tokenId, initialAnchorOffset, trail, isCaller, behaviour) {
  const token = canvas.tokens?.get(tokenId);
  if (!token) return false;
  let completed = true;
  if (behaviour === "Tactical") {
    const revision = token.jumpHandler.interruptionRevision;
    await token.previewAnimator.reset(initialAnchorOffset);
    if (revision !== token.jumpHandler.interruptionRevision) {
      token.jumpHandler.restorePosition(token.jumpHandler.interruptedPosition);
      completed = false;
    } else completed = await token.jumpHandler.enqueueJumps(trail.slice(1), isCaller);
  }
  token.gridPainter.removePaint();
  token.queuedPositionOffset = null;
  return completed;
}
async function broadcastMovementInterrupted(token) {
  const { x, y, rotation } = token.document._source;
  await socketlibSocket?.executeForEveryone("handleMovementInterrupted", token.id, { x, y, rotation });
  ui.notifications?.warn(localize("Notifications.MovementInterrupted"));
}
function handleMovementInterrupted(tokenId, source) {
  const token = canvas.tokens?.get(tokenId);
  if (!token) return;
  token.jumpHandler.restorePosition(source);
  token.gridPainter.removePaint();
  token.queuedPositionOffset = null;
}
async function broadcastTokenDragCancel(tokenId, initialAnchorOffset, behaviour) {
  socketlibSocket?.executeForOthers(
    "handleTokenDragCancel",
    tokenId,
    initialAnchorOffset,
    behaviour
  );
  await handleTokenDragCancel(tokenId, initialAnchorOffset, behaviour);
}
async function handleTokenDragCancel(tokenId, initialAnchorOffset, behaviour) {
  const token = canvas.tokens?.get(tokenId);
  if (!token) return;
  if (behaviour === "Tactical")
    await token.previewAnimator.reset(initialAnchorOffset);
  else if (behaviour === "Exploration")
    token.jumpHandler.restorePosition(token.document._source);
  token.gridPainter.removePaint();
  token.queuedPositionOffset = null;
}
export {
  createAdvancedTokenClass,
  createAdvancedTokenRulerClass,
  handleDragEnd,
  handleMovementInterrupted,
  handleSetDraggerUserId,
  handleTokenDragCancel,
  isATAvailable
};
