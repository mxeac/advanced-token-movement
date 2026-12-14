
import { MODULE_ID } from "../constants.mjs";
import { format, localize } from "../utils/i18n.mjs";
import { colorSettings } from "./gridColor.mjs";
import { ScrollableSettingsMixin } from "./scrollableSettingsMixin.mjs";
var { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
var ColorConfigMenu = class _ColorConfigMenu extends ScrollableSettingsMixin(HandlebarsApplicationMixin(ApplicationV2)) {
  static DEFAULT_OPTIONS = {
    classes: ["form"],
    id: "advanced-token-movement-colors",
    tag: "form",
    position: {
      width: 520
    },
    actions: { resetDefaults: _ColorConfigMenu.#resetDefaults },
    form: {
      handler: _ColorConfigMenu.#onSubmit,
      closeOnSubmit: true
    },
    window: {
      contentClasses: ["standard-form"],
      title: "ADVANCED_TOKEN_MOVEMENT.SettingsSections.Color.Title"
    }
  };
  static PARTS = {
    config: {
      template: "modules/advanced-token-movement/templates/colorConfigMenu.hbs"
    },
    footer: {
      template: "templates/generic/form-footer.hbs"
    }
  };
  async _prepareContext(options = {}) {
    const colorSettingsData = colorSettings.map((setting) => {
      const colorSetting = game.settings.settings.get(`${MODULE_ID}.${setting.colorKey}`);
      const opacitySetting = game.settings.settings.get(`${MODULE_ID}.${setting.opacityKey}`);
      if (!colorSetting || !opacitySetting)
        throw new Error(format("Errors.MissingColorSetting", {
          name: localize(setting.nameKey)
        }));
      const name = localize(setting.nameKey);
      const opacityValue = options.resetDefaults ? opacitySetting.default : game.settings.get(MODULE_ID, setting.opacityKey);
      return {
        ...setting,
        name,
        hint: localize(setting.hintKey),
        colorField: colorSetting.type,
        colorLabel: localize("ColorSettings.ColorLabel"),
        colorValue: options.resetDefaults ? colorSetting.default : game.settings.get(MODULE_ID, setting.colorKey),
        opacityField: new foundry.data.fields.NumberField({
          required: true,
          nullable: false,
          min: 0,
          max: 100,
          step: 1
        }),
        opacityLabel: format("ColorSettings.OpacityName", { name }),
        opacityValue: Math.round(opacityValue * 100)
      };
    });
    return {
      rootId: this.id,
      colorSettingsData,
      buttons: [
        { type: "button", action: "resetDefaults", icon: "fa-solid fa-rotate-left", label: "SETTINGS.Reset" },
        { type: "submit", icon: "fa-solid fa-save", label: localize("SettingsSections.Color.Save") }
      ]
    };
  }
  static #resetDefaults() {
    return this.render({ resetDefaults: true });
  }
  static async #onSubmit(_event, _form, formData) {
    const settings = foundry.utils.expandObject(formData.object);
    const opacityKeys = new Set(colorSettings.map((setting) => setting.opacityKey));
    for (let [k, v] of Object.entries(settings)) {
      const value = opacityKeys.has(k) ? Number(v) / 100 : v;
      await game.settings.set(MODULE_ID, k, value);
    }
  }
};
export {
  ColorConfigMenu
};
