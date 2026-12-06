import type {
  CoreWeaponId,
  DamageType,
  RelicMods,
  RelicShape,
  UpgradeNodeId,
  UpgradeNodeSpec,
  VariantWeaponId,
  WeaponMoveSpec,
  WeaponSpec,
  WearableId,
  WearableSpec,
} from './types';

interface VariantDef {
  id: VariantWeaponId;
  name: string;
  base: CoreWeaponId;
  tier: 1 | 2 | 3 | 4;
  damageType?: DamageType;
  hint: string;
  hex: string;
  hue: number;
  style: NonNullable<WeaponSpec['meshStyle']>;
  dmg: number;
  cd: number;
  range?: number;
  knock?: number;
  primary: string;
  secondary: string;
}

const VARIANTS: VariantDef[] = [
  { id: 'rust_cutlass', name: 'Rust Cutlass', base: 'sword', tier: 1, hint: 'Physical · Fast Rusty Slash', hex: '#d97706', hue: 160, style: 'spikes', dmg: 0.82, cd: 0.78, primary: 'Rusty Slash', secondary: 'Gutter Lunge' },
  { id: 'bone_mace', name: 'Bone Mace', base: 'club', tier: 1, hint: 'Physical · Skull-Crack Smash', hex: '#e7e5e4', hue: 40, style: 'skull', dmg: 1.12, cd: 1.05, primary: 'Skull Crack', secondary: 'Rib Guard' },
  { id: 'iron_knuckles', name: 'Iron Knuckles', base: 'runic_gauntlets', tier: 1, hint: 'Physical · Brawler Combo', hex: '#a8a29e', hue: 120, style: 'spikes', dmg: 0.9, cd: 0.85, primary: 'Jab Combo', secondary: 'Haymaker' },
  { id: 'venom_fangs', name: 'Venom Fangs', base: 'fangs', tier: 2, damageType: 'magic', hint: 'Magic · Venom Stab & Spit', hex: '#84cc16', hue: 60, style: 'flame', dmg: 1.1, cd: 0.95, primary: 'Viper Bite', secondary: 'Venom Spit' },
  { id: 'hunters_hatchet', name: "Hunter's Hatchet", base: 'axe', tier: 2, hint: 'Physical · Quick Chop & Throw', hex: '#b45309', hue: 150, style: 'spikes', dmg: 0.88, cd: 0.8, primary: 'Quick Chop', secondary: 'Tomahawk Toss' },
  { id: 'plague_spear', name: 'Plague Spear', base: 'halberd', tier: 2, damageType: 'hybrid', hint: 'Hybrid · Reach Poke & Sweep', hex: '#65a30d', hue: 80, style: 'gem', dmg: 0.95, cd: 0.92, range: 1.1, primary: 'Plague Poke', secondary: 'Rotting Sweep' },
  { id: 'ash_flail', name: 'Ash Flail', base: 'chain', tier: 2, hint: 'Physical · Smouldering Whip', hex: '#78716c', hue: 20, style: 'ring', dmg: 1.0, cd: 0.9, range: 1.08, primary: 'Ash Lash', secondary: 'Cinder Coil' },
  { id: 'wraith_revolver', name: 'Wraith Revolver', base: 'pistol', tier: 2, damageType: 'magic', hint: 'Magic · Ghost Rounds', hex: '#a5f3fc', hue: 170, style: 'gem', dmg: 1.12, cd: 1.05, primary: 'Ghost Shot', secondary: 'Soul Volley' },
  { id: 'bone_crossbow', name: 'Bone Crossbow', base: 'crossbow', tier: 2, hint: 'Physical · Marrow Bolts', hex: '#d6d3d1', hue: 30, style: 'skull', dmg: 1.05, cd: 0.9, primary: 'Marrow Bolt', secondary: 'Rib Volley' },
  { id: 'hunters_longbow', name: "Hunter's Longbow", base: 'starfire_bow', tier: 2, damageType: 'physical', hint: 'Physical · Steady Arrow', hex: '#a16207', hue: 150, style: 'spikes', dmg: 0.92, cd: 0.82, primary: 'Steady Arrow', secondary: 'Pin Shot' },
  { id: 'long_rifle', name: 'Long Rifle', base: 'sniper', tier: 2, hint: 'Physical · Marksman Round', hex: '#94a3b8', hue: 180, style: 'ring', dmg: 0.78, cd: 0.7, primary: 'Marksman Round', secondary: 'Hold Breath' },
  { id: 'gutter_torch', name: 'Gutter Torch', base: 'flamethrower', tier: 2, hint: 'Magic · Short Flame Jet', hex: '#fb923c', hue: 30, style: 'flame', dmg: 0.85, cd: 0.9, primary: 'Torch Jet', secondary: 'Oil Splash' },
  { id: 'cinder_staff', name: 'Cinder Staff', base: 'arcane_staff', tier: 2, hint: 'Magic · Ember Bolts', hex: '#f97316', hue: 90, style: 'flame', dmg: 1.05, cd: 0.95, primary: 'Ember Bolt', secondary: 'Cinder Burst' },
  { id: 'blood_cleaver', name: 'Blood Cleaver', base: 'greatsword', tier: 3, hint: 'Physical · Gore Cleave', hex: '#b91c1c', hue: 330, style: 'spikes', dmg: 1.12, cd: 0.95, primary: 'Gore Cleave', secondary: 'Crimson Quake' },
  { id: 'moonblade', name: 'Moonblade', base: 'katana', tier: 3, damageType: 'hybrid', hint: 'Hybrid · Lunar Iaijutsu', hex: '#c7d2fe', hue: 220, style: 'ring', dmg: 1.08, cd: 1.0, primary: 'Crescent Cut', secondary: 'Moonfall Dash' },
  { id: 'reaper_sickle', name: 'Reaper Sickle', base: 'scythe', tier: 3, hint: 'Magic · Soul Harvest', hex: '#7c3aed', hue: 300, style: 'skull', dmg: 1.08, cd: 0.92, primary: 'Harvest Arc', secondary: 'Soul Slice' },
  { id: 'razor_wheel', name: 'Razor Wheel', base: 'chakram', tier: 3, hint: 'Physical · Bouncing Saw', hex: '#fecaca', hue: 350, style: 'spikes', dmg: 1.12, cd: 0.9, primary: 'Saw Throw', secondary: 'Shred Orbit' },
  { id: 'hellfire_blunderbuss', name: 'Hellfire Blunderbuss', base: 'shotgun', tier: 3, damageType: 'hybrid', hint: 'Hybrid · Scorching Scatter', hex: '#ef4444', hue: 20, style: 'flame', dmg: 1.18, cd: 1.1, primary: 'Hellfire Scatter', secondary: 'Brimstone Slug' },
  { id: 'spectral_codex', name: 'Spectral Codex', base: 'grimoire', tier: 3, hint: 'Magic · Phantom Pages', hex: '#67e8f9', hue: 140, style: 'gem', dmg: 1.12, cd: 0.95, primary: 'Phantom Page', secondary: 'Chapter Slam' },
  { id: 'tempest_rod', name: 'Tempest Rod', base: 'stormcaller_wand', tier: 3, hint: 'Magic · Chain Gale', hex: '#818cf8', hue: 30, style: 'ring', dmg: 1.1, cd: 0.9, primary: 'Gale Spark', secondary: 'Tempest Crash' },
  { id: 'witchbell', name: 'Witchbell', base: 'cursed_censer', tier: 3, hint: 'Magic · Hexing Toll', hex: '#c084fc', hue: 180, style: 'ring', dmg: 1.1, cd: 0.95, primary: 'Hex Toll', secondary: 'Coven Pool' },
  { id: 'rime_claymore', name: 'Rime Claymore', base: 'greatsword', tier: 4, damageType: 'hybrid', hint: 'Hybrid · Frozen Cleave', hex: '#7dd3fc', hue: 200, style: 'ring', dmg: 1.22, cd: 1.0, range: 1.06, primary: 'Rime Cleave', secondary: 'Glacier Quake' },
  { id: 'plasma_lance', name: 'Plasma Lance', base: 'railgun', tier: 4, damageType: 'magic', hint: 'Magic · Overcharged Beam', hex: '#f0abfc', hue: 100, style: 'gem', dmg: 1.2, cd: 1.05, primary: 'Plasma Beam', secondary: 'Lance Burst' },
  { id: 'gatling_hex', name: 'Gatling Hex', base: 'minigun', tier: 4, damageType: 'hybrid', hint: 'Hybrid · Cursed Barrage', hex: '#a78bfa', hue: 260, style: 'skull', dmg: 1.15, cd: 0.92, primary: 'Hex Barrage', secondary: 'Rapid Curse' },
  { id: 'blackwake_bell', name: 'Blackwake Bell', base: 'club', tier: 3, damageType: 'magic', hint: 'Magic · Shockwave & Stagger', hex: '#94a3b8', hue: 205, style: 'ring', dmg: 1.12, cd: 1.12, range: 1.08, knock: 1.4, primary: 'Blackwake Toll', secondary: 'Double Toll' },
  { id: 'oathbreaker_pike', name: 'Oathbreaker Pike', base: 'halberd', tier: 3, damageType: 'physical', hint: 'Physical · Precision Reach', hex: '#67e8f9', hue: 185, style: 'spikes', dmg: 1.1, cd: 0.9, range: 1.22, knock: 1.08, primary: 'Oathmark Thrust', secondary: 'Returning Impalement' },
  { id: 'penitents_chain', name: "Penitent's Chain", base: 'chain', tier: 3, damageType: 'physical', hint: 'Physical · Crowd Control', hex: '#c4b5a5', hue: 28, style: 'ring', dmg: 1.06, cd: 0.96, range: 1.18, knock: 1.35, primary: 'Hooked Sweep', secondary: 'Chain Gathering' },
  { id: 'wyrmglass_mortar', name: 'Wyrmglass Mortar', base: 'void_orb', tier: 4, damageType: 'magic', hint: 'Magic · Delayed Area Denial', hex: '#fb923c', hue: 22, style: 'gem', dmg: 1.28, cd: 1.22, range: 1.12, knock: 1.15, primary: 'Glassfire Orb', secondary: 'Shard Detonation' },
  { id: 'coffin_nail_crossbow', name: 'Coffin-Nail Crossbow', base: 'crossbow', tier: 4, damageType: 'physical', hint: 'Physical · Pin & Detonate', hex: '#a8a29e', hue: 35, style: 'skull', dmg: 1.18, cd: 1.06, range: 1.15, knock: 0.85, primary: 'Coffin Nail', secondary: 'Graveburst' },
];

