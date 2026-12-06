import { getMapWavePool } from './campaign';
import { buildRelicVariants, buildTomeVariants, buildWeaponVariants } from './content';
import type {
  CharacterCustomization,
  CoreWeaponId,
  RelicMods,
  ClothingStyle,
  DamageType,
  EnemyArchetypeSpec,
  EnemyKind,
  MapId,
  MapSpec,
  PedestalRewardItem,
  PickupKind,
  UpgradeNodeId,
  UpgradeNodeSpec,
  Vec2,
  WeaponId,
  WeaponSpec,
  WearableId,
  WearableSpec,
  WaveRewardState,
} from './types';

export const ARENA_RADIUS = 21.5;
export const PLAYER_RADIUS = 0.65;
export const BASE_PLAYER_MAX_HP = 80;
export const BASE_PLAYER_MOVE_SPEED = 8.2;
export const PLAYER_DASH_SPEED = 22.0;
export const PLAYER_DASH_DURATION = 0.16;
export const BASE_PLAYER_DASH_COOLDOWN = 1.84;
export const PLAYER_INCOMING_DAMAGE_MULT = 1.5;
export const BASE_POTION_HEAL_TOTAL = 45;
export const BASE_POTION_DURATION = 6.0;
export const MAX_ATTACK_TOKENS = 8;
export const MAX_EQUIPPED_WEAPONS = 3;
export const PLAYER_RESIST_CAP = 0.45;
export const ENEMY_HEALTHBAR_VISIBLE_SECONDS = 3.5;

/** Equipment can only be rearranged after the combat objective is complete. */
export function isLoadoutChangeAllowed(state: WaveRewardState): boolean {
  return state === 'claiming' || state === 'ready' || state === 'portal_open';
}

export const SKIN_PALETTE: { id: string; name: string; hex: string }[] = [
  { id: 'ivory', name: 'Moon Ivory', hex: '#f1d2bd' },
  { id: 'peach', name: 'Warm Sand', hex: '#e0b08d' },
  { id: 'olive', name: 'Olive Dusk', hex: '#b58763' },
  { id: 'chestnut', name: 'Chestnut', hex: '#86583c' },
  { id: 'umber', name: 'Deep Umber', hex: '#523426' },
  { id: 'ash', name: 'Spectral Ash', hex: '#9aa7b8' },
];

export const CLOTHING_OPTIONS: {
  id: ClothingStyle;
  name: string;
  primaryHex: number;
  secondaryHex: number;
  trimHex: number;
}[] = [
  { id: 'shadow_cloak', name: 'Shadow Cloak', primaryHex: 0x26354d, secondaryHex: 0x1a2233, trimHex: 0x64748b },
  { id: 'hunter_coat', name: 'Night Hunter', primaryHex: 0x3b2621, secondaryHex: 0x241714, trimHex: 0xb45309 },
  { id: 'iron_plate', name: 'Iron Paladin', primaryHex: 0x64748b, secondaryHex: 0x334155, trimHex: 0xe2e8f0 },
  { id: 'alchemist', name: 'Plague Alchemist', primaryHex: 0x1e3a32, secondaryHex: 0x142620, trimHex: 0x4ade80 },
  { id: 'ronin_garb', name: 'Moonlit Ronin', primaryHex: 0x451a2b, secondaryHex: 0x261019, trimHex: 0xf43f5e },
  { id: 'wasteland_jacket', name: 'Scrap Jacket', primaryHex: 0x4d4129, secondaryHex: 0x292316, trimHex: 0xfacc15 },
];

export const MAPS: Record<MapId, MapSpec> = {
  1: {
    id: 1,
    name: 'Ritual Grounds',
    subtitle: 'Complete the Summoning Circle',
    waves: 5,
    isBossOnly: false,
    transitionKind: 'ritual',
    bossKind: 'boss_hellhound',
    bossName: 'The HellHound',
    skyHex: 0x04070e,
    fogHex: 0x101020,
    fogDensity: 0.026,
    groundTint: 0x7c8a99,
    accentHex: 0x8b5cf6,
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    enemySpeedMult: 1.0,
  },
  2: {
    id: 2,
    name: 'Limbo',
    subtitle: 'Labyrinth of Wandering Spirits',
    waves: 5,
    isBossOnly: false,
    transitionKind: 'labyrinth',
    bossKind: 'boss_guardian',
    bossName: 'The Guardian',
    skyHex: 0x070a11,
    fogHex: 0x102126,
    fogDensity: 0.029,
    groundTint: 0x67707e,
    accentHex: 0x38bdf8,
    enemyHpMult: 1.24,
    enemyDmgMult: 1.12,
    enemySpeedMult: 1.04,
  },
  3: {
    id: 3,
    name: 'Violence',
    subtitle: 'Blood Rivers & Forging the Blade-Gun',
    waves: 5,
    isBossOnly: false,
    transitionKind: 'forging',
    bossKind: 'boss_dragon',
    bossName: 'The Dragon',
    skyHex: 0x130406,
    fogHex: 0x29100d,
    fogDensity: 0.026,
    groundTint: 0x8d5252,
    accentHex: 0xef4444,
    enemyHpMult: 1.48,
    enemyDmgMult: 1.24,
    enemySpeedMult: 1.08,
  },
  4: {
    id: 4,
    name: 'Treachery',
    subtitle: 'Frozen Lake & The Five Seals',
    waves: 5,
    isBossOnly: false,
    transitionKind: 'ice_seals',
    bossKind: 'boss_cain',
    bossName: 'Cain, Warden of Treachery',
    skyHex: 0x040d17,
    fogHex: 0x142935,
    fogDensity: 0.025,
    groundTint: 0x7fb4d1,
    accentHex: 0x22d3ee,
    enemyHpMult: 1.72,
    enemyDmgMult: 1.36,
    enemySpeedMult: 1.12,
  },
  5: {
    id: 5,
    name: 'The Awakening',
    subtitle: 'Five Trials Against Satan',
    waves: 1,
    isBossOnly: true,
    transitionKind: 'satan_gauntlet',
    bossKind: 'boss_satan',
    bossName: 'Satan, Lord of the Abyss',
    skyHex: 0x0c0204,
    fogHex: 0x280a12,
    fogDensity: 0.023,
    groundTint: 0x75404b,
    accentHex: 0xe11d48,
    enemyHpMult: 1.85,
    enemyDmgMult: 1.42,
    enemySpeedMult: 1.15,
  },
};

