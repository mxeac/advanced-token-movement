
function getDeltaSeconds() {
  return (canvas?.app?.ticker.deltaMS ?? 16.666) * 1e-3;
}
export {
  getDeltaSeconds
};