function scaleMove(m: WeaponMoveSpec, v: VariantDef, name: string, damageType: DamageType): WeaponMoveSpec {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  return {
    ...m,
    name,
    damageType: m.damageType === 'true' ? 'true' : damageType,
    cooldown: round2(m.cooldown * v.cd),
    damage: Math.max(1, Math.round(m.damage * v.dmg)),
    range: round2(m.range * (v.range ?? 1)),
    knockback: round2(m.knockback * (v.knock ?? 1)),
  };
}

export function buildWeaponVariants(
  core: Record<CoreWeaponId, WeaponSpec>
): Record<VariantWeaponId, WeaponSpec> {
  const out = {} as Record<VariantWeaponId, WeaponSpec>;
  for (const v of VARIANTS) {
    const base = core[v.base];
    const damageType = v.damageType ?? base.damageType;
    out[v.id] = {
      id: v.id,
      behavior: v.base,
      iconHue: v.hue,
      meshStyle: v.style,
      name: v.name,
      tier: v.tier,
      damageType,
      roleHint: v.hint,
      accentHex: v.hex,
      accentInt: parseInt(v.hex.slice(1), 16),
      primary: scaleMove(base.primary, v, v.primary, damageType),
      secondary: scaleMove(base.secondary, v, v.secondary, damageType),
    };
  }
  return out;
}

