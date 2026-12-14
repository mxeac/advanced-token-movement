
function regionTerrainMultiplier(regions, point, mode, token) {
  const segment = {
    width: token.width,
    height: token.height,
    shape: token.shape,
    level: token.level,
    action: mode,
    preview: true
  };
  const effects = [];
  for (const region of regions) {
    if (!region.testPoint(point)) continue;
    for (const behavior of region.behaviors) {
      if (!behavior.viewed) continue;
      effects.push(...behavior.system._getTerrainEffects(token, segment, {}));
    }
  }
  const TerrainData = CONFIG.Token.movement.TerrainData;
  const terrain = TerrainData.resolveTerrainEffects(effects, {});
  const cost = TerrainData.getMovementCostFunction(token, {});
  return cost ? cost(point, point, 1, { ...segment, terrain, teleport: false }) : 1;
}
export {
  regionTerrainMultiplier
};
