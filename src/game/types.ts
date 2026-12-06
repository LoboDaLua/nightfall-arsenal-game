export type GameScreenState =
  | 'title'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'gameover';

export type MapId = 1 | 2 | 3 | 4 | 5;

export type DamageType = 'physical' | 'magic' | 'hybrid' | 'true';

export type WeaponId =
  | 'sword'
  | 'club'
  | 'chain'
  | 'fangs'
  | 'pistol'
  | 'sniper'
  | 'axe'
  | 'scythe'
  | 'shotgun'
  | 'crossbow'
  | 'flamethrower'
  | 'katana'
  | 'halberd'
  | 'chakram'
  | 'railgun'
  | 'grimoire'
  | 'minigun'
  | 'greatsword'
  | 'arcane_staff'
  | 'void_orb'
  | 'stormcaller_wand'
  | 'frostbrand'
  | 'cursed_censer'
  | 'runic_gauntlets'
  | 'starfire_bow'
  | 'saunfrdv'
  | VariantWeaponId;

export type VariantWeaponId =
  | 'rust_cutlass'
  | 'bone_mace'
  | 'hunters_hatchet'
  | 'reaper_sickle'
  | 'plague_spear'
  | 'moonblade'
  | 'ash_flail'
  | 'hellfire_blunderbuss'
  | 'wraith_revolver'
  | 'bone_crossbow'
  | 'plasma_lance'
  | 'gutter_torch'
  | 'spectral_codex'
  | 'cinder_staff'
  | 'tempest_rod'
  | 'rime_claymore'
  | 'witchbell'
  | 'iron_knuckles'
  | 'hunters_longbow'
  | 'gatling_hex'
  | 'razor_wheel'
  | 'long_rifle'
  | 'venom_fangs'
  | 'blood_cleaver'
  | 'blackwake_bell'
  | 'oathbreaker_pike'
  | 'penitents_chain'
  | 'wyrmglass_mortar'
  | 'coffin_nail_crossbow';

export type CoreWeaponId = Exclude<WeaponId, VariantWeaponId>;

export type WearableId =
  | 'sunfire_aegis'
  | 'thornmail'
  | 'spirit_visage'
  | 'force_of_nature'
  | 'frozen_heart'
  | 'banshees_veil'
  | 'jaksho'
  | 'iceborn_gauntlet'
  | 'ritual_bone'
  | 'limbo_lantern'
  | 'forge_heart'
  | 'traitors_mirror'
  | 'abyssal_seal'
  | 'ritual_ash'
  | 'pilgrim_charm'
  | 'slag_crown'
  | 'rime_shroud'
  | 'hellbound_idol'
  | 'ember_crown'
  | 'vampire_fang'
  | 'gravewalker_boots'
  | 'plague_mask'
  | 'hunters_talisman'
  | 'bloodstone'
  | 'iron_maiden_plate'
  | 'widows_veil'
  | 'soul_lantern_charm'
  | 'tempest_cowl'
  | 'glass_idol'
  | 'bone_totem'
  | 'cinder_mantle'
  | 'warlords_banner'
  | 'moonstone_ring'
  | 'reapers_coin'
  | 'hexed_chalice'
  | 'stormglass_charm'
  | 'obsidian_heart'
  | 'frostwolf_pelt'
  | 'bramble_wreath'
  | 'gilded_skull'
  | 'nightmare_horns'
  | 'hollow_hound_reliquary'
  | 'folded_map_elsewhere'
  | 'wardens_shard'
  | 'witchglass_lens'
  | 'bell_last_door';

