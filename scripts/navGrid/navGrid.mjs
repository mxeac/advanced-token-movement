
import {
  expandSegmentEndpointsInPlace,
  LocalSweepPolygon
} from "../localSweepPolygon.mjs";
import { centerPointInto } from "../utils/centerPointInto.mjs";
import { getNeighborOffsets } from "../utils/getNeighbours.mjs";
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
    const isHexagonal = !!grid.isHexagonal;
    const worldFrom = { x: 0, y: 0 };
    const worldTo = { x: 0, y: 0 };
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
        const neighbors = getNeighborOffsets(j, i, isHexagonal);
        for (const dir of neighbors) {
          const nx = current.j + dir.j;
          const ny = current.i + dir.i;
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          centerPointInto(current, worldFrom, grid);
          centerPointInto({ j: nx, i: ny }, worldTo, grid);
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
    const isHex = !!grid.isHexagonal;
    const worldFrom = { x: 0, y: 0 };
    const worldTo = { x: 0, y: 0 };
    for (const { row: i, col: j } of cells) {
      const cell = this._navGrid[i]?.[j];
      if (!cell) continue;
      for (const d of getNeighborOffsets(j, i, isHex)) {
        const ni = i + d.i, nj = j + d.j;
        if (ni < 0 || nj < 0 || ni >= this._navGrid.length || nj >= this._navGrid[0].length)
          continue;
        centerPointInto(cell.offset, worldFrom, grid);
        centerPointInto({ i: ni, j: nj }, worldTo, grid);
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