type RelicDef = [
  id: WearableId,
  name: string,
  armor: number,
  mr: number,
  hex: string,
  shape: RelicShape,
  passive: string,
  mods: RelicMods,
];

const RELICS: RelicDef[] = [
  ['ember_crown', 'Ember Crown', 0.05, 0.1, '#f97316', 'crown', 'Molten Pride: +10% damage, -15 Max HP.', { dmg: 0.1, maxHp: -15 }],
  ['vampire_fang', "Vampire's Fang", 0, 0.05, '#dc2626', 'horns', 'Bloodletting: heal 4% of damage dealt.', { lifesteal: 0.04 }],
  ['gravewalker_boots', 'Gravewalker Boots', 0.05, 0, '#a8a29e', 'spikes', 'Restless Stride: +14% move speed.', { speed: 0.14 }],
  ['plague_mask', 'Plague Mask', 0, 0.25, '#84cc16', 'mask', 'Miasma Ward: regenerate 0.8 HP per second.', { regen: 0.8 }],
  ['hunters_talisman', "Hunter's Talisman", 0.05, 0.05, '#fbbf24', 'halo', 'Keen Eye: +12% critical hit chance.', { crit: 0.12 }],
  ['bloodstone', 'Bloodstone', 0.1, 0, '#be123c', 'halo', 'Gore Feast: each kill restores 3 HP.', { killHeal: 3 }],
  ['iron_maiden_plate', 'Iron Maiden Plate', 0.4, 0, '#94a3b8', 'pauldrons', 'Dead Weight: -12% move speed.', { speed: -0.12 }],
  ['widows_veil', "Widow's Veil", 0, 0.1, '#c084fc', 'mask', 'Black Silk: 10% faster cooldowns.', { haste: 0.9 }],
  ['soul_lantern_charm', 'Soul Lantern Charm', 0.05, 0.05, '#67e8f9', 'halo', 'Soul Fuel: kills grant 1s of rage.', { killRage: 1 }],
  ['tempest_cowl', 'Tempest Cowl', 0, 0.1, '#38bdf8', 'horns', 'Gale Rush: +8% speed, 6% faster cooldowns.', { speed: 0.08, haste: 0.94 }],
  ['glass_idol', 'Glass Idol', 0, 0, '#e0f2fe', 'halo', 'Fragile Fury: +22% damage, -30 Max HP.', { dmg: 0.22, maxHp: -30 }],
  ['bone_totem', 'Bone Totem', 0.1, 0.05, '#e7e5e4', 'spikes', 'Ancestral Marrow: +30 Max HP.', { maxHp: 30 }],
  ['cinder_mantle', 'Cinder Mantle', 0.15, 0.15, '#fb923c', 'wings', 'Warm Embers: regenerate 0.4 HP per second.', { regen: 0.4 }],
  ['warlords_banner', "Warlord's Banner", 0.05, 0.05, '#ef4444', 'banner', 'Rally: +6% damage, +5% speed, +10 Max HP.', { dmg: 0.06, speed: 0.05, maxHp: 10 }],
  ['moonstone_ring', 'Moonstone Ring', 0, 0.1, '#a5b4fc', 'halo', 'Lunar Focus: 12% faster cooldowns, +5% crit.', { haste: 0.88, crit: 0.05 }],
  ['reapers_coin', "Reaper's Coin", 0.05, 0.05, '#facc15', 'halo', 'Toll: +4% damage, kills restore 2 HP.', { dmg: 0.04, killHeal: 2 }],
  ['hexed_chalice', 'Hexed Chalice', 0, 0.1, '#a855f7', 'halo', 'Dark Vintage: +35% potion healing, +10 Max HP.', { potionAmp: 1.35, maxHp: 10 }],
  ['stormglass_charm', 'Stormglass Charm', 0, 0.05, '#7dd3fc', 'wings', 'Static Step: dash recharges 25% faster, +4% speed.', { dashCd: 0.75, speed: 0.04 }],
  ['obsidian_heart', 'Obsidian Heart', 0.2, 0.2, '#52525b', 'spikes', 'Black Pulse: +5% damage.', { dmg: 0.05 }],
  ['frostwolf_pelt', 'Frostwolf Pelt', 0.2, 0, '#cbd5e1', 'wings', 'Pack Hunter: +6% move speed.', { speed: 0.06 }],
  ['bramble_wreath', 'Bramble Wreath', 0.15, 0, '#4ade80', 'crown', 'Thorn Bloom: regenerate 0.5 HP per second.', { regen: 0.5 }],
  ['gilded_skull', 'Gilded Skull', 0.05, 0.05, '#fde68a', 'mask', 'Greedy Eye: +10% crit, +5% damage, -10 Max HP.', { crit: 0.1, dmg: 0.05, maxHp: -10 }],
  ['nightmare_horns', 'Nightmare Horns', 0, 0, '#7f1d1d', 'horns', 'Night Terror: +12% damage, heal 2% of damage dealt.', { dmg: 0.12, lifesteal: 0.02 }],
  ['hollow_hound_reliquary', 'Reliquary of the Hollow Hound', 0.05, 0.08, '#a78bfa', 'horns', 'Calls a spectral hound for a short hunt. Activate with X; the hound prioritizes your current target.', { dmg: 0.04 }],
  ['folded_map_elsewhere', 'Folded Map of Elsewhere', 0.05, 0.1, '#67e8f9', 'halo', 'Dash becomes a short directional blink that respects walls and arena bounds.', { dashCd: 0.96, speed: 0.03 }],
  ['wardens_shard', "Warden's Shard", 0.12, 0.08, '#93c5fd', 'pauldrons', 'Calls a spectral sentinel for a short guard. Activate with X; it draws lesser foes and blocks one projectile.', { maxHp: 8 }],
  ['witchglass_lens', 'Witchglass Lens', 0, 0.16, '#c4b5fd', 'mask', 'Highlights an enemy attack direction during its wind-up. A well-timed dodge or parry grants a brief damage bonus.', { crit: 0.04 }],
  ['bell_last_door', 'Bell of the Last Door', 0.08, 0.08, '#fcd34d', 'halo', 'Once per wave, a hit that would leave you critically low triggers a short emergency blink and decoy.', { maxHp: 5 }],
];

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function buildRelicVariants(): Partial<Record<WearableId, WearableSpec>> {
  const out: Partial<Record<WearableId, WearableSpec>> = {};
  for (const [id, name, armor, mr, hex, shape, passive, mods] of RELICS) {
    out[id] = {
      id,
      name,
      shortDesc: `${pct(armor)} Armor · ${pct(mr)} MR`,
      passiveDesc: passive,
      armorPct: armor,
      mrPct: mr,
      accentHex: hex,
      accentInt: parseInt(hex.slice(1), 16),
      shape,
      mods,
    };
  }
  return out;
}