const CORE_WEAPONS: Record<CoreWeaponId, WeaponSpec> = {
  // === 18 Updated Existing Weapons ===
  sword: {
    id: 'sword',
    name: 'Iron Sword',
    tier: 1,
    damageType: 'physical',
    roleHint: 'Physical · Balanced Slash & Thrust',
    accentHex: '#7dd3fc',
    accentInt: 0x7dd3fc,
    primary: {
      name: 'Slash',
      cooldown: 0.72,
      windup: 0.06,
      active: 0.12,
      recovery: 0.1,
      damage: 25,
      damageType: 'physical',
      range: 3.0,
      arcRad: Math.PI * 0.82,
      knockback: 5.0,
    },
    secondary: {
      name: 'Thrust',
      cooldown: 1.52,
      windup: 0.08,
      active: 0.15,
      recovery: 0.14,
      damage: 38,
      damageType: 'physical',
      range: 4.1,
      arcRad: Math.PI * 0.28,
      knockback: 7.5,
    },
  },
  club: {
    id: 'club',
    name: 'Spiked Club',
    tier: 1,
    damageType: 'physical',
    roleHint: 'Physical · Heavy Smash & Guard',
    accentHex: '#f59e0b',
    accentInt: 0xf59e0b,
    primary: {
      name: 'Smash',
      cooldown: 1.08,
      windup: 0.1,
      active: 0.14,
      recovery: 0.15,
      damage: 46,
      damageType: 'physical',
      range: 3.3,
      arcRad: Math.PI * 0.9,
      knockback: 12.5,
    },
    secondary: {
      name: 'Guard Bash',
      cooldown: 1.9,
      windup: 0.02,
      active: 1.05,
      recovery: 0.08,
      damage: 20,
      damageType: 'physical',
      range: 2.3,
      arcRad: Math.PI,
      knockback: 9.5,
    },
  },
  fangs: {
    id: 'fangs',
    name: 'Spider Fangs',
    tier: 1,
    damageType: 'hybrid',
    roleHint: 'Hybrid · Physical Bite & Magic Venom',
    accentHex: '#4ade80',
    accentInt: 0x4ade80,
    primary: {
      name: 'Venom Bite',
      cooldown: 0.56,
      windup: 0.04,
      active: 0.1,
      recovery: 0.07,
      damage: 23,
      damageType: 'physical',
      range: 2.75,
      arcRad: Math.PI * 0.7,
      knockback: 3.5,
    },
    secondary: {
      name: 'Fang Toss',
      cooldown: 1.2,
      windup: 0.06,
      active: 0.1,
      recovery: 0.1,
      damage: 30,
      damageType: 'magic',
      range: 13.5,
      arcRad: 0.2,
      knockback: 4.5,
    },
  },
  pistol: {
    id: 'pistol',
    name: 'Flint Pistol',
    tier: 1,
    damageType: 'physical',
    roleHint: 'Physical · Crisp Shots & Barrage',
    accentHex: '#facc15',
    accentInt: 0xfacc15,
    primary: {
      name: 'Shot',
      cooldown: 0.52,
      windup: 0.03,
      active: 0.06,
      recovery: 0.06,
      damage: 29,
      damageType: 'physical',
      range: 18.0,
      arcRad: 0.1,
      knockback: 4.0,
    },
    secondary: {
      name: 'Barrage',
      cooldown: 2.0,
      windup: 0.06,
      active: 0.14,
      recovery: 0.14,
      damage: 19,
      damageType: 'physical',
      range: 15.0,
      arcRad: 0.48,
      knockback: 5.5,
    },
  },
  chain: {
    id: 'chain',
    name: 'Chain Blade',
    tier: 1,
    damageType: 'physical',
    roleHint: 'Physical · 360° Spin & Lash',
    accentHex: '#e2e8f0',
    accentInt: 0xe2e8f0,
    primary: {
      name: 'Spin Cut',
      cooldown: 1.0,
      windup: 0.07,
      active: 0.18,
      recovery: 0.11,
      damage: 33,
      damageType: 'physical',
      range: 4.3,
      arcRad: Math.PI * 2,
      knockback: 7.5,
    },
    secondary: {
      name: 'Frontal Lash',
      cooldown: 1.48,
      windup: 0.08,
      active: 0.16,
      recovery: 0.13,
      damage: 48,
      damageType: 'physical',
      range: 7.5,
      arcRad: Math.PI * 0.22,
      knockback: 6.5,
    },
  },
  axe: {
    id: 'axe',
    name: 'Battleaxe',
    tier: 2,
    damageType: 'physical',
    roleHint: 'Physical · Cleave & Whirlwind',
    accentHex: '#fb923c',
    accentInt: 0xfb923c,
    primary: {
      name: 'Cleave',
      cooldown: 1.08,
      windup: 0.09,
      active: 0.14,
      recovery: 0.14,
      damage: 54,
      damageType: 'physical',
      range: 3.6,
      arcRad: Math.PI * 0.95,
      knockback: 10.5,
    },
    secondary: {
      name: 'Whirlwind',
      cooldown: 2.04,
      windup: 0.07,
      active: 0.24,
      recovery: 0.12,
      damage: 44,
      damageType: 'physical',
      range: 4.2,
      arcRad: Math.PI * 2,
      knockback: 11.0,
    },
  },
  crossbow: {
    id: 'crossbow',
    name: 'Crossbow',
    tier: 2,
    damageType: 'physical',
    roleHint: 'Physical · Piercing & Blast Bolt',
    accentHex: '#a78bfa',
    accentInt: 0xa78bfa,
    primary: {
      name: 'Bolt',
      cooldown: 0.72,
      windup: 0.04,
      active: 0.06,
      recovery: 0.08,
      damage: 42,
      damageType: 'physical',
      range: 20.0,
      arcRad: 0.1,
      knockback: 5.5,
    },
    secondary: {
      name: 'Blast Bolt',
      cooldown: 2.1,
      windup: 0.07,
      active: 0.08,
      recovery: 0.14,
      damage: 62,
      damageType: 'physical',
      range: 18.0,
      arcRad: 0.15,
      knockback: 10.0,
    },
  },
  shotgun: {
    id: 'shotgun',
    name: 'Shotgun',
    tier: 2,
    damageType: 'physical',
    roleHint: 'Physical · Buckshot Spread & Slug',
    accentHex: '#fb7185',
    accentInt: 0xfb7185,
    primary: {
      name: 'Buckshot',
      cooldown: 1.16,
      windup: 0.04,
      active: 0.08,
      recovery: 0.13,
      damage: 18,
      damageType: 'physical',
      range: 11.5,
      arcRad: 0.55,
      knockback: 8.5,
    },
    secondary: {
      name: 'Heavy Slug',
      cooldown: 1.96,
      windup: 0.06,
      active: 0.08,
      recovery: 0.16,
      damage: 72,
      damageType: 'physical',
      range: 16.0,
      arcRad: 0.1,
      knockback: 13.0,
    },
  },
  katana: {
    id: 'katana',
    name: 'Moon Katana',
    tier: 2,
    damageType: 'physical',
    roleHint: 'Physical · Rapid Iaido & Dash Flash',
    accentHex: '#67e8f9',
    accentInt: 0x67e8f9,
    primary: {
      name: 'Iaido Cut',
      cooldown: 0.46,
      windup: 0.03,
      active: 0.09,
      recovery: 0.05,
      damage: 33,
      damageType: 'physical',
      range: 3.5,
      arcRad: Math.PI * 0.85,
      knockback: 4.5,
    },
    secondary: {
      name: 'Shadow Flash',
      cooldown: 1.56,
      windup: 0.05,
      active: 0.14,
      recovery: 0.09,
      damage: 60,
      damageType: 'physical',
      range: 5.5,
      arcRad: Math.PI * 0.45,
      knockback: 7.0,
    },
  },
  halberd: {
    id: 'halberd',
    name: 'Runic Halberd',
    tier: 2,
    damageType: 'hybrid',
    roleHint: 'Hybrid · Physical Sweep & Magic Lance',
    accentHex: '#38bdf8',
    accentInt: 0x38bdf8,
    primary: {
      name: 'Pole Sweep',
      cooldown: 0.96,
      windup: 0.08,
      active: 0.14,
      recovery: 0.12,
      damage: 46,
      damageType: 'physical',
      range: 4.6,
      arcRad: Math.PI * 0.95,
      knockback: 8.5,
    },
    secondary: {
      name: 'Lance Charge',
      cooldown: 1.76,
      windup: 0.07,
      active: 0.16,
      recovery: 0.12,
      damage: 68,
      damageType: 'magic',
      range: 5.8,
      arcRad: 0.34,
      knockback: 11.0,
    },
  },
  scythe: {
    id: 'scythe',
    name: 'Reaper Scythe',
    tier: 3,
    damageType: 'hybrid',
    roleHint: 'Hybrid · Pull Reap & Magic Crescent',
    accentHex: '#c084fc',
    accentInt: 0xc084fc,
    primary: {
      name: 'Reap',
      cooldown: 0.9,
      windup: 0.06,
      active: 0.14,
      recovery: 0.11,
      damage: 43,
      damageType: 'physical',
      range: 4.0,
      arcRad: Math.PI * 1.15,
      knockback: -4.5,
    },
    secondary: {
      name: 'Soul Crescent',
      cooldown: 1.64,
      windup: 0.08,
      active: 0.12,
      recovery: 0.12,
      damage: 54,
      damageType: 'magic',
      range: 15.0,
      arcRad: 0.3,
      knockback: 5.0,
    },
  },
  flamethrower: {
    id: 'flamethrower',
    name: 'Pyre Torch',
    tier: 3,
    damageType: 'magic',
    roleHint: 'Magic · Fire Jet & Blazing Orb',
    accentHex: '#f97316',
    accentInt: 0xf97316,
    primary: {
      name: 'Flame Jet',
      cooldown: 0.32,
      windup: 0.02,
      active: 0.08,
      recovery: 0.04,
      damage: 17,
      damageType: 'magic',
      range: 7.8,
      arcRad: 0.45,
      knockback: 1.5,
    },
    secondary: {
      name: 'Fireball',
      cooldown: 1.8,
      windup: 0.06,
      active: 0.09,
      recovery: 0.11,
      damage: 68,
      damageType: 'magic',
      range: 15.0,
      arcRad: 0.2,
      knockback: 8.5,
    },
  },
  sniper: {
    id: 'sniper',
    name: 'Rift Sniper',
    tier: 3,
    damageType: 'physical',
    roleHint: 'Physical · High-Caliber & Snare Trap',
    accentHex: '#f43f5e',
    accentInt: 0xf43f5e,
    primary: {
      name: 'Long Shot',
      cooldown: 1.72,
      windup: 0.09,
      active: 0.08,
      recovery: 0.16,
      damage: 96,
      damageType: 'physical',
      range: 28.0,
      arcRad: 0.08,
      knockback: 9.0,
    },
    secondary: {
      name: 'Snare Trap',
      cooldown: 2.1,
      windup: 0.05,
      active: 0.08,
      recovery: 0.1,
      damage: 72,
      damageType: 'physical',
      range: 2.3,
      arcRad: Math.PI * 2,
      knockback: 2.0,
    },
  },
  chakram: {
    id: 'chakram',
    name: 'Blood Chakram',
    tier: 3,
    damageType: 'physical',
    roleHint: 'Physical · Boomerang & Triple Fan',
    accentHex: '#fda4af',
    accentInt: 0xfda4af,
    primary: {
      name: 'Boomerang',
      cooldown: 0.84,
      windup: 0.04,
      active: 0.08,
      recovery: 0.08,
      damage: 35,
      damageType: 'physical',
      range: 14.0,
      arcRad: 0.2,
      knockback: 3.0,
    },
    secondary: {
      name: 'Crimson Fan',
      cooldown: 1.84,
      windup: 0.06,
      active: 0.1,
      recovery: 0.12,
      damage: 33,
      damageType: 'physical',
      range: 13.0,
      arcRad: 0.65,
      knockback: 4.5,
    },
  },
  minigun: {
    id: 'minigun',
    name: 'Gatling Repeater',
    tier: 4,
    damageType: 'physical',
    roleHint: 'Physical · Bullet Hail & Suppression',
    accentHex: '#fde047',
    accentInt: 0xfde047,
    primary: {
      name: 'Lead Hail',
      cooldown: 0.24,
      windup: 0.02,
      active: 0.05,
      recovery: 0.03,
      damage: 17,
      damageType: 'physical',
      range: 17.0,
      arcRad: 0.16,
      knockback: 2.2,
    },
    secondary: {
      name: 'Lead Sweep',
      cooldown: 1.9,
      windup: 0.06,
      active: 0.16,
      recovery: 0.14,
      damage: 21,
      damageType: 'physical',
      range: 15.0,
      arcRad: 0.85,
      knockback: 5.5,
    },
  },
  railgun: {
    id: 'railgun',
    name: 'Hellfire Railgun',
    tier: 4,
    damageType: 'magic',
    roleHint: 'Magic · Piercing Plasma & EMP Nova',
    accentHex: '#22d3ee',
    accentInt: 0x22d3ee,
    primary: {
      name: 'Plasma Beam',
      cooldown: 1.44,
      windup: 0.08,
      active: 0.08,
      recovery: 0.14,
      damage: 90,
      damageType: 'magic',
      range: 26.0,
      arcRad: 0.1,
      knockback: 9.0,
    },
    secondary: {
      name: 'EMP Pulse',
      cooldown: 2.3,
      windup: 0.06,
      active: 0.12,
      recovery: 0.14,
      damage: 48,
      damageType: 'magic',
      range: 5.2,
      arcRad: Math.PI * 2,
      knockback: 13.0,
    },
  },
  grimoire: {
    id: 'grimoire',
    name: 'Abyss Grimoire',
    tier: 4,
    damageType: 'magic',
    roleHint: 'Magic · Homing Hex & Green Nova',
    accentHex: '#4ade80',
    accentInt: 0x4ade80,
    primary: {
      name: 'Hex Skulls',
      cooldown: 0.68,
      windup: 0.04,
      active: 0.08,
      recovery: 0.08,
      damage: 36,
      damageType: 'magic',
      range: 18.0,
      arcRad: 0.35,
      knockback: 3.5,
    },
    secondary: {
      name: 'Green Nova',
      cooldown: 2.16,
      windup: 0.07,
      active: 0.16,
      recovery: 0.14,
      damage: 66,
      damageType: 'magic',
      range: 5.6,
      arcRad: Math.PI * 2,
      knockback: 11.0,
    },
  },
  greatsword: {
    id: 'greatsword',
    name: 'Infernal Greatsword',
    tier: 4,
    damageType: 'hybrid',
    roleHint: 'Hybrid · Titan Cleave & Magma Slam',
    accentHex: '#ff6b35',
    accentInt: 0xff6b35,
    primary: {
      name: 'Titan Cleave',
      cooldown: 1.24,
      windup: 0.11,
      active: 0.16,
      recovery: 0.16,
      damage: 78,
      damageType: 'physical',
      range: 4.4,
      arcRad: Math.PI * 1.1,
      knockback: 13.0,
    },
    secondary: {
      name: 'Magma Slam',
      cooldown: 2.3,
      windup: 0.12,
      active: 0.18,
      recovery: 0.18,
      damage: 94,
      damageType: 'magic',
      range: 5.0,
      arcRad: Math.PI * 2,
      knockback: 15.0,
    },
  },

  // === 7 New Magic & Hybrid Weapons ===
  arcane_staff: {
    id: 'arcane_staff',
    name: 'Arcane Staff',
    tier: 2,
    damageType: 'magic',
    roleHint: 'Magic · Homing Bolts & Astral Meteor',
    accentHex: '#c084fc',
    accentInt: 0xc084fc,
    primary: {
      name: 'Arcane Bolt',
      cooldown: 0.62,
      windup: 0.04,
      active: 0.08,
      recovery: 0.08,
      damage: 32,
      damageType: 'magic',
      range: 17.5,
      arcRad: 0.25,
      knockback: 3.5,
    },
    secondary: {
      name: 'Astral Meteor',
      cooldown: 2.2,
      windup: 0.08,
      active: 0.12,
      recovery: 0.14,
      damage: 78,
      damageType: 'magic',
      range: 15.0,
      arcRad: 0.2,
      knockback: 9.0,
    },
  },
  void_orb: {
    id: 'void_orb',
    name: 'Void Orb',
    tier: 3,
    damageType: 'magic',
    roleHint: 'Magic · Gravity Pull & Singularity Burst',
    accentHex: '#a855f7',
    accentInt: 0xa855f7,
    primary: {
      name: 'Gravity Pulse',
      cooldown: 1.15,
      windup: 0.06,
      active: 0.1,
      recovery: 0.1,
      damage: 22,
      damageType: 'magic',
      range: 14.0,
      arcRad: 0.2,
      knockback: -2.5,
    },
    secondary: {
      name: 'Singularity',
      cooldown: 2.35,
      windup: 0.08,
      active: 0.14,
      recovery: 0.15,
      damage: 86,
      damageType: 'magic',
      range: 13.0,
      arcRad: Math.PI * 2,
      knockback: 11.5,
    },
  },
  stormcaller_wand: {
    id: 'stormcaller_wand',
    name: 'Stormcaller Wand',
    tier: 2,
    damageType: 'magic',
    roleHint: 'Magic · Chain Lightning & Thunder Stun',
    accentHex: '#38bdf8',
    accentInt: 0x38bdf8,
    primary: {
      name: 'Chain Spark',
      cooldown: 0.68,
      windup: 0.04,
      active: 0.08,
      recovery: 0.08,
      damage: 30,
      damageType: 'magic',
      range: 14.5,
      arcRad: 0.45,
      knockback: 3.0,
    },
    secondary: {
      name: 'Thunderclap',
      cooldown: 2.05,
      windup: 0.05,
      active: 0.12,
      recovery: 0.12,
      damage: 54,
      damageType: 'magic',
      range: 5.4,
      arcRad: Math.PI * 2,
      knockback: 12.0,
    },
  },
  frostbrand: {
    id: 'frostbrand',
    name: 'Frostbrand',
    tier: 3,
    damageType: 'hybrid',
    roleHint: 'Hybrid · Chilling Blade & Glacial Shatter',
    accentHex: '#67e8f9',
    accentInt: 0x67e8f9,
    primary: {
      name: 'Frost Cleave',
      cooldown: 0.78,
      windup: 0.06,
      active: 0.12,
      recovery: 0.1,
      damage: 38,
      damageType: 'hybrid',
      range: 4.1,
      arcRad: Math.PI * 0.9,
      knockback: 6.0,
    },
    secondary: {
      name: 'Glacial Shatter',
      cooldown: 1.92,
      windup: 0.07,
      active: 0.15,
      recovery: 0.14,
      damage: 64,
      damageType: 'magic',
      range: 5.2,
      arcRad: Math.PI * 2,
      knockback: 9.5,
    },
  },
  cursed_censer: {
    id: 'cursed_censer',
    name: 'Cursed Censer',
    tier: 3,
    damageType: 'magic',
    roleHint: 'Magic · Piercing Burn & Wailing Lantern',
    accentHex: '#22c55e',
    accentInt: 0x22c55e,
    primary: {
      name: 'Blight Wave',
      cooldown: 0.88,
      windup: 0.06,
      active: 0.12,
      recovery: 0.1,
      damage: 36,
      damageType: 'magic',
      range: 12.5,
      arcRad: 0.45,
      knockback: 4.0,
    },
    secondary: {
      name: 'Wailing Lantern',
      cooldown: 2.5,
      windup: 0.06,
      active: 0.1,
      recovery: 0.12,
      damage: 42,
      damageType: 'magic',
      range: 4.5,
      arcRad: Math.PI * 2,
      knockback: 5.0,
    },
  },
  runic_gauntlets: {
    id: 'runic_gauntlets',
    name: 'Runic Gauntlets',
    tier: 2,
    damageType: 'hybrid',
    roleHint: 'Hybrid · 3-Hit Combo & Shockwave Palm',
    accentHex: '#f59e0b',
    accentInt: 0xf59e0b,
    primary: {
      name: 'Runic Flurry',
      cooldown: 0.42,
      windup: 0.03,
      active: 0.09,
      recovery: 0.06,
      damage: 26,
      damageType: 'physical',
      range: 2.8,
      arcRad: Math.PI * 0.8,
      knockback: 4.5,
    },
    secondary: {
      name: 'Shockwave Palm',
      cooldown: 1.68,
      windup: 0.05,
      active: 0.14,
      recovery: 0.11,
      damage: 62,
      damageType: 'magic',
      range: 6.4,
      arcRad: Math.PI * 0.55,
      knockback: 12.0,
    },
  },
  starfire_bow: {
    id: 'starfire_bow',
    name: 'Starfire Bow',
    tier: 4,
    damageType: 'hybrid',
    roleHint: 'Hybrid · Splitting Starlight & Arrow Rain',
    accentHex: '#fde047',
    accentInt: 0xfde047,
    primary: {
      name: 'Radiant Shot',
      cooldown: 0.7,
      windup: 0.04,
      active: 0.07,
      recovery: 0.08,
      damage: 46,
      damageType: 'hybrid',
      range: 21.0,
      arcRad: 0.12,
      knockback: 5.5,
    },
    secondary: {
      name: 'Arrow Rain',
      cooldown: 2.24,
      windup: 0.08,
      active: 0.14,
      recovery: 0.14,
      damage: 74,
      damageType: 'magic',
      range: 16.0,
      arcRad: 0.4,
      knockback: 7.0,
    },
  },
  saunfrdv: {
    id: 'saunfrdv',
    name: 'SaunFRDV',
    tier: 4,
    damageType: 'true',
    roleHint: 'True · Seal-Breaker Cannon & VP Overcharge',
    accentHex: '#facc15',
    accentInt: 0xfacc15,
    primary: {
      name: 'Hellfire Lance',
      cooldown: 0.44,
      windup: 0.03,
      active: 0.07,
      recovery: 0.07,
      damage: 58,
      damageType: 'true',
      range: 25.0,
      arcRad: 0.1,
      knockback: 7.5,
    },
    secondary: {
      name: 'Overcharge',
      cooldown: 1.8,
      windup: 0.08,
      active: 0.16,
      recovery: 0.14,
      damage: 112,
      damageType: 'true',
      range: 26.0,
      arcRad: 0.35,
      knockback: 12.0,
    },
  },
};

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  ...CORE_WEAPONS,
  ...buildWeaponVariants(CORE_WEAPONS),
};

