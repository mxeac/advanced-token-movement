
import { getDeltaSeconds } from "./pixi.mjs";
function animatePropertyDelta(getValue, setValue, deltaValue, duration, ease = (t) => t) {
  return new Promise((resolve) => {
    const totalTime = duration / 1e3;
    let elapsed = 0;
    let lastEased = 0;
    const ticker = () => {
      const deltaS = getDeltaSeconds();
      elapsed += deltaS;
      const t = Math.min(elapsed / totalTime, 1);
      const eased = ease(t);
      const diff = eased - lastEased;
      const actual = deltaValue * diff;
      setValue(getValue() + actual);
      lastEased = eased;
      if (t >= 1) {
        canvas.app.ticker.remove(ticker);
        resolve();
      }
    };
    canvas.app.ticker.add(ticker);
  });
}
function animatePropertyRatio(getValue, setValue, multiplier, duration) {
  return new Promise((resolve) => {
    const totalTime = duration / 1e3;
    let elapsed = 0;
    let lastProgress = 0;
    const ticker = () => {
      const deltaS = getDeltaSeconds();
      elapsed += deltaS;
      const progress = Math.min(elapsed / totalTime, 1);
      const frameFraction = progress - lastProgress;
      lastProgress = progress;
      const frameMultiplier = Math.pow(multiplier, frameFraction);
      setValue(getValue() * frameMultiplier);
      if (progress >= 1) {
        canvas.app.ticker.remove(ticker);
        resolve();
      }
    };
    canvas.app.ticker.add(ticker);
  });
}
function revertRotation(mesh, rotDiff, duration, ease = (x) => {
  return x * x;
}) {
  return animatePropertyDelta(
    () => mesh.rotation,
    (v) => mesh.rotation = v,
    -rotDiff,
    duration,
    ease
  );
}
function revertScaleMultiplier(mesh, finalMultiplier, duration) {
  const revertFactor = 1 / finalMultiplier;
  return Promise.all([
    animatePropertyRatio(
      () => mesh.scale.x,
      (v) => mesh.scale.x = v,
      revertFactor,
      duration
    ),
    animatePropertyRatio(
      () => mesh.scale.y,
      (v) => mesh.scale.y = v,
      revertFactor,
      duration
    )
  ]).then(() => {
  });
}
export {
  animatePropertyDelta,
  animatePropertyRatio,
  revertRotation,
  revertScaleMultiplier
};
