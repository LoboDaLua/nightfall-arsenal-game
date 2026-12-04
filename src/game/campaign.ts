import type { ArenaWallRect, EnemyKind, MapId, Vec2 } from './types';

export interface Map1RitualStepSpec {
  wave: number;
  id: 'salt_star' | 'place_candles' | 'latin_incantation' | 'drag_bodies' | 'burn_bodies';
  title: string;
  actionHint: string;
  requiredCount: number;
}

export const MAP1_RITUAL_STEPS: Record<number, Map1RitualStepSpec> = {
  1: {
    wave: 1,
    id: 'salt_star',
    title: 'Draw the Salt Star',
    actionHint: 'Draw salt points around the center ring',
    requiredCount: 5,
  },
  2: {
    wave: 2,
    id: 'place_candles',
    title: 'Place Ritual Candles',
    actionHint: 'Set candles at the 5 star points',
    requiredCount: 5,
  },
  3: {
    wave: 3,
    id: 'latin_incantation',
    title: 'Speak the Latin Incantation',
    actionHint: 'Recite the Latin verse at each candle',
    requiredCount: 5,
  },
  4: {
    wave: 4,
    id: 'drag_bodies',
    title: 'Offerings to the Circle',
    actionHint: 'Drag slain bodies into the center circle',
    requiredCount: 4,
  },
  5: {
    wave: 5,
    id: 'burn_bodies',
    title: 'Ignite the Pyre',
    actionHint: 'Burn the ritual offerings to summon The HellHound',
    requiredCount: 1,
  },
};

export const LATIN_INCANTATIONS = [
  'APERITE PORTAM!',
  'SANGUIS NOCTIS!',
  'IGNIS INFERNI!',
  'VENI CERBERUS!',
  'EXURGE UMBRA!',
];

export const RITUAL_STAR_POINTS: Vec2[] = Array.from({ length: 5 }, (_, i) => {
  const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
  return { x: Number((Math.sin(a) * 5.2).toFixed(2)), z: Number((Math.cos(a) * 5.2).toFixed(2)) };
});

// Map 2: Limbo Labyrinth Stone Walls + Locked Wave Section Gates
export const LIMBO_WALLS: ArenaWallRect[] = [
  // Central Sanctum Partition Pillars
  { id: 'nw_wing', minX: -14.5, maxX: -5.2, minZ: -6.2, maxZ: -4.2, height: 3.4 },
  { id: 'ne_wing', minX: 5.2, maxX: 14.5, minZ: -6.2, maxZ: -4.2, height: 3.4 },
  { id: 'sw_wing', minX: -14.5, maxX: -5.2, minZ: 4.2, maxZ: 6.2, height: 3.4 },
  { id: 'se_wing', minX: 5.2, maxX: 14.5, minZ: 4.2, maxZ: 6.2, height: 3.4 },
  // Corridor dividers (leave wide doorways so fighting never traps player)
  { id: 'west_col', minX: -10.8, maxX: -8.8, minZ: -1.6, maxZ: 1.6, height: 3.6 },
  { id: 'east_col', minX: 8.8, maxX: 10.8, minZ: -1.6, maxZ: 1.6, height: 3.6 },
  // North Boss Gate Wings + Removable Wave Gates
  { id: 'north_wall_l', minX: -13.0, maxX: -3.2, minZ: -13.4, maxZ: -11.8, height: 3.8 },
  { id: 'north_wall_r', minX: 3.2, maxX: 13.0, minZ: -13.4, maxZ: -11.8, height: 3.8 },
  // Locked Gates that open as waves/puzzles clear:
  { id: 'gate_west', minX: -5.2, maxX: 5.2, minZ: 4.5, maxZ: 5.7, height: 2.8, gateWave: 1 },
  { id: 'gate_east', minX: -5.2, maxX: 5.2, minZ: -5.7, maxZ: -4.5, height: 2.8, gateWave: 3 },
  { id: 'gate_boss', minX: -3.2, maxX: 3.2, minZ: -13.1, maxZ: -12.1, height: 3.4, gateWave: 5 },
];

export const LIMBO_PUZZLE_STEPS: Record<number, { title: string; nodes: Vec2[] }> = {
  1: { title: 'South Corridor Seals', nodes: [{ x: -12.2, z: 9.5 }, { x: 12.2, z: 9.5 }] },
  2: { title: 'West Crypt Pressure Runes', nodes: [{ x: -14.8, z: 0 }, { x: -6.8, z: -2.0 }] },
  3: { title: 'East Hall Spectral Braziers', nodes: [{ x: 14.8, z: 0 }, { x: 6.8, z: -2.0 }] },
  4: { title: 'Sanctum Anchor Levers', nodes: [{ x: -11.2, z: -9.0 }, { x: 11.2, z: -9.0 }] },
  5: { title: 'Unseal The Guardian Gate', nodes: [{ x: -3.5, z: -10.2 }, { x: 3.5, z: -10.2 }] },
};