export function weaponBehavior(id: WeaponId): CoreWeaponId {
  return WEAPONS[id].behavior ?? (id as CoreWeaponId);
}

const CORE_WEARABLES: Partial<Record<WearableId, WearableSpec>> = {
  sunfire_aegis: {
    id: 'sunfire_aegis',
    name: 'Sunfire Aegis',
    shortDesc: '20% Armor · 15% MR',
    passiveDesc: 'Immolate: Scorches foes within 3.6u with ramping magic fire ticks.',
    armorPct: 0.2,
    mrPct: 0.15,
    accentHex: '#f97316',
    accentInt: 0xf97316,
  },
  thornmail: {
    id: 'thornmail',
    name: 'Thornmail',
    shortDesc: '35% Armor · 0% MR',
    passiveDesc: 'Thorns: Reflects magic damage onto attackers and chills them 20%.',
    armorPct: 0.35,
    mrPct: 0.0,
    accentHex: '#cbd5e1',
    accentInt: 0xcbd5e1,
  },
  spirit_visage: {
    id: 'spirit_visage',
    name: 'Spirit Visage',
    shortDesc: '0% Armor · 35% MR · +25 HP',
    passiveDesc: 'Boundless Vitality: +35% Potion & Shield healing power and +25 Max HP.',
    armorPct: 0.0,
    mrPct: 0.35,
    accentHex: '#4ade80',
    accentInt: 0x4ade80,
  },
  force_of_nature: {
    id: 'force_of_nature',
    name: 'Force of Nature',
    shortDesc: '0% Armor · 30% MR · -25% DoT',
    passiveDesc: 'Steadfast: Taking hits stacks +5% Speed & +MR (up to 4x, 45% cap).',
    armorPct: 0.0,
    mrPct: 0.3,
    accentHex: '#38bdf8',
    accentInt: 0x38bdf8,
  },
  frozen_heart: {
    id: 'frozen_heart',
    name: 'Frozen Heart',
    shortDesc: '32% Armor · +15% Haste',
    passiveDesc: "Winter's Caress: 6u aura slows enemy speed & windup 22%; 15% faster CDs.",
    armorPct: 0.32,
    mrPct: 0.0,
    accentHex: '#67e8f9',
    accentInt: 0x67e8f9,
  },
  banshees_veil: {
    id: 'banshees_veil',
    name: "Banshee's Veil",
    shortDesc: '0% Armor · 25% MR · Shield',
    passiveDesc: 'Annul: Recharging 14s Spell Shield blocks 1 hit & blasts foes away.',
    armorPct: 0.0,
    mrPct: 0.25,
    accentHex: '#c084fc',
    accentInt: 0xc084fc,
  },
  jaksho: {
    id: 'jaksho',
    name: "Jak'Sho, The Protean",
    shortDesc: '18% Arm / 18% MR → 45%',
    passiveDesc: 'Voidborn: Stacks +3% Arm/MR per sec (max 8); max stacks drain & heal 12 HP.',
    armorPct: 0.18,
    mrPct: 0.18,
    accentHex: '#a855f7',
    accentInt: 0xa855f7,
  },
  iceborn_gauntlet: {
    id: 'iceborn_gauntlet',
    name: 'Iceborn Gauntlet',
    shortDesc: '26% Armor · 12% MR',
    passiveDesc: 'Spellblade: After Secondary or Dash, next Primary blasts a 40% slow frost ring.',
    armorPct: 0.26,
    mrPct: 0.12,
    accentHex: '#22d3ee',
    accentInt: 0x22d3ee,
  },
  ritual_bone: {
    id: 'ritual_bone', name: 'Ritual Bone', shortDesc: '10% Armor · +15 HP',
    passiveDesc: 'A bone from the clearing grants 15 maximum health.',
    armorPct: 0.1, mrPct: 0, accentHex: '#d6d3b2', accentInt: 0xd6d3b2,
  },
  limbo_lantern: {
    id: 'limbo_lantern', name: 'Lantern of Limbo', shortDesc: '20% MR · +10% Speed',
    passiveDesc: 'The lost flame grants 10% movement speed.',
    armorPct: 0, mrPct: 0.2, accentHex: '#8dd8d8', accentInt: 0x8dd8d8,
  },
  forge_heart: {
    id: 'forge_heart', name: 'Forge Heart', shortDesc: '20% Armor · +10% Damage',
    passiveDesc: 'The furnace heart grants 10% weapon damage.',
    armorPct: 0.2, mrPct: 0, accentHex: '#fb923c', accentInt: 0xfb923c,
  },
  traitors_mirror: {
    id: 'traitors_mirror', name: "Traitor's Mirror", shortDesc: '15% MR · 10% Haste',
    passiveDesc: 'A frozen reflection reduces attack and dash cooldowns by 10%.',
    armorPct: 0, mrPct: 0.15, accentHex: '#a5f3fc', accentInt: 0xa5f3fc,
  },
  abyssal_seal: {
    id: 'abyssal_seal', name: 'Abyssal Seal', shortDesc: '12% Armor / MR · +20% Healing',
    passiveDesc: 'The broken seal increases potion healing by 20%.',
    armorPct: 0.12, mrPct: 0.12, accentHex: '#e879a5', accentInt: 0xe879a5,
  },
  ritual_ash: {
    id: 'ritual_ash', name: 'Ashen Reliquary', shortDesc: '15% Armor · +10% Healing',
    passiveDesc: 'Ash from the ritual strengthens potion healing by 10%.',
    armorPct: 0.15, mrPct: 0, accentHex: '#d8b8a0', accentInt: 0xd8b8a0,
  },
  pilgrim_charm: {
    id: 'pilgrim_charm', name: "Pilgrim's Charm", shortDesc: '15% MR · +10 HP',
    passiveDesc: 'A charm carried through Limbo grants 10 maximum health.',
    armorPct: 0, mrPct: 0.15, accentHex: '#8ec5bd', accentInt: 0x8ec5bd,
  },
  slag_crown: {
    id: 'slag_crown', name: 'Slag Crown', shortDesc: '10% Armor / MR · +6% Damage',
    passiveDesc: 'A crown forged in Violence grants 6% weapon damage.',
    armorPct: 0.1, mrPct: 0.1, accentHex: '#e9954f', accentInt: 0xe9954f,
  },
  rime_shroud: {
    id: 'rime_shroud', name: 'Rime Shroud', shortDesc: '15% MR · +8% Speed',
    passiveDesc: 'A Treachery-woven shroud grants 8% movement speed.',
    armorPct: 0, mrPct: 0.15, accentHex: '#b2e8f4', accentInt: 0xb2e8f4,
  },
  hellbound_idol: {
    id: 'hellbound_idol', name: 'Hellbound Idol', shortDesc: '10% Armor / MR · 8% Haste',
    passiveDesc: 'The abyssal idol reduces attack and dash cooldowns by 8%.',
    armorPct: 0.1, mrPct: 0.1, accentHex: '#db7187', accentInt: 0xdb7187,
  },
};