export type EnemyKind =
  // Legacy / Shared archetypes
  | 'zombie_sword'
  | 'zombie_club'
  | 'zombie_bomber'
  | 'cultist'
  | 'wisp_lantern'
  | 'bog_shaman'
  | 'skeleton'
  | 'skeleton_archer'
  | 'imp'
  | 'cinder_hound'
  | 'hell_warlock'
  | 'hell_knight'
  | 'spider'
  | 'spider_spitter'
  | 'magma_imp'
  | 'magma_slime'
  | 'magma_mite'
  | 'obsidian_sentinel'
  | 'ash_gargoyle'
  | 'wraith'
  | 'void_reaper'
  | 'plague_archon'
  | 'spectral_banshee'
  | 'plague_alchemist'
  | 'abyss_brute'
  | 'abyss_paladin'
  | 'robot_pistol'
  | 'robot_sniper'
  | 'robot_pyro'
  | 'robot_tesla'
  // Map 1: Ritual Grounds
  | 'cultist_dagger'
  | 'cultist_empowered'
  | 'rat_swarm'
  | 'crow_flock'
  | 'scorpion'
  | 'plague_frog'
  | 'wolf'
  | 'possessed_deer'
  | 'wild_boar'
  | 'phantom_fox'
  | 'dire_capybara'
  | 'possessed_skeleton'
  | 'panther'
  | 'alligator'
  | 'tempter'
  | 'demon_dog'
  | 'evil_spirit'
  // Map 2: Limbo
  | 'cult_spirit'
  | 'angered_spirit'
  | 'vengeful_spirit'
  | 'stone_construct'
  | 'bone_construct'
  // Map 3: Violence
  | 'scolopendra'
  | 'animal_demon'
  | 'demon_lord'
  | 'demon_suicider'
  | 'demon_tyrant'
  // Map 4: Treachery
  | 'frost_undead'
  | 'frost_traitor'
  | 'frost_beast'
  | 'bitter_spirit'
  | 'wailing_shade'
  | 'frost_tempter'
  | 'frost_suicider'
  | 'frost_tyrant'
  | 'oathbreaker'
  | 'high_demon'
  // Map 5: Satan Gauntlet Elite
  | 'anchor_lord'
  // Bosses
  | 'boss_zombie'
  | 'boss_hellhound'
  | 'boss_guardian'
  | 'boss_golem'
  | 'boss_dragon'
  | 'boss_skeleton3'
  | 'boss_cain'
  | 'boss_satan';

export type PickupKind =
  | 'potion'
  | 'boost_speed'
  | 'boost_rage'
  | 'boost_shield'
  | 'weapon_part'
  | 'soul_shard'
  | 'exit_key';

export type GenderOption = 'male' | 'female' | 'neuter';

export type ClothingStyle =
  | 'shadow_cloak'
  | 'hunter_coat'
  | 'iron_plate'
  | 'alchemist'
  | 'ronin_garb'
  | 'wasteland_jacket';

export interface CharacterCustomization {
  skinColor: string;
  gender: GenderOption;
  clothing: ClothingStyle;
}

export interface PlayerAppearanceSave {
  customization: CharacterCustomization;
}

export type UpgradeCategory = 'weapon' | 'character';

export type UpgradeNodeId =
  // Weapon Evolution Tree (offered on wave pedestals)
  | 'w_twin_arc'
  | 'w_ricochet'
  | 'w_explosive'
  | 'w_pierce'
  | 'w_elemental'
  | 'w_overclock'
  | 'w_siphon'
  | 'w_orbit'
  | 'w_sanguine'
  | 'w_ritual_haste'
  | 'w_phantom_stride'
  | 'w_bloodlust'
  | 'w_razor_edge'
  | 'w_heavy_hand'
  | 'w_quickhand'
  | 'w_vampiric'
  | 'w_deathblast'
  | 'w_frenzy'
  | 'w_glass_blade'
  | 'w_headhunter'
  | 'w_dread_focus'
  | 't_afterimages'
  | 't_pack'
  | 't_fractures'
  | 't_counter_rites'
  | 't_convergence'
  // Character Evolution Tree (offered on boss clear shrines)
  | 'c_awakening'
  | 'c_phantom_dash'
  | 'c_double_dash'
  | 'c_thorns'
  | 'c_aegis'
  | 'c_rush'
  | 'c_alchemist'
  | 'c_reaper'
  | 'c_graveward'
  | 'c_tempered'
  | 'c_blood_script'
  | 'c_swiftness'
  | 'c_ironhide'
  | 'c_warding'
  | 'c_regen'
  | 'c_lifeblood'
  | 'c_dashmaster'
  | 'c_bandolier'
  | 'c_battle_trance'
  | 'c_glass_cannon'
  | 'c_stoneskin'
  | 'c_fleet_footed'
  | 'c_martyr';

export interface UpgradeNodeSpec {
  id: UpgradeNodeId;
  category: UpgradeCategory;
  name: string;
  desc: string;
  tier: 1 | 2 | 3;
  maxRank: number;
  requires: UpgradeNodeId[];
  accentHex: string;
}

export type MapTransitionKind =
  | 'ritual'
  | 'labyrinth'
  | 'forging'
  | 'ice_seals'
  | 'satan_gauntlet';

export interface MapSpec {
  id: MapId;
  name: string;
  subtitle: string;
  waves: number;
  isBossOnly: boolean;
  transitionKind: MapTransitionKind;
  bossKind: EnemyKind;
  bossName: string;
  skyHex: number;
  fogDensity: number;
  fogHex: number;
  groundTint: number;
  accentHex: number;
  enemyHpMult: number;
  enemyDmgMult: number;
  enemySpeedMult: number;
}

