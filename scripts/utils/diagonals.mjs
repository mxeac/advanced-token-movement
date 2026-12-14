
import { format } from "./i18n.mjs";

function diagonalStepCost(isDiagonal, parity) {
  if (!isDiagonal || canvas.grid.type !== CONST.GRID_TYPES.SQUARE) return 1;
  switch (canvas.grid.diagonals) {
    case CONST.GRID_DIAGONALS.EQUIDISTANT: return 1;
    case CONST.GRID_DIAGONALS.EXACT: return Math.SQRT2;
    case CONST.GRID_DIAGONALS.APPROXIMATE: return 1.5;
    case CONST.GRID_DIAGONALS.RECTILINEAR: return 2;
    case CONST.GRID_DIAGONALS.ALTERNATING_1: return parity === 0 ? 2 : 1;
    case CONST.GRID_DIAGONALS.ALTERNATING_2: return parity === 0 ? 1 : 2;
    case CONST.GRID_DIAGONALS.ILLEGAL: return Infinity;
    default: throw new Error(format("Errors.UnsupportedDiagonalRule", {
      rule: canvas.grid.diagonals
    }));
  }
}
export {
  diagonalStepCost
};
