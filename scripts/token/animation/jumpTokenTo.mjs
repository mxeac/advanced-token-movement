
import { getGridTravelSound } from "../../settings/gridSound.mjs";
import { getScaleJumpFactor } from "../../settings/jumpPercent.mjs";
import { getTokenMoveSpeed } from "../../settings/tokenSpeed.mjs";
import { revertRotation } from "../../utils/animateProperty.mjs";
import { easeOutQuint } from "../../utils/easings.mjs";
import { movementRotation, rotateTowards, setTokenFacing } from "../../utils/rotation.mjs";
import { isAutoRotateEnabled } from "../../utils/settings.mjs";
import { sleep } from "../../utils/sleep.mjs";
import { getTokenCenterFromAnchorOffset } from "../../utils/tiles.mjs";
import { getGameInterfaceVolume } from "../../utils/volume.mjs";
var TokenJumpHandler = class {
  constructor(token) {
    this.token = token;
  }
  isJumping = false;
  lastX = null;
  smoothedVx = 0;
  baseScaleX = 1;
  baseScaleY = 1;
  trailQueue = [];
  rotationOffset = 0;
  cancelJump = null;
  jumpPromise = null;
  interruptionRevision = 0;
  interruptedPosition = null;
  restorePosition(source) {
    this.interruptionRevision++;
    this.interruptedPosition = source;
    this.trailQueue = [];
    this.cancelJump?.();
    const mesh = this.token.mesh;
    if (!mesh) return;
    mesh.position.set(source.x + this.token.w / 2, source.y + this.token.h / 2);
    mesh.scale.set(this.baseScaleX, this.baseScaleY);
    this.rotationOffset = 0;
    this.smoothedVx = 0;
    this.lastX = null;
    setTokenFacing(this.token, source.rotation);
    this.syncPosition();
  }
  followPosition(pos) {
    const mesh = this.token.mesh;
    if (!mesh) return;
    const end = getTokenCenterFromAnchorOffset(this.token, pos);
    const rotation = isAutoRotateEnabled()
      ? movementRotation(mesh.position, end) : null;
    if (!this.isJumping) {
      this.baseScaleX = mesh.scale.x;
      this.baseScaleY = mesh.scale.y;
    }
    this.restorePosition({
      x: end.x - this.token.w / 2,
      y: end.y - this.token.h / 2,
      rotation: rotation ?? this.token.document.rotation
    });
  }
  getRotationTarget() {
    return Math.clamp(this.smoothedVx * 0.05, -Math.PI / 8, Math.PI / 8);
  }
  async enqueueJumps(trail, isCaller) {
    const revision = this.interruptionRevision;
    while (this.isJumping) await this.jumpPromise;
    if (revision !== this.interruptionRevision) return false;
    this.trailQueue.push(...trail);
    if (this.isJumping) return this.jumpPromise;
    const promise = this.jumpPromise = this.jumpLoop(isCaller);
    try {
      return await promise;
    } finally {
      if (this.jumpPromise === promise) this.jumpPromise = null;
    }
  }
  async jumpLoop(isCaller) {
    this.isJumping = true;
    const revision = this.interruptionRevision;
    try {
      this.baseScaleX = this.token.mesh?.scale._x ?? 1;
      this.baseScaleY = this.token.mesh?.scale._y ?? 1;
      const rotateTowardsDirection = isAutoRotateEnabled();
      const moveSpeed = 0.5 / getTokenMoveSpeed();
      let i = 0;
      while (this.trailQueue.length) {
        while (this.trailQueue.length) {
          if (isCaller && game.paused && !game.user?.isGM) {
            this.trailQueue = [];
            return false;
          }
          const next = this.trailQueue.shift();
          const completed = await this.singleJump(next, isCaller, i++, { rotateTowardsDirection });
          if (isCaller && !completed) {
            this.trailQueue = [];
            return false;
          }
          if (revision !== this.interruptionRevision) return false;
        }
        await revertRotation(
          this.token.mesh,
          this.rotationOffset,
          400 / moveSpeed,
          easeOutQuint
        );
        this.rotationOffset = 0;
      }
      return true;
    } finally {
      this.isJumping = false;
    }
  }
  singleJump(pos, isCaller, i, options) {
    const mesh = this.token.mesh;
    if (!mesh) return Promise.resolve(false);
    const end = getTokenCenterFromAnchorOffset(this.token, pos);
    const endX = end.x, endY = end.y;
    const startX = mesh.position.x, startY = mesh.position.y;
    if (Math.hypot(startX - endX, startY - endY) < 1)
      return Promise.resolve(false);
    const targetRotation = options?.rotateTowardsDirection
      ? movementRotation({ x: startX, y: startY }, { x: endX, y: endY })
      : null;
    const JUMP_SCALE_FACTOR = getScaleJumpFactor();
    const duration = getTokenMoveSpeed() * 1e3;
    const easeInOutQuad = (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    return new Promise((resolve) => {
      const startTime = performance.now();
      this.cancelJump = () => {
        canvas.app.ticker.remove(ticker);
        this.cancelJump = null;
        resolve(false);
      };
      const ticker = () => {
        const delta = (canvas.app.ticker.deltaMS || 16.666) / 1e3;
        const now = performance.now();
        const elapsed = now - startTime;
        const p = Math.min(elapsed / duration, 1);
        const e = easeInOutQuad(p);
        mesh.position.x = startX + (endX - startX) * e;
        const linearY = startY + (endY - startY) * p;
        mesh.position.y = linearY;
        const velocityX = mesh.position.x - (this.lastX ?? mesh.position.x);
        this.smoothedVx += (velocityX - this.smoothedVx) * 10 * delta;
        this.lastX = mesh.position.x;
        if (targetRotation !== null) {
          const rotation = p === 1 ? targetRotation
            : rotateTowards(this.token.document.rotation, targetRotation, 10 * delta);
          setTokenFacing(this.token, rotation);
        } else if (!this.token.document.lockRotation) {
          const rotIncrease = (this.getRotationTarget() - this.rotationOffset) * 4 * delta;
          mesh.rotation += rotIncrease;
          this.rotationOffset += rotIncrease;
        }
        const scaleJump = 1 + (JUMP_SCALE_FACTOR - 1) * Math.sin(Math.PI * p);
        mesh.scale.set(
          this.baseScaleX * scaleJump,
          this.baseScaleY * scaleJump
        );
        this.syncPosition();
        if (p === 1) {
          mesh.position.set(endX, endY);
          mesh.scale.set(this.baseScaleX, this.baseScaleY);
          this.syncPosition();
          if (this.token.visible) {
            const sound = getGridTravelSound(
              this.token.actor,
              pos.mode,
              i
            );
            if (sound) game.audio?.play(sound, {
              volume: getGameInterfaceVolume()
            });
          }
          canvas.app?.ticker.remove(ticker);
          this.cancelJump = null;
          (async () => {
            if (isCaller) {
              const completed = await this.token.document.move(
                {
                  x: this.token.x,
                  y: this.token.y,
                  action: pos.mode,
                  ...targetRotation !== null && {
                    rotation: targetRotation
                  }
                },
                {
                  supressPaint: true,
                  animate: false,
                  panCamera: false,
                  method: "dragging",
                  autoRotate: false,
                  showRuler: false
                }
              );
              if (!completed) {
                this.restorePosition(this.token.document._source);
                resolve(false);
                return;
              }
              await sleep(20);
            }
            resolve(true);
          })().catch((error) => {
            console.error("Advanced Token Movement | Movement update failed", error);
            ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
            resolve(false);
          });
        }
      };
      canvas.app.ticker.add(ticker);
    });
  }
  syncPosition() {
    const mesh = this.token.mesh;
    this.token.x = mesh.position.x - this.token.w / 2;
    this.token.y = mesh.position.y - this.token.h / 2;
    this.token.document.x = this.token.x;
    this.token.document.y = this.token.y;
    this.token.initializeSources();
    canvas.perception.update({
      refreshVision: true
    });
  }
};
export {
  TokenJumpHandler
};