export interface WeaponMoveSpec {
  name: string;
  cooldown: number;
  windup: number;
  active: number;
  recovery: number;
  damage: number;
  damageType: DamageType;
  range: number;
  arcRad: number;
  knockback: number;
}

export interface WeaponSpec {
  id: WeaponId;
  /** Core weapon whose attack logic, model and audio this variant reuses. */
  behavior?: CoreWeaponId;
  iconHue?: number;
  meshStyle?: 'gem' | 'spikes' | 'ring' | 'skull' | 'flame';
  name: string;
  tier: 1 | 2 | 3 | 4;
  damageType: DamageType;
  roleHint: string;
  accentHex: string;
  accentInt: number;
  primary: WeaponMoveSpec;
  secondary: WeaponMoveSpec;
}

export interface RelicMods {
  maxHp?: number;
  speed?: number;
  dmg?: number;
  haste?: number;
  dashCd?: number;
  lifesteal?: number;
  regen?: number;
  killHeal?: number;
  killRage?: number;
  crit?: number;
  shield?: number;
  potionAmp?: number;
}

export type RelicShape = 'pauldrons' | 'crown' | 'horns' | 'mask' | 'halo' | 'wings' | 'spikes' | 'banner';

export interface WearableSpec {
  id: WearableId;
  shape?: RelicShape;
  mods?: RelicMods;
  name: string;
  shortDesc: string;
  passiveDesc: string;
  armorPct: number;
  mrPct: number;
  accentHex: string;
  accentInt: number;
}

export interface EnemyArchetypeSpec {
  kind: EnemyKind;
  name: string;
  maxHp: number;
  speed: number;
  radius: number;
  attackRange: number;
  attackDamage: number;
  damageType: DamageType;
  armor: number;
  magicResist: number;
  windupTime: number;
  cooldown: number;
  scoreValue: number;
  hasWeakPoint: boolean;
  isRanged: boolean;
  isBoss?: boolean;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface ArenaWallRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height?: number;
  gateWave?: number; // If set, solid/closed until clearedWave >= gateWave
}

export interface ActiveBoostsSnapshot {
  speedTimer: number;
  rageTimer: number;
  shieldTimer: number;
}

export type PedestalRewardItem =
  | { kind: 'weapon'; weaponId: WeaponId }
  | { kind: 'wearable'; wearableId: WearableId }
  | { kind: 'upgrade'; upgradeId: UpgradeNodeId };

export type WaveRewardState = 'none' | 'objective' | 'claiming' | 'ready' | 'portal_open';

export interface NearbyInteractableSnapshot {
  kind: 'pedestal' | 'chest' | 'shrine' | 'next_wave' | 'portal' | 'objective';
  title: string;
  subtitle: string;
  badge?: string;
  accentHex: string;
  actionLabel: string;
  swapWarning?: string;
}

export interface HudSnapshot {
  screen: GameScreenState;
  mapId: MapId;
  mapName: string;
  mapSubtitle: string;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  hotRemaining: number;
  potions: number;
  maxPotions: number;
  score: number;
  bestScore: number;
  noHitKills: number;
  noHitScoreMult: number;
  kills: number;
  wave: number;
  totalWavesInMap: number;
  waveKillsRemaining: number;
  isBossWave: boolean;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bossStatusText: string | null;
  satanPart: number;
  combo: number;
  weaponId: WeaponId;
  ownedWeapons: WeaponId[];
  wearableId: WearableId | null;
  equippedRelics: [WearableId | null, WearableId | null];
  ownedRelics: WearableId[];
  fateShards: number;
  freeRelicRerolls: number;
  activeRelicCooldown: number;
  activeRelicReady: boolean;
  armorPct: number;
  mrPct: number;
  bansheeShieldReady: boolean;
  jakshoStacks: number;
  fonStacks: number;
  spellbladeReady: boolean;
  activeUpgrades: Partial<Record<UpgradeNodeId, number>>;
  primaryCooldownRatio: number;
  secondaryCooldownRatio: number;
  dashCooldownRatio: number;
  dashCharges: number;
  maxDashCharges: number;
  parryCooldownRatio: number;
  isParrying: boolean;
  isBlocking: boolean;
  boosts: ActiveBoostsSnapshot;
  rushStacks: number;
  violencePoints: number;
  weaponParts: number;
  saunfrdvUnlocked: boolean;
  saunfrdvOvercharge: number;
  curseActive: boolean;
  objectiveTitle: string | null;
  objectiveProgressText: string | null;
  elapsedSeconds: number;
  activeEnemyCount: number;
  bannerText: string | null;
  nearbyPrompt: NearbyInteractableSnapshot | null;
  waveRewardState: WaveRewardState;
  muted: boolean;
  touchControlsEnabled: boolean;
}
