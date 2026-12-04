<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/d59c95ba-491c-47f2-bd3b-40f4d66d6165

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Controls

- Keyboard and mouse: WASD to move, mouse to aim, left/right mouse or C/V to attack (J/K also work), Space to dash, F to parry, E to interact, T for the next wave (G also works), R to heal (H also works), Q or 1–4 to switch weapons, and Escape to pause.
- Standard gamepad: left stick to move, right stick to aim, X/RB for primary, Y/RT for secondary, B/LT to dash, LB to parry, A to interact, D-pad up for the next wave, down to heal, left/right to switch weapons, and Start to pause. In menus, use the D-pad or left stick to select and A to confirm.
- Touch: enable Phone Controls on the title screen or HUD. Use the virtual stick and action buttons.

The 3D scene is rendered at up to 640 × 480 with nearest-neighbor scaling for a retro look; the interface remains at screen resolution.

The compact HUD shows essential combat information; detailed defenses, relics and score are available on the pause screen. In Limbo, enemies navigate around walls and closed gates, and projectiles are stopped by them. Gates open as their waves are cleared.

## Atmosphere and models

Each realm has its own distance-fog tint, low-opacity instanced light cones, drifting mist and sparse embers or snow. These are inexpensive approximations, not true volumetric lighting. Arena borders and trees are also instanced. All game models are generated in code from low-poly geometry; no external 3D model assets are required. The player, zombies, spiders, imps, hounds, dragon, and several other creatures have procedural movement. The Violence and Treachery realms now use a Scolopendra enemy in place of the tree and ice mimics: its thirteen overlapping armor plates, twenty-six articulated legs, feelers, mandibles, and tail animate with a travelling scuttle wave, while a short red-telegraphed dash gives it a venomous close-range attack.

In the first realm, fog intensifies in wave 2, rain begins in wave 3, becomes heavier in wave 4, and turns to blood in wave 5. The rain field follows the camera and varies its streaks and drop positions; its ambience follows the mute setting, and some blood drops leave small, bounded floor stains. Combat uses pooled trails and brief impact lights; blood sprays in the direction of impact and leaves bounded floor stains as droplets land, blending with the ground texture. Nearby environment splatters are also bounded. Interest rings render over nearby occluders to remain visible.

Procedural techniques include editing [BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html) vertices for torn silhouettes and using [ExtrudeGeometry](https://threejs.org/docs/pages/ExtrudeGeometry.html) for cloaks, wings and blades; flat-shaded materials and the PS1 vertex snap keep them consistent with the renderer.

Progression offers 50 weapons, 41 relics and 44 tomes. Each cleared wave raises 5–7 pedestals (2–3 weapons, 2 relics, and a mix of weapon and character tomes) and boss shrines offer 4 character evolutions. Weapon variants reuse a core weapon's attack logic with their own stats, model and sound; relics and tomes add modifiers such as lifesteal, regeneration, crits, kill heals and kill explosions. Realm-themed reward choices include relics with defensive and utility bonuses and tomes for damage, speed, haste, resistance and healing. Tome and relic bonuses stack; Armor and Magic Resist remain capped at 45%.

An experimental screen-space light-scattering pass can be enabled by adding `?godrays=1` to the game URL. It uses bright pixels near a projected brazier as an approximate occlusion mask and costs an extra scene target and full-screen passes; it is off by default. A short title-screen GPU-timer test at 640 × 480 on a GeForce GTX 980 measured median frame GPU times of 1.66 ms without the pass (52 samples) and 1.33 ms with it (45 samples). This noisy, single-device result does not establish a performance improvement or guarantee playability on other hardware; benchmark during combat on the target device before enabling it.