export const WEARABLES = { ...CORE_WEARABLES, ...buildRelicVariants() } as Record<WearableId, WearableSpec>;

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetypeSpec> = {
  zombie_sword: {
    kind: 'zombie_sword',
    name: 'Blade Zombie',
    maxHp: 56,
    speed: 3.7,
    radius: 0.68,
    attackRange: 2.25,
    attackDamage: 16,
    damageType: 'physical',
    armor: 5,
    magicResist: 5,
    windupTime: 0.32,
    cooldown: 0.85,
    scoreValue: 90,
    hasWeakPoint: false,
    isRanged: false,
  },
  zombie_club: {
    kind: 'zombie_club',
    name: 'Brute Zombie',
    maxHp: 84,
    speed: 3.15,
    radius: 0.78,
    attackRange: 2.45,
    attackDamage: 24,
    damageType: 'physical',
    armor: 15,
    magicResist: 5,
    windupTime: 0.42,
    cooldown: 1.05,
    scoreValue: 120,
    hasWeakPoint: false,
    isRanged: false,
  },
  zombie_bomber: {
    kind: 'zombie_bomber',
    name: 'Blight Bomber',
    maxHp: 46,
    speed: 4.9,
    radius: 0.7,
    attackRange: 2.6,
    attackDamage: 34,
    damageType: 'hybrid',
    armor: 10,
    magicResist: 15,
    windupTime: 0.48,
    cooldown: 1.5,
    scoreValue: 150,
    hasWeakPoint: false,
    isRanged: false,
  },
  cultist: {
    kind: 'cultist',
    name: 'Rift Cultist',
    maxHp: 50,
    speed: 3.85,
    radius: 0.65,
    attackRange: 13.0,
    attackDamage: 18,
    damageType: 'magic',
    armor: 10,
    magicResist: 48,
    windupTime: 0.42,
    cooldown: 1.3,
    scoreValue: 145,
    hasWeakPoint: false,
    isRanged: true,
  },
  wisp_lantern: {
    kind: 'wisp_lantern',
    name: 'Lantern Wisp',
    maxHp: 42,
    speed: 4.4,
    radius: 0.56,
    attackRange: 13.5,
    attackDamage: 15,
    damageType: 'magic',
    armor: 8,
    magicResist: 44,
    windupTime: 0.36,
    cooldown: 1.25,
    scoreValue: 140,
    hasWeakPoint: false,
    isRanged: true,
  },
  bog_shaman: {
    kind: 'bog_shaman',
    name: 'Bog Shaman',
    maxHp: 64,
    speed: 3.3,
    radius: 0.7,
    attackRange: 13.5,
    attackDamage: 17,
    damageType: 'magic',
    armor: 12,
    magicResist: 46,
    windupTime: 0.46,
    cooldown: 1.6,
    scoreValue: 170,
    hasWeakPoint: false,
    isRanged: true,
  },
  skeleton: {
    kind: 'skeleton',
    name: 'Chain Skeleton',
    maxHp: 54,
    speed: 4.4,
    radius: 0.62,
    attackRange: 6.4,
    attackDamage: 19,
    damageType: 'physical',
    armor: 10,
    magicResist: 10,
    windupTime: 0.38,
    cooldown: 1.1,
    scoreValue: 145,
    hasWeakPoint: false,
    isRanged: true,
  },
  skeleton_archer: {
    kind: 'skeleton_archer',
    name: 'Bone Marksman',
    maxHp: 50,
    speed: 3.9,
    radius: 0.62,
    attackRange: 14.5,
    attackDamage: 21,
    damageType: 'physical',
    armor: 8,
    magicResist: 10,
    windupTime: 0.44,
    cooldown: 1.28,
    scoreValue: 165,
    hasWeakPoint: false,
    isRanged: true,
  },
  imp: {
    kind: 'imp',
    name: 'Hell Imp',
    maxHp: 48,
    speed: 5.8,
    radius: 0.58,
    attackRange: 11.5,
    attackDamage: 18,
    damageType: 'magic',
    armor: 10,
    magicResist: 38,
    windupTime: 0.32,
    cooldown: 1.0,
    scoreValue: 160,
    hasWeakPoint: false,
    isRanged: true,
  },
  cinder_hound: {
    kind: 'cinder_hound',
    name: 'Cinder Hound',
    maxHp: 74,
    speed: 6.0,
    radius: 0.72,
    attackRange: 7.4,
    attackDamage: 22,
    damageType: 'hybrid',
    armor: 20,
    magicResist: 30,
    windupTime: 0.36,
    cooldown: 1.15,
    scoreValue: 195,
    hasWeakPoint: false,
    isRanged: false,
  },
  hell_warlock: {
    kind: 'hell_warlock',
    name: 'Hell Warlock',
    maxHp: 82,
    speed: 3.7,
    radius: 0.68,
    attackRange: 14.5,
    attackDamage: 20,
    damageType: 'magic',
    armor: 14,
    magicResist: 56,
    windupTime: 0.44,
    cooldown: 1.45,
    scoreValue: 225,
    hasWeakPoint: false,
    isRanged: true,
  },
  hell_knight: {
    kind: 'hell_knight',
    name: 'Hell Knight',
    maxHp: 124,
    speed: 4.25,
    radius: 0.84,
    attackRange: 2.75,
    attackDamage: 28,
    damageType: 'physical',
    armor: 55,
    magicResist: 15,
    windupTime: 0.36,
    cooldown: 0.95,
    scoreValue: 220,
    hasWeakPoint: false,
    isRanged: false,
  },
  spider: {
    kind: 'spider',
    name: 'Web Spider',
    maxHp: 48,
    speed: 5.5,
    radius: 0.7,
    attackRange: 7.8,
    attackDamage: 18,
    damageType: 'physical',
    armor: 8,
    magicResist: 8,
    windupTime: 0.34,
    cooldown: 1.05,
    scoreValue: 140,
    hasWeakPoint: false,
    isRanged: false,
  },
  spider_spitter: {
    kind: 'spider_spitter',
    name: 'Acid Brood',
    maxHp: 68,
    speed: 4.3,
    radius: 0.76,
    attackRange: 11.0,
    attackDamage: 18,
    damageType: 'magic',
    armor: 10,
    magicResist: 32,
    windupTime: 0.4,
    cooldown: 1.45,
    scoreValue: 175,
    hasWeakPoint: false,
    isRanged: true,
  },
  magma_imp: {
    kind: 'magma_imp',
    name: 'Magma Fiend',
    maxHp: 74,
    speed: 5.1,
    radius: 0.68,
    attackRange: 12.0,
    attackDamage: 22,
    damageType: 'magic',
    armor: 15,
    magicResist: 45,
    windupTime: 0.36,
    cooldown: 1.15,
    scoreValue: 210,
    hasWeakPoint: false,
    isRanged: true,
  },
  magma_slime: {
    kind: 'magma_slime',
    name: 'Magma Slime',
    maxHp: 112,
    speed: 3.1,
    radius: 0.9,
    attackRange: 2.6,
    attackDamage: 23,
    damageType: 'magic',
    armor: 18,
    magicResist: 36,
    windupTime: 0.4,
    cooldown: 1.15,
    scoreValue: 220,
    hasWeakPoint: false,
    isRanged: false,
  },
  magma_mite: {
    kind: 'magma_mite',
    name: 'Molten Shard',
    maxHp: 38,
    speed: 5.8,
    radius: 0.48,
    attackRange: 2.0,
    attackDamage: 14,
    damageType: 'hybrid',
    armor: 8,
    magicResist: 15,
    windupTime: 0.25,
    cooldown: 0.85,
    scoreValue: 75,
    hasWeakPoint: false,
    isRanged: false,
  },
  obsidian_sentinel: {
    kind: 'obsidian_sentinel',
    name: 'Obsidian Sentinel',
    maxHp: 155,
    speed: 2.8,
    radius: 0.94,
    attackRange: 7.2,
    attackDamage: 30,
    damageType: 'physical',
    armor: 78,
    magicResist: 16,
    windupTime: 0.5,
    cooldown: 1.45,
    scoreValue: 290,
    hasWeakPoint: false,
    isRanged: false,
  },
  ash_gargoyle: {
    kind: 'ash_gargoyle',
    name: 'Ash Gargoyle',
    maxHp: 104,
    speed: 5.2,
    radius: 0.78,
    attackRange: 8.6,
    attackDamage: 25,
    damageType: 'physical',
    armor: 48,
    magicResist: 18,
    windupTime: 0.36,
    cooldown: 1.1,
    scoreValue: 240,
    hasWeakPoint: false,
    isRanged: false,
  },
  wraith: {
    kind: 'wraith',
    name: 'Shadow Wraith',
    maxHp: 74,
    speed: 5.4,
    radius: 0.66,
    attackRange: 2.85,
    attackDamage: 24,
    damageType: 'magic',
    armor: 12,
    magicResist: 55,
    windupTime: 0.3,
    cooldown: 0.98,
    scoreValue: 210,
    hasWeakPoint: false,
    isRanged: false,
  },
  void_reaper: {
    kind: 'void_reaper',
    name: 'Emerald Reaper',
    maxHp: 108,
    speed: 6.0,
    radius: 0.72,
    attackRange: 3.25,
    attackDamage: 28,
    damageType: 'magic',
    armor: 18,
    magicResist: 58,
    windupTime: 0.26,
    cooldown: 0.88,
    scoreValue: 285,
    hasWeakPoint: false,
    isRanged: false,
  },
  plague_archon: {
    kind: 'plague_archon',
    name: 'Greenfire Archon',
    maxHp: 96,
    speed: 4.0,
    radius: 0.74,
    attackRange: 15.0,
    attackDamage: 24,
    damageType: 'magic',
    armor: 14,
    magicResist: 65,
    windupTime: 0.4,
    cooldown: 1.35,
    scoreValue: 295,
    hasWeakPoint: false,
    isRanged: true,
  },
  spectral_banshee: {
    kind: 'spectral_banshee',
    name: 'Spectral Banshee',
    maxHp: 92,
    speed: 5.1,
    radius: 0.68,
    attackRange: 7.5,
    attackDamage: 25,
    damageType: 'magic',
    armor: 15,
    magicResist: 66,
    windupTime: 0.38,
    cooldown: 1.25,
    scoreValue: 300,
    hasWeakPoint: false,
    isRanged: true,
  },
  plague_alchemist: {
    kind: 'plague_alchemist',
    name: 'Plague Alchemist',
    maxHp: 98,
    speed: 3.5,
    radius: 0.72,
    attackRange: 14.5,
    attackDamage: 21,
    damageType: 'magic',
    armor: 16,
    magicResist: 58,
    windupTime: 0.46,
    cooldown: 1.55,
    scoreValue: 285,
    hasWeakPoint: false,
    isRanged: true,
  },
  abyss_brute: {
    kind: 'abyss_brute',
    name: 'Abyss Juggernaut',
    maxHp: 185,
    speed: 3.7,
    radius: 0.96,
    attackRange: 2.95,
    attackDamage: 34,
    damageType: 'physical',
    armor: 60,
    magicResist: 18,
    windupTime: 0.4,
    cooldown: 1.05,
    scoreValue: 320,
    hasWeakPoint: false,
    isRanged: false,
  },
  abyss_paladin: {
    kind: 'abyss_paladin',
    name: 'Abyss Paladin',
    maxHp: 168,
    speed: 4.35,
    radius: 0.88,
    attackRange: 9.5,
    attackDamage: 30,
    damageType: 'hybrid',
    armor: 58,
    magicResist: 48,
    windupTime: 0.36,
    cooldown: 1.05,
    scoreValue: 340,
    hasWeakPoint: false,
    isRanged: true,
  },
  robot_pistol: {
    kind: 'robot_pistol',
    name: 'Pistol Automaton',
    maxHp: 165,
    speed: 2.85,
    radius: 0.92,
    attackRange: 13.0,
    attackDamage: 16,
    damageType: 'physical',
    armor: 72,
    magicResist: 12,
    windupTime: 0.4,
    cooldown: 1.35,
    scoreValue: 250,
    hasWeakPoint: true,
    isRanged: true,
  },
  robot_sniper: {
    kind: 'robot_sniper',
    name: 'Sniper Automaton',
    maxHp: 180,
    speed: 2.4,
    radius: 0.95,
    attackRange: 18.0,
    attackDamage: 34,
    damageType: 'physical',
    armor: 68,
    magicResist: 12,
    windupTime: 0.62,
    cooldown: 1.85,
    scoreValue: 310,
    hasWeakPoint: true,
    isRanged: true,
  },
  robot_pyro: {
    kind: 'robot_pyro',
    name: 'Pyro Automaton',
    maxHp: 205,
    speed: 2.6,
    radius: 0.98,
    attackRange: 9.0,
    attackDamage: 20,
    damageType: 'hybrid',
    armor: 68,
    magicResist: 16,
    windupTime: 0.44,
    cooldown: 1.5,
    scoreValue: 330,
    hasWeakPoint: true,
    isRanged: true,
  },
  robot_tesla: {
    kind: 'robot_tesla',
    name: 'Tesla Coil Walker',
    maxHp: 190,
    speed: 2.55,
    radius: 0.96,
    attackRange: 5.5,
    attackDamage: 24,
    damageType: 'magic',
    armor: 74,
    magicResist: 18,
    windupTime: 0.5,
    cooldown: 1.55,
    scoreValue: 325,
    hasWeakPoint: true,
    isRanged: false,
  },
  boss_zombie: {
    kind: 'boss_zombie',
    name: 'Goliath Rotjaw',
    maxHp: 900,
    speed: 3.6,
    radius: 2.45,
    attackRange: 6.4,
    attackDamage: 32,
    damageType: 'physical',
    armor: 40,
    magicResist: 20,
    windupTime: 0.48,
    cooldown: 1.1,
    scoreValue: 1200,
    hasWeakPoint: false,
    isRanged: false,
    isBoss: true,
  },
  // === Map 1: Ritual Grounds ===
  cultist_dagger: {
    kind: 'cultist_dagger',
    name: 'Shadow Cultist',
    maxHp: 38,
    speed: 5.1,
    radius: 0.62,
    attackRange: 2.3,
    attackDamage: 11,
    damageType: 'physical',
    armor: 6,
    magicResist: 18,
    windupTime: 0.3,
    cooldown: 1.05,
    scoreValue: 130,
    hasWeakPoint: false,
    isRanged: false,
  },
  cultist_empowered: {
    kind: 'cultist_empowered',
    name: 'Possessed Zealot',
    maxHp: 68,
    speed: 4.3,
    radius: 0.72,
    attackRange: 13.0,
    attackDamage: 13,
    damageType: 'magic',
    armor: 14,
    magicResist: 38,
    windupTime: 0.42,
    cooldown: 1.35,
    scoreValue: 190,
    hasWeakPoint: false,
    isRanged: true,
  },
  rat_swarm: {
    kind: 'rat_swarm',
    name: 'Possessed Rat',
    maxHp: 22,
    speed: 5.5,
    radius: 0.48,
    attackRange: 1.65,
    attackDamage: 8,
    damageType: 'physical',
    armor: 0,
    magicResist: 4,
    windupTime: 0.28,
    cooldown: 0.9,
    scoreValue: 75,
    hasWeakPoint: false,
    isRanged: false,
  },
  crow_flock: {
    kind: 'crow_flock',
    name: 'Blight Crow',
    maxHp: 26,
    speed: 5.8,
    radius: 0.5,
    attackRange: 5.2,
    attackDamage: 9,
    damageType: 'physical',
    armor: 2,
    magicResist: 10,
    windupTime: 0.36,
    cooldown: 1.18,
    scoreValue: 90,
    hasWeakPoint: false,
    isRanged: false,
  },
  scorpion: {
    kind: 'scorpion',
    name: 'Venom Scorpion',
    maxHp: 40,
    speed: 4.4,
    radius: 0.62,
    attackRange: 2.4,
    attackDamage: 12,
    damageType: 'hybrid',
    armor: 20,
    magicResist: 8,
    windupTime: 0.36,
    cooldown: 1.15,
    scoreValue: 115,
    hasWeakPoint: false,
    isRanged: false,
  },
  plague_frog: {
    kind: 'plague_frog',
    name: 'Cursed Toad',
    maxHp: 42,
    speed: 4.4,
    radius: 0.58,
    attackRange: 4.5,
    attackDamage: 11,
    damageType: 'hybrid',
    armor: 6,
    magicResist: 18,
    windupTime: 0.38,
    cooldown: 1.35,
    scoreValue: 115,
    hasWeakPoint: false,
    isRanged: false,
  },
  wolf: {
    kind: 'wolf',
    name: 'Dire Wolf',
    maxHp: 52,
    speed: 5.7,
    radius: 0.7,
    attackRange: 5.2,
    attackDamage: 13,
    damageType: 'physical',
    armor: 10,
    magicResist: 8,
    windupTime: 0.34,
    cooldown: 1.1,
    scoreValue: 145,
    hasWeakPoint: false,
    isRanged: false,
  },
  possessed_deer: {
    kind: 'possessed_deer',
    name: 'Antlered Fiend',
    maxHp: 62,
    speed: 5.1,
    radius: 0.78,
    attackRange: 6.6,
    attackDamage: 15,
    damageType: 'physical',
    armor: 14,
    magicResist: 12,
    windupTime: 0.44,
    cooldown: 1.35,
    scoreValue: 160,
    hasWeakPoint: false,
    isRanged: false,
  },
  wild_boar: {
    kind: 'wild_boar',
    name: 'Possessed Boar',
    maxHp: 74,
    speed: 4.7,
    radius: 0.82,
    attackRange: 6.8,
    attackDamage: 16,
    damageType: 'physical',
    armor: 24,
    magicResist: 10,
    windupTime: 0.48,
    cooldown: 1.4,
    scoreValue: 175,
    hasWeakPoint: false,
    isRanged: false,
  },
  phantom_fox: {
    kind: 'phantom_fox',
    name: 'Hex Fox',
    maxHp: 48,
    speed: 5.6,
    radius: 0.62,
    attackRange: 10.5,
    attackDamage: 12,
    damageType: 'magic',
    armor: 8,
    magicResist: 30,
    windupTime: 0.36,
    cooldown: 1.25,
    scoreValue: 155,
    hasWeakPoint: false,
    isRanged: true,
  },
  dire_capybara: {
    kind: 'dire_capybara',
    name: 'Cursed Capybara',
    maxHp: 88,
    speed: 3.8,
    radius: 0.84,
    attackRange: 2.2,
    attackDamage: 11,
    damageType: 'hybrid',
    armor: 24,
    magicResist: 22,
    windupTime: 0.42,
    cooldown: 1.3,
    scoreValue: 175,
    hasWeakPoint: false,
    isRanged: false,
  },
  possessed_skeleton: {
    kind: 'possessed_skeleton',
    name: 'Possessed Boneblade',
    maxHp: 72,
    speed: 4.5,
    radius: 0.68,
    attackRange: 3.4,
    attackDamage: 15,
    damageType: 'hybrid',
    armor: 20,
    magicResist: 20,
    windupTime: 0.4,
    cooldown: 1.2,
    scoreValue: 185,
    hasWeakPoint: false,
    isRanged: false,
  },
  panther: {
    kind: 'panther',
    name: 'Shadow Panther',
    maxHp: 76,
    speed: 6.0,
    radius: 0.86,
    attackRange: 6.8,
    attackDamage: 16,
    damageType: 'physical',
    armor: 14,
    magicResist: 14,
    windupTime: 0.38,
    cooldown: 1.2,
    scoreValue: 230,
    hasWeakPoint: false,
    isRanged: false,
  },
  alligator: {
    kind: 'alligator',
    name: 'Dread Alligator',
    maxHp: 112,
    speed: 3.9,
    radius: 1.0,
    attackRange: 2.5,
    attackDamage: 18,
    damageType: 'physical',
    armor: 46,
    magicResist: 14,
    windupTime: 0.48,
    cooldown: 1.35,
    scoreValue: 260,
    hasWeakPoint: false,
    isRanged: false,
  },
  tempter: {
    kind: 'tempter',
    name: 'Tempter Fiend',
    maxHp: 66,
    speed: 4.9,
    radius: 0.64,
    attackRange: 12.5,
    attackDamage: 14,
    damageType: 'magic',
    armor: 12,
    magicResist: 42,
    windupTime: 0.4,
    cooldown: 1.35,
    scoreValue: 205,
    hasWeakPoint: false,
    isRanged: true,
  },
  demon_dog: {
    kind: 'demon_dog',
    name: 'Demon Hound',
    maxHp: 78,
    speed: 5.7,
    radius: 0.78,
    attackRange: 6.0,
    attackDamage: 16,
    damageType: 'hybrid',
    armor: 18,
    magicResist: 22,
    windupTime: 0.38,
    cooldown: 1.18,
    scoreValue: 215,
    hasWeakPoint: false,
    isRanged: false,
  },
  evil_spirit: {
    kind: 'evil_spirit',
    name: 'Evil Spirit',
    maxHp: 60,
    speed: 5.1,
    radius: 0.64,
    attackRange: 11.5,
    attackDamage: 14,
    damageType: 'magic',
    armor: 8,
    magicResist: 46,
    windupTime: 0.38,
    cooldown: 1.28,
    scoreValue: 200,
    hasWeakPoint: false,
    isRanged: true,
  },
  // === Map 2: Limbo ===
  cult_spirit: {
    kind: 'cult_spirit',
    name: 'Cult Member Spirit',
    maxHp: 56,
    speed: 4.4,
    radius: 0.65,
    attackRange: 13.0,
    attackDamage: 14,
    damageType: 'magic',
    armor: 10,
    magicResist: 42,
    windupTime: 0.42,
    cooldown: 1.38,
    scoreValue: 185,
    hasWeakPoint: false,
    isRanged: true,
  },
  angered_spirit: {
    kind: 'angered_spirit',
    name: 'Angered Spirit',
    maxHp: 68,
    speed: 5.5,
    radius: 0.68,
    attackRange: 2.9,
    attackDamage: 16,
    damageType: 'magic',
    armor: 12,
    magicResist: 44,
    windupTime: 0.38,
    cooldown: 1.2,
    scoreValue: 220,
    hasWeakPoint: false,
    isRanged: false,
  },
  vengeful_spirit: {
    kind: 'vengeful_spirit',
    name: 'Vengeful Spirit',
    maxHp: 78,
    speed: 4.9,
    radius: 0.72,
    attackRange: 12.5,
    attackDamage: 15,
    damageType: 'magic',
    armor: 16,
    magicResist: 50,
    windupTime: 0.42,
    cooldown: 1.35,
    scoreValue: 255,
    hasWeakPoint: false,
    isRanged: true,
  },
  stone_construct: {
    kind: 'stone_construct',
    name: 'Stone Construct',
    maxHp: 130,
    speed: 2.75,
    radius: 0.95,
    attackRange: 3.1,
    attackDamage: 20,
    damageType: 'physical',
    armor: 62,
    magicResist: 15,
    windupTime: 0.56,
    cooldown: 1.48,
    scoreValue: 280,
    hasWeakPoint: true,
    isRanged: false,
  },
  bone_construct: {
    kind: 'bone_construct',
    name: 'Bone Construct',
    maxHp: 112,
    speed: 3.6,
    radius: 0.9,
    attackRange: 11.0,
    attackDamage: 16,
    damageType: 'physical',
    armor: 42,
    magicResist: 22,
    windupTime: 0.46,
    cooldown: 1.32,
    scoreValue: 270,
    hasWeakPoint: false,
    isRanged: true,
  },
  // === Map 3: Violence / Map 4: Treachery ===
  scolopendra: {
    kind: 'scolopendra',
    name: 'Scolopendra',
    maxHp: 96,
    speed: 5.7,
    radius: 0.76,
    attackRange: 3.15,
    attackDamage: 19,
    damageType: 'hybrid',
    armor: 22,
    magicResist: 26,
    windupTime: 0.46,
    cooldown: 1.3,
    scoreValue: 290,
    hasWeakPoint: false,
    isRanged: false,
  },
  animal_demon: {
    kind: 'animal_demon',
    name: 'Morphed Beast',
    maxHp: 82,
    speed: 5.4,
    radius: 0.8,
    attackRange: 6.0,
    attackDamage: 16,
    damageType: 'hybrid',
    armor: 22,
    magicResist: 22,
    windupTime: 0.36,
    cooldown: 1.15,
    scoreValue: 245,
    hasWeakPoint: false,
    isRanged: false,
  },
  demon_lord: {
    kind: 'demon_lord',
    name: 'Demon Lord',
    maxHp: 132,
    speed: 4.0,
    radius: 0.96,
    attackRange: 11.5,
    attackDamage: 18,
    damageType: 'hybrid',
    armor: 38,
    magicResist: 34,
    windupTime: 0.46,
    cooldown: 1.35,
    scoreValue: 340,
    hasWeakPoint: false,
    isRanged: true,
  },
  demon_suicider: {
    kind: 'demon_suicider',
    name: 'Blight Suicider',
    maxHp: 56,
    speed: 5.5,
    radius: 0.7,
    attackRange: 2.6,
    attackDamage: 25,
    damageType: 'hybrid',
    armor: 8,
    magicResist: 12,
    windupTime: 0.56,
    cooldown: 1.5,
    scoreValue: 230,
    hasWeakPoint: false,
    isRanged: false,
  },
  demon_tyrant: {
    kind: 'demon_tyrant',
    name: 'Blood Tyrant',
    maxHp: 156,
    speed: 3.25,
    radius: 1.05,
    attackRange: 3.3,
    attackDamage: 22,
    damageType: 'physical',
    armor: 58,
    magicResist: 22,
    windupTime: 0.52,
    cooldown: 1.38,
    scoreValue: 360,
    hasWeakPoint: true,
    isRanged: false,
  },
  // === Map 4: Treachery ===
  frost_undead: {
    kind: 'frost_undead',
    name: 'Frost Undead',
    maxHp: 82,
    speed: 4.0,
    radius: 0.72,
    attackRange: 2.5,
    attackDamage: 15,
    damageType: 'physical',
    armor: 28,
    magicResist: 20,
    windupTime: 0.38,
    cooldown: 1.15,
    scoreValue: 235,
    hasWeakPoint: false,
    isRanged: false,
  },
  frost_traitor: {
    kind: 'frost_traitor',
    name: 'Frozen Traitor',
    maxHp: 74,
    speed: 4.4,
    radius: 0.68,
    attackRange: 14.5,
    attackDamage: 17,
    damageType: 'hybrid',
    armor: 20,
    magicResist: 28,
    windupTime: 0.52,
    cooldown: 1.48,
    scoreValue: 250,
    hasWeakPoint: false,
    isRanged: true,
  },
  frost_beast: {
    kind: 'frost_beast',
    name: 'Frost Beast',
    maxHp: 112,
    speed: 5.2,
    radius: 0.92,
    attackRange: 6.4,
    attackDamage: 17,
    damageType: 'physical',
    armor: 30,
    magicResist: 24,
    windupTime: 0.4,
    cooldown: 1.22,
    scoreValue: 300,
    hasWeakPoint: false,
    isRanged: false,
  },
  bitter_spirit: {
    kind: 'bitter_spirit',
    name: 'Bitter Spirit',
    maxHp: 78,
    speed: 4.9,
    radius: 0.68,
    attackRange: 12.5,
    attackDamage: 15,
    damageType: 'magic',
    armor: 14,
    magicResist: 48,
    windupTime: 0.42,
    cooldown: 1.35,
    scoreValue: 280,
    hasWeakPoint: false,
    isRanged: true,
  },
  wailing_shade: {
    kind: 'wailing_shade',
    name: 'Wailing Shade',
    maxHp: 92,
    speed: 4.4,
    radius: 0.72,
    attackRange: 3.4,
    attackDamage: 16,
    damageType: 'magic',
    armor: 16,
    magicResist: 54,
    windupTime: 0.46,
    cooldown: 1.38,
    scoreValue: 305,
    hasWeakPoint: false,
    isRanged: false,
  },
  frost_tempter: {
    kind: 'frost_tempter',
    name: 'Frost Tempter',
    maxHp: 90,
    speed: 4.8,
    radius: 0.68,
    attackRange: 14.0,
    attackDamage: 16,
    damageType: 'magic',
    armor: 18,
    magicResist: 48,
    windupTime: 0.44,
    cooldown: 1.32,
    scoreValue: 310,
    hasWeakPoint: false,
    isRanged: true,
  },
  frost_suicider: {
    kind: 'frost_suicider',
    name: 'Rime Suicider',
    maxHp: 64,
    speed: 5.6,
    radius: 0.72,
    attackRange: 2.6,
    attackDamage: 26,
    damageType: 'magic',
    armor: 12,
    magicResist: 22,
    windupTime: 0.54,
    cooldown: 1.45,
    scoreValue: 285,
    hasWeakPoint: false,
    isRanged: false,
  },
  frost_tyrant: {
    kind: 'frost_tyrant',
    name: 'Glacier Tyrant',
    maxHp: 168,
    speed: 3.25,
    radius: 1.06,
    attackRange: 3.5,
    attackDamage: 22,
    damageType: 'physical',
    armor: 62,
    magicResist: 26,
    windupTime: 0.52,
    cooldown: 1.35,
    scoreValue: 385,
    hasWeakPoint: true,
    isRanged: false,
  },
  oathbreaker: {
    kind: 'oathbreaker',
    name: 'Oathbreaker',
    maxHp: 128,
    speed: 4.7,
    radius: 0.88,
    attackRange: 8.5,
    attackDamage: 19,
    damageType: 'hybrid',
    armor: 38,
    magicResist: 38,
    windupTime: 0.42,
    cooldown: 1.22,
    scoreValue: 370,
    hasWeakPoint: false,
    isRanged: true,
  },
  high_demon: {
    kind: 'high_demon',
    name: 'High Demon',
    maxHp: 148,
    speed: 4.3,
    radius: 0.96,
    attackRange: 13.0,
    attackDamage: 19,
    damageType: 'hybrid',
    armor: 42,
    magicResist: 44,
    windupTime: 0.46,
    cooldown: 1.28,
    scoreValue: 410,
    hasWeakPoint: false,
    isRanged: true,
  },
  anchor_lord: {
    kind: 'anchor_lord',
    name: 'Shield Anchor Lord',
    maxHp: 168,
    speed: 4.1,
    radius: 1.02,
    attackRange: 9.8,
    attackDamage: 20,
    damageType: 'hybrid',
    armor: 38,
    magicResist: 38,
    windupTime: 0.46,
    cooldown: 1.3,
    scoreValue: 550,
    hasWeakPoint: false,
    isRanged: true,
  },
  // === Campaign Bosses ===
  boss_hellhound: {
    kind: 'boss_hellhound',
    name: 'The HellHound',
    maxHp: 1150,
    speed: 5.8,
    radius: 2.5,
    attackRange: 13.0,
    attackDamage: 32,
    damageType: 'hybrid',
    armor: 28,
    magicResist: 38,
    windupTime: 0.44,
    cooldown: 1.05,
    scoreValue: 1600,
    hasWeakPoint: false,
    isRanged: true,
    isBoss: true,
  },
  boss_guardian: {
    kind: 'boss_guardian',
    name: 'The Guardian',
    maxHp: 1650,
    speed: 3.6,
    radius: 2.75,
    attackRange: 12.5,
    attackDamage: 36,
    damageType: 'hybrid',
    armor: 48,
    magicResist: 44,
    windupTime: 0.46,
    cooldown: 1.1,
    scoreValue: 2400,
    hasWeakPoint: false,
    isRanged: true,
    isBoss: true,
  },
  boss_golem: {
    kind: 'boss_golem',
    name: 'Ignis Lava Colossus',
    maxHp: 1950,
    speed: 3.15,
    radius: 2.9,
    attackRange: 16.0,
    attackDamage: 40,
    damageType: 'hybrid',
    armor: 85,
    magicResist: 18,
    windupTime: 0.52,
    cooldown: 1.15,
    scoreValue: 2600,
    hasWeakPoint: true,
    isRanged: true,
    isBoss: true,
  },
  boss_dragon: {
    kind: 'boss_dragon',
    name: 'The Dragon',
    maxHp: 2100,
    speed: 4.5,
    radius: 2.95,
    attackRange: 14.5,
    attackDamage: 40,
    damageType: 'hybrid',
    armor: 60,
    magicResist: 50,
    windupTime: 0.48,
    cooldown: 1.05,
    scoreValue: 3200,
    hasWeakPoint: true,
    isRanged: true,
    isBoss: true,
  },
  boss_skeleton3: {
    kind: 'boss_skeleton3',
    name: 'Tri-Skull Sovereign',
    maxHp: 2600,
    speed: 3.9,
    radius: 2.65,
    attackRange: 17.5,
    attackDamage: 38,
    damageType: 'magic',
    armor: 28,
    magicResist: 72,
    windupTime: 0.45,
    cooldown: 0.95,
    scoreValue: 3500,
    hasWeakPoint: false,
    isRanged: true,
    isBoss: true,
  },
  boss_cain: {
    kind: 'boss_cain',
    name: 'Cain, Warden of Treachery',
    maxHp: 2900,
    speed: 4.6,
    radius: 2.55,
    attackRange: 11.5,
    attackDamage: 42,
    damageType: 'hybrid',
    armor: 52,
    magicResist: 52,
    windupTime: 0.46,
    cooldown: 0.95,
    scoreValue: 4200,
    hasWeakPoint: true,
    isRanged: false,
    isBoss: true,
  },
  boss_satan: {
    kind: 'boss_satan',
    name: 'Satan, Lord of the Abyss',
    maxHp: 5000,
    speed: 5.0,
    radius: 2.95,
    attackRange: 20.0,
    attackDamage: 44,
    damageType: 'hybrid',
    armor: 46,
    magicResist: 46,
    windupTime: 0.42,
    cooldown: 0.88,
    scoreValue: 8000,
    hasWeakPoint: true,
    isRanged: true,
    isBoss: true,
  },
};

