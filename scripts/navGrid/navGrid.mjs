
import {
  expandSegmentEndpointsInPlace,
  LocalSweepPolygon
} from "../localSweepPolygon.mjs";
import { getRowsCol } from "../utils/rowsCols.mjs";
var NavGrid = class {
  _navGrid = [];
  _components;
  mayConnect(from, to) {
    const rows = this._navGrid.length;
    const cols = this._navGrid[0]?.length ?? 0;
    if (!this.getNavCell(from) || !this.getNavCell(to)) return false;
    if (!this._components) {
      const parents = Int32Array.from({ length: rows * cols }, (_, i) => i);
      const root = (index) => {
        while (parents[index] !== index) {
          parents[index] = parents[parents[index]];
          index = parents[index];
        }
        return index;
      };
      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
          const cell = this._navGrid[i]?.[j];
          if (!cell) continue;
          for (const neighbor of cell.connections) {
            if (!this.getNavCell(neighbor)) continue;
            parents[root(i * cols + j)] = root(neighbor.i * cols + neighbor.j);
          }
        }
      }
      for (let i = 0; i < parents.length; i++) parents[i] = root(i);
      this._components = parents;
    }
    return this._components[from.i * cols + from.j] === this._components[to.i * cols + to.j];
  }
  getNavGrid() {
    return this._navGrid;
  }
  getNavCell(coords) {
    return this._navGrid[coords.i]?.[coords.j];
  }
  _buildId = 0;
  rebuildNavGrid() {
    const buildId = ++this._buildId;
    const grid = canvas?.grid;
    const { ROWS, COLS } = getRowsCol();
    const newNavGrid = Array.from(
      Array(ROWS),
      () => new Array(COLS)
    );
    for (let i = 0; i < ROWS; ++i) {
      for (let j = 0; j < COLS; ++j) {
        if (buildId !== this._buildId) return;
        const current = { i, j };
        newNavGrid[i][j] = { offset: current, connections: [] };
        const neighbors = grid.getAdjacentOffsets(current);
        for (const { j: nx, i: ny } of neighbors) {
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          const worldFrom = grid.getCenterPoint(current);
          const worldTo = grid.getCenterPoint({ j: nx, i: ny });
          expandSegmentEndpointsInPlace(worldFrom, worldTo, 10);
          const collision = LocalSweepPolygon.testCollision(
            worldFrom,
            worldTo,
            {
              type: "move",
              mode: "any",
              edgeTypes: {
                wall: { mode: 1, priority: -Infinity },
                innerBounds: { mode: 2, priority: -Infinity }
              }
            }
          );
          if (collision) continue;
          newNavGrid[i][j].connections.push({ i: ny, j: nx });
        }
      }
    }
    if (buildId === this._buildId) {
      this._navGrid = newNavGrid;
      this._components = void 0;
      this._notify();
    }
  }
  updateNavGridForCells(cells) {
    if (!this._navGrid.length) this.rebuildNavGrid();
    const grid = canvas.grid;
    for (const { row: i, col: j } of cells) {
      const cell = this._navGrid[i]?.[j];
      if (!cell) continue;
      for (const { i: ni, j: nj } of grid.getAdjacentOffsets({ i, j })) {
        if (ni < 0 || nj < 0 || ni >= this._navGrid.length || nj >= this._navGrid[0].length)
          continue;
        const worldFrom = grid.getCenterPoint(cell.offset);
        const worldTo = grid.getCenterPoint({ i: ni, j: nj });
        expandSegmentEndpointsInPlace(worldFrom, worldTo, 10);
        const blocked = LocalSweepPolygon.testCollision(worldFrom, worldTo, {
          type: "move",
          mode: "any",
          edgeTypes: {
            wall: { mode: 1, priority: -Infinity },
            innerBounds: { mode: 2, priority: -Infinity }
          }
        });
        const hasConn = cell.connections.some((o) => o.i === ni && o.j === nj);
        if (!blocked && !hasConn) {
          cell.connections.push({ i: ni, j: nj });
        } else if (blocked && hasConn) {
          cell.connections = cell.connections.filter(
            (o) => o.i !== ni || o.j !== nj
          );
        }
        const peer = this._navGrid[ni][nj];
        if (!peer) continue;
        const peerHas = peer.connections.some((o) => o.i === i && o.j === j);
        if (!blocked && !peerHas) {
          peer.connections.push({ i, j });
        } else if (blocked && peerHas) {
          peer.connections = peer.connections.filter(
            (o) => o.i !== i || o.j !== j
          );
        }
      }
    }
    this._components = void 0;
    this._notify();
  }
  _notify() {
    canvas?.tokens?.placeables.forEach((t) => {
      t.pathStateManager.initBaseReach({ force: true });
    });
  }
};
var navGrid = new NavGrid();
export {
  NavGrid,
  navGrid
};
