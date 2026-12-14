
import { format } from "./i18n.mjs";

function wrapMethod(object, key, wrapper) {
  const original = object[key];
  if (typeof original !== "function")
    throw new Error(format("Errors.MissingFoundryMethod", { method: key }));
  object[key] = function(...args) {
    return wrapper.call(this, original.bind(this), ...args);
  };
}
export {
  wrapMethod
};