const CORE_UPGRADES: Partial<Record<UpgradeNodeId, UpgradeNodeSpec>> = {
  // --- Weapon & Combat Evolution Tree (Offered on Wave Pedestals) ---
  w_twin_arc: {
    id: 'w_twin_arc',
    category: 'weapon',
    name: 'Twin Arc Split',
    desc: 'Ranged attacks fire extra angled shots; melee swings launch a forward shock crescent.',
    tier: 1,
    maxRank: 2,
    requires: [],
    accentHex: '#38bdf8',
  },
  w_elemental: {
    id: 'w_elemental',
    category: 'weapon',
    name: 'Arcane & Blight Edge',
    desc: 'Weapon hits chill (-40% enemy speed), ignite magic burn ticks, and boost magic potency.',
    tier: 1,
    maxRank: 2,
    requires: [],
    accentHex: '#4ade80',
  },
  w_overclock: {
    id: 'w_overclock',
    category: 'weapon',
    name: 'Combo Overclock',
    desc: 'Secondary moves refund 35% of Primary cooldown; hits shave cooldown off Secondaries.',
    tier: 1,
    maxRank: 2,
    requires: [],
    accentHex: '#facc15',
  },
  w_ricochet: {
    id: 'w_ricochet',
    category: 'weapon',
    name: 'Chain Ricochet',
    desc: 'Shots bounce to nearby foes; melee strikes arc chain lightning to adjacent targets.',
    tier: 2,
    maxRank: 2,
    requires: ['w_twin_arc'],
    accentHex: '#a78bfa',
  },
  w_pierce: {
    id: 'w_pierce',
    category: 'weapon',
    name: 'Armor & MR Shatter',
    desc: 'Shots pierce foes; hits shred 35%/70% of enemy Armor & Magic Resist.',
    tier: 2,
    maxRank: 2,
    requires: ['w_overclock'],
    accentHex: '#67e8f9',
  },
  w_explosive: {
    id: 'w_explosive',
    category: 'weapon',
    name: 'Volatile Detonation',
    desc: 'Every 3rd attack and all Heavy Secondaries trigger an explosive AoE blast.',
    tier: 2,
    maxRank: 2,
    requires: ['w_elemental'],
    accentHex: '#f97316',
  },
  w_siphon: {
    id: 'w_siphon',
    category: 'weapon',
    name: 'Soul Siphon',
    desc: 'Every 4th kill refills Dash instantly and extends active Potion healing duration.',
    tier: 3,
    maxRank: 2,
    requires: ['w_ricochet'],
    accentHex: '#f43f5e',
  },
  w_orbit: {
    id: 'w_orbit',
    category: 'weapon',
    name: 'Spectral Orbitals',
    desc: 'Summons 2 orbiting phantom blades per rank that slice nearby enemies continuously.',
    tier: 3,
    maxRank: 2,
    requires: ['w_explosive'],
    accentHex: '#c084fc',
  },
  w_sanguine: {
    id: 'w_sanguine',
    category: 'weapon',
    name: 'Tome of Sanguine Iron',
    desc: 'Increases weapon damage by 10% per rank.',
    tier: 1,
    maxRank: 2,
    requires: [],
    accentHex: '#ef4444',
  },
  w_ritual_haste: {
    id: 'w_ritual_haste', category: 'weapon', name: 'Tome of Quickened Rites',
    desc: 'Reduces attack and dash cooldowns by 5% per rank.',
    tier: 1, maxRank: 2, requires: [], accentHex: '#e7aa65',
  },
  w_phantom_stride: {
    id: 'w_phantom_stride', category: 'weapon', name: 'Tome of Wandering',
    desc: 'Increases movement speed by 6% per rank.',
    tier: 1, maxRank: 2, requires: [], accentHex: '#7dd3c7',
  },

  // --- Character Evolution Tree (Shrines dropped after Boss Kills!) ---
  c_awakening: {
    id: 'c_awakening',
    category: 'character',
    name: 'Potion Satchel',
    desc: '+1 Potion slot, +1 Potion immediately, and Potions heal 35% faster over time.',
    tier: 1,
    maxRank: 2,
    requires: [],
    accentHex: '#f43f5e',
  },
  c_phantom_dash: {
    id: 'c_phantom_dash',
    category: 'character',
    name: 'Phantom Decoy',
    desc: 'Dashing leaves an exploding shadow decoy behind that damages and slows pursuers.',
    tier: 1,
    maxRank: 1,
    requires: [],
    accentHex: '#818cf8',
  },
  c_thorns: {
    id: 'c_thorns',
    category: 'character',
    name: 'Retribution Pulse',
    desc: 'Taking damage unleashes a radial knockback shockwave that pushes attackers back.',
    tier: 1,
    maxRank: 2,
    requires: [],
    accentHex: '#fb923c',
  },
  c_rush: {
    id: 'c_rush',
    category: 'character',
    name: 'Executioner Momentum',
    desc: 'Each kill grants stacking +8% Move & Attack Speed for 4s (stacks up to 5x).',
    tier: 1,
    maxRank: 2,
    requires: [],
    accentHex: '#facc15',
  },
  c_double_dash: {
    id: 'c_double_dash',
    category: 'character',
    name: 'Twin Shadow Step',
    desc: 'Gain an extra Dash charge (2 total) and recover Dash cooldown 20% quicker.',
    tier: 2,
    maxRank: 1,
    requires: ['c_phantom_dash'],
    accentHex: '#38bdf8',
  },
  c_aegis: {
    id: 'c_aegis',
    category: 'character',
    name: 'Aegis Ward',
    desc: 'Gain a recharging 30-HP energy barrier that absorbs hits and regenerates out of danger.',
    tier: 2,
    maxRank: 2,
    requires: ['c_thorns'],
    accentHex: '#a855f7',
  },
  c_alchemist: {
    id: 'c_alchemist',
    category: 'character',
    name: 'Fury Draught',
    desc: 'Activating a Potion also triggers a Shockwave and grants 4s of Fury (+40% attack rate).',
    tier: 2,
    maxRank: 1,
    requires: ['c_awakening'],
    accentHex: '#4ade80',
  },
  c_reaper: {
    id: 'c_reaper',
    category: 'character',
    name: 'Abyssal Convergence',
    desc: 'Swapping weapons or dashing fires homing soul bolts at the nearest enemies.',
    tier: 3,
    maxRank: 1,
    requires: ['c_double_dash', 'c_aegis'],
    accentHex: '#e11d48',
  },
  c_graveward: {
    id: 'c_graveward',
    category: 'character',
    name: 'Tome of the Graveward',
    desc: 'Increases maximum health by 20 per rank.',
    tier: 1,
    maxRank: 2,
    requires: [],
    accentHex: '#a3b8ad',
  },
  c_tempered: {
    id: 'c_tempered', category: 'character', name: 'Tome of Tempered Ice',
    desc: 'Grants 5% Armor and Magic Resist per rank, up to the resistance cap.',
    tier: 1, maxRank: 2, requires: [], accentHex: '#8bd5f1',
  },
  c_blood_script: {
    id: 'c_blood_script', category: 'character', name: 'Tome of Blood Script',
    desc: 'Increases potion healing by 12% per rank.',
    tier: 1, maxRank: 2, requires: [], accentHex: '#e77990',
  },
};

