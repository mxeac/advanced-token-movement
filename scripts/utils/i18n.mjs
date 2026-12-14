var PREFIX = "ADVANCED_TOKEN_MOVEMENT.";

function localize(key) {
  return game.i18n.localize(`${PREFIX}${key}`);
}

function format(key, data) {
  return game.i18n.format(`${PREFIX}${key}`, data);
}

export {
  format,
  localize
};
