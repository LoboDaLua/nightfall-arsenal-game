import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LATIN_INCANTATIONS,
  LIMBO_PUZZLE_STEPS,
  LIMBO_WALLS,
  MAP1_RITUAL_STEPS,
  RITUAL_STAR_POINTS,
  SATAN_ALTAR_POSITIONS,
  SATAN_PART_META,
  TREACHERY_CONDUIT_POSITIONS,
  TREACHERY_PILLAR_POSITIONS,
  TREACHERY_SEAL_PYLONS,
  VIOLENCE_FORGE_STEPS,
  findLimboWaypoint,
  firstWallHit,
  limboProjectileCanReach,
  getMapWavePool,
  getSatanPartForHp,
  isOnBlackIce,
  resolveCircleWallCollisions,
} from './campaign';
import { ENEMY_ARCHETYPES } from './rules';

test('Map 1 ritual steps, Latin verses, and star geometry cover all 5 waves', () => {
  assert.equal(Object.keys(MAP1_RITUAL_STEPS).length, 5);
  assert.equal(RITUAL_STAR_POINTS.length, 5);
  assert.equal(LATIN_INCANTATIONS.length, 5);
  assert.equal(MAP1_RITUAL_STEPS[1].id, 'salt_star');
  assert.equal(MAP1_RITUAL_STEPS[3].id, 'latin_incantation');
  assert.equal(MAP1_RITUAL_STEPS[4].id, 'drag_bodies');
  assert.equal(MAP1_RITUAL_STEPS[5].id, 'burn_bodies');
});

test('Limbo projectile sweeps hit walls and closed gates without tunneling', () => {
  const start = { x: 0, z: 2 };
  const end = { x: 0, z: 9 };
  const hit = firstWallHit(start, end, 0.2, LIMBO_WALLS, 0);
  assert.equal(hit?.wall.id, 'gate_west');
  assert.ok(hit.t > 0 && hit.t < 1);
  assert.equal(firstWallHit(start, end, 0.2, LIMBO_WALLS, 1), null);
  assert.equal(firstWallHit(end, start, 0.2, LIMBO_WALLS, 0)?.wall.id, 'gate_west');
  assert.equal(firstWallHit({ x: 6, z: 2 }, { x: 6, z: 9 }, 0.2, LIMBO_WALLS, 1)?.wall.id, 'se_wing');
});

test('Limbo projectile proximity cannot damage a target across a closed gate', () => {
  const start = { x: 0, z: 2 };
  const impact = { x: 0, z: 4.3 };
  assert.equal(limboProjectileCanReach(start, impact, { x: 0, z: 6.1 }, 0), false);
  assert.equal(limboProjectileCanReach(start, impact, { x: 0, z: 3.8 }, 0), true);
  assert.equal(limboProjectileCanReach(start, impact, { x: 0, z: 6.1 }, 1), true);
  assert.equal(limboProjectileCanReach(impact, impact, { x: 0, z: 6.1 }, 0), false);
});

test('Limbo enemies route around closed walls and use opened gates directly', () => {
  const start = { x: 0, z: 1 };
  const target = { x: 0, z: 9 };
  const radius = 0.65;
  assert.notDeepEqual(findLimboWaypoint(start, target, radius, 0), target);
  let position = start;
  for (let i = 0; i < 10 && Math.hypot(position.x - target.x, position.z - target.z) > 0.001; i++) {
    const waypoint = findLimboWaypoint(position, target, radius, 0);
    assert.ok(waypoint, `no path from ${JSON.stringify(position)}`);
    assert.equal(firstWallHit(position, waypoint, radius - 0.01, LIMBO_WALLS, 0), null);
    position = waypoint;
  }
  assert.deepEqual(position, target);
  assert.deepEqual(findLimboWaypoint(start, target, radius, 1), target);
});

test('Map 2 Limbo wall collision blocks closed gates and opens them as waves clear', () => {
  // gate_west spans x [-5.2, 5.2], z [4.5, 5.7], gateWave: 1
  const blocked = resolveCircleWallCollisions({ x: 0, z: 4.8 }, 0.65, LIMBO_WALLS, 0);
  assert.ok(blocked.z <= 4.5 - 0.65 + 1e-4 || blocked.z >= 5.7 + 0.65 - 1e-4);

  const passed = resolveCircleWallCollisions({ x: 0, z: 4.8 }, 0.65, LIMBO_WALLS, 1);
  assert.equal(passed.z, 4.8);

  assert.equal(Object.keys(LIMBO_PUZZLE_STEPS).length, 5);
});

test('Map 3 Violence forging steps, Map 4 Treachery ice lake, and Map 5 Satan 5-part progression are well-defined', () => {
  assert.equal(Object.keys(VIOLENCE_FORGE_STEPS).length, 5);
  assert.equal(TREACHERY_SEAL_PYLONS.length, 5);
  assert.equal(TREACHERY_PILLAR_POSITIONS.length, 4);
  assert.equal(TREACHERY_CONDUIT_POSITIONS.length, 2);

  assert.equal(isOnBlackIce(0, 0), false); // Central prison stone dais has grip
  assert.equal(isOnBlackIce(10, 0), true); // Frozen lake is slippery

  assert.equal(SATAN_ALTAR_POSITIONS.length, 4);
  assert.equal(Object.keys(SATAN_PART_META).length, 5);
  assert.equal(getSatanPartForHp(5000, 5000), 1);
  assert.equal(getSatanPartForHp(3500, 5000), 2);
  assert.equal(getSatanPartForHp(2500, 5000), 3);
  assert.equal(getSatanPartForHp(1500, 5000), 4);
  assert.equal(getSatanPartForHp(800, 5000), 5);
});

test('every enemy kind returned by getMapWavePool exists in ENEMY_ARCHETYPES', () => {
  for (const mapId of [1, 2, 3, 4, 5] as const) {
    for (let wave = 1; wave <= 5; wave++) {
      const pool = getMapWavePool(mapId, wave);
      assert.ok(pool.length > 0);
      for (const kind of pool) {
        assert.ok(ENEMY_ARCHETYPES[kind], `Missing archetype for ${kind}`);
      }
    }
  }
});