export const UPGRADE_TREE = { ...CORE_UPGRADES, ...buildTomeVariants() } as Record<UpgradeNodeId, UpgradeNodeSpec>;

export function createDefaultCustomization(): CharacterCustomization {
  return {
    skinColor: SKIN_PALETTE[0].hex,
    gender: 'neuter',
    clothing: 'shadow_cloak',
  };
}

export type RelicLoadout = WearableId | WearableId[] | null;

export function normalizeRelicLoadout(loadout: RelicLoadout): WearableId[] {
  if (!loadout) return [];
  const values = Array.isArray(loadout) ? loadout : [loadout];
  return [...new Set(values.filter((id): id is WearableId => Boolean(id)))].slice(0, 2);
}

export function computePlayerResistances(
  wearableId: RelicLoadout,
  fonStacks = 0,
  jakshoStacks = 0
): { armorPct: number; mrPct: number } {
  const ids = normalizeRelicLoadout(wearableId);
  let armor = ids.reduce((sum, id) => sum + WEARABLES[id].armorPct, 0);
  let mr = ids.reduce((sum, id) => sum + WEARABLES[id].mrPct, 0);

  if (ids.includes('force_of_nature') && fonStacks > 0) mr += Math.min(4, fonStacks) * 0.04;
  if (ids.includes('jaksho') && jakshoStacks > 0) {
    const bonus = Math.min(8, jakshoStacks) * 0.03;
    armor += bonus;
    mr += bonus;
  }

  return {
    armorPct: Math.min(PLAYER_RESIST_CAP, Math.max(0, armor)),
    mrPct: Math.min(PLAYER_RESIST_CAP, Math.max(0, mr)),
  };
}

