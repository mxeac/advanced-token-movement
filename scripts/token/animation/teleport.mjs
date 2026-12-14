var TELEPORT_FADE_DURATION = 250;
var MOVEMENT_FIELDS = ["x", "y", "elevation", "width", "height", "depth", "level"];
function animateTeleportMovement(token, to, options, animate) {
  const action = CONFIG.Token.movement.actions[options.action ?? token.document.movementAction];
  if (!action?.teleport || !MOVEMENT_FIELDS.some((field) => field in to)) {
    return animate(to, options);
  }
  const name = options.name === null ? Symbol(token.animationName) : options.name ?? token.animationName;
  const alpha = to.alpha ?? token.document.alpha;
  animate({ alpha: 0 }, {
    name,
    chain: options.chain,
    duration: TELEPORT_FADE_DURATION
  });
  animate({ ...to, alpha: 0 }, {
    ...options,
    name,
    chain: true,
    duration: 0
  });
  return animate({ alpha }, {
    name,
    chain: true,
    duration: TELEPORT_FADE_DURATION
  });
}
export {
  TELEPORT_FADE_DURATION,
  animateTeleportMovement
};