type TomeDef = [
  id: UpgradeNodeId,
  category: 'weapon' | 'character',
  name: string,
  desc: string,
  tier: 1 | 2 | 3,
  maxRank: number,
  requires: UpgradeNodeId[],
  hex: string,
];

const TOMES: TomeDef[] = [
  ['w_bloodlust', 'weapon', 'Bloodlust Verse', 'Each kill restores 2 HP per rank.', 1, 3, [], '#f43f5e'],
  ['w_razor_edge', 'weapon', 'Razor Edge Psalm', '+8% critical chance per rank (crits deal 1.8x).', 1, 3, [], '#fbbf24'],
  ['w_heavy_hand', 'weapon', 'Heavy Hand Codex', '+10% weapon damage per rank.', 1, 3, [], '#fb923c'],
  ['w_quickhand', 'weapon', 'Quickhand Litany', '4% faster cooldowns per rank.', 1, 3, [], '#38bdf8'],
  ['w_vampiric', 'weapon', 'Vampiric Canticle', 'Heal 2.5% of damage dealt per rank.', 2, 3, ['w_sanguine'], '#dc2626'],
  ['w_deathblast', 'weapon', 'Deathblast Hymn', 'Slain enemies detonate for magic damage.', 2, 2, ['w_explosive'], '#f97316'],
  ['w_frenzy', 'weapon', 'Frenzy Scripture', '+12% damage per rank while below half HP.', 2, 2, [], '#ef4444'],
  ['w_glass_blade', 'weapon', 'Glass Blade Gospel', '+18% damage per rank, -10 Max HP per rank.', 2, 2, [], '#e0f2fe'],
  ['w_headhunter', 'weapon', 'Headhunter Lore', 'Critical hits grant 0.6s of rage per rank.', 3, 2, ['w_razor_edge'], '#facc15'],
  ['w_dread_focus', 'weapon', 'Dread Focus Treatise', '+8% damage and +4% cooldown speed per rank.', 3, 2, ['w_heavy_hand', 'w_quickhand'], '#a855f7'],
  ['c_swiftness', 'character', 'Swiftness Rite', '+5% move speed per rank.', 1, 3, [], '#4ade80'],
  ['c_ironhide', 'character', 'Ironhide Rite', '+4% Armor per rank.', 1, 3, [], '#94a3b8'],
  ['c_warding', 'character', 'Warding Rite', '+4% Magic Resist per rank.', 1, 3, [], '#a78bfa'],
  ['c_regen', 'character', 'Mending Rite', 'Regenerate 0.6 HP per second per rank.', 1, 3, [], '#34d399'],
  ['c_lifeblood', 'character', 'Lifeblood Rite', '+12 Max HP per rank.', 1, 3, [], '#fb7185'],
  ['c_dashmaster', 'character', 'Dashmaster Rite', 'Dash recharges 10% faster per rank.', 2, 3, ['c_phantom_dash'], '#67e8f9'],
  ['c_bandolier', 'character', 'Bandolier Rite', '+1 Potion capacity per rank.', 1, 2, [], '#f59e0b'],
  ['c_battle_trance', 'character', 'Battle Trance', 'Kills grant 0.8s of rage per rank.', 2, 2, [], '#f43f5e'],
  ['c_glass_cannon', 'character', 'Glass Cannon Pact', '+22% damage, -25 Max HP.', 2, 1, [], '#e0f2fe'],
  ['c_stoneskin', 'character', 'Stoneskin Rite', '+20 Aegis Shield per rank.', 2, 2, ['c_aegis'], '#cbd5e1'],
  ['c_fleet_footed', 'character', 'Fleet-Footed Rite', '+6% move speed and +6% attack rate per rank.', 3, 2, ['c_rush'], '#38bdf8'],
  ['c_martyr', 'character', 'Martyr Rite', '+30 Max HP and +4% damage per rank, but -6% move speed.', 2, 2, [], '#fde68a'],
  ['t_afterimages', 'character', 'Tome of Afterimages', 'Dashing leaves a spectral echo that repeats your last attack at reduced strength.', 2, 1, [], '#a5b4fc'],
  ['t_pack', 'character', 'Tome of the Pack', 'Summoned allies prioritize the last enemy you damaged. Their kills empower your next attack.', 2, 1, [], '#86efac'],
  ['t_fractures', 'weapon', 'Tome of Fractures', 'Repeated hits crack armor. At six stacks, the target releases a short burst of damaging shards.', 2, 1, [], '#cbd5e1'],
  ['t_counter_rites', 'character', 'Tome of Counter-Rites', 'A successful parry trims weapon cooldowns. A perfect parry also releases a counter-pulse.', 2, 1, [], '#facc15'],
  ['t_convergence', 'weapon', 'Tome of Convergence', 'Alternating weapon damage types creates a brief conductive burst. Compatible weapon tags are shown in Inventory.', 3, 1, [], '#38bdf8'],
];

export function buildTomeVariants(): Partial<Record<UpgradeNodeId, UpgradeNodeSpec>> {
  const out: Partial<Record<UpgradeNodeId, UpgradeNodeSpec>> = {};
  for (const [id, category, name, desc, tier, maxRank, requires, accentHex] of TOMES) {
    out[id] = { id, category, name, desc, tier, maxRank, requires, accentHex };
  }
  return out;
}
