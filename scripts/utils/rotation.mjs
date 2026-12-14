function movementRotation(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (!dx && !dy) return null;
  return normalizeRotation(Math.atan2(dy, dx) * 180 / Math.PI - 90);
}
function normalizeRotation(rotation) {
  return (rotation % 360 + 360) % 360;
}
function rotateTowards(current, target, amount) {
  const difference = (target - current + 540) % 360 - 180;
  return normalizeRotation(current + difference * Math.min(amount, 1));
}
function setTokenFacing(token, rotation) {
  token.document.rotation = normalizeRotation(rotation);
  if (!token.document.lockRotation) token.mesh.angle = token.document.rotation;
}
export {
  movementRotation,
  rotateTowards,
  setTokenFacing
};
