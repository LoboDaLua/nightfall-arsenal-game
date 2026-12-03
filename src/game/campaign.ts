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
    if (safeWave === 1) return ['tree_mimic', 'animal_demon'];
    if (safeWave === 2) return ['tree_mimic', 'animal_demon', 'tempter'];
    if (safeWave === 3) return ['animal_demon', 'tempter', 'demon_suicider', 'demon_lord'];
    if (safeWave === 4) return ['demon_lord', 'demon_suicider', 'demon_tyrant', 'tree_mimic'];
    return ['demon_tyrant', 'demon_lord', 'demon_suicider', 'tempter', 'animal_demon'];
  }

  if (mapId === 4) {
    if (safeWave === 1) return ['frost_undead', 'frost_traitor'];
    if (safeWave === 2) return ['ice_mimic', 'frost_beast', 'frost_undead'];
    if (safeWave === 3) return ['bitter_spirit', 'wailing_shade', 'frost_beast'];
    if (safeWave === 4) return ['frost_tempter', 'frost_suicider', 'frost_tyrant', 'wailing_shade'];
    return ['oathbreaker', 'high_demon', 'frost_tyrant', 'bitter_spirit'];
  }

  // Map 5 summons pool (used in Satan Part 3 / Part 5 adds)
  return ['cultist_empowered', 'angered_spirit', 'animal_demon', 'demon_suicider', 'demon_tyrant'];
}
