# Nightfall implementation handoff

This archive contains the source-level implementation of the gameplay and presentation proposal. It preserves the existing React/Three.js project structure and the low-poly PS1 horror direction.

## Integrated

- Added five weapon concepts, five relics, and five tomes to the existing item catalogue.
- Added a two-slot relic loadout, an owned-relic inventory, safe-interval loadout changes, combined-stat calculation, and relic-aware reward generation.
- Added Fate Shards and relic-only rerolls. Rerolls preserve weapon and tome offers and avoid repeating offers already rejected on the same reward screen.
- Added a pause-menu inventory with Weapons, Relics, Tomes, and Run Summary views.
- Added active relic controls (keyboard X and gamepad left-stick click), a HUD cooldown/readiness indicator, and a touch control.
- Connected the new tome effects and weapon behaviors to the existing combat systems.
- Changed Limbo puzzle objectives so progress can happen during active waves, with Fate Shard rewards.
- Added ground-surface raycast placement for floor hazards and short-lived spawn, hit, and expiry particles.
- Added boss-specific anticipation poses, longer minimum wind-ups/recovery windows, and announced/capped add groups across Satan's five parts. Corrected the phase-four add-wave condition and phase-five group check.
- Strengthened realm lighting palettes and added restrained, pixel-aware HUD styling and animation.
- Updated the README and gameplay rule tests.

## Deliberate limitations / follow-up polish

The proposal is broad and includes substantial art production. This pass focuses on gameplay systems, UI integration, combat readability foundations, and palette treatment. It does not claim to have created new bespoke low-poly mesh assets for every enemy or boss, rebuilt every boss attack pattern from scratch, or applied a unique chunky impact effect to every damage type and animation. Some relic concepts are functional approximations within the existing engine: for example, the Warden's Shard currently behaves primarily as a defensive projectile block, the Witchglass Lens improves the response window rather than adding a full directional attack overlay, and the Bell of the Last Door uses an emergency reposition/particle response rather than a detailed decoy actor. Those are candidates for a dedicated in-engine polish pass.

The supplied `dist/` folder was not included in this archive because it contained a pre-change build. Generate a fresh production build after installing dependencies.

## Validation performed

- Parsed and transpiled all 28 `.ts` and `.tsx` source files with the available TypeScript compiler API. No syntax/transpile diagnostics were reported.
- Ran the updated gameplay rules test suite in a temporary transpiled Node harness: **13 tests passed, 0 failed**.
- A full `npm run lint` and `npm run build` could not be completed in this environment. The uploaded project did not include `node_modules`, and dependency installation timed out. Run the commands below in an environment with package-registry access.

## Local run and build

```bash
npm install
npm run dev
```

Run checks and create the production bundle with:

```bash
npm test
npm run lint
npm run build
```
