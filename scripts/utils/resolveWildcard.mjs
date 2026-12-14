
import { socketlibSocket } from "../socket/_socket.mjs";
var _patternCache = {};
async function resolveWildcardMatches(pattern, forceReload = false) {
  if (!game.user?.isGM) {
    const result = await socketlibSocket?.executeAsGM(
      "resolveWildcardMatches",
      pattern,
      forceReload
    ) ?? [];
    _patternCache[pattern] = result;
  }
  if (!pattern.includes("*")) return [pattern];
  if (_patternCache[pattern] && (!game.user?.isGM || !forceReload)) {
    return _patternCache[pattern];
  }
  const folder = pattern.substring(0, pattern.lastIndexOf("/"));
  const wildcard = pattern.substring(pattern.lastIndexOf("/") + 1);
  const regex = new RegExp(
    "^" + wildcard.replace(/\./g, "\\.").replace(/\*/g, ".*") + "$"
  );
  try {
    const { files } = await foundry.applications.apps.FilePicker.browse(
      "data",
      folder
    );
    const matches = files.filter(
      (f) => regex.test(f.split("/").pop() ?? "")
    );
    _patternCache[pattern] = matches;
    return matches;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn(`Wildcard resolution failed for ${pattern}: ${msg}`);
    return [];
  }
}
function syncCacheResolveWildcardMatches(pattern) {
  if (!pattern.includes("*")) return [pattern];
  if (_patternCache[pattern]) {
    return _patternCache[pattern];
  }
}
export {
  resolveWildcardMatches,
  syncCacheResolveWildcardMatches
};
