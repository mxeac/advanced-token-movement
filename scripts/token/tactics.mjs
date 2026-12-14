
import { socketlibSocket } from "../socket/_socket.mjs";
async function tacticsBroadcastSetQueuedPositionOffset(tokenId, offset) {
  await socketlibSocket?.executeForEveryone(
    "tacticsHandleSetQueuedPositionOffset",
    tokenId,
    offset
  );
}
function tacticsHandleSetQueuedPositionOffset(tokenId, offset) {
  const token = canvas.tokens?.get(tokenId);
  if (!token) return;
  token.queuedPositionOffset = offset;
}
export {
  tacticsBroadcastSetQueuedPositionOffset,
  tacticsHandleSetQueuedPositionOffset
};