// Map 3: Violence Forging Steps for SaunFRDV Prototype
export const VIOLENCE_FORGE_STEPS: Record<number, { partName: string; vpCost: number }> = {
  1: { partName: 'Rifled Hell-Barrel', vpCost: 20 },
  2: { partName: 'Blood-Iron Chamber', vpCost: 30 },
  3: { partName: 'Abyssal Heat Core', vpCost: 40 },
  4: { partName: 'Runic Target Sight', vpCost: 50 },
  5: { partName: 'Soul-Edge Trigger Frame', vpCost: 60 },
};

// Map 4: Treachery Black-Ice Patches, Pillars, Energy Conduits & 5 Seal Pylons
export const TREACHERY_PILLAR_POSITIONS: Vec2[] = [
  { x: -7.5, z: -6.5 },
  { x: 7.5, z: -6.5 },
  { x: -7.5, z: 6.5 },
  { x: 7.5, z: 6.5 },
];

export const TREACHERY_CONDUIT_POSITIONS: Vec2[] = [
  { x: -12.5, z: 0 },
  { x: 12.5, z: 0 },
];

export const TREACHERY_SEAL_PYLONS: Vec2[] = Array.from({ length: 5 }, (_, i) => {
  const a = (i / 5) * Math.PI * 2;
  return { x: Number((Math.sin(a) * 11.8).toFixed(2)), z: Number((Math.cos(a) * 11.8).toFixed(2)) };
});

export function isOnBlackIce(x: number, z: number): boolean {
  const r = Math.hypot(x, z);
  // Central stone dais around Satan's prison has grip; outer frozen lake is slippery!
  return r > 4.2 && r < 20.5;
}

// Map 5: Satan 5-Part Gauntlet
export const SATAN_PART_META: Record<
  1 | 2 | 3 | 4 | 5,
  { name: string; subtitle: string; colorHex: number }
> = {
  1: { name: 'Part I · The Fallen Duelist', subtitle: 'Wings deflect shots · Parry overhead cleave [F]', colorHex: 0xef4444 },
  2: { name: 'Part II · Lord of the Abyss', subtitle: 'Airborne siege · Take cover & shoot with SaunFRDV', colorHex: 0xf97316 },
  3: { name: 'Part III · King of the Damned', subtitle: 'Blood Shielded · Slay Anchor Demon Lords', colorHex: 0xdc2626 },
  4: { name: 'Part IV · Architect of Sin', subtitle: 'Activate all 4 outer Ritual Seal Altars [E]', colorHex: 0xa855f7 },
  5: { name: 'Part V · The True Devil', subtitle: 'Final form · Build VP & finish with Overcharged SaunFRDV', colorHex: 0xfacc15 },
};

export const SATAN_ALTAR_POSITIONS: Vec2[] = [
  { x: -12.5, z: -12.5 },
  { x: 12.5, z: -12.5 },
  { x: -12.5, z: 12.5 },
  { x: 12.5, z: 12.5 },
];

export function getSatanPartForHp(hp: number, maxHp: number): 1 | 2 | 3 | 4 | 5 {
  if (maxHp <= 0) return 1;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (ratio > 0.8) return 1;
  if (ratio > 0.6) return 2;
  if (ratio > 0.4) return 3;
  if (ratio > 0.2) return 4;
  return 5;
}

/**
 * Resolves 2D circle vs axis-aligned wall rectangles (used in Limbo corridors).
 * Walls with `gateWave <= unlockedGatesUpTo` are passable.
 */
export function resolveCircleWallCollisions(
  pos: Vec2,
  radius: number,
  walls: ArenaWallRect[],
  unlockedGatesUpTo: number
): Vec2 {
  let x = pos.x;
  let z = pos.z;

  for (const w of walls) {
    if (w.gateWave !== undefined && unlockedGatesUpTo >= w.gateWave) {
      continue;
    }
    const closestX = Math.max(w.minX, Math.min(w.maxX, x));
    const closestZ = Math.max(w.minZ, Math.min(w.maxZ, z));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 1e-5) {
        const push = radius - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        // Center is inside rect; push out along shortest axis
        const penLeft = Math.abs(x - w.minX);
        const penRight = Math.abs(w.maxX - x);
        const penTop = Math.abs(z - w.minZ);
        const penBot = Math.abs(w.maxZ - z);
        const minPen = Math.min(penLeft, penRight, penTop, penBot);
        if (minPen === penLeft) x = w.minX - radius;
        else if (minPen === penRight) x = w.maxX + radius;
        else if (minPen === penTop) z = w.minZ - radius;
        else z = w.maxZ + radius;
      }
    }
  }

  return { x, z };
}

