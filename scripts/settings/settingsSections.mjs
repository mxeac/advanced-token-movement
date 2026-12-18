import { MODULE_ID } from "../constants.mjs";
import { ColorConfigMenu } from "./colorConfigMenu.mjs";
import { COLOR_MENU, OTHERS_ALPHA_MULTIPLIER } from "./gridColor.mjs";
import { SCALE_JUMP_FACTOR } from "./jumpPercent.mjs";
import { ScrollableSettingsMixin } from "./scrollableSettingsMixin.mjs";

const SETTINGS_MENUS = [
  { key: "movement", label: "Movement", icon: "fa-solid fa-route", keys: [
    "outOfCombatMovementMode", "inCombatMovementMode",
    "allowMovementBeyondRange"
  ] },
  { key: "animation", label: "Animation", icon: "fa-solid fa-film", keys: ["tokenSpeed", "jumpScaling"] },
  { key: "previews", label: "Preview", icon: "fa-solid fa-eye", keys: [
    "enableTacticalPreviews", "showGridPaths", "gridPathVisibility"
  ] },
  { key: COLOR_MENU, label: "Color", icon: "fas fa-palette", keys: [],
    menuClass: ColorConfigMenu, restricted: false },
  { key: "camera", label: "Camera", icon: "fa-solid fa-camera", keys: [
    "enableSmoothCameraMovement", "manualCameraPanSpeed", "cinematicCameraPanSpeed",
    "cameraPanScopeOutOfCombat", "cameraPanScopeInCombat", "ignoreOtherPlayersMovement",
    "viewportDetectionFraction", "moveCameraOnTokenHold", "zoomInOnTokenHold",
    "cameraPanPadding", "cameraZoomSpeed"
  ] },
  { key: "audio", label: "Audio", icon: "fa-solid fa-volume-high", keys: ["gridSelectionSound", "gridTravelSound", "teleportSound"] }
];
const MOVEMENT_MODE_KEYS = new Set([
  `${MODULE_ID}.outOfCombatMovementMode`,
  `${MODULE_ID}.inCombatMovementMode`
]);
const CAMERA_PAN_SCOPE_KEYS = new Set([
  `${MODULE_ID}.cameraPanScopeOutOfCombat`,
  `${MODULE_ID}.cameraPanScopeInCombat`,
  `${MODULE_ID}.ignoreOtherPlayersMovement`
]);
const CAMERA_DRAG_ZOOM_KEYS = new Set([
  `${MODULE_ID}.moveCameraOnTokenHold`,
  `${MODULE_ID}.zoomInOnTokenHold`
]);
const CAMERA_PAN_SPEED_KEYS = new Set([
  `${MODULE_ID}.manualCameraPanSpeed`,
  `${MODULE_ID}.cinematicCameraPanSpeed`
]);
const VIEWPORT_DETECTION_FRACTION = `${MODULE_ID}.viewportDetectionFraction`;
const GRID_PATH_VISIBILITY = `${MODULE_ID}.${OTHERS_ALPHA_MULTIPLIER}`;

function matchesSection(section, key) {
  return section.keys.some((prefix) => key === prefix || key.startsWith(`${prefix}.`));
}

function sectionEntries(section) {
  // Reuse Foundry's own field construction and permission checks.
  const native = foundry.applications.settings.SettingsConfig.prototype;
  const categories = native._prepareCategoryData.call({ _categorizeEntry: native._categorizeEntry });
  const entries = categories[MODULE_ID]?.entries ?? [];
  return section.keys.flatMap((prefix) => entries.filter((entry) => {
    const name = entry.field?.name;
    if (!name?.startsWith(`${MODULE_ID}.`)) return false;
    const key = name.slice(MODULE_ID.length + 1);
    return key === prefix || key.startsWith(`${prefix}.`);
  }));
}