export function computeRunStats(
  upgrades: Partial<Record<UpgradeNodeId, number>>,
  rushStacks = 0,
  wearableId: RelicLoadout = null,
  fonStacks = 0,
  jakshoStacks = 0
) {
  const awakening = upgrades.c_awakening ?? 0;
  const doubleDash = upgrades.c_double_dash ?? 0;
  const aegis = upgrades.c_aegis ?? 0;
  const rushRank = upgrades.c_rush ?? 0;
  const ids = normalizeRelicLoadout(wearableId);
  const specs = ids.map((id) => WEARABLES[id]);
  const mods = specs.map((spec) => spec.mods ?? {});
  const has = (id: WearableId) => ids.includes(id);
  const addMod = (key: keyof RelicMods) => mods.reduce((sum, mod) => sum + (mod[key] ?? 0), 0);
  const multiplyMod = (key: keyof RelicMods) => mods.reduce((product, mod) => product * (mod[key] ?? 1), 1);

  const rushBonus = rushRank > 0 ? Math.min(5, rushStacks) * 0.08 * rushRank : 0;
  const fonSpeedBonus = has('force_of_nature') ? Math.min(4, fonStacks) * 0.05 : 0;
  const wearableHp = (has('spirit_visage') ? 25 : 0) + (has('ritual_bone') ? 15 : 0) + (has('pilgrim_charm') ? 10 : 0);
  const healAmp = has('spirit_visage') ? 1.35 : has('abyssal_seal') ? 1.2 : 1.0;
  const potionHealAmp = healAmp * (has('ritual_ash') ? 1.1 : 1) * (1 + (upgrades.c_blood_script ?? 0) * 0.12);
  const relicHaste = (has('frozen_heart') ? 0.85 : 1) * (has('traitors_mirror') ? 0.9 : 1) * (has('hellbound_idol') ? 0.92 : 1);
  const hasteMult = relicHaste * multiplyMod('haste') * (1 - (upgrades.w_ritual_haste ?? 0) * 0.05) *
    (1 - (upgrades.w_quickhand ?? 0) * 0.04) * (1 - (upgrades.w_dread_focus ?? 0) * 0.04);
  const dashMult = multiplyMod('dashCd') * (1 - (upgrades.c_dashmaster ?? 0) * 0.1);
  const tomeSpeed = (upgrades.c_swiftness ?? 0) * 0.05 + (upgrades.c_fleet_footed ?? 0) * 0.06 - (upgrades.c_martyr ?? 0) * 0.06;
  const { armorPct, mrPct } = computePlayerResistances(ids, fonStacks, jakshoStacks);
  const temperedBonus = (upgrades.c_tempered ?? 0) * 0.05;
  const armorTome = (upgrades.c_ironhide ?? 0) * 0.04;
  const mrTome = (upgrades.c_warding ?? 0) * 0.04;
  const relicSpeed = (has('limbo_lantern') ? 0.1 : 0) + (has('rime_shroud') ? 0.08 : 0);

  return {
    maxHp: Math.max(30, BASE_PLAYER_MAX_HP + awakening * 15 + wearableHp + (upgrades.c_graveward ?? 0) * 20 +
      (upgrades.c_lifeblood ?? 0) * 12 + (upgrades.c_martyr ?? 0) * 30 - (upgrades.c_glass_cannon ?? 0) * 25 -
      (upgrades.w_glass_blade ?? 0) * 10 + addMod('maxHp')),
    maxShieldHp: aegis * 30 + (upgrades.c_stoneskin ?? 0) * 20 + addMod('shield'),
    maxPotions: 3 + awakening + (upgrades.c_bandolier ?? 0),
    potionHealTotal: Math.round((BASE_POTION_HEAL_TOTAL + awakening * 10) * potionHealAmp * multiplyMod('potionAmp')),
    potionDuration: Math.max(3.5, BASE_POTION_DURATION - awakening * 1.1),
    healAmp,
    cooldownMult: hasteMult,
    moveSpeed: BASE_PLAYER_MOVE_SPEED * Math.max(0.5, 1 + rushBonus + fonSpeedBonus + relicSpeed + addMod('speed') + tomeSpeed + (upgrades.w_phantom_stride ?? 0) * 0.06),
    attackRateMult: 1 + rushBonus + (upgrades.c_fleet_footed ?? 0) * 0.06,
    maxDashCharges: 1 + doubleDash,
    dashCooldown: BASE_PLAYER_DASH_COOLDOWN * (doubleDash > 0 ? 0.8 : 1.0) * hasteMult * dashMult,
    orbitalCount: (upgrades.w_orbit ?? 0) * 2,
    armorPct: Math.min(PLAYER_RESIST_CAP, armorPct + temperedBonus + armorTome),
    mrPct: Math.min(PLAYER_RESIST_CAP, mrPct + temperedBonus + mrTome),
  };
}

export interface PlayerMods {
  dmgMult: number;
  lowHpDmgMult: number;
  crit: number;
  lifesteal: number;
  regen: number;
  killHeal: number;
  killRage: number;
  critRage: number;
  deathBlast: number;
}

export function computePlayerMods(
  upgrades: Partial<Record<UpgradeNodeId, number>>,
  wearableId: RelicLoadout
): PlayerMods {
  const ids = normalizeRelicLoadout(wearableId);
  const mods = ids.map((id) => WEARABLES[id].mods ?? {});
  const sum = (key: keyof RelicMods) => mods.reduce((total, mod) => total + (mod[key] ?? 0), 0);
  const damageMult = mods.reduce((product, mod) => product * (1 + (mod.dmg ?? 0)), 1);
  const u = (id: UpgradeNodeId) => upgrades[id] ?? 0;
  return {
    dmgMult: damageMult * (1 + u('w_heavy_hand') * 0.1 + u('w_glass_blade') * 0.18 + u('w_dread_focus') * 0.08 + u('c_glass_cannon') * 0.22 + u('c_martyr') * 0.04),
    lowHpDmgMult: 1 + u('w_frenzy') * 0.12,
    crit: Math.min(0.75, sum('crit') + u('w_razor_edge') * 0.08),
    lifesteal: sum('lifesteal') + u('w_vampiric') * 0.025,
    regen: sum('regen') + u('c_regen') * 0.6,
    killHeal: sum('killHeal') + u('w_bloodlust') * 2,
    killRage: sum('killRage') + u('c_battle_trance') * 0.8,
    critRage: u('w_headhunter') * 0.6,
    deathBlast: u('w_deathblast'),
  };
}

export function computeNoHitScoreMultiplier(noHitKills: number): number {
  return 1 + Math.min(12, Math.max(0, noHitKills)) * 0.08;
}

export function rollChestPotions(
  noHitKills = 0,
  randFn: () => number = Math.random
): number {
  const r = randFn();
  const bonusChance = Math.min(0.35, Math.max(0, noHitKills) * 0.03);
  if (r < 0.2 + bonusChance) return 3;
  if (r < 0.72) return 2;
  return 1;
}

export interface EnemyDropRoll {
  extraPickup: PickupKind | null;
}

/**
 * Enemies NEVER drop weapons or gold. Potions are super rare (2.5% normal / 20% boss)
 * since wave/boss chests are the main healing source.
 */
export function rollEnemyDrops(
  kind: EnemyKind,
  randFn: () => number = Math.random,
  mapId: MapId = 1
): EnemyDropRoll {
  const spec = ENEMY_ARCHETYPES[kind];
  let extraPickup: PickupKind | null = null;
  if (!spec.isBoss) {
    const r = randFn();
    if (r < 0.025) {
      extraPickup = 'potion';
    } else if (mapId === 3 && r < 0.42) {
      extraPickup = 'weapon_part';
    } else if (mapId === 4 && r < 0.42) {
      extraPickup = 'soul_shard';
    } else if (r < 0.115) {
      const boosts: PickupKind[] = ['boost_speed', 'boost_rage', 'boost_shield'];
      extraPickup = boosts[Math.floor(randFn() * boosts.length) % boosts.length];
    }
  } else {
    extraPickup = randFn() < 0.2 ? 'potion' : 'boost_rage';
  }
  return { extraPickup };
}

/**
 * Generates 5–7 in-world Reward Pedestals after clearing a wave:
 *  - 2 Weapons (3 from wave 3; not owned, scaled to map/wave tier, excluding SaunFRDV)
 *  - 2 Relics (different from current)
 *  - 2 Tomes (a mix of weapon and character evolutions whose prerequisites are met)
 */
