
import { socketlibSocket } from "../socket/_socket.mjs";
async function explorationBroadcastJumpTo(tokenId, offset) {
  await socketlibSocket?.executeForEveryone(
    "explorationHandleJumpTo",
    tokenId,
    offset
  );
}
function explorationHandleJumpTo(tokenId, offset) {
  const token = canvas.tokens?.get(tokenId);
  if (!token) return;
  token.jumpHandler.enqueueJumps([offset], false, true);
  token.queuedPositionOffset = offset;
}
export {
  explorationBroadcastJumpTo,
  explorationHandleJumpTo
};
