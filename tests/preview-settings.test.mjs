import assert from "node:assert/strict";
import test from "node:test";

const id = "advanced-token-movement.gridPathVisibility";
const viewportId = "advanced-token-movement.viewportDetectionFraction";
const jumpId = "advanced-token-movement.jumpScaling";
const values = new Map([[id, 0.65], [viewportId, 0.6], [jumpId, 1.25]]);
const settings = new Map([
  [id, { namespace: "advanced-token-movement", key: "gridPathVisibility", config: true, default: 0.5 }],
  [viewportId, { namespace: "advanced-token-movement", key: "viewportDetectionFraction", config: true, default: 0.6 }],
  [jumpId, { namespace: "advanced-token-movement", key: "jumpScaling", config: true, default: 1.25 }]
]);
const menus = new Map();
globalThis.game = {
  settings: {
    settings,
    registerMenu: (_namespace, key, menu) => menus.set(key, menu),
    get: (namespace, key, options) => {
      const value = values.get(`${namespace}.${key}`);
      return options?.document ? { _source: { value } } : value;
    },
    set: async (namespace, key, value) => {
      values.set(`${namespace}.${key}`, value);
      return { _source: { value } };
    }
  }
};
globalThis.Hooks = { on() {} };
globalThis.foundry = {
  applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: (Base) => Base },
    settings: {
      SettingsConfig: class {
        _prepareCategoryData() {
          return {
            "advanced-token-movement": {
              entries: [...settings.keys()].map((name) => ({
                field: { name, label: "Setting", hint: "Hint" }, value: values.get(name)
              }))
            }
          };
        }
      }
    }
  },
  data: {
    fields: {
      NumberField: class {
        constructor(options) { Object.assign(this, options); }
      }
    }
  }
};

const { setupSettingsSections } = await import("../scripts/settings/settingsSections.mjs");
setupSettingsSections();
const Menu = menus.get("previewsSettings").type;
const submit = Object.getPrototypeOf(Menu).DEFAULT_OPTIONS.form.handler;

test("visibility displays existing values and defaults as percentages", async () => {
  values.set(id, 0.65);
  const menu = new Menu();
  const { entries } = await menu._prepareContext();
  assert.equal(entries[0].value, 65);
  assert.deepEqual(
    [entries[0].field.min, entries[0].field.max, entries[0].field.step],
    [0, 100, 1]
  );
  const reset = await menu._prepareContext({ resetDefaults: true });
  assert.equal(reset.entries[0].value, 50);
  assert.equal(values.get(id), 0.65);
});

test("visibility saves percentages as fractions and rejects invalid values", async () => {
  const menu = new Menu();
  for (const [percent, expected] of [[0, 0], [12, 0.12], [65, 0.65], [100, 1]]) {
    await submit.call(menu, null, null, { object: { [id]: percent } });
    assert.equal(values.get(id), expected);
  }
  for (const invalid of [-1, 101, 12.5, ""]) {
    await assert.rejects(submit.call(menu, null, null, { object: { [id]: invalid } }));
    assert.equal(values.get(id), 1);
  }
});

test("nearby range and jump scaling accept one-percent increments", async () => {
  for (const [section, key, percent, expected] of [
    ["cameraSettings", viewportId, 63, 0.63],
    ["animationSettings", jumpId, 26, 1.26]
  ]) {
    const Type = menus.get(section).type;
    const menu = new Type();
    const context = await menu._prepareContext();
    const entry = context.viewportDetectionEntry ?? context.entries[0];
    assert.equal(entry.field.step, 1);
    await submit.call(menu, null, null, { object: { [key]: percent } });
    assert.equal(values.get(key), expected);
  }
});
