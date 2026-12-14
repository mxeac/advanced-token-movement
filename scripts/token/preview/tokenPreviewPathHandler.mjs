
import { getScaleJumpFactor } from "../../settings/jumpPercent.mjs";
import { getTokenMoveSpeed } from "../../settings/tokenSpeed.mjs";
import { socketlibSocket } from "../../socket/_socket.mjs";
import {
  revertRotation,
  revertScaleMultiplier
} from "../../utils/animateProperty.mjs";
import { movementRotation, rotateTowards, setTokenFacing } from "../../utils/rotation.mjs";
import { isAutoRotateEnabled } from "../../utils/settings.mjs";
import { getTokenCenterFromAnchorOffset } from "../../utils/tiles.mjs";
var TokenPreviewAnimator = class {
  constructor(token) {
    this.token = token;
  }
  ticker = null;
  lastX = 0;
  rotationOffset = 0;
  lastAppliedRotationOffset = 0;
  currentScaleMultiplier = 1;
  initialRotation = 0;
  initialMeshRotation = 0;
  previewRotated = false;
  startPreview() {
    if (!canvas.app || !this.token.mesh) return;
    this.removeCallback();
    this.rotationOffset = 0;
    this.lastAppliedRotationOffset = 0;
    this.currentScaleMultiplier = 1;
    const mesh = this.token.mesh;
    this.initialRotation = this.token.document.rotation;
    this.initialMeshRotation = mesh.rotation;
    this.previewRotated = false;
    this.lastX = mesh.position.x;
    const SCALE_JUMP_FACTOR = getScaleJumpFactor();
    const getTarget = () => {
      const pos = this.token.queuedPositionOffset;
      if (!pos) return null;
      const center = getTokenCenterFromAnchorOffset(this.token, pos);
      return new PIXI.Point(center.x, center.y);
    };
    this.ticker = () => {
      const delta = (canvas.app.ticker.deltaMS || 16.666) / 1e3;
      const mesh2 = this.token.mesh;
      const target = getTarget();
      if (!target) return;
      mesh2.position.x += (target.x - mesh2.position.x) * 6 * delta;
      mesh2.position.y += (target.y - mesh2.position.y) * 6 * delta;
      const velocityX = mesh2.position.x - this.lastX;
      this.lastX = mesh2.position.x;
      if (isAutoRotateEnabled()) {
        const dx = target.x - mesh2.position.x;
        const dy = target.y - mesh2.position.y;
        if (Math.hypot(dx, dy) > 0.5) {
          const targetAngle = movementRotation(mesh2.position, target);
          setTokenFacing(this.token, rotateTowards(this.token.document.rotation, targetAngle, 10 * delta));
          this.previewRotated = true;
        }
      } else if (!this.token.document.lockRotation) {
        const velRot = Math.clamp(velocityX * 0.05, -Math.PI / 8, Math.PI / 8);
        this.rotationOffset += (velRot - this.rotationOffset) * 10 * delta;
        const diff = this.rotationOffset - this.lastAppliedRotationOffset;
        mesh2.rotation += diff;
        this.lastAppliedRotationOffset = this.rotationOffset;
      }
      const targetScale = SCALE_JUMP_FACTOR;
      const lastScale = this.currentScaleMultiplier;
      const nextScale = lastScale + (targetScale - lastScale) * 5 * delta;
      const frameFactor = nextScale / lastScale;
      this.currentScaleMultiplier *= frameFactor;
      mesh2.scale.x *= frameFactor;
      mesh2.scale.y *= frameFactor;
      this.currentScaleMultiplier = nextScale;
      this.syncTokenPosition();
    };
    canvas.app.ticker.add(this.ticker);
  }
  async reset(initialAnchorOffset) {
    if (!canvas.app || !this.ticker || !this.token.mesh) return false;
    this.removeCallback();
    const moveSpeed = 0.5 / getTokenMoveSpeed();
    const mesh = this.token.mesh;
    const target = getTokenCenterFromAnchorOffset(this.token, initialAnchorOffset);
    const targetX = target.x;
    const targetY = target.y;
    if (this.previewRotated) {
      this.token.document.rotation = this.initialRotation;
    }
    const moveP = new Promise((resolve) => {
      this.ticker = () => {
        const delta = (canvas.app.ticker.deltaMS || 16.666) / 1e3;
        const dx = targetX - mesh.position.x;
        const dy = targetY - mesh.position.y;
        mesh.position.x += dx * 6 * delta * moveSpeed;
        mesh.position.y += dy * 6 * delta * moveSpeed;
        this.syncTokenPosition();
        const done = Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5;
        if (done) {
          this.removeCallback();
          mesh.position.set(targetX, targetY);
          this.syncTokenPosition();
          resolve(true);
        }
      };
      canvas.app.ticker.add(this.ticker);
    });
    const difference = mesh.rotation - this.initialMeshRotation;
    const rotP = revertRotation(mesh, Math.atan2(Math.sin(difference), Math.cos(difference)), 200 / moveSpeed)
      .then(() => { mesh.rotation = this.initialMeshRotation; });
    const scaleP = revertScaleMultiplier(
      mesh,
      this.currentScaleMultiplier,
      200 / moveSpeed
    );
    return Promise.all([moveP, rotP, scaleP]).then(() => true);
  }
  removeCallback() {
    if (canvas.app?.ticker && this.ticker) {
      canvas.app.ticker.remove(this.ticker);
      this.ticker = null;
    }
  }
  syncTokenPosition() {
    const mesh = this.token.mesh;
    const tokenW = this.token.w;
    const tokenH = this.token.h;
    this.token.x = mesh.position.x - tokenW / 2;
    this.token.y = mesh.position.y - tokenH / 2;
    this.token.document.x = this.token.x;
    this.token.document.y = this.token.y;
    if (game.settings?.get("core", "tokenDragPreview"))
      this.token.initializeSources();
  }
};
function tacticsBroadcastStartPreview(tokenId) {
  socketlibSocket?.executeForEveryone("tacticsHandleStartPreview", tokenId);
}
function tacticsHandleStartPreview(tokenId) {
  const token = canvas.tokens?.get(tokenId);
  if (!token) return;
  token.previewAnimator.startPreview();
}
export {
  TokenPreviewAnimator,
  tacticsBroadcastStartPreview,
  tacticsHandleStartPreview
};