export function generateWaveRewardPedestals(
  mapId: MapId,
  afterWave: number,
  ownedWeapons: WeaponId[],
  currentWearable: WearableId | WearableId[] | null,
  activeUpgrades: Partial<Record<UpgradeNodeId, number>>,
  randFn: () => number = Math.random,
  ownedWearables: WearableId[] = []
): PedestalRewardItem[] {
  const maxTier = Math.min(4, mapId + (afterWave >= 3 ? 1 : 0));
  const ownedSet = new Set(ownedWeapons);
  const allWeapons = Object.values(WEAPONS).filter((w) => w.id !== 'saunfrdv');

  let weaponPool = allWeapons.filter((w) => !ownedSet.has(w.id) && w.tier <= maxTier);
  if (weaponPool.length < 3) {
    weaponPool = allWeapons.filter((w) => !ownedSet.has(w.id));
  }
  if (weaponPool.length < 3) {
    weaponPool = allWeapons.filter((w) => w.id !== 'sword');
  }
  const shuffle = <T,>(arr: T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(randFn() * (i + 1)) % (i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const shuffledWeapons = shuffle(weaponPool);

  const items: PedestalRewardItem[] = [];
  const weaponCount = afterWave >= 3 ? 3 : 2;
  for (let i = 0; i < Math.min(weaponCount, shuffledWeapons.length); i++) {
    items.push({ kind: 'weapon', weaponId: shuffledWeapons[i].id });
  }

  const excludedRelics = new Set([...normalizeRelicLoadout(currentWearable), ...ownedWearables]);
  let relicPool = shuffle(Object.values(WEARABLES).filter((w) => !excludedRelics.has(w.id)));
  if (relicPool.length < 2) relicPool = shuffle(Object.values(WEARABLES).filter((w) => !normalizeRelicLoadout(currentWearable).includes(w.id)));
  for (const relic of relicPool.slice(0, 2)) {
    items.push({ kind: 'wearable', wearableId: relic.id });
  }

  const eligibleTomes = (category: 'weapon' | 'character') =>
    shuffle(
      Object.values(UPGRADE_TREE).filter((node) => {
        if (node.category !== category) return false;
        if ((activeUpgrades[node.id] ?? 0) >= node.maxRank) return false;
        return node.requires.every((req) => (activeUpgrades[req] ?? 0) > 0);
      })
    );
  const weaponTomes = eligibleTomes('weapon');
  const characterTomes = eligibleTomes('character');
  const tomes = [weaponTomes[0], characterTomes[0], weaponTomes[1]].filter(Boolean);
  for (const tome of tomes.slice(0, 2)) items.push({ kind: 'upgrade', upgradeId: tome.id });
  if (tomes.length < 2 && shuffledWeapons.length > weaponCount) {
    items.push({ kind: 'weapon', weaponId: shuffledWeapons[weaponCount].id });
  }

  return items;
}


export function generateRelicRerollOffers(
  ownedWearables: WearableId[],
  rejectedThisScreen: WearableId[],
  randFn: () => number = Math.random
): WearableId[] {
  const excluded = new Set([...ownedWearables, ...rejectedThisScreen]);
  const source = (Object.keys(WEARABLES) as WearableId[]).filter((id) => !excluded.has(id));
  for (let i = source.length - 1; i > 0; i--) {
    const j = Math.floor(randFn() * (i + 1)) % (i + 1);
    [source[i], source[j]] = [source[j], source[i]];
  }
  // Never offer a duplicate or a relic the player already owns. Exhausted pools
  // are handled by the reward screen with tome alternatives.
  return source.slice(0, 2);
}

/**
 * Generates up to 4 Character Evolution Shrines after defeating a map boss.
 */
export function generateBossShrineChoices(
  activeUpgrades: Partial<Record<UpgradeNodeId, number>>,
  randFn: () => number = Math.random
): UpgradeNodeId[] {
  const eligible = Object.values(UPGRADE_TREE).filter((node) => {
    if (node.category !== 'character') return false;
    const rank = activeUpgrades[node.id] ?? 0;
    if (rank >= node.maxRank) return false;
    return node.requires.every((req) => (activeUpgrades[req] ?? 0) > 0);
  });
  const shuffled = [...eligible].sort(() => randFn() - 0.5);
  return shuffled.slice(0, 4).map((n) => n.id);
}

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt < 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function normalize2D(x: number, z: number): Vec2 {
  const len = Math.hypot(x, z);
  if (len < 1e-6) return { x: 0, z: 0 };
  return { x: x / len, z: z / len };
}

export function clampToArena(pos: Vec2, radius: number, arenaRadius = ARENA_RADIUS): Vec2 {
  const maxR = Math.max(0.5, arenaRadius - radius);
  const dist = Math.hypot(pos.x, pos.z);
  if (dist <= maxR) return { x: pos.x, z: pos.z };
  const scale = maxR / dist;
  return { x: pos.x * scale, z: pos.z * scale };
}

export function computeSnapVelocity(
  inputX: number,
  inputZ: number,
  currentVx: number,
  currentVz: number,
  maxSpeed: number,
  dt: number
): Vec2 {
  const dir = normalize2D(inputX, inputZ);
  const targetVx = dir.x * maxSpeed;
  const targetVz = dir.z * maxSpeed;
  const hasInput = Math.abs(dir.x) > 0 || Math.abs(dir.z) > 0;
  const responsiveness = hasInput ? 28 : 34;
  const alpha = 1 - Math.exp(-responsiveness * dt);
  return {
    x: currentVx + (targetVx - currentVx) * alpha,
    z: currentVz + (targetVz - currentVz) * alpha,
  };
}

export function shortestAngleDiff(a: number, b: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function isPointInCone(
  originX: number,
  originZ: number,
  facingAngle: number,
  targetX: number,
  targetZ: number,
  targetRadius: number,
  range: number,
  arcRad: number
): boolean {
  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const dist = Math.hypot(dx, dz);
  if (dist > range + targetRadius) return false;
  if (arcRad >= Math.PI * 1.99) return true;
  if (dist <= targetRadius * 0.9) return true;
  const angleToTarget = Math.atan2(dx, dz);
  const diff = Math.abs(shortestAngleDiff(facingAngle, angleToTarget));
  const angularPad = Math.atan2(targetRadius, Math.max(0.5, dist));
  return diff <= arcRad * 0.5 + angularPad;
}

export function distancePointToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-8) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + t * abx;
  const cz = az + t * abz;
  return Math.hypot(px - cx, pz - cz);
}

export function computeLoLMitigationFactor(resist: number): number {
  const safe = Math.max(0, resist);
  return 100 / (100 + safe);
}

export function computeEnemyDamage(params: {
  baseDamage: number;
  damageType?: DamageType;
  enemyKind: EnemyKind;
  enemyFacing: number;
  enemyX: number;
  enemyZ: number;
  hitOriginX: number;
  hitOriginZ: number;
  coreExposed: boolean;
  bypassArmor?: boolean;
  shatterRank?: number;
  magicAmpRank?: number;
}): { damage: number; damageType: DamageType; isWeakPoint: boolean; isArmored: boolean } {
  const spec = ENEMY_ARCHETYPES[params.enemyKind];
  const dmgType: DamageType = params.damageType ?? 'physical';
  const shatterRank = Math.max(0, params.shatterRank ?? 0);
  const magicAmpRank = Math.max(0, params.magicAmpRank ?? 0);

  let amount = params.baseDamage;
  if (magicAmpRank > 0 && (dmgType === 'magic' || dmgType === 'hybrid')) {
    amount *= 1 + magicAmpRank * (dmgType === 'magic' ? 0.14 : 0.08);
  }

  let isWeakPoint = false;
  let isArmored = false;

  if (spec.hasWeakPoint) {
    if (params.bypassArmor || params.coreExposed) {
      amount *= 2.4;
      isWeakPoint = true;
    } else {
      const dx = params.hitOriginX - params.enemyX;
      const dz = params.hitOriginZ - params.enemyZ;
      const hitDir = normalize2D(dx, dz);
      const fwdX = Math.sin(params.enemyFacing);
      const fwdZ = Math.cos(params.enemyFacing);
      const dot = hitDir.x * fwdX + hitDir.z * fwdZ;

      if (dot < -0.15) {
        amount *= 2.5;
        isWeakPoint = true;
      } else if (dot > 0.35) {
        amount *= 0.45;
        isArmored = true;
      }
    }
  }

  // LoL-style Armor & Magic Resist mitigation (skipped by True Damage or Weakpoint Bypass)
  let effectiveResist = 0;
  if (dmgType === 'physical') {
    effectiveResist = spec.armor;
  } else if (dmgType === 'magic') {
    effectiveResist = spec.magicResist;
  } else if (dmgType === 'hybrid') {
    effectiveResist = (spec.armor + spec.magicResist) * 0.5;
  }

  if (dmgType !== 'true') {
    const penFactor = isWeakPoint || params.bypassArmor
      ? 0.15
      : Math.max(0.25, 1 - shatterRank * 0.35);
    effectiveResist *= penFactor;
    const mult = computeLoLMitigationFactor(effectiveResist);
    amount *= mult;
    if (!isWeakPoint && mult <= 0.78) {
      isArmored = true;
    }
  }

  return {
    damage: Math.max(isArmored ? 4 : 1, Math.round(amount)),
    damageType: dmgType,
    isWeakPoint,
    isArmored,
  };
}

export function computePlayerDamageTaken(
  rawDamage: number,
  isBlocking: boolean,
  hasShieldBoost = false,
  damageType: DamageType = 'physical',
  armorPct = 0,
  mrPct = 0
): { damage: number; blocked: boolean; mitigated: boolean } {
  let mult = PLAYER_INCOMING_DAMAGE_MULT;
  let blocked = false;

  const clampedArm = Math.min(PLAYER_RESIST_CAP, Math.max(0, armorPct));
  const clampedMr = Math.min(PLAYER_RESIST_CAP, Math.max(0, mrPct));

  let resistReduction = 0;
  if (damageType === 'physical') {
    resistReduction = clampedArm;
  } else if (damageType === 'magic') {
    resistReduction = clampedMr;
  } else if (damageType === 'hybrid') {
    resistReduction = (clampedArm + clampedMr) * 0.5;
  }
  mult *= 1 - Math.min(PLAYER_RESIST_CAP, resistReduction);

  if (isBlocking) {
    mult *= 0.2;
    blocked = true;
  }
  if (hasShieldBoost) {
    mult *= 0.3;
    blocked = true;
  }
  return {
    damage: Math.max(1, Math.round(rawDamage * mult)),
    blocked,
    mitigated: resistReduction >= 0.15,
  };
}

export interface WavePlan {
  mapId: MapId;
  wave: number;
  totalEnemies: number;
  spawnInterval: number;
  maxConcurrent: number;
  pool: EnemyKind[];
}

export function buildWavePlan(mapId: MapId, wave: number): WavePlan {
  const safeWave = Math.max(1, Math.floor(wave));
  const totalEnemies = 5 + safeWave * 3 + (mapId - 1) * 3;
  const spawnInterval = Math.max(0.42, 1.75 - safeWave * 0.14 - (mapId - 1) * 0.14);
  const maxConcurrent = Math.min(20, 4 + safeWave * 2 + (mapId - 1) * 2);
  const pool = getMapWavePool(mapId, safeWave);

  return {
    mapId,
    wave: safeWave,
    totalEnemies,
    spawnInterval,
    maxConcurrent,
    pool,
  };
}

export function computeOffscreenSpawnPoint(
  playerX: number,
  playerZ: number,
  angleRad: number,
  minOffscreenDist = 23.5,
  maxOffscreenDist = 26.5
): Vec2 {
  const r = minOffscreenDist + (maxOffscreenDist - minOffscreenDist) * 0.5;
  const x = Math.sin(angleRad) * r;
  const z = Math.cos(angleRad) * r;
  const dx = x - playerX;
  const dz = z - playerZ;
  if (Math.hypot(dx, dz) < 16) {
    return { x: -x, z: -z };
  }
  return { x, z };
}

export function sanitizeCustomization(c: Partial<CharacterCustomization> | undefined): CharacterCustomization {
  const validSkin = SKIN_PALETTE.some((s) => s.hex === c?.skinColor)
    ? c!.skinColor!
    : SKIN_PALETTE[0].hex;
  const validGender = c?.gender === 'male' || c?.gender === 'female' || c?.gender === 'neuter'
    ? c.gender
    : 'neuter';
  const validCloth = CLOTHING_OPTIONS.some((cl) => cl.id === c?.clothing)
    ? c!.clothing!
    : 'shadow_cloak';
  return {
    skinColor: validSkin,
    gender: validGender,
    clothing: validCloth,
  };
}