export interface WallHit {
  t: number;
  wall: ArenaWallRect;
}

function segmentBoxHit(start: Vec2, end: Vec2, minX: number, maxX: number, minZ: number, maxZ: number): number | null {
  let enter = 0;
  let exit = 1;
  for (const [origin, delta, min, max] of [
    [start.x, end.x - start.x, minX, maxX],
    [start.z, end.z - start.z, minZ, maxZ],
  ]) {
    if (Math.abs(delta) < 1e-10) {
      if (origin < min || origin > max) return null;
    } else {
      const a = (min - origin) / delta;
      const b = (max - origin) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter > exit) return null;
    }
  }
  return exit > 1e-8 && enter <= 1 ? enter : null;
}

function segmentCircleHit(start: Vec2, end: Vec2, x: number, z: number, radius: number): number | null {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const ox = start.x - x;
  const oz = start.z - z;
  const a = dx * dx + dz * dz;
  if (a < 1e-12) return ox * ox + oz * oz < radius * radius ? 0 : null;
  const b = 2 * (ox * dx + oz * dz);
  const c = ox * ox + oz * oz - radius * radius;
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;
  const root = Math.sqrt(discriminant);
  const enter = (-b - root) / (2 * a);
  const exit = (-b + root) / (2 * a);
  return exit > 1e-8 && enter <= 1 ? Math.max(0, enter) : null;
}

/** Earliest swept-circle contact with a closed wall, including rounded corners. */
export function firstWallHit(
  start: Vec2, end: Vec2, radius: number, walls: readonly ArenaWallRect[], unlockedGatesUpTo: number,
): WallHit | null {
  let best: WallHit | null = null;
  for (const wall of walls) {
    if (wall.gateWave !== undefined && wall.gateWave <= unlockedGatesUpTo) continue;
    const hits = [
      segmentBoxHit(start, end, wall.minX - radius, wall.maxX + radius, wall.minZ, wall.maxZ),
      segmentBoxHit(start, end, wall.minX, wall.maxX, wall.minZ - radius, wall.maxZ + radius),
    ];
    if (radius > 0) {
      for (const x of [wall.minX, wall.maxX]) {
        for (const z of [wall.minZ, wall.maxZ]) {
          hits.push(segmentCircleHit(start, end, x, z, radius));
        }
      }
    }
    for (const t of hits) {
      if (t !== null && (!best || t < best.t)) best = { t, wall };
    }
  }
  return best;
}

/** Whether a target is visible from its closest point on a projectile's traveled segment. */
export function limboProjectileCanReach(start: Vec2, end: Vec2, target: Vec2, unlockedGatesUpTo: number): boolean {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0
    ? Math.max(0, Math.min(1, ((target.x - start.x) * dx + (target.z - start.z) * dz) / lengthSq))
    : 0;
  const closest = { x: start.x + t * dx, z: start.z + t * dz };
  return !firstWallHit(closest, target, 0, LIMBO_WALLS, unlockedGatesUpTo);
}

interface LimboGraph {
  corners: Vec2[];
  edges: { index: number; distance: number }[][];
}

const limboGraphs = new Map<string, LimboGraph>();

function getLimboGraph(radius: number, unlockedGatesUpTo: number): LimboGraph {
  const key = `${radius}:${unlockedGatesUpTo}`;
  const cached = limboGraphs.get(key);
  if (cached) return cached;
  const clearance = Math.max(0, radius - 0.01);
  const clear = (a: Vec2, b: Vec2) => !firstWallHit(a, b, clearance, LIMBO_WALLS, unlockedGatesUpTo);
  const corners: Vec2[] = [];
  const padding = radius + 0.2;
  for (const wall of LIMBO_WALLS) {
    if (wall.gateWave !== undefined && wall.gateWave <= unlockedGatesUpTo) continue;
    for (const x of [wall.minX - padding, wall.maxX + padding]) {
      for (const z of [wall.minZ - padding, wall.maxZ + padding]) {
        const corner = { x, z };
        if (clear(corner, corner)) corners.push(corner);
      }
    }
  }
  const edges: LimboGraph['edges'] = corners.map(() => []);
  for (let i = 0; i < corners.length; i++) {
    for (let j = i + 1; j < corners.length; j++) {
      if (!clear(corners[i], corners[j])) continue;
      const distance = Math.hypot(corners[i].x - corners[j].x, corners[i].z - corners[j].z);
      edges[i].push({ index: j, distance });
      edges[j].push({ index: i, distance });
    }
  }
  const graph = { corners, edges };
  limboGraphs.set(key, graph);
  return graph;
}

