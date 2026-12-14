
import { MODULE_ID } from "../constants.mjs";
import { format, localize } from "../utils/i18n.mjs";
var STROKE_COLOR = "gridOutlineColor";
var STROKE_OPACITY = "gridOutlineOpacity";
var COLOR_MENU = "colorMenu";
var ACTIVE_PATH_COLOR = "currentPathColor";
var ACTIVE_PATH_OPACITY = "currentPathOpacity";
var AVAILABLE_TILES_COLOR = "reachableAreaColor";
var AVAILABLE_TILES_OPACITY = "reachableAreaOpacity";
var BONUS_TILES_COLOR = "bonusMovementColor";
var BONUS_TILES_OPACITY = "bonusMovementOpacity";
var INVALID_TILES_COLOR = "invalidMovementColor";
var INVALID_TILES_OPACITY = "invalidMovementOpacity";
var UNREACHABLE_TILES_COLOR = "unreachableAreaColor";
var UNREACHABLE_TILES_OPACITY = "unreachableAreaOpacity";
var ACCENT_COLOR = "movementMarkersColor";
var ACCENT_OPACITY = "movementMarkersOpacity";
var HISTORY_PATH_COLOR = "pathHistoryColor";
var HISTORY_PATH_OPACITY = "pathHistoryOpacity";
var HISTORY_MARKER_COLOR = "markerHistoryColor";
var HISTORY_MARKER_OPACITY = "markerHistoryOpacity";
var DEFAULT_ACTIVE_PATH_COLOR = "#00ff00";
var DEFAULT_ACTIVE_PATH_OPACITY = 179 / 255;
var DEFAULT_AVAILABLE_TILES_COLOR = "#00ff00";
var DEFAULT_AVAILABLE_TILES_OPACITY = 77 / 255;
var DEFAULT_BONUS_AVAILABLE_TILES_COLOR = "#ffff00";
var DEFAULT_BONUS_AVAILABLE_TILES_OPACITY = 77 / 255;
var DEFAULT_INVALID_TILES_COLOR = "#ff0000";
var DEFAULT_INVALID_TILES_OPACITY = 77 / 255;
var DEFAULT_UNREACHABLE_TILES_COLOR = "#3f3f3f";
var DEFAULT_UNREACHABLE_TILES_OPACITY = 51 / 255;
var DEFAULT_STROKE_COLOR = "#ffff00";
var DEFAULT_STROKE_OPACITY = 128 / 255;
var DEFAULT_ACCENT_COLOR = "#ffffff";
var DEFAULT_ACCENT_OPACITY = 1;
var DEFAULT_HISTORY_PATH_OPACITY = 51 / 255;
var DEFAULT_HISTORY_MARKER_OPACITY = 102 / 255;
var SHOW_OTHERS_PATHS = "showGridPaths";
var OTHERS_ALPHA_MULTIPLIER = "gridPathVisibility";
var DEFAULT_SHOW_OTHERS_PATHS = true;
var DEFAULT_OTHERS_ALPHA_MULTIPLIER = 0.5;
var colorSettings = [
  {
    colorKey: ACTIVE_PATH_COLOR,
    opacityKey: ACTIVE_PATH_OPACITY,
    nameKey: "ColorSettings.CurrentPath.Name",
    hintKey: "ColorSettings.CurrentPath.Hint",
    color: DEFAULT_ACTIVE_PATH_COLOR,
    opacity: DEFAULT_ACTIVE_PATH_OPACITY
  },
  {
    colorKey: ACCENT_COLOR,
    opacityKey: ACCENT_OPACITY,
    nameKey: "ColorSettings.MovementMarkers.Name",
    hintKey: "ColorSettings.MovementMarkers.Hint",
    color: DEFAULT_ACCENT_COLOR,
    opacity: DEFAULT_ACCENT_OPACITY
  },
  {
    colorKey: HISTORY_PATH_COLOR,
    opacityKey: HISTORY_PATH_OPACITY,
    nameKey: "ColorSettings.PathHistory.Name",
    hintKey: "ColorSettings.PathHistory.Hint",
    color: DEFAULT_ACTIVE_PATH_COLOR,
    opacity: DEFAULT_HISTORY_PATH_OPACITY
  },
  {
    colorKey: HISTORY_MARKER_COLOR,
    opacityKey: HISTORY_MARKER_OPACITY,
    nameKey: "ColorSettings.MarkerHistory.Name",
    hintKey: "ColorSettings.MarkerHistory.Hint",
    color: DEFAULT_ACCENT_COLOR,
    opacity: DEFAULT_HISTORY_MARKER_OPACITY
  },
  {
    colorKey: AVAILABLE_TILES_COLOR,
    opacityKey: AVAILABLE_TILES_OPACITY,
    nameKey: "ColorSettings.ReachableArea.Name",
    hintKey: "ColorSettings.ReachableArea.Hint",
    color: DEFAULT_AVAILABLE_TILES_COLOR,
    opacity: DEFAULT_AVAILABLE_TILES_OPACITY
  },
  {
    colorKey: BONUS_TILES_COLOR,
    opacityKey: BONUS_TILES_OPACITY,
    nameKey: "ColorSettings.BonusMovement.Name",
    hintKey: "ColorSettings.BonusMovement.Hint",
    color: DEFAULT_BONUS_AVAILABLE_TILES_COLOR,
    opacity: DEFAULT_BONUS_AVAILABLE_TILES_OPACITY
  },
  {
    colorKey: INVALID_TILES_COLOR,
    opacityKey: INVALID_TILES_OPACITY,
    nameKey: "ColorSettings.InvalidMovement.Name",
    hintKey: "ColorSettings.InvalidMovement.Hint",
    color: DEFAULT_INVALID_TILES_COLOR,
    opacity: DEFAULT_INVALID_TILES_OPACITY
  },
  {
    colorKey: UNREACHABLE_TILES_COLOR,
    opacityKey: UNREACHABLE_TILES_OPACITY,
    nameKey: "ColorSettings.UnreachableArea.Name",
    hintKey: "ColorSettings.UnreachableArea.Hint",
    color: DEFAULT_UNREACHABLE_TILES_COLOR,
    opacity: DEFAULT_UNREACHABLE_TILES_OPACITY
  },
  {
    colorKey: STROKE_COLOR,
    opacityKey: STROKE_OPACITY,
    nameKey: "ColorSettings.GridOutline.Name",
    hintKey: "ColorSettings.GridOutline.Hint",
    color: DEFAULT_STROKE_COLOR,
    opacity: DEFAULT_STROKE_OPACITY
  }
];
function registerGridColorSettings() {
  for (const setting of colorSettings) {
    const color = setting.color;
    const opacity = setting.opacity;
    game.settings?.register(MODULE_ID, setting.colorKey, {
      name: format("ColorSettings.ColorName", { name: localize(setting.nameKey) }),
      hint: localize(setting.hintKey),
      scope: "client",
      config: false,
      type: new foundry.data.fields.ColorField({
        required: true,
        nullable: false,
        initial: color
      }),
      default: color
    });
    game.settings?.register(MODULE_ID, setting.opacityKey, {
      name: format("ColorSettings.OpacityName", { name: localize(setting.nameKey) }),
      hint: format("ColorSettings.OpacityHint", { name: localize(setting.nameKey) }),
      scope: "client",
      config: false,
      type: new foundry.data.fields.AlphaField({
        required: true,
        nullable: false,
        initial: opacity,
        step: 1 / 255
      }),
      default: opacity
    });
  }
  game.settings?.register(MODULE_ID, SHOW_OTHERS_PATHS, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.ShowGridPaths.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.ShowGridPaths.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: DEFAULT_SHOW_OTHERS_PATHS
  });
  game.settings?.register(MODULE_ID, OTHERS_ALPHA_MULTIPLIER, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.GridPathVisibility.Name",
    hint: "ADVANCED_TOKEN_MOVEMENT.Settings.GridPathVisibility.Hint",
    scope: "client",
    config: true,
    type: Number,
    range: {
      min: 0,
      max: 1,
      step: 0.05
    },
    default: DEFAULT_OTHERS_ALPHA_MULTIPLIER
  });
}
function colorStringToRGBAlpha(color, alpha) {
  const parsed = foundry.utils.Color.from(color);
  if (!parsed.valid)
    throw new Error(format("Errors.InvalidGridColor", { color }));
  return { rgb: Number(parsed), alpha };
}
function getGridColorSetting(colorKey, opacityKey, defaultColor, defaultOpacity) {
  return colorStringToRGBAlpha(
    game.settings?.get(MODULE_ID, colorKey) ?? defaultColor,
    game.settings?.get(MODULE_ID, opacityKey) ?? defaultOpacity
  );
}
function rgbIntToRGBA(rgb, alpha) {
  const r = (rgb >> 16 & 255) / 255;
  const g = (rgb >> 8 & 255) / 255;
  const b = (rgb & 255) / 255;
  const a = alpha ?? 1;
  return new Float32Array([r * a, g * a, b * a, a]);
}
function getGridColorConfig() {
  const active = getGridColorSetting(
    ACTIVE_PATH_COLOR,
    ACTIVE_PATH_OPACITY,
    DEFAULT_ACTIVE_PATH_COLOR,
    DEFAULT_ACTIVE_PATH_OPACITY
  );
  const available = getGridColorSetting(
    AVAILABLE_TILES_COLOR,
    AVAILABLE_TILES_OPACITY,
    DEFAULT_AVAILABLE_TILES_COLOR,
    DEFAULT_AVAILABLE_TILES_OPACITY
  );
  const bonus = getGridColorSetting(
    BONUS_TILES_COLOR,
    BONUS_TILES_OPACITY,
    DEFAULT_BONUS_AVAILABLE_TILES_COLOR,
    DEFAULT_BONUS_AVAILABLE_TILES_OPACITY
  );
  const invalid = getGridColorSetting(
    INVALID_TILES_COLOR,
    INVALID_TILES_OPACITY,
    DEFAULT_INVALID_TILES_COLOR,
    DEFAULT_INVALID_TILES_OPACITY
  );
  const unreachable = getGridColorSetting(
    UNREACHABLE_TILES_COLOR,
    UNREACHABLE_TILES_OPACITY,
    DEFAULT_UNREACHABLE_TILES_COLOR,
    DEFAULT_UNREACHABLE_TILES_OPACITY
  );
  const reticule = getGridColorSetting(
    ACCENT_COLOR,
    ACCENT_OPACITY,
    DEFAULT_ACCENT_COLOR,
    DEFAULT_ACCENT_OPACITY
  );
  return {
    active,
    available,
    bonus,
    invalid,
    unreachable,
    reticule
  };
}
function getHistoryColorConfig() {
  return {
    active: getGridColorSetting(
      HISTORY_PATH_COLOR,
      HISTORY_PATH_OPACITY,
      DEFAULT_ACTIVE_PATH_COLOR,
      DEFAULT_ACTIVE_PATH_OPACITY
    ),
    reticule: getGridColorSetting(
      HISTORY_MARKER_COLOR,
      HISTORY_MARKER_OPACITY,
      DEFAULT_ACCENT_COLOR,
      DEFAULT_ACCENT_OPACITY
    )
  };
}
export {
  ACCENT_COLOR,
  ACCENT_OPACITY,
  ACTIVE_PATH_COLOR,
  ACTIVE_PATH_OPACITY,
  AVAILABLE_TILES_COLOR,
  AVAILABLE_TILES_OPACITY,
  BONUS_TILES_COLOR,
  BONUS_TILES_OPACITY,
  COLOR_MENU,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_ACCENT_OPACITY,
  DEFAULT_ACTIVE_PATH_COLOR,
  DEFAULT_ACTIVE_PATH_OPACITY,
  DEFAULT_AVAILABLE_TILES_COLOR,
  DEFAULT_AVAILABLE_TILES_OPACITY,
  DEFAULT_BONUS_AVAILABLE_TILES_COLOR,
  DEFAULT_BONUS_AVAILABLE_TILES_OPACITY,
  DEFAULT_INVALID_TILES_COLOR,
  DEFAULT_INVALID_TILES_OPACITY,
  DEFAULT_OTHERS_ALPHA_MULTIPLIER,
  DEFAULT_SHOW_OTHERS_PATHS,
  DEFAULT_STROKE_COLOR,
  DEFAULT_STROKE_OPACITY,
  DEFAULT_UNREACHABLE_TILES_COLOR,
  DEFAULT_UNREACHABLE_TILES_OPACITY,
  HISTORY_MARKER_COLOR,
  HISTORY_MARKER_OPACITY,
  HISTORY_PATH_COLOR,
  HISTORY_PATH_OPACITY,
  INVALID_TILES_COLOR,
  INVALID_TILES_OPACITY,
  OTHERS_ALPHA_MULTIPLIER,
  SHOW_OTHERS_PATHS,
  STROKE_COLOR,
  STROKE_OPACITY,
  UNREACHABLE_TILES_COLOR,
  UNREACHABLE_TILES_OPACITY,
  colorSettings,
  colorStringToRGBAlpha,
  getGridColorConfig,
  getGridColorSetting,
  getHistoryColorConfig,
  registerGridColorSettings,
  rgbIntToRGBA
};
