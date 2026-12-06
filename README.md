# Nightfall

Nightfall is a low-poly, PS1-inspired arena action game built with React, TypeScript and Three.js. It combines wave combat, weapon builds, relics, tomes, map objectives and boss encounters.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```bash
npm install
npm run dev
```

Vite prints the local development URL after startup.

## Commands

```bash
npm run dev      # Start the development server
npm run build    # Create a production build
npm run lint     # Run the TypeScript check
npm test         # Run game logic tests
npm run preview  # Preview the production build
```

## Controls

| Action | Keyboard / mouse | Gamepad |
|---|---|---|
| Move | WASD | Left stick |
| Aim | Mouse | Right stick |
| Primary attack | Left mouse / J | X / RB |
| Secondary attack | Right mouse / K | Y / RT |
| Dash | Space | B / LT |
| Parry | F | LB |
| Interact | E | A |
| Next wave | T or G | D-pad up |
| Heal | R or H | D-pad down |
| Change weapon | Q or 1–4 | D-pad left / right |
| Summon relic ally | B | Right-stick press |
| Pause | Escape | Start |

Touch controls can be enabled from the title-screen settings or the in-game HUD.

## Game systems

- Five realms with distinct arenas, enemy pools, lighting and atmosphere.
- Wave-based combat with in-wave objectives and reward pedestals.
- Three weapon loadout slots, a two-slot relic loadout and an inventory for collected weapons, relics and tomes.
- Relic rerolls use free charges and Fate Shards.
- Five Satan phases with reinforcement waves, attack tells and phase-specific mechanics.
- Procedural low-poly models, pixel-aware rendering, pooled particles and surface-aligned floor effects.

## Rendering

The 3D scene uses a low internal resolution and nearest-neighbor scaling to preserve its retro presentation. Interface elements remain at the display resolution. Models are generated from procedural Three.js geometry; no external model pack is required.

The optional experimental light-scattering pass can be enabled with `?godrays=1`. It is disabled by default.
