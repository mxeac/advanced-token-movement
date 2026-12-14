import { MovementIconRenderer } from "../../pixi/movementIcons.mjs";
import { drawHexHistoryTiles } from "../../pixi/hex/drawHexTilesLarge.mjs";
import { PathRenderer } from "../../pixi/path.mjs";
import { getHistoryColorConfig, rgbIntToRGBA } from "../../settings/gridColor.mjs";
import { getTokenGrid, getTokenGridScale } from "../../utils/tokenGrid.mjs";
import { TokenGridPainter } from "./tokenPathGraphicsHandler.mjs";

function historyPaths(token, history) {
  const paths = [];
  let path;
  for (const waypoint of history) {
    const action = CONFIG.Token.movement.actions[waypoint.action]
      ?? CONFIG.Token.movement.actions.displace;
    const center = token.document.getCenterPoint(waypoint);
    const width = waypoint.width ?? token.document.width;
    const height = waypoint.height ?? token.document.height;
    const shape = waypoint.shape ?? token.document.shape;
    if (!path || action.teleport || action.visualize === false) {
      path = [];
      paths.push(path);
    }
    const last = path.at(-1);
    if (last && last.center.x === center.x && last.center.y === center.y
      && last.width === width && last.height === height && last.shape === shape) {
      last.mode = waypoint.action;
      continue;
    }
    path.push({
      waypoint,
      center,
      width,
      height,
      shape,
      mode: waypoint.action,
      cost: 0,
      validRange: true
    });
  }
  return paths;
}

function geometryRuns(path) {
  const runs = [];
  for (const point of path) {
    let run = runs.at(-1);
    const previous = run?.at(-1);
    if (!previous || previous.width !== point.width || previous.height !== point.height
      || previous.shape !== point.shape) {
      run = [];
      runs.push(run);
    }
    run.push(point);
  }
  return runs;
}

class HoverMovementHistory {
  constructor(token) {
    this.token = token;
    this.painters = [];
    this.renderers = [];
    this.icons = [];
    this.hexGraphics = [];
    this.replacesRuler = false;
  }

  refresh(available) {
    const token = this.token;
    const history = token.document.movementHistory;
    const movement = token.document.movement;
    const activeMovement = movement?.showRuler && (!["completed", "stopped"].includes(movement.state)
      || token.animationContexts?.has(token.movementAnimationName));
    const planned = Object.keys(token._plannedMovement ?? {}).length > 0;
    const show = available && token.hover && token.visible && token.renderable && token.ruler?.isVisible
      && !token.isDragged && !token._draggerUserId && !activeMovement && !planned
      && history.length > 1;
    this.clear();
    if (!show) return;

    const layer = canvas.layers.find((candidate) => candidate.options?.name === "grid");
    if (!layer) {
      console.warn("Advanced Token Movement | Could not find grid layer for movement history.");
      return;
    }
    layer.sortableChildren = true;
    const config = getHistoryColorConfig();
    const paths = historyPaths(token, history);
    for (const [index, path] of paths.entries()) {
      if (!path.length) continue;
      if (canvas.grid.isHexagonal) {
        const graphics = new PIXI.Graphics();
        graphics.filters = [foundry.canvas.rendering.filters.VisionMaskFilter.create()];
        graphics.zIndex = -2;
        layer.addChild(graphics);
        this.hexGraphics.push(graphics);
        drawHexHistoryTiles(token, config, graphics, path);
      }
      let previous;
      for (const [runIndex, run] of geometryRuns(path).entries()) {
        const geometry = { document: { width: run[0].width, height: run[0].height } };
        const gridSize = getTokenGrid(geometry).size;
        const scale = getTokenGridScale(geometry);
        const painter = new TokenGridPainter(token);
        this.painters.push(painter);
        const centers = run.map((point) => point.center);
        if (!canvas.grid.isHexagonal) {
          const color = rgbIntToRGBA(config.active.rgb, config.active.alpha);
          for (let start = 0; start < run.length; start += 64) {
            const batch = run.slice(start, start + 64);
            const bridge = start ? run[start - 1] : previous;
            const renderer = new PathRenderer(layer, gridSize, {
              colorValid: color, colorInvalid: color,
              tokenSize: run[0].width / scale, tokenHeight: run[0].height / scale
            });
            this.renderers.push(renderer);
            const points = bridge ? [bridge, ...batch] : batch;
            const segments = points.map(({center}) => ({...center, valid: true}));
            const tiles = batch.map(({center}) => ({
              cx: center.x, cy: center.y, valid: true, cornerMask: 0
            }));
            renderer.update(segments, tiles);
          }
        }
        const bridgeCenters = previous ? [previous.center, ...centers] : centers;
        const previousGridSize = previous
          ? getTokenGrid({ document: { width: previous.width, height: previous.height } }).size : gridSize;
        painter._paintReticuleShader(layer, config, gridSize, 1, bridgeCenters, {
          skipFirst: !!previous, firstGridSize: previousGridSize
        });
        const icons = new MovementIconRenderer(layer);
        this.icons.push(icons);
        icons.update(run, centers, gridSize, config.reticule.rgb, config.reticule.alpha,
          index === 0 && runIndex === 0);
        previous = run.at(-1);
      }
    }
    token.ruler.visible = false;
    this.replacesRuler = true;
  }

  clear() {
    for (const painter of this.painters) {
      for (const sprite of painter._reticuleSprites ?? []) destroyFilters(sprite);
      painter.removePaint();
      painter._fillGraphics?.destroy();
    }
    for (const renderer of this.renderers) {
      destroyFilters(renderer.tubeMesh);
      renderer.destroy();
    }
    for (const icons of this.icons) {
      destroyFilters(icons.container);
      icons.destroy();
    }
    for (const graphics of this.hexGraphics) {
      destroyFilters(graphics);
      graphics.destroy();
    }
    this.painters = [];
    this.renderers = [];
    this.icons = [];
    this.hexGraphics = [];
    if (this.replacesRuler && this.token.ruler) this.token.ruler.visible = this.token.ruler.isVisible;
    this.replacesRuler = false;
  }
}

function destroyFilters(displayObject) {
  for (const filter of displayObject?.filters ?? []) filter.destroy();
}

export { historyPaths, HoverMovementHistory };
