# Advanced Token Movement

Adds movement previews, pathfinding, and camera controls to Foundry Virtual Tabletop, with additional dnd5e movement support.

## Requirements

- Foundry Virtual Tabletop 14 or later

## Installation

Use this manifest URL in Foundry's module installer:

https://github.com/mxeac/advanced-token-movement/releases/latest/download/module.json

Enable **Advanced Token Movement** in the world and reload the world.

## Features

### Movement Modes

Choose separate movement modes for combat and exploration in **Movement Settings**:

- **Tactical:** Preview the path while dragging, then move when the token is dropped.
- **Exploration:** Move the token as it is dragged.
- **Disabled:** Use Foundry's normal movement behavior.

The defaults are Tactical in combat and Exploration outside combat. Advanced movement applies to a single dragged token on square and hex grids; other drags use Foundry's normal behavior.

### Paths and Movement Range

- See reachable spaces, the current path, movement markers, and out-of-range areas while dragging.
- Automatically find a path around obstacles, or draw a path by dragging.
- Account for walls, terrain costs, and token movement history.
- Show a token's traveled path by hovering over it.
- Allow players to move beyond their range with **Unlimited Movement**. GMs can always move beyond range.

For dnd5e creatures, the module uses available movement types and speeds, including jump run-up and occupied-space rules. Speeds and jump run-up distances are converted to the scene's units when dnd5e recognizes them.

### Keyboard Controls

These bindings can be changed in Foundry's keybinding settings:

- **P:** Toggle auto pathing.
- **B:** Toggle the bonus movement range.
- **Tab / Shift+Tab:** Cycle movement types while dragging.

Hold **Shift** when starting a drag to use Foundry's normal token dragging.

### Previews and Appearance

Configure whether to show other users' tactical previews and grid paths, including path opacity. **Color Settings** controls the colors and opacity of paths, movement history, markers, reachable areas, and out-of-range areas.

**Animation Settings** controls token movement speed and jump scaling. **Audio Settings** configures grid selection, movement-type, and teleport sounds.

### Camera

**Camera Settings** provides smooth panning and zooming, optional zoom while dragging, and controls for automatically following moving tokens in and out of combat. It also controls framing padding, nearby token range, and pan and zoom speeds.

The previous zoom is restored after dragging unless the camera was moved manually.

## Permissions and Compatibility

Token movement uses the normal Foundry permissions for controlling and updating tokens. Movement modes, range limits, and animation settings are world settings; camera, color, and audio preferences are client settings.

Wildcard movement sounds require an active GM to resolve. The module warns when Terrain Mapper is active because the two are currently incompatible.
