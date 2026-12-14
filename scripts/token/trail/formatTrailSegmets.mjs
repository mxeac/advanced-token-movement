
function formatTrailDistance(trail) {
  if (trail.length < 2) return "";
  const distance = canvas.grid?.distance ?? 1;
  const units = canvas.grid?.units ? ` ${canvas.grid.units}` : "";
  const totalCost = trail.at(-1).cost - trail[0].cost;
  const formatted = (totalCost * distance).toLocaleString(game.i18n?.lang, { maximumFractionDigits: 2 });
  return `${formatted}${units}`;
}
export {
  formatTrailDistance
};
