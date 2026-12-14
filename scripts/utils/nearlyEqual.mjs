
function nearlyEqual(a, b, epsilon = 1e-3) {
  return Math.abs(a - b) < epsilon;
}
export {
  nearlyEqual
};