/** Returns the next visible waypoint around the current Limbo walls, or null if no route exists. */
export function findLimboWaypoint(start: Vec2, target: Vec2, radius: number, unlockedGatesUpTo: number): Vec2 | null {
  const clearance = Math.max(0, radius - 0.01);
  const clear = (a: Vec2, b: Vec2) => !firstWallHit(a, b, clearance, LIMBO_WALLS, unlockedGatesUpTo);
  if (clear(start, target)) return target;

  const graph = getLimboGraph(radius, unlockedGatesUpTo);
  const points = [start, target, ...graph.corners];
  const targetVisible = graph.corners.map((corner) => clear(corner, target));

  const distances = points.map(() => Infinity);
  const previous = points.map(() => -1);
  const visited = points.map(() => false);
  distances[0] = 0;
  for (let step = 0; step < points.length; step++) {
    let current = -1;
    for (let i = 0; i < points.length; i++) {
      if (!visited[i] && (current < 0 || distances[i] < distances[current])) current = i;
    }
    if (current < 0 || !Number.isFinite(distances[current])) break;
    if (current === 1) {
      let next = 1;
      while (previous[next] > 0) next = previous[next];
      return points[next];
    }
    visited[current] = true;
    const candidates = current === 0
      ? graph.corners.flatMap((corner, index) => clear(start, corner)
        ? [{ index: index + 2, distance: Math.hypot(corner.x - start.x, corner.z - start.z) }] : [])
      : graph.edges[current - 2].map((edge) => ({ index: edge.index + 2, distance: edge.distance }));
    if (current >= 2 && targetVisible[current - 2]) {
      candidates.push({ index: 1, distance: Math.hypot(points[current].x - target.x, points[current].z - target.z) });
    }
    for (const candidate of candidates) {
      const i = candidate.index;
      if (visited[i]) continue;
      const distance = distances[current] + candidate.distance;
      if (distance < distances[i]) {
        distances[i] = distance;
        previous[i] = current;
      }
    }
  }
  return null;
}

export function getMapWavePool(mapId: MapId, wave: number): EnemyKind[] {
  const safeWave = Math.max(1, Math.min(5, Math.floor(wave)));

  if (mapId === 1) {
    if (safeWave === 1) {
      return ['cultist', 'cultist_dagger', 'rat_swarm', 'crow_flock', 'scorpion', 'plague_frog'];
    }
    if (safeWave === 2) {
      return [
        'zombie_sword',
        'skeleton',
        'skeleton_archer',
        'wolf',
        'possessed_deer',
        'wild_boar',
        'phantom_fox',
        'dire_capybara',
      ];
    }
    if (safeWave === 3) {
      return ['cultist_empowered', 'possessed_skeleton', 'zombie_bomber', 'zombie_club'];
    }
    if (safeWave === 4) {
      return ['panther', 'alligator', 'possessed_skeleton', 'cultist_empowered'];
    }
    return ['tempter', 'demon_dog', 'evil_spirit', 'cultist_empowered'];
  }

  if (mapId === 2) {
    if (safeWave === 1) return ['cult_spirit'];
    if (safeWave === 2) return ['angered_spirit', 'cult_spirit'];
    if (safeWave === 3) return ['vengeful_spirit', 'stone_construct', 'angered_spirit'];
    if (safeWave === 4) return ['bone_construct', 'stone_construct', 'vengeful_spirit'];
    return ['tempter', 'demon_dog', 'angered_spirit'];
  }

  if (mapId === 3) {
    if (safeWave === 1) return ['scolopendra', 'animal_demon'];
    if (safeWave === 2) return ['scolopendra', 'animal_demon', 'tempter'];
    if (safeWave === 3) return ['animal_demon', 'tempter', 'demon_suicider', 'demon_lord'];
    if (safeWave === 4) return ['demon_lord', 'demon_suicider', 'demon_tyrant', 'scolopendra'];
    return ['demon_tyrant', 'demon_lord', 'demon_suicider', 'tempter', 'animal_demon'];
  }

  if (mapId === 4) {
    if (safeWave === 1) return ['frost_undead', 'frost_traitor'];
    if (safeWave === 2) return ['scolopendra', 'frost_beast', 'frost_undead'];
    if (safeWave === 3) return ['bitter_spirit', 'wailing_shade', 'frost_beast'];
    if (safeWave === 4) return ['frost_tempter', 'frost_suicider', 'frost_tyrant', 'wailing_shade'];
    return ['oathbreaker', 'high_demon', 'frost_tyrant', 'bitter_spirit'];
  }

  // Map 5 summons pool (used in Satan Part 3 / Part 5 adds)
  return ['cultist_empowered', 'angered_spirit', 'animal_demon', 'demon_suicider', 'demon_tyrant'];
}
