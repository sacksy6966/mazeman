# MAZEMAN — 3D VR Arcade Maze for Meta Quest 3S

A retro-industrial 3D Pac-Man-style maze-chase game built with **Three.js** and **WebXR** — zero installs or heavy game engines needed. Runs directly in the **Meta Quest 3S Browser** (with both **First-Person** and **Tabletop Diorama** VR views!) and in any desktop browser.

Three.js (`0.170.0`) is bundled locally in `vendor/three/`, so the game runs 100% offline.

---

## Rogue Robots (Not Ghosts!)

Four retro-industrial tracked sentinel bots patrol the foundry and hunt you down:

| Robot | Color | Style | Behavior |
|---|---|---|---|
| **RIVET** | Crimson | Heavy tank-bot with twin exhaust stacks | **Chaser** — locks straight onto your tile |
| **CLANK** | Safety Orange | Wide loader-bot with rotating amber beacon | **Ambusher** — predicts 4 tiles ahead of you |
| **SPARK** | Electric Magenta | Radar relay-bot with twin spinning dishes | **Flanker** — coordinates a pincer with Rivet |
| **SPROCKET** | Acid Lime | Cyclops gear-bot with spinning cog collar | **Patroller** — chases when far, peels off up close |

Grab an **Overcharge Power Core** in any corner to short-circuit the robots (they flash ice-blue/white, spark, and jitter). Smash them to earn escalating combos (`+200`, `+400`, `+800`, `+1600`) — scrapped robots break into a hovering **core drone** that races back to the Assembly Bay to rebuild!

---

## Quick Start

### Desktop Browser
```powershell
python serve.py
```
Then open **http://localhost:8000** in Chrome, Edge, or Firefox.

### Meta Quest 3S (Recommended: Wi-Fi HTTPS)
Meta Quest Browser requires HTTPS (or `localhost`) for WebXR.

1. (One-time if needed) Install `cryptography` so Python can create a local self-signed cert:
   ```powershell
   pip install cryptography
   ```
2. Start the HTTPS server:
   ```powershell
   python serve.py --https
   ```
3. In your **Meta Quest 3S Browser**, open the `https://<YOUR-PC-IP>:8443` address printed in the terminal.
4. Click **Advanced → Proceed** on the local certificate warning.
5. Click **ENTER VR (QUEST 3S)**!

### Meta Quest 3S (Alternative: USB Cable + ADB)
If you have Developer Mode & `adb` installed:
```powershell
python serve.py
adb reverse tcp:8000 tcp:8000
```
Then open **http://localhost:8000** directly inside the Meta Quest 3S Browser.

---

## Controls

### Meta Quest 3S (Touch Plus Controllers)
- **Left Thumbstick:** Move (in 1st-Person, head-relative projected onto the floor plane with corridor-assist; in Tabletop, matches the rotated table view)
- **Right Thumbstick Left/Right:** Snap Turn (`45°` default) or Smooth Turn; rotates table in Tabletop view
- **Y (Left) or B (Right):** Toggle **First-Person ↔ Tabletop Diorama** perspective
- **X (Left):** Toggle Comfort Vignette
- **A (Right):** Pause / Resume (or Start on menus)
- **Trigger:** Start / Restart on menus
- **Grip (Left or Right):** Exit anytime — Playing → Pause → Title Screen → Exit VR

### First-Person VR Extras
- Look down at your **left controller** for a diegetic **wrist radar** showing the full maze, a cyan look-direction cone, remaining bolts, Power Cores, rogue robots, score, lives, and Overcharge bar!
- In **Tabletop Diorama** mode, the glowing holo-arcade maze hovers in front of you with a floating scoreboard behind it.

### Desktop Keyboard & Mouse
- **First-Person:** `W`/`S` or `↑`/`↓` move forward/backward relative to where you're facing • `A`/`D` or `←`/`→` smoothly turn 90° left/right **and** steer into that corridor • `Q`/`E` or mouse drag look freely without changing direction
- **Tabletop:** `WASD` / `Arrow Keys` move relative to the table camera angle • Mouse drag orbits the table
- **`V`:** Toggle **First-Person ↔ Tabletop** view
- **`C`:** Toggle Comfort Vignette
- **`T`:** Toggle Snap Turn ↔ Smooth Turn
- **`M`:** Toggle Audio Mute
- **`P` / `Esc`:** Pause / Resume (press **`Esc` again while paused**, or click **EXIT**, to return to the Title Screen anytime)
- **`Enter` / `Space`:** Start / Restart

---

## Project Structure
- `index.html`, `styles.css` — Entry point and retro-industrial HUD overlays
- `src/config.js` — Tunable speeds, themes, robot roster, timing, and comfort defaults
- `src/maze.js` — Symmetric `19×21` industrial maze layout, warp tunnels, and BFS pathfinding
- `src/models.js` — Procedural PBR canvas textures, maze world, Mazeman hero, 4 unique Rogue Robots, particles, and floating popups
- `src/audio.js` — Procedural Web Audio API synthesizer (no external audio files)
- `src/hud.js` — Diegetic VR wrist radar, tabletop holo-scoreboard, and minimap renderer
- `src/game.js` — Simulation engine (state machine, corner-assist movement, bot AI, scoring, combos)
- `src/main.js` — Three.js WebXR session manager, dual camera rigs, controllers, and loop
- `serve.py` — HTTP/HTTPS local server for desktop and Quest 3S testing
