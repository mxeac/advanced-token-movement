const iconStyles = new Map();
const warnedModes = new Set();
const warnedImages = new Set();
const movementImages = new Map();

function getIconStyle(classes, mode) {
  if (!classes) {
    if (!warnedModes.has(mode)) {
      console.warn(`Advanced Token Movement | No movement icon configured for "${mode}".`);
      warnedModes.add(mode);
    }
    return null;
  }
  if (iconStyles.has(classes)) return iconStyles.get(classes);
  const element = document.createElement("i");
  element.className = classes;
  document.body.appendChild(element);
  let style;
  try {
    const computed = getComputedStyle(element, "::before");
    const glyph = /^"([^"]+)"/.exec(computed.content)?.[1];
    if (glyph) style = { glyph, fontFamily: computed.fontFamily, fontWeight: computed.fontWeight };
  } finally {
    element.remove();
  }
  if (!style) {
    if (!warnedModes.has(mode)) {
      console.warn(`Advanced Token Movement | Could not resolve movement icon for "${mode}": ${classes}`);
      warnedModes.add(mode);
    }
    return null;
  }
  iconStyles.set(classes, style);
  return style;
}

class MovementIconRenderer {
  constructor(layer) {
    this.container = new PIXI.Container();
    this.container.filters = [foundry.canvas.rendering.filters.VisionMaskFilter.create()];
    this.container.filterArea = canvas.app.renderer.screen;
    this.container.zIndex = 101;
    layer.addChild(this.container);
    this.templates = new Map();
  }
  _loadImage(src) {
    let image = movementImages.get(src);
    if (image) return image;
    image = { texture: null, settled: false, promise: null };
    image.promise = foundry.canvas.loadTexture(src).then((texture) => {
      image.texture = texture;
      image.settled = true;
      if (!texture && !warnedImages.has(src)) {
        console.warn(`Advanced Token Movement | Could not load movement icon image "${src}".`);
        warnedImages.add(src);
      }
      return texture;
    }).catch((error) => {
      image.settled = true;
      console.error(`Advanced Token Movement | Movement icon image load failed for "${src}".`, error);
      return null;
    });
    movementImages.set(src, image);
    return image;
  }
  _setImageTexture(sprite, texture, gridSize) {
    const width = texture.orig?.width ?? texture.width;
    const height = texture.orig?.height ?? texture.height;
    if (!width || !height) {
      sprite.visible = false;
      return;
    }
    const scale = gridSize * 0.34 / Math.max(width, height);
    sprite.texture = texture;
    sprite.width = width * scale;
    sprite.height = height * scale;
    sprite.visible = true;
  }
  update(path, centers, gridSize, color, alpha, startingSpace = true) {
    const children = this.container.children;
    for (let i = 0; i < path.length; i++) {
      const isStart = startingSpace && i === 0;
      const mode = isStart ? "starting space" : path[i].mode;
      const action = isStart ? null : CONFIG.Token.movement.actions[mode];
      const img = action?.img;
      let sprite = children[i];
      if (!sprite) {
        sprite = new PIXI.Sprite();
        sprite.anchor.set(0.5);
        this.container.addChild(sprite);
      }
      sprite.position.set(centers[i].x, centers[i].y);
      sprite.tint = color;
      sprite.alpha = alpha;
      if (img) {
        if (sprite._movementIconSource !== img) {
          sprite._movementIconSource = img;
          sprite._movementImagePending = false;
        }
        sprite._movementGridSize = gridSize;
        const image = this._loadImage(img);
        if (image.texture) {
          this._setImageTexture(sprite, image.texture, gridSize);
          continue;
        }
        if (!image.settled && !sprite._movementImagePending) {
          sprite._movementImagePending = true;
          image.promise.then((texture) => {
            if (sprite._movementIconSource !== img) return;
            sprite._movementImagePending = false;
            if (texture) this._setImageTexture(sprite, texture, sprite._movementGridSize);
          });
        }
      } else {
        sprite._movementIconSource = null;
        sprite._movementImagePending = false;
      }
      const classes = isStart ? "fa-solid fa-star" : action?.icon;
      const style = getIconStyle(classes, mode);
      if (!style) {
        sprite.visible = false;
        continue;
      }
      let text = this.templates.get(style);
      if (!text) {
        text = new PIXI.Text(style.glyph, {
          fontFamily: style.fontFamily,
          fontWeight: style.fontWeight,
          fontSize: 64,
          padding: 8,
          fill: 0xffffff
        });
        this.templates.set(style, text);
      }
      const width = text.width;
      const height = text.height;
      const texture = text.texture;
      sprite.texture = texture;
      const scale = gridSize * 0.34 / Math.max(texture.frame.width, texture.frame.height);
      sprite.width = width * scale;
      sprite.height = height * scale;
      sprite.visible = true;
    }
    for (let i = path.length; i < children.length; i++) {
      children[i].visible = false;
      children[i]._movementIconSource = null;
    }
  }
  destroy() {
    for (const sprite of this.container.children) sprite._movementIconSource = null;
    this.container.destroy({ children: true });
    for (const text of this.templates.values()) text.destroy();
    this.templates.clear();
  }
}

export { MovementIconRenderer };
