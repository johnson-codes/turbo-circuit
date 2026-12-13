# Turbo Circuit

[Play Turbo Circuit](https://johnson-codes.github.io/turbo-circuit/)
Three laps, eight animal drivers and four climbs at Sunburst Stadium. Open the **Garage** to enter a race name (up to 20 characters) and choose a driver, preview their voice, change accessories, pick a car and wheels, and choose paint. Drag the car to rotate it. Clear the field to use the character name. The race name is saved locally and appears on the HUD, in captions and in the results. Voice clips follow your selected driver. Vehicle choices are cosmetic and saved in this browser. Pick Afternoon, Overcast or Rain for the session. Rain reduces cornering grip.

## Run locally

Use Node.js 22.12+ and a browser with WebGL 2. From this directory run `npm ci` on a fresh checkout, then `npm run dev -- --port 5178`. Open http://localhost:5178/. Use `npm run build` for a static build in dist and `npm run preview` to test it.

## Difficulty

Choose Easy, Medium or Hard on the start screen or in the Garage. Medium is the default. Higher levels make rivals faster, more assertive about selecting passing lanes and quicker to recover from hits. Your selection is stored locally.

## Skill goals and records

Finish a race to bank up to three stars. Release a charged drift, land a flip and hit a rival with an item for one star each. Repeated moves and replays do not award extra stars. Solar flare, Aurora and Supernova unlock at 1, 4 and 9 total stars. Cycle turbo colors in the Garage. All colors have identical performance. Stars, color and best times for each difficulty and weather combination are stored locally under `turbo-career-v1`.

During a rollover, press Space or tap the recovery meter when the indicator enters the green section. A perfect recovery returns you to the track at about 83 km/h. If you miss, the car recovers automatically at about 43 km/h.

## Driving

| Input | Action |
| --- | --- |
| W / S or up / down | Accelerate / brake |
| A / D or left / right | Steer across the racing line |
| Space or Shift while steering | Charge a drift, release at 25% or higher for turbo |
| E or tap the item | Use the held item, including in the air |
| Space in the air | Flip for a landing boost. E also works when the slot is empty |
| Hold Q | Glance over your shoulder toward the closest rival without changing course |
| T or the Taunt button | Cycle through the driver’s voiced trash talk |
| Esc or P | Pause / resume or skip the highlights |
| Enter | Start from the title screen |

Hold first place and your driver occasionally looks back and taunts the pack. The driver’s head enlarges and bobs with a giggle when looking back. Hold Q to trigger the look yourself. These glances do not affect steering.

The car follows the course heading. Steer into bends to stay off the barriers. Tuck behind another racer for 1.5 seconds to charge a slipstream boost. Orange ramps launch the car at speed. Choose your item by steering toward the purple drop, orange disc, yellow banana peel or blue shield. The four lanes rotate between rows. Each pickup disappears for four seconds when you or a rival takes it. The other lanes stay available. Use your held item before picking up another.

Press **E** or tap the held item to throw it. Disc, Banana and Slick each get a 2.8-second cinematic launch in the corner of the screen. A hit triggers a 2.7-second slow-motion replay of the other car. Keep steering throughout. A fresh throw takes priority over an older clip.

- **Slick** drops an oil slick behind you for ten seconds or until it spins out a rival.
- **Disc** automatically chases the nearest rival ahead at 106 m/s for up to ten seconds. The throw camera names the target. In first place it targets the closest pursuer.
- **Banana** drops a peel for ten seconds. The first other driver to run over it skids and rolls. Rivals can drop peels on Medium and Hard. Jump over them or use Dash for protection.
- **Dash** gives a 1.05-second turbo and three seconds of shielding.

Hard barrier impacts and high-speed crate collisions trigger a slow-motion rollover. The car recovers automatically. Ordinary scrapes slow you down. Use a shield or turbo to stay protected.

Standings freeze when you cross the line, with remaining distances for racers still on track. Up to three slow-motion highlights play automatically. Use Results to skip, or Highlights on the results screen to replay them. The replay is stored in memory until you leave the results or start a new race.

## Source and assets

- `world.js`, `fans.js` and `environment.js` build the track, vehicles, crowd, lighting, weather and landscape with Three.js.
- `main.js` handles the simulation, camera, controls and UI. `garage.js` handles vehicle customization.
- `replay.js` samples driver positions, rotations and track objects at approximately 20 Hz and selects highlight clips.
- `expression.js` animates glances, blinks, dialogue, smirks and impact reactions. The in-race portrait and highlights use the same facial poses.
- `effects.js` handles exhaust flames, speed streaks and the impact camera.
- `audio.js` synthesizes the soundtrack, engines, crowd and effects with Web Audio. `show.js` handles voice cues and confetti.
- The 144 dialogue clips and eight giggles in `public/voices` were synthesized locally using Kokoro-82M v1.0 via kokoro-js and encoded with FFmpeg. Their captions are in `lines.json`. No speech engine or model download is needed during play.
- `index.html` and `style.css` define the overlays. Fontsource packages supply Racing Sans One and Barlow Condensed.

The game runs locally without a database, accounts or remote asset services. To reset the garage, clear the turbo-garage and turbo-name local storage entries for this site.

## GitHub Pages

Run `npm run pages` and commit the updated `docs/` directory alongside source changes. GitHub Pages publishes from `main` under `/docs`.
