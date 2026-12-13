# Turbo Circuit

Race as Pip the fox against seven computer-controlled animals at Sunburst Stadium. One race runs for three laps. Standings freeze when Pip crosses the line, with remaining distances for racers still on track.

## Run locally

Use Node.js 22.12+ and a browser with WebGL 2. From this directory run `npm ci` on a fresh checkout, then `npm run dev -- --port 5178`. Open http://localhost:5178/. Use `npm run build` for a static build in dist and `npm run preview` to test it.

## Driving

| Input | Action |
| --- | --- |
| W / S or up / down | Accelerate / brake |
| A / D or left / right | Steer across the racing line |
| Space or Shift while steering | Charge a drift, release at 25% or higher for turbo |
| E | Use a pickup, or flip midair for a landing boost |
| Esc or P | Pause / resume |
| Enter | Start from the title screen |

The kart follows the course heading. Countersteer through bends to stay off the barriers. Orange ramps launch the kart at speed. Mystery cubes grant Turbo, Shield or Pulse. Pulse slows rivals within 75 metres. Turbo and Shield let you break through crates without losing speed. Touch controls appear on coarse-pointer devices. Landscape is recommended.

## Source

- `world.js` builds the track, stadium, karts and props in Three.js.
- `main.js` handles the race simulation, camera, controls and UI.
- `audio.js` synthesizes the soundtrack, engine, crowd and effects with Web Audio.
- `index.html` and `style.css` define the overlays.

All models and effects are generated locally. Fontsource packages supply Racing Sans One and Barlow Condensed. No database, accounts or remote asset calls are used. Race state lasts for the current page session.
