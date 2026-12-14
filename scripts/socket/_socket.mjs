
import { MODULE_ID } from "../constants.mjs";
import {
  handleDragEnd,
  handleMovementInterrupted,
  handleSetDraggerUserId,
  handleTokenDragCancel
} from "../token/advancedToken.mjs";
import { explorationHandleJumpTo } from "../token/exploration.mjs";
import { handleBroadcastPaint } from "../token/graphics/tokenPathGraphicsHandler.mjs";
import { tacticsHandleStartPreview } from "../token/preview/tokenPreviewPathHandler.mjs";
import { tacticsHandleSetQueuedPositionOffset } from "../token/tactics.mjs";
import { resolveWildcardMatches } from "../utils/resolveWildcard.mjs";
import { NativeSocket } from "./nativeSocket.mjs";
var socketlibSocket;
var socketFunctions = {
  handleBroadcastPaint,
  handleSetDraggerUserId,
  tacticsHandleSetQueuedPositionOffset,
  tacticsHandleStartPreview,
  explorationHandleJumpTo,
  resolveWildcardMatches,
  handleDragEnd,
  handleMovementInterrupted,
  handleTokenDragCancel
};
var setupSocket = () => {
  socketlibSocket = new NativeSocket(MODULE_ID);
  for (const [name, fn] of Object.entries(socketFunctions)) {
    socketlibSocket.register(name, fn);
  }
};
export {
  setupSocket,
  socketFunctions,
  socketlibSocket
};
