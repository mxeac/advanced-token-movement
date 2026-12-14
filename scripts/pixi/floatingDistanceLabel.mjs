function drawFloatingTokenLabel(container, text, { mode } = {}) {
  container.replaceChildren();
  if (!text) return container;
  const label = document.createElement("div");
  label.className = "waypoint-label";
  const action = CONFIG.Token.movement.actions[mode];
  if (action?.img) {
    const icon = document.createElement("div");
    icon.className = "img";
    icon.style.backgroundImage = `url(${JSON.stringify(action.img)})`;
    label.appendChild(icon);
  } else if (action?.icon) {
    const icon = document.createElement("i");
    icon.className = `icon ${action.icon}`;
    label.appendChild(icon);
  }
  const distance = document.createElement("span");
  distance.className = "total-measurement";
  distance.textContent = text;
  label.appendChild(distance);
  container.appendChild(label);
  return container;
}
export {
  drawFloatingTokenLabel
};