function registerSettingsMenu(key, section, type, restricted) {
  const name = `ADVANCED_TOKEN_MOVEMENT.SettingsSections.${section.label}`;
  game.settings.registerMenu(MODULE_ID, key, {
    name: `${name}.Name`,
    label: `${name}.Label`,
    hint: `${name}.Hint`,
    icon: section.icon,
    restricted,
    type
  });
}

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
class SectionConfigMenu extends ScrollableSettingsMixin(HandlebarsApplicationMixin(ApplicationV2)) {
  static DEFAULT_OPTIONS = {
    classes: ["form", "advanced-token-movement-section-menu"],
    tag: "form",
    position: { width: 520 },
    window: { contentClasses: ["standard-form"], resizable: true },
    actions: { resetDefaults: SectionConfigMenu.#resetDefaults },
    form: { handler: SectionConfigMenu.#onSubmit, closeOnSubmit: true }
  };

  static PARTS = {
    config: { template: "modules/advanced-token-movement/templates/settingsSectionMenu.hbs" },
    footer: { template: "templates/generic/form-footer.hbs" }
  };

  async _prepareContext(options = {}) {
    const entries = sectionEntries(this.constructor.section);
    if (options.resetDefaults) {
      for (const entry of entries) entry.value = game.settings.settings.get(entry.field.name).default;
    }
    const jumpScale = entries.find((entry) => entry.field.name === `${MODULE_ID}.${SCALE_JUMP_FACTOR}`);
    if (jumpScale) {
      const { name, label, hint } = jumpScale.field;
      jumpScale.field = new foundry.data.fields.NumberField({
        required: true, min: 0, max: 100, step: 1, label, hint
      });
      jumpScale.field.name = name;
      jumpScale.value = Math.round((jumpScale.value - 1) * 100);
    }
    const viewportDetection = entries.find((entry) => entry.field.name === VIEWPORT_DETECTION_FRACTION);
    if (viewportDetection) {
      const { name, label, hint } = viewportDetection.field;
      viewportDetection.field = new foundry.data.fields.NumberField({
        required: true, min: 10, max: 100, step: 1, label, hint
      });
      viewportDetection.field.name = name;
      viewportDetection.value = Math.round(viewportDetection.value * 100);
    }
    const gridPathVisibility = entries.find((entry) => entry.field.name === GRID_PATH_VISIBILITY);
    if (gridPathVisibility) {
      const { name, label, hint } = gridPathVisibility.field;
      gridPathVisibility.field = new foundry.data.fields.NumberField({
        required: true, min: 0, max: 100, step: 1, label, hint
      });
      gridPathVisibility.field.name = name;
      gridPathVisibility.value = Math.round(gridPathVisibility.value * 100);
    }
    const movementModeEntries = this.constructor.section.key === "movement"
      ? entries.filter((entry) => MOVEMENT_MODE_KEYS.has(entry.field.name)) : [];
    const isCamera = this.constructor.section.key === "camera";
    const panSpeedEntries = isCamera
      ? entries.filter((entry) => CAMERA_PAN_SPEED_KEYS.has(entry.field.name)) : [];
    const panScopeEntries = isCamera
      ? entries.filter((entry) => CAMERA_PAN_SCOPE_KEYS.has(entry.field.name)) : [];
    const dragZoomEntries = isCamera
      ? entries.filter((entry) => CAMERA_DRAG_ZOOM_KEYS.has(entry.field.name)) : [];
    const zoomPaddingEntry = isCamera
      ? entries.find((entry) => entry.field.name === `${MODULE_ID}.cameraPanPadding`) : undefined;
    const trailingEntries = isCamera
      ? entries.filter((entry) => entry.field.name === `${MODULE_ID}.cameraZoomSpeed`) : [];
    const groupedEntries = new Set([
      ...movementModeEntries, ...panSpeedEntries, ...panScopeEntries, ...dragZoomEntries,
      viewportDetection, zoomPaddingEntry, ...trailingEntries
    ]);
    return {
      rootId: this.id,
      movementModeEntries,
      entries: entries.filter((entry) => !groupedEntries.has(entry)),
      panSpeedEntries,
      dragZoomEntries,
      panScopeEntries,
      viewportDetectionEntry: viewportDetection,
      zoomPaddingEntry,
      trailingEntries,
      buttons: [
        { type: "button", action: "resetDefaults", icon: "fa-solid fa-rotate-left", label: "SETTINGS.Reset" },
        { type: "submit", icon: "fa-solid fa-save", label: "SETTINGS.Save" }
      ]
    };
  }

  static #resetDefaults() {
    return this.render({ resetDefaults: true });
  }

  static async #onSubmit(_event, _form, formData) {
    const allowed = new Set(sectionEntries(this.constructor.section).map((entry) => entry.field.name));
    let requiresClientReload = false;
    let requiresWorldReload = false;
    for (const [id, input] of Object.entries(formData.object)) {
      if (!allowed.has(id)) throw new Error(`Unexpected or unauthorized setting: ${id}`);
      const setting = game.settings.settings.get(id);
      let value = input;
      if (id === `${MODULE_ID}.${SCALE_JUMP_FACTOR}`) {
        const percentage = Number(input);
        if ((typeof input !== "number" && (typeof input !== "string" || !input.trim()))
          || !Number.isInteger(percentage) || percentage < 0 || percentage > 100)
          throw new Error("Jump scale percentage must be an integer between 0 and 100.");
        value = 1 + percentage / 100;
      }
      if (id === VIEWPORT_DETECTION_FRACTION) {
        const percentage = Number(input);
        if ((typeof input !== "number" && (typeof input !== "string" || !input.trim()))
          || !Number.isInteger(percentage) || percentage < 10 || percentage > 100)
          throw new Error("Nearby token range must be an integer percentage between 10 and 100.");
        value = percentage / 100;
      }
      if (id === GRID_PATH_VISIBILITY) {
        const percentage = Number(input);
        if ((typeof input !== "number" && (typeof input !== "string" || !input.trim()))
          || !Number.isInteger(percentage) || percentage < 0 || percentage > 100)
          throw new Error("Grid path visibility must be an integer percentage between 0 and 100.");
        value = percentage / 100;
      }
      const priorValue = game.settings.get(setting.namespace, setting.key, { document: true })?._source.value;
      const updated = await game.settings.set(setting.namespace, setting.key, value, { document: true });
      if (priorValue === updated?._source.value) continue;
      requiresClientReload ||= setting.scope !== "world" && setting.requiresReload;
      requiresWorldReload ||= setting.scope === "world" && setting.requiresReload;
    }
    if (requiresClientReload || requiresWorldReload) {
      await foundry.applications.settings.SettingsConfig.reloadConfirm({ world: requiresWorldReload });
    }
  }
}

