# Nightfall

Nightfall is a low-poly, PS1-inspired arena horror game built with React, Three.js and Vite. The project uses procedural geometry and animation for its player, enemies, weapons, bosses and environments.

## Run locally

**Prerequisite:** Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Useful project commands:

```bash
npm test       # game rule and progression tests
npm run lint   # TypeScript validation
npm run build  # production build
npm run preview
```

## Controls

- **Keyboard and mouse:** WASD to move, mouse to aim, left/right mouse or C/V to attack (J/K also work), Space to dash, F to parry, E to interact, **X to activate an equipped summon relic**, T for the next wave (G also works), R to heal (H also works), Q or 1–4 to switch weapons, and Escape to pause. Open **Inventory** from the pause menu to inspect weapons, relics, tomes and run statistics.
- **Standard gamepad:** left stick to move, right stick to aim, X/RB for primary, Y/RT for secondary, B/LT to dash, LB to parry, **left-stick click to activate an equipped summon relic**, A to interact, D-pad up for the next wave, down to heal, left/right to switch weapons, and Start to pause. In menus, use the D-pad or left stick to select and A to confirm.
- **Touch:** enable Phone Controls on the title screen or HUD. Use the virtual stick and action buttons; the relic action appears when an active relic is equipped.

The 3D scene is rendered at up to 640 × 480 with nearest-neighbor scaling for a retro look; the interface remains at screen resolution.

## Progression and inventory

The current catalog contains **55 weapons, 46 relics and 49 tomes**. Each wave offers weapons, relics and tomes through reward pedestals. The player can carry any number of collected relics but equip exactly two. Relic changes are limited to safe reward intervals and are available through the Inventory screen. The screen includes weapon records, relic storage and loadout slots, tome ranks, and a run summary.

Relic rewards can be rerolled independently of weapon and tome offers. One free reroll is earned every other cleared wave; additional rerolls spend Fate Shards. Shards are awarded for completing a Limbo combat puzzle, defeating designated named elites and performing a perfect boss parry. Rejected relics are excluded from the current reward-screen reroll pool.

Five new weapon concepts, five tomes and five relics have been added. The new tomes support dash echoes, summon coordination, armor fractures, parry cooldown reduction and alternating-damage synergies. Hollow Hound and Warden summon relics use **X** as their shared active ability.

## Combat and boss readability

Limbo's puzzle objectives now appear during active wave combat. Enemy spawns continue while the player works through the objective, and completion grants a Fate Shard. Floor hazards resolve their height against the arena's walkable ground surfaces and use aligned spawn, impact and expiry effects.

Boss attacks use longer anticipation windows and recovery time. Satan retains the five named parts from the original campaign, with distinct phase add groups, anchor defenders and the four-seal objective in the Architect of Sin phase. The final phase uses a capped mixed add wave.

## Visual direction

The game retains low-poly geometry, flat shading, nearest-neighbor presentation and restrained effects. Realm atmosphere now has stronger palette separation: corrupted green in Ritual Grounds, supernatural violet in Limbo, blood-red lighting in Violence, cold blue lighting in Treachery, and deep purple shadows in The Awakening. Combat effects remain short-lived and chunky so attack tells and floor hazards stay legible.

Each realm has fog, drifting mist and sparse particles. Limbo enemies navigate around walls and closed gates, and projectiles are stopped by them. The Violence and Treachery realms use the Scolopendra enemy with thirteen overlapping armor plates, twenty-six articulated legs, feelers, mandibles and tail animation. A short red-telegraphed dash gives it a venomous close-range attack.

An experimental screen-space light-scattering pass can be enabled by adding `?godrays=1` to the game URL. It is off by default. Benchmark during combat on the target device before enabling it.

## Validation notes

The game logic and UI changes are source-level updates. Run `npm install`, then `npm test`, `npm run lint` and `npm run build` locally to validate against the installed dependency versions. The project archive used for this implementation did not include `node_modules`.
