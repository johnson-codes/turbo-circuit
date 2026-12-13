# Turbo Circuit

Three laps, eight animal drivers and four climbs at Sunburst Stadium. Open the **Garage** to enter a race name (up to 20 characters) and choose a driver, preview their voice, change accessories, pick a kart and tires, and choose paint. Drag the kart to rotate it. Clear the field to use the character name. The race name is saved locally and appears on the HUD, in captions and in the results. Voice clips follow your selected driver. Vehicle choices are cosmetic and saved in this browser. Pick Afternoon, Overcast or Rain for the session. Rain reduces cornering grip.

## Run locally

Use Node.js 22.12+ and a browser with WebGL 2. From this directory run `npm ci` on a fresh checkout, then `npm run dev -- --port 5178`. Open http://localhost:5178/. Use `npm run build` for a static build in dist and `npm run preview` to test it.

## Driving

| Input | Action |
| --- | --- |
| W / S or up / down | Accelerate / brake |
| A / D or left / right | Steer across the racing line |
| Space or Shift while steering | Charge a drift, release at 25% or higher for turbo |
| E | Use a pickup or flip midair for a landing boost |
| Hold Q | Glance over your shoulder toward the closest rival without changing course |
| T or the Taunt button | Cycle through the driver’s voiced trash talk |
| Esc or P | Pause / resume or skip the highlights |
| Enter | Start from the title screen |

The kart follows the course heading. Steer into bends to stay off the barriers. Tuck behind another racer for a second to charge a slipstream boost. Orange ramps launch the kart at speed. Mystery cubes grant Turbo, Shield or Pulse. Pulse slows rivals within 75 metres. Turbo and Shield let you break through crates without losing speed.

Hard barrier impacts and high-speed crate collisions trigger a slow-motion rollover. The kart recovers automatically. Ordinary scrapes slow you down. Use a shield or turbo to stay protected.

Standings freeze when you cross the line, with remaining distances for racers still on track. Up to three slow-motion highlights play automatically. Use Results to skip, or Highlights on the results screen to replay them. The replay is stored in memory until you leave the results or start a new race.

## Source and assets

- `world.js`, `fans.js` and `environment.js` build the track, vehicles, crowd, lighting, weather and landscape with Three.js.
- `main.js` handles the simulation, camera, controls and UI. `garage.js` handles vehicle customization.
- `replay.js` samples driver positions, rotations and track objects at approximately 20 Hz and selects highlight clips.
- `expression.js` animates glances, blinks, dialogue, smirks and impact reactions. The in-race portrait and highlights use the same facial poses.
- `effects.js` handles exhaust flames, speed streaks and the impact camera.
- `audio.js` synthesizes the soundtrack, engines, crowd and effects with Web Audio. `show.js` handles voice cues and confetti.
- The 96 dialogue clips in `public/voices` were synthesized locally using Kokoro-82M v1.0 via kokoro-js and encoded with FFmpeg. Their captions are in `lines.json`. No speech engine or model download is needed during play.
- `index.html` and `style.css` define the overlays. Fontsource packages supply Racing Sans One and Barlow Condensed.

The game runs locally without a database, accounts or remote asset services. To reset the garage, clear the turbo-garage and turbo-name local storage entries for this site.
