
import { callGetGridTravelSoundOverride } from "../api/getGridTravelSoundOverride.mjs";
import { MODULE_ID } from "../constants.mjs";
import {
  resolveWildcardMatches,
  syncCacheResolveWildcardMatches
} from "../utils/resolveWildcard.mjs";
var GRID_SELECT_SOUND = "gridSelectionSound";
var DEFAULT_GRID_SELECT_AUDIO = "modules/advanced-token-movement/assets/sfx/pop-ui-2.mp3";
var GRID_TRAVEL_SOUND = "gridTravelSound";
var TELEPORT_SOUND = "teleportSound";
var DEFAULT_GRID_MOVEMENT_SOUNDS = {
  walk: "modules/advanced-token-movement/assets/sfx/footstep-*.mp3",
  fly: "modules/advanced-token-movement/assets/sfx/wing-flap.mp3",
  swim: "modules/advanced-token-movement/assets/sfx/swim.mp3",
  burrow: "modules/advanced-token-movement/assets/sfx/shovel.mp3",
  crawl: "modules/advanced-token-movement/assets/sfx/footstep-*.mp3",
  climb: "modules/advanced-token-movement/assets/sfx/jump.mp3",
  jump: "modules/advanced-token-movement/assets/sfx/jump.mp3"
};
var DEFAULT_GRID_TRAVEL_SOUND_WILDCARD = DEFAULT_GRID_MOVEMENT_SOUNDS.walk;
var DEFAULT_GRID_TRAVEL_SOUND = "modules/advanced-token-movement/assets/sfx/footstep-1.mp3";
var DEFAULT_TELEPORT_SOUND = "modules/advanced-token-movement/assets/sfx/warp.mp3";
var movementSoundModes = [];
var hasTeleportSoundSetting = false;
function movementSoundKey(mode) {
  return `${GRID_TRAVEL_SOUND}.${encodeURIComponent(mode)}`;
}
function registerGridMovementSoundSetting() {
  game.settings?.register(MODULE_ID, GRID_SELECT_SOUND, {
    name: "ADVANCED_TOKEN_MOVEMENT.Settings.GridSelection.Name",
    scope: "client",
    config: true,
    default: DEFAULT_GRID_SELECT_AUDIO,
    type: String,
    filePicker: true
  });
  game.settings?.register(MODULE_ID, GRID_TRAVEL_SOUND, {
    scope: "client",
    config: false,
    default: DEFAULT_GRID_TRAVEL_SOUND_WILDCARD,
    type: String
  });
  const defaultSound = game.settings.get(MODULE_ID, GRID_TRAVEL_SOUND);
  const actions = Object.entries(CONFIG.Token.movement.actions);
  movementSoundModes = actions
    .filter(([mode, action]) => mode !== "fall" && !action.teleport && action.canSelect !== false)
    .map(([mode]) => mode);
  for (const mode of movementSoundModes) {
    const action = CONFIG.Token.movement.actions[mode];
    game.settings.register(MODULE_ID, movementSoundKey(mode), {
      get name() {
        return action.label ? game.i18n.localize(action.label) : mode;
      },
      scope: "client",
      config: true,
      default: DEFAULT_GRID_MOVEMENT_SOUNDS[mode] ?? defaultSound,
      type: String,
      filePicker: true,
      onChange: (value) => {
        if (value.trim()) resolveWildcardMatches(value, true).catch(reportSoundError);
      }
    });
  }
  hasTeleportSoundSetting = actions.some(([, action]) => action.teleport);
  if (hasTeleportSoundSetting) {
    game.settings.register(MODULE_ID, TELEPORT_SOUND, {
      name: "ADVANCED_TOKEN_MOVEMENT.Settings.Teleport.Name",
      scope: "client",
      config: true,
      default: DEFAULT_TELEPORT_SOUND,
      type: String,
      filePicker: true,
      onChange: (value) => {
        if (value.trim()) resolveWildcardMatches(value, true).catch(reportSoundError);
      }
    });
  }
}
function warmGridTravelCache() {
  if (!game.users?.activeGM) return;
  const settings = new Set([
    game.settings.get(MODULE_ID, GRID_TRAVEL_SOUND),
    ...movementSoundModes.map((mode) => game.settings.get(MODULE_ID, movementSoundKey(mode))),
    ...(hasTeleportSoundSetting ? [game.settings.get(MODULE_ID, TELEPORT_SOUND)] : [])
  ]);
  for (const setting of settings) {
    if (setting?.trim()) resolveWildcardMatches(setting).catch(reportSoundError);
  }
}
function reportSoundError(error) {
  console.error("Advanced Token Movement | Sound cache failed", error);
  ui.notifications?.error(`Advanced Token Movement: ${error.message}`);
}
function setupWarmGridTravelCacheOnLogin() {
  if (game.user?.isGM) return;
  Hooks.on("userConnected", (user, connected) => {
    if (user.isGM && connected) {
      warmGridTravelCache();
    }
  });
}
function getGridSelectSound() {
  return game.settings.get(MODULE_ID, GRID_SELECT_SOUND);
}
function getGridTravelSound(actor, mode, index) {
  const action = CONFIG.Token.movement.actions[mode];
  const key = action?.teleport && hasTeleportSoundSetting
    ? TELEPORT_SOUND
    : movementSoundModes.includes(mode) ? movementSoundKey(mode) : GRID_TRAVEL_SOUND;
  const setting = game.settings?.get(MODULE_ID, key) ?? DEFAULT_GRID_TRAVEL_SOUND_WILDCARD;
  if (!setting.trim()) return "";
  if (actor !== null) {
    const override = callGetGridTravelSoundOverride(actor, mode, index);
    if (typeof override === "string") return override;
  }
  const result = syncCacheResolveWildcardMatches(setting);
  if (!result || !result.length) return DEFAULT_GRID_TRAVEL_SOUND;
  return index !== void 0 ? result[index % result.length] ?? DEFAULT_GRID_TRAVEL_SOUND : result[Math.floor(Math.random() * result.length)];
}
export {
  DEFAULT_GRID_SELECT_AUDIO,
  DEFAULT_GRID_TRAVEL_SOUND,
  DEFAULT_GRID_TRAVEL_SOUND_WILDCARD,
  DEFAULT_TELEPORT_SOUND,
  GRID_SELECT_SOUND,
  GRID_TRAVEL_SOUND,
  TELEPORT_SOUND,
  getGridSelectSound,
  getGridTravelSound,
  registerGridMovementSoundSetting,
  setupWarmGridTravelCacheOnLogin,
  warmGridTravelCache
};
