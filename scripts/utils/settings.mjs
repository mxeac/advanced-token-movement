
function isAutoRotateEnabled() {
  return game.settings?.get("core", "tokenAutoRotate") ?? false;
}
export {
  isAutoRotateEnabled
};
