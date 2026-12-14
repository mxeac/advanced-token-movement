
function getFillColorAlpha(totalMovementCost, currentCost, ranges, _maxRange, config, validRange, uncapped) {
  const inCurrentPath = currentCost !== null;
  const unreachableOnPath = totalMovementCost === null;
  if (inCurrentPath) {
    if (!validRange) {
      return {
        rgb: config.invalid.rgb,
        alpha: config.invalid.alpha
      };
    } else {
      return {
        rgb: config.active.rgb,
        alpha: config.active.alpha
      };
    }
  } else if (unreachableOnPath) {
    return {
      rgb: config.unreachable.rgb,
      alpha: config.unreachable.alpha
    };
  } else {
    if (!ranges?.length) {
      return {
        rgb: config.invalid.rgb,
        alpha: config.invalid.alpha
      };
    }
    const match = ranges.find((r) => totalMovementCost <= r.value);
    if (match)
      return {
        rgb: match.rgb,
        alpha: match.a
      };
    else if (uncapped) {
      return ranges[0] ? { rgb: ranges[0].rgb, alpha: ranges[0].a } : {
        rgb: config.available.rgb,
        alpha: config.available.alpha
      };
    }
    return {
      rgb: config.invalid.rgb,
      alpha: config.invalid.alpha
    };
  }
}
export {
  getFillColorAlpha
};