function setupSettingsSections() {
  const settings = Array.from(game.settings.settings.values()).filter((setting) =>
    setting.namespace === MODULE_ID && setting.config
  );
  for (const section of SETTINGS_MENUS) {
    if (section.menuClass) {
      registerSettingsMenu(section.key, section, section.menuClass, section.restricted);
      continue;
    }
    const members = settings.filter((setting) => matchesSection(section, setting.key));
    if (!members.length) continue;
    class Menu extends SectionConfigMenu {
      static section = section;
      static DEFAULT_OPTIONS = {
        id: `advanced-token-movement-${section.key}-settings`,
        window: { title: `ADVANCED_TOKEN_MOVEMENT.SettingsSections.${section.label}.Title` }
      };
    }
    registerSettingsMenu(`${section.key}Settings`, section, Menu,
      members.every((setting) => setting.scope === "world"));
  }
  Hooks.on("renderSettingsConfig", (_app, element) => {
    // Keep settings configurable for the native field builder, but remove their top-level controls.
    const panel = element.querySelector(`[data-category="${MODULE_ID}"]`);
    if (!panel) return;
    for (const row of panel.querySelectorAll(".form-group")) {
      const name = row.querySelector(`[name^="${MODULE_ID}."]`)?.getAttribute("name");
      if (!name) continue;
      const key = name.slice(MODULE_ID.length + 1);
      if (SETTINGS_MENUS.some((section) => matchesSection(section, key))) row.remove();
    }
  });
}

export { setupSettingsSections };
