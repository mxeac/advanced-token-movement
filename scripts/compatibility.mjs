
import { localize } from "./utils/i18n.mjs";

function compatibilityCheck() {
  if (game.modules?.get("terrainmapper")?.active) {
    ui.notifications?.warn(
      localize("Notifications.TerrainMapperIncompatibility")
    );
  }
}
export {
  compatibilityCheck
};
