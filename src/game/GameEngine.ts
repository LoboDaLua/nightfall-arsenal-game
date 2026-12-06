import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { Atmosphere } from './atmosphere';
import { gamepadStick } from './gamepad';
import { GodRays } from './godRays';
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
  getSatanPartForHp,
  isOnBlackIce,
  resolveCircleWallCollisions,
} from './campaign';
import {
  createAcidPoolMesh,
  createBloodDecalMesh,
  createChestMesh,
  createContactShadow,
  createCorpsePropMesh,
  createEnemyRig,
  createGuardianLanternMesh,
  createMapArena,
  createNextWaveRuneMesh,
  createPedestalMesh,
  createPickupPropMesh,
  createPlayerRig,
  createRitualNodeMesh,
  createSealPylonMesh,
  createShrineMesh,
  createSnareTrapMesh,
  createWeaponMesh,
  type ArenaEnvironment,
  type EnemyRig,
  type PlayerRig,
} from './models';
import {
  ARENA_RADIUS,
  ENEMY_ARCHETYPES,
  ENEMY_HEALTHBAR_VISIBLE_SECONDS,
  MAPS,
  MAX_ATTACK_TOKENS,
  MAX_EQUIPPED_WEAPONS,
  PLAYER_DASH_DURATION,
  PLAYER_DASH_SPEED,
  PLAYER_RADIUS,
  UPGRADE_TREE,
  weaponBehavior,
  computePlayerMods,
  WEAPONS,
  WEARABLES,
  buildWavePlan,
  clampDt,
  clampToArena,
  computeEnemyDamage,
  computeNoHitScoreMultiplier,
  computeOffscreenSpawnPoint,
  computePlayerDamageTaken,
  computeRunStats,
  computeSnapVelocity,
  createDefaultCustomization,
  distancePointToSegment2D,
  generateBossShrineChoices,
  generateWaveRewardPedestals,
  generateRelicRerollOffers,
  normalizeRelicLoadout,
  isLoadoutChangeAllowed,
  isPointInCone,
  normalize2D,
  rollChestPotions,
  rollEnemyDrops,
  sanitizeCustomization,
  shortestAngleDiff,
  type WavePlan,
} from './rules';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import type {
  CharacterCustomization,
  DamageType,
  EnemyKind,
  GameScreenState,
  HudSnapshot,
  MapId,
  NearbyInteractableSnapshot,
  PedestalRewardItem,
  PickupKind,
  UpgradeNodeId,
  WaveRewardState,
  WeaponId,
  WearableId,
} from './types';

interface ActiveEnemy {
  id: number;
  kind: EnemyKind;
  rig: EnemyRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  recentHitTimer: number;
  lastHitWasWeakPoint: boolean;
  fractureCount: number;
  damageMult: number;
  speedMult: number;
  state: 'chase' | 'windup' | 'attack' | 'recover' | 'leap' | 'charge' | 'phase' | 'ko';
  attackVariant: 'normal' | 'leap' | 'charge' | 'tongue';
  stateTimer: number;
  attackCooldown: number;
  hasToken: boolean;
  hitFlashTimer: number;
  poisonTicks: number;
  poisonTickTimer: number;
  chillTimer: number;
  rootTimer: number;
  coreExposedTimer: number;
  phaseCooldown: number;
  projDodgeCounter: number;
  leapStartX: number;
  leapStartZ: number;
  leapTargetX: number;
  leapTargetZ: number;
  chargeDirX: number;
  chargeDirZ: number;
  chargeSpeed: number;
  chargeHitDone: boolean;
  tongueTimer: number;
  webLine: THREE.Line | null;
  telegraphRing: THREE.Object3D | null;
  burstShotsLeft: number;
  burstTimer: number;
  bossPattern: number;
  koTimer: number;
  squashY: number;
  navWaypoint: { x: number; z: number } | null;
  navTimer: number;
  navGateState: number;
}

type ProjectileKind =
  | 'pistol'
  | 'sniper'
  | 'fang'
  | 'scythe_wave'
  | 'shotgun'
  | 'slug'
  | 'bolt'
  | 'blast_bolt'
  | 'flame'
  | 'fireball'
  | 'chakram'
  | 'rail'
  | 'skull'
  | 'soul_bolt'
  | 'arc_crescent'
  | 'arcane_bolt'
  | 'void_orb'
  | 'frost_wave'
  | 'blight_wave'
  | 'star_arrow'
  | 'star_shard'
  | 'palm_wave'
  | 'saunfrdv_shot'
  | 'enemy_bullet'
  | 'enemy_sniper'
  | 'enemy_arrow'
  | 'enemy_acid'
  | 'enemy_fire'
  | 'enemy_boulder'
  | 'enemy_green_orb'
  | 'enemy_wisp'
  | 'enemy_blight'
  | 'enemy_flask'
  | 'enemy_paladin_wave'
  | 'enemy_chain';

interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  kind: ProjectileKind;
  damageType: DamageType;
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  knockback: number;
  life: number;
  maxLife: number;
  radius: number;
  pierce: boolean;
  bouncesLeft: number;
  homing: boolean;
  tickAccum: number;
  hitIds: Set<number>;
  mesh: THREE.Mesh;
}

interface WorldPickup {
  id: number;
  kind: PickupKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  vy: number;
  y: number;
  life: number;
  group: THREE.Group;
  propMesh: THREE.Group;
  ringMesh: THREE.Mesh;
}

interface HazardZone {
  x: number;
  z: number;
  radius: number;
  life: number;
  tickTimer: number;
  damage: number;
  damageType: DamageType;
  fromPlayer: boolean;
  chill: boolean;
  isMeteor: boolean;
  detonated: boolean;
  colorHex: number;
  particleTimer: number;
  groundY: number;
  mesh: THREE.Mesh;
}

interface ActiveTrap {
  id: number;
  x: number;
  z: number;
  life: number;
  mesh: THREE.Group;
}

interface SlashVfx {
  mesh: THREE.Mesh;
  timer: number;
  maxTimer: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
  decalColor: number | null;
}

interface ActivePedestal {
  id: number;
  x: number;
  z: number;
  reward: PedestalRewardItem;
  claimed: boolean;
  sinking: boolean;
  sinkProgress: number;
  riseProgress: number;
  root: THREE.Group;
  displayGroup: THREE.Group;
  ring: THREE.Mesh;
}

interface ActiveChest {
  id: number;
  x: number;
  z: number;
  opened: boolean;
  riseProgress: number;
  root: THREE.Group;
  lidGroup: THREE.Group;
}

interface ActiveShrine {
  id: number;
  x: number;
  z: number;
  nodeId: UpgradeNodeId;
  claimed: boolean;
  sinking: boolean;
  sinkProgress: number;
  riseProgress: number;
  root: THREE.Group;
  crystal: THREE.Mesh;
}

interface WorldObjectiveNode {
  id: number;
  kind: 'ritual_step' | 'corpse' | 'pyre' | 'limbo_puzzle' | 'forge_anvil' | 'seal_pylon' | 'ice_prison' | 'satan_altar';
  x: number;
  z: number;
  title: string;
  subtitle: string;
  actionLabel: string;
  accentHex: string;
  completed: boolean;
  pointIndex?: number;
  incantationText?: string;
  sequenceProgress?: number;
  mesh: THREE.Group;
}

interface AfterimageEcho {
  x: number;
  z: number;
  timer: number;
  radius: number;
  damage: number;
}

interface ActiveAlly {
  kind: 'hound' | 'sentinel';
  root: THREE.Group;
  life: number;
  attackTimer: number;
  interceptTimer: number;
  phase: number;
}

interface GuardianLanternState {
  active: boolean;
  x: number;
  z: number;
  life: number;
  mesh: THREE.Group | null;
}

interface LifebarDomSlot {
  root: HTMLDivElement;
  statusRow: HTMLDivElement;
  ghostBar: HTMLDivElement;
  hpBar: HTMLDivElement;
}

interface DamagePopupSlot {
  el: HTMLDivElement;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const PARTICLE_POOL_SIZE = 320;
const PROJECTILE_POOL_SIZE = 84;
const LIFEBAR_POOL_SIZE = 22;
const POPUP_POOL_SIZE = 32;
const PORTAL_PAD_X = 0;
const PORTAL_PAD_Z = -18.6;
const BEST_SCORE_KEY = 'nightfall_arsenal_best_v1';
const LOOK_STORAGE_KEY = 'nightfall_arsenal_look_v2';

const _vec3 = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _velocity = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _color = new THREE.Color();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _mouseNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onLookUpdate?: (custom: CharacterCustomization) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private envRT: THREE.WebGLRenderTarget;
  private clock = new THREE.Clock();

  private combatOverlayRoot: HTMLDivElement;
  private warpFlashOverlay: HTMLDivElement;
  private lifebarPool: LifebarDomSlot[] = [];
  private popupPool: DamagePopupSlot[] = [];
  private popupCursor = 0;

  private playerRig: PlayerRig;
  private arena: ArenaEnvironment;
  private atmosphere: Atmosphere;
  private godRays: GodRays | null = null;
  private playerAimLine: THREE.Line;

  private particles: Particle[] = [];
  private particleCursor = 0;
  private particleInstanced: THREE.InstancedMesh;
  private particleTrails: THREE.InstancedMesh;
  private readonly impactLights: { light: THREE.PointLight; life: number }[] = [];
  private impactLightCursor = 0;
  private readonly bloodRaycaster = new THREE.Raycaster();

  private projectiles: Projectile[] = [];
  private enemies: ActiveEnemy[] = [];
  private pickups: WorldPickup[] = [];
  private hazards: HazardZone[] = [];
  private traps: ActiveTrap[] = [];
  private slashVfxs: SlashVfx[] = [];
  private pedestals: ActivePedestal[] = [];
  private chests: ActiveChest[] = [];
  private shrines: ActiveShrine[] = [];
  private bloodDecals: THREE.Mesh[] = [];
  private bloodDecalSerial = 0;
  private rainBloodDecals: THREE.Mesh[] = [];
  private rainBloodSerial = 0;
  private readonly onBloodRainDrop = (x: number, z: number): void => this.spawnBloodRainSplat(x, z);
  private nextWaveRune: { x: number; z: number; mesh: THREE.Group } | null = null;
  private objectiveNodes: WorldObjectiveNode[] = [];
  private summonedAllies: ActiveAlly[] = [];
  private afterimageEchoes: AfterimageEcho[] = [];
  private guardianLantern: GuardianLanternState = { active: false, x: 0, z: 0, life: 0, mesh: null };
  private activeAttackTokens = 0;
  private nextEntityId = 1;

  // Permanent Appearance & High Score ONLY (run stats reset every run!)
  private customization: CharacterCustomization = createDefaultCustomization();
  private bestScore = 0;

  // Per-Run Progression & State (resets every run)
  private screen: GameScreenState = 'title';
  private mapId: MapId = 1;
  private ownedWeapons: WeaponId[] = ['sword'];

  private get behaviorId(): WeaponId {
    return weaponBehavior(this.weaponId);
  }
  private wearableId: WearableId | null = null;
  private equippedWearables: WearableId[] = [];
  private ownedWearables: WearableId[] = [];
  private collectedWeapons: WeaponId[] = ['sword'];
  private fateShards = 0;
  private freeRelicRerolls = 0;
  private lastFreeRelicWave = -1;
  private rejectedRelicsThisScreen: WearableId[] = [];
  private relicAbilityCooldown = 0;
  private bellLastDoorCooldown = 0;
  private bellLastDoorUsedThisWave = false;
  private witchglassDamageTimer = 0;
  private convergenceAttackType: boolean | null = null;
  private convergenceTimer = 0;
  private lastTargetEnemyId: number | null = null;
  private ambientParticleTimer = 0;
  private objectiveShardAwarded = false;
  private bossParryShardGranted = false;
  private dashStartX = 0;
  private dashStartZ = 0;
  private activeUpgrades: Partial<Record<UpgradeNodeId, number>> = {};

  // Campaign Progression & Mechanics (Maps 1–5)
  private violencePoints = 0;
  private weaponParts = 0;
  private soulShards = 0;
  private saunfrdvUnlocked = false;
  private forgeStep = 0;
  private carryingCorpse = false;
  private ritualProgress = 0;
  private ritualRequired = 0;
  private objectiveTitle: string | null = null;
  private limboUnlockedGates = 0;
  private hasExitKey = false;
  private sealsBroken = 0;
  private icePillarDestroyed = [false, false, false, false];
  private conduitCooldowns = [0, 0];
  private curseActive = false;
  private curseTickTimer = 0;
  private cainCurseTimer = 11.0;
  private cainMarkDimTimer = 0;
  private satanPart = 1;
  private satanStaggerTimer = 0;
  private satanAltarsLit = [false, false, false, false];
  private satanKneeling = false;
  private abyssRingRadius = 21.5;

  // LoL-Inspired Wearable Passives
  private bansheeReady = true;
  private bansheeCooldown = 0;
  private jakshoStacks = 0;
  private jakshoTimer = 0;
  private jakshoDrained = false;
  private jakshoResetTimer = 0;
  private fonStacks = 0;
  private fonTimer = 0;
  private spellbladeReady = false;
  private sunfireTimer = 0;
  private sunfireTicks = 0;

  // In-World Reward & Portal State
  private waveRewardState: WaveRewardState = 'none';
  private waveClearDelayTimer = 0;
  private pedestalClaimed = false;
  private chestOpened = false;
  private shrineClaimed = false;
  private portalActive = false;
  private portalWarpTimer = 0;
  private saltDrawnSegments = [false, false, false, false, false];
  private candlesPlaced = [false, false, false, false, false];
  private pyreLit = false;

  private playerX = 0;
  private playerZ = 0;
  private playerVx = 0;
  private playerVz = 0;
  private playerFacing = 0;
  private playerHp = 80;
  private playerMaxHp = 80;
  private shieldHp = 0;
  private shieldRegenDelay = 0;
  private hotRemaining = 0;
  private hotRate = 7.5;
  private potions = 1;
  private playerInvulnTimer = 0;
  private playerHitFlashTimer = 0;
  private playerWalkCycle = 0;
  private playerSquashY = 1;
  private playerRecoilZ = 0;

  private weaponId: WeaponId = 'sword';
  private primaryCooldown = 0;
  private secondaryCooldown = 0;
  private attackPhase: 'idle' | 'windup' | 'active' | 'recovery' = 'idle';
  private attackIsSecondary = false;
  private attackPhaseTimer = 0;
  private attackHitIds = new Set<number>();
  private attackCount = 0;
  private gauntletComboStep = 0;
  private orbitalTimer = 0;
  private blockTimer = 0;
  private parryWindowTimer = 0;
  private parryCooldown = 0;
  private dashTimer = 0;
  private dashCharges = 1;
  private dashRechargeTimer = 0;
  private dashDirX = 0;
  private dashDirZ = 1;

  private boostSpeedTimer = 0;
  private boostRageTimer = 0;
  private boostShieldTimer = 0;
  private rushStacks = 0;
  private rushTimer = 0;

  // Input & buffering
  private keys = new Set<string>();
  private pointerWorldX = 0;
  private pointerWorldZ = 4;
  private hasMouseMoved = false;
  private bufferedPrimary = 0;
  private bufferedSecondary = 0;
  private bufferedDash = 0;
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private touchAimX = 0;
  private touchAimZ = 0;
  private touchControlsEnabled = false;
  private gamepadMoveX = 0;
  private gamepadMoveZ = 0;
  private gamepadAimX = 0;
  private gamepadAimZ = 0;
  private gamepadButtons: boolean[] = [];
  private gamepadMenuDirection = 0;

  // Wave & score state
  private wave = 1;
  private wavePlan: WavePlan = buildWavePlan(1, 1);
  private waveSpawned = 0;
  private waveKills = 0;
  private isBossWave = false;
  private spawnTimer = 0.25;
  private score = 0;
  private kills = 0;
  private noHitKills = 0;
  private combo = 0;
  private comboTimer = 0;
  private elapsedSeconds = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private titleOrbitAngle = 0;
  private camPos = new THREE.Vector3(0, 16, 15);
  private camLook = new THREE.Vector3(0, 0.8, 0);

  private frameId = 0;
  private disposed = false;
  private hudEmitAccum = 0;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    initialTouchMode = false,
    onLookUpdate?: (custom: CharacterCustomization) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onLookUpdate = onLookUpdate;
    this.touchControlsEnabled = initialTouchMode;

    this.loadPersistence();

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = container.getBoundingClientRect();
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    this.setRenderSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.imageRendering = 'pixelated';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    // Lightweight pooled DOM overlay for crisp PS1 world-space lifebars & damage numbers
    this.combatOverlayRoot = document.createElement('div');
    this.combatOverlayRoot.style.cssText =
      'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:5;';
    this.combatOverlayRoot.setAttribute('data-testid', 'combat-overlay');
    container.appendChild(this.combatOverlayRoot);

    this.warpFlashOverlay = document.createElement('div');
    this.warpFlashOverlay.style.cssText =
      'position:absolute;inset:0;pointer-events:none;z-index:6;opacity:0;transition:opacity 180ms ease-out;background:radial-gradient(circle,#e9d5ff 0%,#7c3aed 65%,#05070e 100%);';
    container.appendChild(this.warpFlashOverlay);

    this.initCombatDomPools();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 120);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0x5b7db8, 0x161b26, 0.95);
    this.scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0xa5c8ff, 1.85);
    moonLight.position.set(-18, 28, -14);
    if (!this.isSoftwareGl) {
      moonLight.castShadow = true;
      moonLight.shadow.mapSize.set(1024, 1024);
      moonLight.shadow.camera.near = 2;
      moonLight.shadow.camera.far = 75;
      const d = 24;
      moonLight.shadow.camera.left = -d;
      moonLight.shadow.camera.right = d;
      moonLight.shadow.camera.top = d;
      moonLight.shadow.camera.bottom = -d;
      moonLight.shadow.bias = -0.0005;
      moonLight.shadow.normalBias = 0.02;
    }
    this.scene.add(moonLight);

    const rimLight = new THREE.DirectionalLight(0xff8e53, 0.55);
    rimLight.position.set(16, 12, 18);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.arena = createMapArena(1, this.textures, this.isSoftwareGl);
    this.scene.add(this.arena.group);
    this.arena.group.updateMatrixWorld(true);
    this.atmosphere = new Atmosphere();
    this.scene.add(this.atmosphere.group);
    this.applyMapAtmosphere(1);
    if (new URLSearchParams(window.location.search).get('godrays') === '1') {
      this.godRays = new GodRays(this.renderer, this.scene, this.camera);
      const size = this.renderer.getSize(new THREE.Vector2());
      this.godRays.setSize(size.x, size.y);
    }

    this.playerRig = createPlayerRig(this.textures, this.customization);
    this.scene.add(this.playerRig.root);
    this.enableCharacterShadows(this.playerRig.bodyGroup);

    const aimGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 1.0, 0.6),
      new THREE.Vector3(0, 1.0, 22),
    ]);
    this.playerAimLine = new THREE.Line(
      aimGeo,
      new THREE.LineBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.55 })
    );
    this.playerAimLine.visible = false;
    this.playerRig.root.add(this.playerAimLine);

    const partGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInstanced = new THREE.InstancedMesh(partGeo, partMat, PARTICLE_POOL_SIZE);
    this.particleTrails = new THREE.InstancedMesh(partGeo, partMat, PARTICLE_POOL_SIZE);
    this.particleInstanced.frustumCulled = false;
    this.particleTrails.frustumCulled = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 0.4, size: 1, color: new THREE.Color(0xffffff), decalColor: null,
      });
      _mat4.makeTranslation(0, -50, 0);
      this.particleInstanced.setMatrixAt(i, _mat4);
      this.particleTrails.setMatrixAt(i, _mat4);
      this.particleInstanced.setColorAt(i, _color.setHex(0xffffff));
      this.particleTrails.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) this.particleInstanced.instanceColor.needsUpdate = true;
    this.scene.add(this.particleInstanced);
    this.scene.add(this.particleTrails);
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 5, 2);
      this.scene.add(light);
      this.impactLights.push({ light, life: 0 });
    }

    const projGeo = new THREE.OctahedronGeometry(0.22, 0);
    for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const mesh = new THREE.Mesh(projGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        active: false, fromPlayer: true, kind: 'pistol', damageType: 'physical',
        x: 0, z: 0, vx: 0, vz: 0, damage: 25, knockback: 4,
        life: 0, maxLife: 1, radius: 0.25, pierce: false, bouncesLeft: 0, homing: false,
        tickAccum: 0, hitIds: new Set(), mesh,
      });
    }

    this.spawnTitleShowcaseActors();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cw = Math.max(1, Math.floor(entry.contentRect.width));
        const ch = Math.max(1, Math.floor(entry.contentRect.height));
        this.camera.aspect = cw / ch;
        this.camera.updateProjectionMatrix();
        this.setRenderSize(cw, ch);
      }
    });
    this.resizeObserver.observe(container);

    this.bindInputListeners();
    this.syncBodyState();
    this.emitHud();
    this.emitLook();
    this.startLoop();
  }

  private initCombatDomPools(): void {
    for (let i = 0; i < LIFEBAR_POOL_SIZE; i++) {
      const root = document.createElement('div');
      root.style.cssText =
        'position:absolute;left:0;top:0;width:52px;display:none;will-change:transform;';
      root.setAttribute('data-testid', 'enemy-lifebar');

      const statusRow = document.createElement('div');
      statusRow.style.cssText =
        'font-size:9px;font-weight:900;line-height:1;display:flex;gap:3px;justify-content:center;margin-bottom:2px;text-shadow:-1px -1px 0 #05070e,1px 1px 0 #05070e;';

      const frame = document.createElement('div');
      frame.style.cssText =
        'position:relative;width:100%;height:7px;background:#090d16;border:2px solid #05070e;box-shadow:0 2px 4px rgba(0,0,0,0.85);overflow:hidden;';

      const ghostBar = document.createElement('div');
      ghostBar.style.cssText =
        'position:absolute;inset:0;background:#f8fafc;transform-origin:left center;transform:scaleX(1);';

      const hpBar = document.createElement('div');
      hpBar.style.cssText =
        'position:absolute;inset:0;background:#ef4444;transform-origin:left center;transform:scaleX(1);';

      frame.append(ghostBar, hpBar);
      root.append(statusRow, frame);
      this.combatOverlayRoot.appendChild(root);
      this.lifebarPool.push({ root, statusRow, ghostBar, hpBar });
    }

    for (let i = 0; i < POPUP_POOL_SIZE; i++) {
      const el = document.createElement('div');
      el.style.cssText =
        'position:absolute;left:0;top:0;display:none;font-family:ui-monospace,monospace;font-weight:900;white-space:nowrap;will-change:transform,opacity;text-shadow:-2px -2px 0 #05070e,2px -2px 0 #05070e,-2px 2px 0 #05070e,2px 2px 0 #05070e;';
      el.setAttribute('data-testid', 'damage-popup');
      this.combatOverlayRoot.appendChild(el);
      this.popupPool.push({
        el,
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.7,
      });
    }
  }

  private hideAllCombatDom(): void {
    for (const bar of this.lifebarPool) {
      bar.root.style.display = 'none';
    }
    for (const p of this.popupPool) {
      p.active = false;
      p.el.style.display = 'none';
    }
  }

  private spawnDamagePopup(
    x: number,
    y: number,
    z: number,
    text: string,
    opts: { color: string; fontSize?: number; duration?: number }
  ): void {
    const slot = this.popupPool[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % POPUP_POOL_SIZE;
    slot.active = true;
    slot.x = x + (Math.random() - 0.5) * 0.65;
    slot.y = y;
    slot.z = z + (Math.random() - 0.5) * 0.45;
    slot.vx = (Math.random() - 0.5) * 1.1;
    slot.vy = 2.6 + Math.random() * 0.8;
    slot.maxLife = opts.duration ?? 0.68;
    slot.life = slot.maxLife;
    slot.el.textContent = text;
    slot.el.style.color = opts.color;
    slot.el.style.fontSize = `${opts.fontSize ?? 14}px`;
    slot.el.style.opacity = '1';
    slot.el.style.display = 'block';
  }

  private updateCombatOverlay(dt: number): void {
    if (this.screen !== 'playing') {
      for (const bar of this.lifebarPool) bar.root.style.display = 'none';
      for (const p of this.popupPool) {
        if (!p.active) continue;
        p.el.style.display = 'none';
      }
      return;
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    // 1. Update Recently Hit Non-Boss Enemy Lifebars
    let barIdx = 0;
    for (const e of this.enemies) {
      if (barIdx >= LIFEBAR_POOL_SIZE) break;
      const spec = ENEMY_ARCHETYPES[e.kind];
      if (spec.isBoss || e.state === 'ko' || e.recentHitTimer <= 0 || e.hp >= e.maxHp) {
        continue;
      }
      _projVec.set(e.x, spec.hasWeakPoint ? 2.45 : 2.1, e.z);
      _projVec.project(this.camera);
      if (_projVec.z < -1 || _projVec.z > 1) continue;

      const sx = (_projVec.x * 0.5 + 0.5) * w;
      const sy = (-_projVec.y * 0.5 + 0.5) * h;
      if (sx < -60 || sx > w + 60 || sy < -40 || sy > h + 40) continue;

      const slot = this.lifebarPool[barIdx++];
      slot.root.style.display = 'block';
      slot.root.style.transform = `translate3d(${Math.round(sx - 26)}px,${Math.round(sy)}px,0)`;
      const hpRatio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
      const ghostRatio = Math.max(hpRatio, Math.min(1, e.ghostHp / Math.max(1, e.maxHp)));
      slot.hpBar.style.transform = `scaleX(${hpRatio.toFixed(3)})`;
      slot.hpBar.style.background = hpRatio < 0.3 ? '#f43f5e' : '#ef4444';
      slot.ghostBar.style.transform = `scaleX(${ghostRatio.toFixed(3)})`;

      let statusHtml = '';
      if (e.chillTimer > 0) statusHtml += '<span style="color:#67e8f9">❄</span>';
      if (e.poisonTicks > 0) statusHtml += '<span style="color:#4ade80">☣</span>';
      if (e.rootTimer > 0) statusHtml += '<span style="color:#facc15">⚡</span>';
      if (slot.statusRow.innerHTML !== statusHtml) {
        slot.statusRow.innerHTML = statusHtml;
      }
    }
    for (let i = barIdx; i < LIFEBAR_POOL_SIZE; i++) {
      this.lifebarPool[i].root.style.display = 'none';
    }

    // 2. Update Floating Damage Popups
    for (const p of this.popupPool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.el.style.display = 'none';
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy *= Math.exp(-3.2 * dt);

      _projVec.set(p.x, p.y, p.z);
      _projVec.project(this.camera);
      if (_projVec.z < -1 || _projVec.z > 1) {
        p.el.style.display = 'none';
        continue;
      }
      const sx = (_projVec.x * 0.5 + 0.5) * w;
      const sy = (-_projVec.y * 0.5 + 0.5) * h;
      const alpha = Math.min(1, p.life / (p.maxLife * 0.45));
      p.el.style.display = 'block';
      p.el.style.opacity = alpha.toFixed(2);
      p.el.style.transform = `translate3d(${Math.round(sx)}px,${Math.round(sy)}px,0) translate(-50%,-50%)`;
    }
  }

  private loadPersistence(): void {
    try {
      const savedBest = localStorage.getItem(BEST_SCORE_KEY);
      if (savedBest) this.bestScore = Math.max(0, Number.parseInt(savedBest, 10) || 0);

      const savedLook = localStorage.getItem(LOOK_STORAGE_KEY);
      if (savedLook) {
        const parsed = JSON.parse(savedLook) as Partial<CharacterCustomization>;
        this.customization = sanitizeCustomization(parsed);
      }
    } catch {
      this.customization = createDefaultCustomization();
    }
  }

  private saveLook(): void {
    try {
      localStorage.setItem(LOOK_STORAGE_KEY, JSON.stringify(this.customization));
    } catch {
      // Ignore storage errors
    }
    this.emitLook();
  }

  private emitLook(): void {
    if (this.onLookUpdate) {
      this.onLookUpdate({ ...this.customization });
    }
  }

  public getCustomization(): CharacterCustomization {
    return this.customization;
  }

  public setCustomization(custom: CharacterCustomization): void {
    this.customization = sanitizeCustomization(custom);
    this.playerRig.applyCustomization(this.customization);
    this.saveLook();
  }

  private hasRelic(id: WearableId): boolean {
    return this.equippedWearables.includes(id);
  }

  private setRelicLoadout(ids: WearableId[]): void {
    this.equippedWearables = [...new Set(ids)].slice(0, 2);
    this.wearableId = this.equippedWearables[0] ?? null;
    this.playerRig.setWearable(this.equippedWearables[0] ?? null, this.equippedWearables[1] ?? null);
    this.bansheeReady = this.hasRelic('banshees_veil');
    this.bansheeCooldown = 0;
    this.playerRig.setBansheeShieldActive(this.bansheeReady);
    this.jakshoStacks = 0;
    this.jakshoTimer = 0;
    this.jakshoDrained = false;
    this.fonStacks = 0;
    this.fonTimer = 0;
    this.spellbladeReady = false;
    this.sunfireTicks = 0;
    this.refreshPlayerDerivedStats();
    if (this.hasRelic('wardens_shard') && !this.summonedAllies.some((ally) => ally.kind === 'sentinel')) {
      this.spawnRelicAlly('sentinel');
    }
    if (!this.hasRelic('wardens_shard')) this.removeRelicAllies('sentinel');
  }

  public equipRelicFromInventory(id: WearableId, slot: 0 | 1): boolean {
    if (!this.ownedWearables.includes(id)) return false;
    if (!isLoadoutChangeAllowed(this.waveRewardState) || !['playing', 'paused'].includes(this.screen)) {
      this.setBanner('RELIC LOADOUT LOCKED DURING A WAVE.', 1.8);
      return false;
    }
    const next: Array<WearableId | null> = [
      this.equippedWearables[0] ?? null,
      this.equippedWearables[1] ?? null,
    ];
    const otherSlot: 0 | 1 = slot === 0 ? 1 : 0;
    if (next[otherSlot] === id) next[otherSlot] = next[slot];
    next[slot] = id;
    this.setRelicLoadout(next.filter((entry): entry is WearableId => entry !== null));
    this.setBanner(`RELIC SLOT ${slot + 1} · ${WEARABLES[id].name.toUpperCase()}`, 1.8);
    this.emitHud();
    return true;
  }

  public equipWeaponFromInventory(id: WeaponId, slot: 0 | 1 | 2): boolean {
    if (id === 'saunfrdv' && !this.saunfrdvUnlocked) return false;
    if (!this.collectedWeapons.includes(id) && id !== 'saunfrdv') return false;
    if (!isLoadoutChangeAllowed(this.waveRewardState) || !['playing', 'paused'].includes(this.screen)) {
      this.setBanner('WEAPON LOADOUT LOCKED DURING A WAVE.', 1.8);
      return false;
    }
    if (id !== 'saunfrdv') {
      const currentSlot = this.ownedWeapons.indexOf(id);
      const targetSlot = Math.min(slot, MAX_EQUIPPED_WEAPONS - 1);
      if (currentSlot >= 0 && currentSlot !== targetSlot) {
        if (targetSlot < this.ownedWeapons.length) {
          [this.ownedWeapons[currentSlot], this.ownedWeapons[targetSlot]] =
            [this.ownedWeapons[targetSlot], this.ownedWeapons[currentSlot]];
        } else {
          const [moving] = this.ownedWeapons.splice(currentSlot, 1);
          if (moving) this.ownedWeapons.push(moving);
        }
      } else if (currentSlot < 0) {
        if (targetSlot < this.ownedWeapons.length) this.ownedWeapons[targetSlot] = id;
        else this.ownedWeapons.push(id);
      }
      this.ownedWeapons = this.ownedWeapons.slice(0, MAX_EQUIPPED_WEAPONS);
      if (!this.collectedWeapons.includes(id)) this.collectedWeapons.push(id);
    }
    this.weaponId = id;
    this.playerRig.setWeapon(this.weaponId);
    this.primaryCooldown = 0;
    this.secondaryCooldown = 0;
    this.attackPhase = 'idle';
    this.setBanner(`EQUIPPED ${WEAPONS[this.weaponId].name.toUpperCase()}`, 1.6);
    this.emitHud();
    return true;
  }

  public useRelicAbility(): boolean {
    if (this.screen !== 'playing' || this.relicAbilityCooldown > 0 || !this.hasRelic('hollow_hound_reliquary')) return false;
    this.spawnRelicAlly('hound');
    this.relicAbilityCooldown = 18;
    this.setBanner('THE HOLLOW HOUND ANSWERS.', 1.5);
    this.emitHud();
    return true;
  }

  public rerollRelicRewards(): boolean {
    if (this.screen !== 'playing' || this.waveRewardState !== 'claiming') return false;
    if (this.freeRelicRerolls <= 0 && this.fateShards <= 0) {
      this.setBanner('NO FATE SHARDS AVAILABLE.', 1.4);
      return false;
    }
    const relicPedestals = this.pedestals.filter((ped) => !ped.claimed && !ped.sinking && ped.reward.kind === 'wearable');
    if (!relicPedestals.length) return false;
    const current = relicPedestals.map((ped) => (ped.reward as Extract<PedestalRewardItem, { kind: 'wearable' }>).wearableId);
    const rejected = [...this.rejectedRelicsThisScreen, ...current];
    const offers = generateRelicRerollOffers(this.ownedWearables, rejected);
    const alreadyOfferedTomes = new Set(
      this.pedestals
        .filter((ped) => !ped.claimed && !ped.sinking && ped.reward.kind === 'upgrade' && !relicPedestals.includes(ped))
        .map((ped) => ped.reward.kind === 'upgrade' ? ped.reward.upgradeId : null)
        .filter((id): id is UpgradeNodeId => id !== null)
    );
    const tomeFallbacks = Object.values(UPGRADE_TREE)
      .filter((node) => {
        if ((this.activeUpgrades[node.id] ?? 0) >= node.maxRank || alreadyOfferedTomes.has(node.id)) return false;
        return node.requires.every((req) => (this.activeUpgrades[req] ?? 0) > 0);
      })
      .sort(() => Math.random() - 0.5)
      .map((node) => ({ kind: 'upgrade' as const, upgradeId: node.id }));
    const replacements: PedestalRewardItem[] = [
      ...offers.map((wearableId) => ({ kind: 'wearable' as const, wearableId })),
      ...tomeFallbacks,
    ].slice(0, relicPedestals.length);
    if (!replacements.length) {
      this.setBanner('NO RELICS OR TOME RANKS LEFT TO OFFER.', 1.8);
      return false;
    }
    if (this.freeRelicRerolls > 0) this.freeRelicRerolls -= 1;
    else this.fateShards -= 1;
    this.rejectedRelicsThisScreen = rejected;
    relicPedestals.forEach((ped, index) => {
      const reward = replacements[index];
      if (!reward) return;
      ped.reward = reward;
      this.rebuildPedestalDisplay(ped);
    });
    this.setBanner(offers.length ? 'THE FATES HAVE TURNED.' : 'THE FATES OFFER A TOME INSTEAD.', 1.8);
    soundEngine.playUpgrade();
    this.emitHud();
    return true;
  }

  private grantFateShards(count: number, reason: string): void {
    this.fateShards = Math.min(99, this.fateShards + count);
    this.setBanner(`${reason} · +${count} FATE SHARD${count === 1 ? '' : 'S'}`, 1.5);
  }

  private spawnRelicAlly(kind: 'hound' | 'sentinel'): void {
    if (this.summonedAllies.some((ally) => ally.kind === kind)) return;
    const root = new THREE.Group();
    const mainMat = new THREE.MeshStandardMaterial({ color: kind === 'hound' ? 0x8b7bbd : 0x7897c2, emissive: kind === 'hound' ? 0x493c80 : 0x274b82, emissiveIntensity: 0.55, flatShading: true, roughness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: kind === 'hound' ? 0xc4b5fd : 0x93c5fd });
    const body = new THREE.Mesh(new THREE.BoxGeometry(kind === 'hound' ? 0.95 : 0.62, 0.54, kind === 'hound' ? 0.48 : 0.62), mainMat);
    body.position.y = kind === 'hound' ? 0.55 : 0.95;
    root.add(body);
    if (kind === 'hound') {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.44), mainMat);
      head.position.set(0, 0.77, 0.42);
      root.add(head);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 4), mainMat);
        ear.position.set(side * 0.16, 1.04, 0.38);
        ear.rotation.z = side * -0.25;
        root.add(ear);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.04), glowMat);
        eye.position.set(side * 0.13, 0.81, 0.65);
        root.add(eye);
      }
      for (const x of [-0.32, 0.32]) for (const z of [-0.12, 0.18]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), mainMat);
        leg.position.set(x, 0.25, z);
        root.add(leg);
      }
    } else {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 4, 8), glowMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.92;
      root.add(ring);
      const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), glowMat);
      eye.position.y = 1.05;
      root.add(eye);
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 5), mainMat);
      shard.position.y = 1.65;
      root.add(shard);
    }
    root.position.set(this.playerX + (kind === 'hound' ? 1.6 : -1.6), 0, this.playerZ + 1.2);
    this.scene.add(root);
    this.summonedAllies.push({ kind, root, life: kind === 'hound' ? 12 : 9999, attackTimer: 0.8, interceptTimer: 0.3, phase: Math.random() * Math.PI * 2 });
    this.spawnParticles(root.position.x, 0.8, root.position.z, 12, kind === 'hound' ? 0xa78bfa : 0x60a5fa, 5.5);
  }

  private updateAfterimageEchoes(dt: number): void {
    for (let i = this.afterimageEchoes.length - 1; i >= 0; i--) {
      const echo = this.afterimageEchoes[i];
      echo.timer -= dt;
      if (echo.timer > 0) continue;
      this.triggerAoeExplosion(echo.x, echo.z, echo.radius, echo.damage, 0xa5b4fc, true, 'magic');
      this.spawnParticles(echo.x, 0.55, echo.z, 12, 0xc4b5fd, 5.5);
      this.afterimageEchoes.splice(i, 1);
    }
  }

  private removeRelicAllies(kind?: 'hound' | 'sentinel'): void {
    for (let i = this.summonedAllies.length - 1; i >= 0; i--) {
      const ally = this.summonedAllies[i];
      if (!kind || ally.kind === kind) {
        this.scene.remove(ally.root);
        this.summonedAllies.splice(i, 1);
      }
    }
  }

  private updateRelicAllies(dt: number): void {
    for (let i = this.summonedAllies.length - 1; i >= 0; i--) {
      const ally = this.summonedAllies[i];
      ally.life -= ally.kind === 'hound' ? dt : 0;
      ally.phase += dt * (ally.kind === 'hound' ? 7.5 : 1.8);
      if (ally.life <= 0) {
        this.scene.remove(ally.root);
        this.summonedAllies.splice(i, 1);
        continue;
      }
      const side = ally.kind === 'hound' ? 1.25 : -1.45;
      const targetX = this.playerX + Math.cos(this.clock.elapsedTime * 1.3 + side) * side;
      const targetZ = this.playerZ + Math.sin(this.clock.elapsedTime * 1.3 + side) * 1.1;
      ally.root.position.x = THREE.MathUtils.damp(ally.root.position.x, targetX, ally.kind === 'hound' ? 4.5 : 2.5, dt);
      ally.root.position.z = THREE.MathUtils.damp(ally.root.position.z, targetZ, ally.kind === 'hound' ? 4.5 : 2.5, dt);
      ally.root.position.y = (ally.kind === 'hound' ? 0 : 0.6) + Math.sin(ally.phase) * (ally.kind === 'hound' ? 0.08 : 0.16);
      if (ally.kind === 'hound') {
        ally.attackTimer -= dt;
        if (ally.attackTimer <= 0) {
          ally.attackTimer = Math.max(0.65, 1.35 - (this.activeUpgrades.t_pack ?? 0) * 0.15);
          const target = this.enemies.find((enemy) => enemy.id === this.lastTargetEnemyId && enemy.state !== 'ko' && enemy.state !== 'phase') ??
            this.enemies.filter((enemy) => enemy.state !== 'ko' && enemy.state !== 'phase').sort((a, b) => Math.hypot(a.x - ally.root.position.x, a.z - ally.root.position.z) - Math.hypot(b.x - ally.root.position.x, b.z - ally.root.position.z))[0];
          if (target && Math.hypot(target.x - ally.root.position.x, target.z - ally.root.position.z) < 10) {
            const damage = Math.round(13 * (1 + (this.activeUpgrades.t_pack ?? 0) * 0.2));
            this.damageEnemy(target, damage, 3, ally.root.position.x, ally.root.position.z, false, false, 'magic');
            this.spawnParticles(target.x, 0.9, target.z, 6, 0xa78bfa, 4.5);
          }
        }
      } else {
        ally.interceptTimer -= dt;
        if (ally.interceptTimer <= 0) {
          const incoming = this.projectiles.find((projectile) => projectile.active && !projectile.fromPlayer &&
            Math.hypot(projectile.x - this.playerX, projectile.z - this.playerZ) < 3.4);
          if (incoming) {
            incoming.active = false;
            incoming.mesh.visible = false;
            ally.interceptTimer = 5.0;
            this.spawnParticles(this.playerX, 1.0, this.playerZ, 10, 0x60a5fa, 5.5);
            this.spawnDamagePopup(ally.root.position.x, 1.9, ally.root.position.z, 'INTERCEPT', { color: '#93c5fd', fontSize: 10 });
          } else ally.interceptTimer = 0.25;
        }
      }
    }
  }

  private applyMapAtmosphere(mapId: MapId): void {
    const spec = MAPS[mapId];
    this.scene.background = new THREE.Color(spec.skyHex);
    this.scene.fog = new THREE.FogExp2(spec.fogHex, spec.fogDensity);
    this.atmosphere.setMap(mapId);
    this.scene.fog.density = this.atmosphere.setWave(1, spec.fogDensity);
    const realm = mapId === 3 ? { sky: 0xb91c1c, fill: 0x7f1d1d, exposure: 0.88 }
      : mapId === 4 ? { sky: 0x7dd3fc, fill: 0x082f49, exposure: 0.91 }
      : mapId === 5 ? { sky: 0x7e22ce, fill: 0x3b0764, exposure: 0.90 }
      : mapId === 2 ? { sky: 0x60a5fa, fill: 0x172554, exposure: 0.92 }
      : { sky: 0x84a92f, fill: 0x1a2b0b, exposure: 0.88 };
    const hemisphere = this.scene.children.find((child): child is THREE.HemisphereLight => child instanceof THREE.HemisphereLight);
    const directional = this.scene.children.find((child): child is THREE.DirectionalLight => child instanceof THREE.DirectionalLight);
    const rim = this.scene.children.filter((child): child is THREE.DirectionalLight => child instanceof THREE.DirectionalLight)[1];
    if (hemisphere) { hemisphere.color.setHex(realm.sky); hemisphere.groundColor.setHex(realm.fill); }
    if (directional) directional.color.setHex(mapId === 1 ? 0xc7d69a : mapId === 3 ? 0xffb4a8 : mapId === 4 ? 0x9ddfff : mapId === 5 ? 0xc4a3ff : 0xc6d3e9);
    if (rim) rim.color.setHex(mapId === 1 ? 0x84cc16 : mapId === 3 ? 0xff543d : mapId === 4 ? 0x38bdf8 : mapId === 5 ? 0xa855f7 : 0x60a5fa);
    this.renderer.toneMappingExposure = realm.exposure;
  }

  private enableCharacterShadows(root: THREE.Object3D): void {
    if (this.isSoftwareGl) return;
    let count = 0;
    root.traverse((object) => {
      if (count < 4 && object instanceof THREE.Mesh &&
          !Array.isArray(object.material) && !object.material.transparent) {
        object.castShadow = true;
        count++;
      }
    });
  }

  private loadMap(mapId: MapId): void {
    this.mapId = mapId;
    this.scene.remove(this.arena.group);
    this.arena = createMapArena(mapId, this.textures, this.isSoftwareGl);
    this.scene.add(this.arena.group);
    this.arena.group.updateMatrixWorld(true);
    this.applyMapAtmosphere(mapId);
    this.setPortalVisualActive(false);

    this.limboUnlockedGates = 0;
    this.hasExitKey = false;
    this.forgeStep = 0;
    this.carryingCorpse = false;
    this.playerRig.carriedCorpse.visible = false;
    this.ritualProgress = 0;
    this.ritualRequired = 0;
    this.objectiveTitle = null;
    this.sealsBroken = 0;
    this.icePillarDestroyed = [false, false, false, false];
    this.conduitCooldowns = [0, 0];
    this.curseActive = false;
    this.cainCurseTimer = 11.0;
    this.cainMarkDimTimer = 0;
    this.saltDrawnSegments = [false, false, false, false, false];
    this.candlesPlaced = [false, false, false, false, false];
    this.pyreLit = false;
    this.satanPart = 1;
    this.satanStaggerTimer = 0;
    this.satanAltarsLit = [false, false, false, false];
    this.satanKneeling = false;
    this.abyssRingRadius = 21.5;

    if (mapId === 4 || mapId === 5) {
      this.saunfrdvUnlocked = true;
    }
    this.syncLimboGateVisuals();
    this.syncMap1RitualVisuals();
  }

  private syncMap1RitualVisuals(): void {
    if (this.mapId !== 1) return;
    if (this.arena.ritualSaltArcs) {
      for (let i = 0; i < this.arena.ritualSaltArcs.length; i++) {
        this.arena.ritualSaltArcs[i].visible = Boolean(this.saltDrawnSegments[i]);
      }
    }
    if (this.arena.ritualSaltLines) {
      for (let i = 0; i < this.arena.ritualSaltLines.length; i++) {
        this.arena.ritualSaltLines[i].visible = Boolean(this.saltDrawnSegments[i]);
      }
    }
    if (this.arena.ritualCandles) {
      for (let i = 0; i < this.arena.ritualCandles.length; i++) {
        this.arena.ritualCandles[i].visible = Boolean(this.candlesPlaced[i]);
      }
    }
    if (this.arena.ritualPyreFlame) {
      this.arena.ritualPyreFlame.visible = this.pyreLit;
    }
  }

  private syncLimboGateVisuals(): void {
    if (!this.arena.gateMeshes) return;
    for (const w of LIMBO_WALLS) {
      if (w.gateWave === undefined) continue;
      const g = this.arena.gateMeshes[w.id];
      if (g) g.visible = this.limboUnlockedGates < w.gateWave;
    }
  }

  private setPortalVisualActive(active: boolean): void {
    this.portalActive = active;
    if (this.arena.portalCore) {
      (this.arena.portalCore.material as THREE.MeshBasicMaterial).opacity = active ? 0.88 : 0.2;
    }
    if (this.arena.portalPad) {
      (this.arena.portalPad.material as THREE.MeshBasicMaterial).opacity = active ? 0.48 : 0.08;
    }
    if (this.arena.portalRing) {
      (this.arena.portalRing.material as THREE.MeshBasicMaterial).opacity = active ? 0.95 : 0.25;
    }
  }

  private bindInputListeners(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('contextmenu', this.handleContextMenu);
  }

  private setRenderSize(width: number, height: number): void {
    const scale = Math.min(1, 640 / width, 480 / height);
    const renderWidth = Math.max(1, Math.round(width * scale));
    const renderHeight = Math.max(1, Math.round(height * scale));
    this.renderer.setSize(renderWidth, renderHeight, false);
    this.godRays?.setSize(renderWidth, renderHeight);
  }

  private unbindInputListeners(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.touchMoveX = this.touchMoveZ = 0;
    this.gamepadMoveX = this.gamepadMoveZ = 0;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) this.handleWindowBlur();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (document.body.dataset.modalOpen === 'true') return;

    const code = e.code;
    this.keys.add(code);

    if (this.screen === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startNewRun();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (this.screen === 'playing') this.pause();
      else if (this.screen === 'paused') this.resume();
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (code === 'KeyB') {
      this.useRelicAbility();
      return;
    }

    if (this.screen === 'gameover' || this.screen === 'victory') {
      if (code === 'Enter') {
        e.preventDefault();
        this.startNewRun();
      }
      return;
    }

    if (this.screen !== 'playing') return;

    if (code === 'Space' || code === 'ShiftLeft') {
      e.preventDefault();
      this.triggerDash();
    } else if (code === 'KeyJ' || code === 'KeyC') {
      this.triggerPrimary();
    } else if (code === 'KeyK' || code === 'KeyV') {
      this.bufferedSecondary = 0.14;
    } else if (code === 'KeyH' || code === 'KeyR') {
      this.usePotion();
    } else if (code === 'KeyE') {
      this.interactNearest();
    } else if (code === 'KeyF') {
      this.triggerParry();
    } else if (code === 'KeyG' || code === 'KeyT') {
      this.triggerNextWave();
    } else if (code === 'KeyQ') {
      this.cycleWeapon(1);
    } else if (code.startsWith('Digit')) {
      const num = Number.parseInt(code.replace('Digit', ''), 10);
      if (num === 4) {
        if (this.saunfrdvUnlocked) {
          this.equipWeapon('saunfrdv');
        }
      } else {
        const idx = num - 1;
        if (idx >= 0 && idx < this.ownedWeapons.length) {
          this.equipWeapon(this.ownedWeapons[idx]);
        }
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.screen !== 'playing') return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_mouseNdc, this.camera);
    if (_raycaster.ray.intersectPlane(_groundPlane, _vec3)) {
      this.pointerWorldX = _vec3.x;
      this.pointerWorldZ = _vec3.z;
      this.hasMouseMoved = true;
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.screen !== 'playing') return;
    this.handlePointerMove(e);
    if (e.button === 0) this.triggerPrimary();
    else if (e.button === 2) this.bufferedSecondary = 0.14;
  };

  public setTouchControlsEnabled(enabled: boolean): void {
    this.touchControlsEnabled = enabled;
    this.emitHud();
  }

  public setTouchMove(x: number, z: number): void {
    this.touchMoveX = x;
    this.touchMoveZ = z;
  }

  public setTouchAim(x: number, z: number): void {
    this.touchAimX = x;
    this.touchAimZ = z;
  }

  public triggerPrimary(): void {
    if (this.screen !== 'playing') return;
    if (this.trySatanAltarCircuitAction('EYE')) return;
    this.bufferedPrimary = 0.14;
  }

  public triggerSecondary(): void {
    if (this.screen === 'playing') this.bufferedSecondary = 0.14;
  }

  public triggerDash(): void {
    if (this.screen !== 'playing') return;
    if (this.trySatanAltarCircuitAction('FLAME')) return;
    this.bufferedDash = 0.14;
  }

  public triggerParry(): boolean {
    if (this.screen !== 'playing') return false;
    if (this.trySatanAltarCircuitAction('BELL')) return true;
    if (this.parryCooldown > 0) return false;
    this.parryWindowTimer = 0.38;
    this.parryCooldown = 1.0;
    this.playerRig.parryRing.visible = true;
    soundEngine.playDash();
    this.emitHud();
    return true;
  }

  public cycleWeapon(dir = 1): void {
    const allOwned: WeaponId[] = this.saunfrdvUnlocked
      ? [...this.ownedWeapons, 'saunfrdv']
      : [...this.ownedWeapons];
    if (allOwned.length <= 1) return;
    const cur = allOwned.indexOf(this.weaponId);
    const next = (cur + dir + allOwned.length) % allOwned.length;
    this.equipWeapon(allOwned[next]);
  }

  public equipWeapon(id: WeaponId): void {
    const allowed =
      this.ownedWeapons.includes(id) || (id === 'saunfrdv' && this.saunfrdvUnlocked);
    if (!allowed || this.behaviorId === id) return;
    this.weaponId = id;
    this.playerRig.setWeapon(id);
    this.primaryCooldown = 0;
    this.secondaryCooldown = 0;
    this.attackPhase = 'idle';
    soundEngine.playPickup();

    // Character Capstone: Abyssal Convergence fires soul bolts on swap!
    if ((this.activeUpgrades.c_reaper ?? 0) > 0 && this.screen === 'playing') {
      this.fireHomingSoulBolts(2, 26);
    }
    this.emitHud();
  }

  public usePotion(): boolean {
    if (this.screen !== 'playing') return false;
    if (this.potions <= 0) {
      this.setBanner('NO POTIONS LEFT!', 1.1);
      return false;
    }
    if (this.playerHp >= this.playerMaxHp && (this.activeUpgrades.c_alchemist ?? 0) <= 0) {
      this.setBanner('HP ALREADY FULL', 1.1);
      return false;
    }

    const stats = this.currentStats();
    this.potions -= 1;
    this.hotRemaining += stats.potionHealTotal;
    this.hotRate = stats.potionHealTotal / stats.potionDuration;
    soundEngine.playPotion();
    this.spawnParticles(this.playerX, 1.0, this.playerZ, 14, 0xf43f5e, 6.5);
    this.setBanner(`POTION USED · HEALING +${stats.potionHealTotal} HP OVER TIME`, 1.7);

    if ((this.activeUpgrades.c_alchemist ?? 0) > 0) {
      this.boostRageTimer = Math.max(this.boostRageTimer, 4.0);
      this.triggerAoeExplosion(this.playerX, this.playerZ, 4.2, 34, 0x4ade80, false, 'magic');
    }

    this.emitHud();
    return true;
  }

  private currentStats() {
    return computeRunStats(
      this.activeUpgrades,
      this.rushStacks,
      this.equippedWearables,
      this.fonStacks,
      this.jakshoStacks
    );
  }

  // --- In-World Wave & Boss Rewards + Portal Interaction ---

  private enterWaveRewardPhase(): void {
    this.waveClearDelayTimer = 0;
    this.clearRewardProps();
    this.pedestalClaimed = false;
    this.chestOpened = false;
    this.rejectedRelicsThisScreen = [];
    const freeRerollWaveKey = this.mapId * 10 + this.wave;
    if (this.wave % 2 === 0 && this.lastFreeRelicWave !== freeRerollWaveKey) {
      this.freeRelicRerolls += 1;
      this.lastFreeRelicWave = freeRerollWaveKey;
      this.setBanner('FATE TURNS · ONE FREE RELIC REROLL', 2.0);
    }

    if (this.hasIncompleteObjective()) {
      this.waveRewardState = 'objective';
      soundEngine.playWaveStart();
      this.setBanner(
        `WAVE CLEARED · ${this.objectiveTitle?.toUpperCase() ?? 'COMPLETE OBJECTIVE'} TO UNLOCK REWARDS!`,
        3.2
      );
      this.emitHud();
      return;
    }

    this.revealWaveRewards();
  }

  private revealWaveRewards(): void {
    if (this.pedestals.length > 0 || this.chests.length > 0) return;
    this.waveRewardState = 'claiming';

    const rewards = generateWaveRewardPedestals(
      this.mapId,
      this.wave,
      this.collectedWeapons,
      this.equippedWearables,
      this.activeUpgrades,
      Math.random,
      this.ownedWearables
    );
    const spacing = rewards.length > 5 ? 2.7 : 3.4;
    const xOffsets = rewards.map((_, i) => (i - (rewards.length - 1) / 2) * spacing);

    for (let i = 0; i < rewards.length; i++) {
      const reward = rewards[i];
      const px = xOffsets[i] ?? 0;
      const pz = -3.4;
      const built = createPedestalMesh(reward);
      built.root.position.set(px, -1.5, pz);
      this.scene.add(built.root);
      this.pedestals.push({
        id: this.nextEntityId++,
        x: px,
        z: pz,
        reward,
        claimed: false,
        sinking: false,
        sinkProgress: 0,
        riseProgress: 0,
        root: built.root,
        displayGroup: built.displayGroup,
        ring: built.ring,
      });
    }

    this.spawnWorldChest(-2.6, 1.8);
    const runeMesh = createNextWaveRuneMesh();
    runeMesh.position.set(2.8, 0, 2.2);
    this.scene.add(runeMesh);
    this.nextWaveRune = { x: 2.8, z: 2.2, mesh: runeMesh };

    soundEngine.playUpgrade();
    this.setBanner(
      this.wave >= MAPS[this.mapId].waves
        ? 'RITUAL COMPLETE · CLAIM GEAR & STEP ON BOSS RUNE!'
        : 'OBJECTIVE COMPLETE · CLAIM GEAR & ENTER NEXT WAVE RUNE!',
      3.0
    );
    this.emitHud();
  }

  private clearObjectiveNodes(): void {
    for (const node of this.objectiveNodes) {
      this.scene.remove(node.mesh);
    }
    this.objectiveNodes.length = 0;
    this.carryingCorpse = false;
    this.playerRig.carriedCorpse.visible = false;
  }

  private hasIncompleteObjective(): boolean {
    return this.objectiveNodes.some((n) => !n.completed);
  }

  private getObjectiveProgressText(): string | null {
    if (this.mapId === 5 && this.satanPart === 4) {
      const lit = this.satanAltarsLit.filter(Boolean).length;
      const active = this.objectiveNodes
        .filter((node) => node.kind === 'satan_altar' && !node.completed)
        .sort((a, b) => Math.hypot(this.playerX - a.x, this.playerZ - a.z) - Math.hypot(this.playerX - b.x, this.playerZ - b.z))[0];
      const inProgress = active?.sequenceProgress ?? 0;
      return `${lit}/4 ALTARS${active ? ` · CIRCUIT ${inProgress}/3` : ''}`;
    }
    if (!this.objectiveTitle || this.objectiveNodes.length === 0) return null;
    return `${this.ritualProgress}/${this.ritualRequired}`;
  }

  private spawnObjectiveNodesForWaveClear(wave: number): void {
    this.ritualProgress = 0;
    this.ritualRequired = 0;
    this.objectiveTitle = null;

    if (this.mapId === 1) {
      const step = MAP1_RITUAL_STEPS[wave];
      if (!step) return;
      this.objectiveTitle = step.title;
      this.ritualRequired = step.requiredCount;

      if (step.id === 'salt_star' || step.id === 'place_candles' || step.id === 'latin_incantation') {
        const accent = step.id === 'salt_star' ? 0xe2e8f0 : step.id === 'place_candles' ? 0xf59e0b : 0xc084fc;
        for (let i = 0; i < RITUAL_STAR_POINTS.length; i++) {
          const pt = RITUAL_STAR_POINTS[i];
          const mesh = createRitualNodeMesh(accent, step.id !== 'salt_star');
          mesh.position.set(pt.x, 0, pt.z);
          this.scene.add(mesh);
          this.objectiveNodes.push({
            id: this.nextEntityId++,
            kind: 'ritual_step',
            x: pt.x,
            z: pt.z,
            title: step.title,
            subtitle: step.id === 'latin_incantation' ? LATIN_INCANTATIONS[i] : step.actionHint,
            actionLabel: step.id === 'salt_star' ? '[E] Draw Salt' : step.id === 'place_candles' ? '[E] Place Candle' : '[E] Chant Verse',
            accentHex: step.id === 'salt_star' ? '#e2e8f0' : step.id === 'place_candles' ? '#f59e0b' : '#c084fc',
            completed: false,
            pointIndex: i,
            incantationText: step.id === 'latin_incantation' ? LATIN_INCANTATIONS[i] : undefined,
            mesh,
          });
        }
      } else if (step.id === 'drag_bodies') {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + 0.6;
          const cx = Math.sin(a) * 10.5;
          const cz = Math.cos(a) * 10.5;
          const cMesh = createCorpsePropMesh();
          cMesh.position.set(cx, 0, cz);
          this.scene.add(cMesh);
          this.objectiveNodes.push({
            id: this.nextEntityId++,
            kind: 'corpse',
            x: cx,
            z: cz,
            title: 'Slain Offering',
            subtitle: 'Carry back to center ritual circle',
            actionLabel: '[E] Carry Body',
            accentHex: '#c084fc',
            completed: false,
            mesh: cMesh,
          });
        }
        const pyreMesh = createRitualNodeMesh(0xa855f7, false);
        pyreMesh.position.set(0, 0, 0);
        this.scene.add(pyreMesh);
        this.objectiveNodes.push({
          id: this.nextEntityId++,
          kind: 'pyre',
          x: 0,
          z: 0,
          title: 'Ritual Center',
          subtitle: 'Drop carried bodies into the circle',
          actionLabel: '[E] Place Offering',
          accentHex: '#a855f7',
          completed: false,
          mesh: pyreMesh,
        });
      } else if (step.id === 'burn_bodies') {
        const pyreMesh = createRitualNodeMesh(0xf97316, true);
        pyreMesh.position.set(0, 0, 0);
        this.scene.add(pyreMesh);
        this.objectiveNodes.push({
          id: this.nextEntityId++,
          kind: 'pyre',
          x: 0,
          z: 0,
          title: 'Ignite the Pyre',
          subtitle: 'Burn offerings to summon The HellHound',
          actionLabel: '[E] Ignite Pyre',
          accentHex: '#f97316',
          completed: false,
          mesh: pyreMesh,
        });
      }
    } else if (this.mapId === 2) {
      const pStep = LIMBO_PUZZLE_STEPS[wave];
      if (!pStep) return;
      this.objectiveTitle = pStep.title;
      this.ritualRequired = pStep.nodes.length;
      for (const pt of pStep.nodes) {
        const mesh = createRitualNodeMesh(0x38bdf8, false);
        mesh.position.set(pt.x, 0, pt.z);
        this.scene.add(mesh);
        this.objectiveNodes.push({
          id: this.nextEntityId++,
          kind: 'limbo_puzzle',
          x: pt.x,
          z: pt.z,
          title: pStep.title,
          subtitle: 'Attune both seals to unlock the next corridor',
          actionLabel: '[E] Attune Seal',
          accentHex: '#38bdf8',
          completed: false,
          mesh,
        });
      }
    } else if (this.mapId === 3) {
      const fStep = VIOLENCE_FORGE_STEPS[wave];
      if (!fStep) return;
      if (this.violencePoints < fStep.vpCost) {
        this.violencePoints = fStep.vpCost;
      }
      this.objectiveTitle = `Forge: ${fStep.partName}`;
      this.ritualRequired = 1;
      const mesh = createRitualNodeMesh(0xef4444, false);
      mesh.position.set(0, 0, 4.5);
      this.scene.add(mesh);
      this.objectiveNodes.push({
        id: this.nextEntityId++,
        kind: 'forge_anvil',
        x: 0,
        z: 4.5,
        title: `Blood Forge (${fStep.partName})`,
        subtitle: `Costs ${fStep.vpCost} VP · Assemble SaunFRDV prototype (${wave}/5)`,
        actionLabel: '[E] Forge Part',
        accentHex: '#ef4444',
        completed: false,
        mesh,
      });
    } else if (this.mapId === 4) {
      const pylonPt = TREACHERY_SEAL_PYLONS[wave - 1];
      if (!pylonPt) return;
      this.objectiveTitle = `Break Frost Seal ${wave}/5`;
      this.ritualRequired = 1;
      const built = createSealPylonMesh();
      built.root.position.set(pylonPt.x, 0, pylonPt.z);
      this.scene.add(built.root);
      this.objectiveNodes.push({
        id: this.nextEntityId++,
        kind: 'seal_pylon',
        x: pylonPt.x,
        z: pylonPt.z,
        title: `Satan's Seal Pylon ${wave}/5`,
        subtitle: 'Interact [E] or shoot with SaunFRDV to shatter seal',
        actionLabel: '[E] Shatter Seal',
        accentHex: '#22d3ee',
        completed: false,
        mesh: built.root,
      });
    }
  }

  private trySatanAltarCircuitAction(action: 'BELL' | 'EYE' | 'FLAME'): boolean {
    if (this.mapId !== 5 || this.satanPart !== 4 || this.screen !== 'playing') return false;
    const node = this.objectiveNodes
      .filter((entry) => entry.kind === 'satan_altar' && !entry.completed)
      .sort((a, b) => Math.hypot(this.playerX - a.x, this.playerZ - a.z) - Math.hypot(this.playerX - b.x, this.playerZ - b.z))[0];
    if (!node || Math.hypot(this.playerX - node.x, this.playerZ - node.z) > 2.9) return false;

    const sequence: Array<'BELL' | 'EYE' | 'FLAME'> = ['BELL', 'EYE', 'FLAME'];
    const progress = node.sequenceProgress ?? 0;
    const expected = sequence[progress];
    if (action !== expected) {
      node.sequenceProgress = 0;
      node.subtitle = 'Circuit reset · PARRY [F] → STRIKE [J] → DASH [SPACE]';
      node.actionLabel = '[F] Start with BELL';
      this.spawnParticles(node.x, 0.65, node.z, 7, 0xef4444, 4.2);
      this.setBanner(`WRONG RITE · ${expected} IS REQUIRED`, 1.4);
      this.emitHud();
      return true;
    }

    node.sequenceProgress = progress + 1;
    const next = sequence[node.sequenceProgress];
    const actionLabels = ['[F] Ring Bell', '[J] Strike Eye', '[SPACE] Dash through Flame'];
    const sequenceText = ['BELL', 'EYE', 'FLAME'];
    soundEngine.playRitualStep(node.sequenceProgress === sequence.length);
    this.spawnParticles(node.x, 0.8 + node.sequenceProgress * 0.15, node.z, 9 + node.sequenceProgress * 4, 0xa855f7, 5.2 + node.sequenceProgress);
    if (node.sequenceProgress < sequence.length) {
      node.subtitle = `Circuit ${node.sequenceProgress}/3 · ${sequenceText.join(' → ')}`;
      node.actionLabel = actionLabels[node.sequenceProgress];
      this.setBanner(`ALTAR CIRCUIT · ${action} ACCEPTED · ${next} NEXT`, 1.3);
      this.emitHud();
      return true;
    }

    this.completeSatanAltar(node);
    return true;
  }

  private completeSatanAltar(node: WorldObjectiveNode): void {
    node.completed = true;
    this.scene.remove(node.mesh);
    const idx = SATAN_ALTAR_POSITIONS.findIndex((point) => Math.hypot(point.x - node.x, point.z - node.z) < 0.8);
    if (idx >= 0) {
      this.satanAltarsLit[idx] = true;
      if (this.arena.satanAltars?.[idx]) this.arena.satanAltars[idx].visible = false;
    }
    this.ritualProgress = Math.min(12, this.ritualProgress + 3);
    this.grantFateShards(1, 'ALTAR CIRCUIT SEALED');
    const litCount = this.satanAltarsLit.filter(Boolean).length;
    if (litCount === 1 || litCount === 3) {
      const spawnX = idx % 2 === 0 ? -8.0 : 8.0;
      this.spawnEnemyAt(litCount === 1 ? 'magma_imp' : 'cultist_empowered', spawnX, 5.5);
      this.spawnEnemyAt('demon_dog', -spawnX * 0.45, -7.5);
    }
    if (litCount >= 4) {
      const satan = this.enemies.find((enemy) => enemy.kind === 'boss_satan' && enemy.state !== 'ko');
      if (satan) {
        satan.hp = Math.min(satan.hp, Math.round(satan.maxHp * 0.2));
        satan.coreExposedTimer = 4.5;
        satan.state = 'recover';
        satan.stateTimer = 1.0;
        if (satan.rig.specialPart) satan.rig.specialPart.visible = false;
        this.satanPart = 5;
        this.spawnParticles(satan.x, 2.2, satan.z, 42, 0xfacc15, 12);
        soundEngine.playExplosion();
        this.setBanner('ALL FOUR ALTARS SEALED · PART V: THE TRUE DEVIL', 3.2);
      }
    } else {
      this.setBanner(`ALTAR ${litCount}/4 SEALED · KEEP MOVING`, 1.7);
    }
    this.emitHud();
  }

  private interactObjectiveNode(node: WorldObjectiveNode): boolean {
    if (node.completed) return false;

    if (node.kind === 'ritual_step') {
      node.completed = true;
      this.ritualProgress += 1;
      this.scene.remove(node.mesh);
      soundEngine.playRitualStep(false);

      const step = MAP1_RITUAL_STEPS[this.wave];
      const idx = node.pointIndex ?? 0;
      if (step?.id === 'salt_star') {
        this.saltDrawnSegments[idx] = true;
        this.syncMap1RitualVisuals();
        this.spawnParticles(node.x, 0.25, node.z, 18, 0xf8fafc, 6.2);
      } else if (step?.id === 'place_candles') {
        this.candlesPlaced[idx] = true;
        this.syncMap1RitualVisuals();
        this.spawnParticles(node.x, 0.65, node.z, 16, 0xf59e0b, 6.0);
      } else {
        this.spawnParticles(node.x, 0.8, node.z, 14, 0xc084fc, 6.5);
      }

      if (node.incantationText) {
        this.spawnDamagePopup(node.x, 2.0, node.z, node.incantationText, {
          color: '#facc15',
          fontSize: 14,
        });
      }
      if (!this.hasIncompleteObjective() && this.waveRewardState === 'objective') {
        this.revealWaveRewards();
      } else {
        this.emitHud();
      }
      return true;
    }

    if (node.kind === 'corpse') {
      if (this.carryingCorpse) {
        this.setBanner('ALREADY CARRYING A BODY · BRING IT TO CENTER CIRCLE!', 1.5);
        return false;
      }
      node.completed = true;
      this.carryingCorpse = true;
      this.playerRig.carriedCorpse.visible = true;
      this.scene.remove(node.mesh);
      soundEngine.playPickup();
      this.setBanner('OFFERING PICKED UP · BRING TO CENTER CIRCLE!', 1.8);
      this.emitHud();
      return true;
    }

    if (node.kind === 'pyre') {
      if (this.wave === 4) {
        if (!this.carryingCorpse) {
          this.setBanner('FIND A SLAIN BODY FIRST!', 1.4);
          return false;
        }
        this.carryingCorpse = false;
        this.playerRig.carriedCorpse.visible = false;
        this.ritualProgress += 1;
        soundEngine.playRitualStep(false);
        this.spawnParticles(node.x, 0.9, node.z, 14, 0xa855f7, 6);
        if (this.ritualProgress >= this.ritualRequired) {
          node.completed = true;
          this.scene.remove(node.mesh);
          if (!this.hasIncompleteObjective() && this.waveRewardState === 'objective') {
            this.revealWaveRewards();
            return true;
          }
        }
      } else {
        node.completed = true;
        this.ritualProgress = 1;
        this.pyreLit = true;
        this.syncMap1RitualVisuals();
        this.scene.remove(node.mesh);
        soundEngine.playRitualStep(true);
        this.spawnParticles(0, 1.4, 0, 28, 0xf97316, 9);
        if (!this.hasIncompleteObjective() && this.waveRewardState === 'objective') {
          this.revealWaveRewards();
          return true;
        }
      }
      this.emitHud();
      return true;
    }

    if (node.kind === 'limbo_puzzle') {
      node.completed = true;
      this.ritualProgress += 1;
      this.scene.remove(node.mesh);
      soundEngine.playRitualStep(false);
      this.spawnParticles(node.x, 0.9, node.z, 16, 0x38bdf8, 6.5);
      if (this.ritualProgress >= this.ritualRequired) {
        this.limboUnlockedGates = Math.max(this.limboUnlockedGates, this.wave);
        this.syncLimboGateVisuals();
        if (!this.hasIncompleteObjective() && this.waveRewardState === 'objective') {
          this.revealWaveRewards();
          return true;
        }
        this.setBanner('LIMBO GATE UNSEALED · PATH OPEN!', 2.2);
      }
      this.emitHud();
      return true;
    }

    if (node.kind === 'forge_anvil') {
      const fStep = VIOLENCE_FORGE_STEPS[this.wave];
      const cost = fStep ? fStep.vpCost : 0;
      this.violencePoints = Math.max(0, this.violencePoints - cost);
      this.weaponParts = Math.max(0, this.weaponParts - 1);
      this.forgeStep = Math.max(this.forgeStep, this.wave);
      node.completed = true;
      this.ritualProgress = 1;
      this.scene.remove(node.mesh);
      soundEngine.playForgeHammer();
      this.spawnParticles(node.x, 1.2, node.z, 22, 0xf97316, 8.5);
      if (!this.hasIncompleteObjective() && this.waveRewardState === 'objective') {
        this.revealWaveRewards();
        return true;
      }
      this.setBanner(`FORGED PART ${this.forgeStep}/5: ${fStep?.partName.toUpperCase() ?? 'PROTOTYPE'}`, 2.2);
      this.emitHud();
      return true;
    }

    if (node.kind === 'seal_pylon') {
      node.completed = true;
      this.ritualProgress = 1;
      this.sealsBroken += 1;
      this.scene.remove(node.mesh);
      soundEngine.playIceShatter();
      this.spawnParticles(node.x, 1.6, node.z, 24, 0x38bdf8, 8.5);
      if (this.arena.satanIcePrison) {
        const ringIdx = 2 + (this.sealsBroken - 1);
        const ringChild = this.arena.satanIcePrison.children[ringIdx];
        if (ringChild) ringChild.visible = false;
      }
      if (!this.hasIncompleteObjective() && this.waveRewardState === 'objective') {
        this.revealWaveRewards();
        return true;
      }
      this.setBanner(`FROST SEAL SHATTERED (${this.sealsBroken}/5)!`, 2.2);
      this.emitHud();
      return true;
    }

    if (node.kind === 'ice_prison') {
      node.completed = true;
      this.scene.remove(node.mesh);
      if (this.arena.satanIcePrison) this.arena.satanIcePrison.visible = false;
      this.setPortalVisualActive(true);
      soundEngine.playIceShatter();
      soundEngine.playExplosion();
      this.spawnParticles(0, 2.2, 0, 38, 0x38bdf8, 11);
      this.setBanner("SATAN'S ICE PRISON SHATTERED · ENTER NORTH PORTAL TO CONFRONT HIM!", 3.5);
      this.emitHud();
      return true;
    }

    if (node.kind === 'satan_altar') {
      const sequence = ['BELL · PARRY [F]', 'EYE · STRIKE [J]', 'FLAME · DASH [SPACE]'];
      const progress = node.sequenceProgress ?? 0;
      this.setBanner(`ALTAR CIRCUIT · ${sequence[progress] ?? 'CIRCUIT SEALED'}`, 1.8);
      this.emitHud();
      return true;
    }

    return false;
  }

  private spawnWorldChest(x: number, z: number): void {
    const built = createChestMesh();
    built.root.position.set(x, -1.2, z);
    this.scene.add(built.root);
    this.chests.push({
      id: this.nextEntityId++,
      x,
      z,
      opened: false,
      riseProgress: 0,
      root: built.root,
      lidGroup: built.lidGroup,
    });
  }

  private clearRewardProps(): void {
    for (const p of this.pedestals) this.scene.remove(p.root);
    this.pedestals.length = 0;
    for (const c of this.chests) this.scene.remove(c.root);
    this.chests.length = 0;
    for (const s of this.shrines) this.scene.remove(s.root);
    this.shrines.length = 0;
    if (this.nextWaveRune) {
      this.scene.remove(this.nextWaveRune.mesh);
      this.nextWaveRune = null;
    }
  }

  public getNearbyInteractable(): NearbyInteractableSnapshot | null {
    if (this.screen !== 'playing') return null;

    if (this.portalActive && Math.hypot(this.playerX - PORTAL_PAD_X, this.playerZ - PORTAL_PAD_Z) <= 3.1) {
      const lockedByKey = this.mapId === 2 && !this.hasExitKey;
      const lockedByPrison = this.mapId === 4 && this.hasIncompleteObjective();
      return {
        kind: 'portal',
        title: 'North Rift Portal',
        subtitle: lockedByKey
          ? 'Locked · Collect The Guardian Exit Key first'
          : lockedByPrison
          ? "Locked · Shatter Satan's Ice Prison at center"
          : `Warp to Map ${Math.min(5, this.mapId + 1)}: ${MAPS[Math.min(5, this.mapId + 1) as MapId].name}`,
        badge: lockedByKey || lockedByPrison ? 'LOCKED' : 'PORTAL',
        accentHex: `#${MAPS[this.mapId].accentHex.toString(16).padStart(6, '0')}`,
        actionLabel: lockedByKey || lockedByPrison ? 'LOCKED' : '[E] Enter Portal',
      };
    }

    let bestDist = 3.0;
    let best: NearbyInteractableSnapshot | null = null;

    for (const node of this.objectiveNodes) {
      if (node.completed) continue;
      if (node.kind === 'pyre' && this.wave === 4 && !this.carryingCorpse) continue;
      const d = Math.hypot(this.playerX - node.x, this.playerZ - node.z);
      if (d < bestDist) {
        bestDist = d;
        best = {
          kind: 'objective',
          title: node.title,
          subtitle: node.subtitle,
          badge: 'OBJECTIVE',
          accentHex: node.accentHex,
          actionLabel: node.actionLabel,
        };
      }
    }

    for (const c of this.chests) {
      if (c.opened) continue;
      const d = Math.hypot(this.playerX - c.x, this.playerZ - c.z);
      if (d < bestDist) {
        bestDist = d;
        best = {
          kind: 'chest',
          title: 'Alchemist Potion Chest',
          subtitle: 'Free Relic Chest · Drops 1–3 Healing Potions',
          badge: 'FREE',
          accentHex: '#f43f5e',
          actionLabel: '[E] Open Chest',
        };
      }
    }

    for (const p of this.pedestals) {
      if (p.claimed || p.sinking) continue;
      const d = Math.hypot(this.playerX - p.x, this.playerZ - p.z);
      if (d < bestDist) {
        bestDist = d;
        if (p.reward.kind === 'weapon') {
          const w = WEAPONS[p.reward.weaponId];
          const needsSwap =
            this.ownedWeapons.length >= MAX_EQUIPPED_WEAPONS &&
            !this.ownedWeapons.includes(w.id);
          best = {
            kind: 'pedestal',
            title: w.name,
            subtitle: `${w.roleHint} · Tier ${w.tier}`,
            badge: w.damageType.toUpperCase(),
            accentHex: w.accentHex,
            actionLabel: needsSwap ? '[E] Swap Weapon' : '[E] Equip Weapon',
            swapWarning: needsSwap ? `Swaps with ${WEAPONS[this.weaponId].name}` : undefined,
          };
        } else if (p.reward.kind === 'wearable') {
          const wr = WEARABLES[p.reward.wearableId];
          const prev = this.wearableId && this.wearableId !== wr.id ? WEARABLES[this.wearableId].name : null;
          best = {
            kind: 'pedestal',
            title: wr.name,
            subtitle: `${wr.shortDesc} · ${wr.passiveDesc}`,
            badge: 'RELIC',
            accentHex: wr.accentHex,
            actionLabel: prev ? '[E] Swap Relic' : '[E] Equip Relic',
            swapWarning: prev ? `Swaps with ${prev}` : undefined,
          };
        } else {
          const u = UPGRADE_TREE[p.reward.upgradeId];
          best = {
            kind: 'pedestal',
            title: u.name,
            subtitle: u.desc,
            badge: 'TOME',
            accentHex: u.accentHex,
            actionLabel: '[E] Learn Evolution',
          };
        }
      }
    }

    for (const s of this.shrines) {
      if (s.claimed || s.sinking) continue;
      const d = Math.hypot(this.playerX - s.x, this.playerZ - s.z);
      if (d < bestDist) {
        bestDist = d;
        const u = UPGRADE_TREE[s.nodeId];
        best = {
          kind: 'shrine',
          title: u.name,
          subtitle: u.desc,
          badge: 'EVOLUTION',
          accentHex: u.accentHex,
          actionLabel: '[E] Claim Shrine',
        };
      }
    }

    if (this.nextWaveRune && this.waveRewardState !== 'none') {
      const d = Math.hypot(this.playerX - this.nextWaveRune.x, this.playerZ - this.nextWaveRune.z);
      if (d < bestDist) {
        const nextIsBoss = this.wave >= MAPS[this.mapId].waves;
        const blocked = this.hasIncompleteObjective();
        best = {
          kind: 'next_wave',
          title: nextIsBoss ? 'Boss Summon Rune' : `Wave ${this.wave + 1} Rune`,
          subtitle: blocked
            ? `Complete ${this.objectiveTitle ?? 'objective'} first`
            : nextIsBoss
            ? `Summon ${MAPS[this.mapId].bossName}`
            : 'Begin the next wave',
          badge: blocked ? 'SEALED' : 'READY',
          accentHex: blocked ? '#94a3b8' : '#facc15',
          actionLabel: blocked ? 'OBJECTIVE PENDING' : '[E] / [G] Start',
        };
      }
    }

    return best;
  }

  public interactNearest(): boolean {
    if (this.screen !== 'playing') return false;

    if (this.portalActive && Math.hypot(this.playerX - PORTAL_PAD_X, this.playerZ - PORTAL_PAD_Z) <= 3.1) {
      if (this.mapId === 2 && !this.hasExitKey) {
        this.setBanner('COLLECT THE GUARDIAN EXIT KEY FIRST!', 1.8);
        return false;
      }
      if (this.mapId === 4 && this.hasIncompleteObjective()) {
        this.setBanner("SHATTER SATAN'S ICE PRISON AT CENTER FIRST!", 1.8);
        return false;
      }
      this.beginPortalWarp();
      return true;
    }

    let nearestObj: WorldObjectiveNode | null = null;
    let bestObjDist = 3.0;
    for (const node of this.objectiveNodes) {
      if (node.completed) continue;
      if (node.kind === 'pyre' && this.wave === 4 && !this.carryingCorpse) continue;
      const d = Math.hypot(this.playerX - node.x, this.playerZ - node.z);
      if (d < bestObjDist) {
        bestObjDist = d;
        nearestObj = node;
      }
    }

    let nearestChest: ActiveChest | null = null;
    let bestChestDist = 2.85;
    for (const c of this.chests) {
      if (c.opened) continue;
      const d = Math.hypot(this.playerX - c.x, this.playerZ - c.z);
      if (d < bestChestDist) {
        bestChestDist = d;
        nearestChest = c;
      }
    }

    let nearestPed: ActivePedestal | null = null;
    let bestPedDist = 2.85;
    for (const p of this.pedestals) {
      if (p.claimed || p.sinking) continue;
      const d = Math.hypot(this.playerX - p.x, this.playerZ - p.z);
      if (d < bestPedDist) {
        bestPedDist = d;
        nearestPed = p;
      }
    }

    let nearestShrine: ActiveShrine | null = null;
    let bestShrineDist = 2.85;
    for (const s of this.shrines) {
      if (s.claimed || s.sinking) continue;
      const d = Math.hypot(this.playerX - s.x, this.playerZ - s.z);
      if (d < bestShrineDist) {
        bestShrineDist = d;
        nearestShrine = s;
      }
    }

    if (nearestObj && bestObjDist <= bestChestDist && bestObjDist <= bestPedDist) {
      const handled = this.interactObjectiveNode(nearestObj);
      if (handled && !this.hasIncompleteObjective() && !this.objectiveShardAwarded && this.waveRewardState !== 'objective') {
        this.objectiveShardAwarded = true;
        this.grantFateShards(1, 'COMBAT RITUAL COMPLETE');
      }
      return handled;
    }
    if (nearestChest && bestChestDist <= bestPedDist && bestChestDist <= bestShrineDist) {
      this.openChest(nearestChest);
      return true;
    }
    if (nearestPed && bestPedDist <= bestShrineDist) {
      this.claimPedestal(nearestPed);
      return true;
    }
    if (nearestShrine) {
      this.claimShrine(nearestShrine);
      return true;
    }

    if (
      this.nextWaveRune &&
      Math.hypot(this.playerX - this.nextWaveRune.x, this.playerZ - this.nextWaveRune.z) < 2.85
    ) {
      this.triggerNextWave();
      return true;
    }

    return false;
  }

  private openChest(chest: ActiveChest): void {
    if (chest.opened) return;
    chest.opened = true;
    chest.lidGroup.rotation.x = -1.25;
    this.chestOpened = true;
    soundEngine.playChest();
    this.spawnParticles(chest.x, 0.8, chest.z, 16, 0xf43f5e, 7);

    const count = rollChestPotions(this.noHitKills);
    for (let i = 0; i < count; i++) {
      const a = (i / Math.max(1, count)) * Math.PI * 1.4 - 0.7;
      this.spawnWorldPickup('potion', chest.x + Math.sin(a) * 0.5, chest.z + Math.cos(a) * 0.5, {
        vx: Math.sin(a) * 3.4,
        vz: Math.cos(a) * 3.4,
        vy: 5.5,
      });
    }

    if (this.pedestalClaimed && this.waveRewardState === 'claiming') {
      this.waveRewardState = 'ready';
    }
    this.setBanner(`ALCHEMIST CHEST OPENED · +${count} POTION${count > 1 ? 'S' : ''}!`, 1.8);
    this.emitHud();
  }

  private claimPedestal(ped: ActivePedestal): void {
    if (ped.claimed || ped.sinking) return;

    const reward = ped.reward;
    if (reward.kind === 'weapon') {
      const wId = reward.weaponId;
      if (!this.collectedWeapons.includes(wId)) this.collectedWeapons.push(wId);
      if (this.ownedWeapons.includes(wId)) {
        this.weaponId = wId;
        this.playerRig.setWeapon(wId);
        ped.claimed = true;
        ped.sinking = true;
      } else if (this.ownedWeapons.length >= MAX_EQUIPPED_WEAPONS) {
        // Swap with currently held weapon & leave dropped weapon on this pedestal!
        const droppedId = this.weaponId;
        const idx = this.ownedWeapons.indexOf(droppedId);
        if (idx >= 0) this.ownedWeapons[idx] = wId;
        else this.ownedWeapons[0] = wId;
        this.weaponId = wId;
        this.playerRig.setWeapon(wId);

        ped.reward = { kind: 'weapon', weaponId: droppedId };
        this.rebuildPedestalDisplay(ped);
        this.setBanner(`SWAPPED ${WEAPONS[droppedId].name.toUpperCase()} FOR ${WEAPONS[wId].name.toUpperCase()}`, 2.0);
      } else {
        this.ownedWeapons.push(wId);
        this.weaponId = wId;
        this.playerRig.setWeapon(wId);
        ped.claimed = true;
        ped.sinking = true;
        this.setBanner(`EQUIPPED ${WEAPONS[wId].name.toUpperCase()}`, 1.8);
      }
    } else if (reward.kind === 'wearable') {
      const nextWearable = reward.wearableId;
      if (!this.ownedWearables.includes(nextWearable)) this.ownedWearables.push(nextWearable);
      if (this.equippedWearables.length < 2) {
        this.setRelicLoadout([...this.equippedWearables, nextWearable]);
        this.setBanner(`RELIC EQUIPPED · ${WEARABLES[nextWearable].name.toUpperCase()}`, 2.0);
      } else {
        this.setBanner(`RELIC STORED · ${WEARABLES[nextWearable].name.toUpperCase()}`, 2.0);
      }
      ped.claimed = true;
      ped.sinking = true;
    } else {
      const upId = reward.upgradeId;
      this.activeUpgrades[upId] = (this.activeUpgrades[upId] ?? 0) + 1;
      this.refreshPlayerDerivedStats();
      ped.claimed = true;
      ped.sinking = true;
      this.setBanner(`TOME LEARNED · ${UPGRADE_TREE[upId].name.toUpperCase()}`, 2.0);
    }

    // Sink all OTHER pedestals!
    for (const other of this.pedestals) {
      if (other.id !== ped.id && !other.sinking) {
        other.sinking = true;
      }
    }

    this.pedestalClaimed = true;
    if (this.chestOpened && this.waveRewardState === 'claiming') {
      this.waveRewardState = 'ready';
    }
    soundEngine.playPedestalClaim();
    this.spawnParticles(ped.x, 1.4, ped.z, 16, 0xfacc15, 6.5);
    this.emitHud();
  }

  private rebuildPedestalDisplay(ped: ActivePedestal): void {
    while (ped.displayGroup.children.length > 0) {
      ped.displayGroup.remove(ped.displayGroup.children[0]);
    }
    if (ped.reward.kind === 'weapon') {
      const w = createWeaponMesh(ped.reward.weaponId);
      w.scale.setScalar(0.85);
      w.position.set(0, 0, -0.32);
      ped.displayGroup.add(w);
    } else if (ped.reward.kind === 'wearable') {
      const spec = WEARABLES[ped.reward.wearableId];
      const mat = new THREE.MeshStandardMaterial({
        color: spec.accentInt,
        emissive: spec.accentInt,
        emissiveIntensity: 0.7,
        flatShading: true,
      });
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.26), mat);
      ped.displayGroup.add(plate);
    }
  }

  private equipWearable(id: WearableId | null): void {
    this.setRelicLoadout(id ? [id, ...this.equippedWearables.filter((entry) => entry !== id)] : []);
  }

  private claimShrine(shrine: ActiveShrine): void {
    if (shrine.claimed || shrine.sinking) return;
    shrine.claimed = true;
    shrine.sinking = true;
    this.shrineClaimed = true;

    this.activeUpgrades[shrine.nodeId] = (this.activeUpgrades[shrine.nodeId] ?? 0) + 1;
    if (shrine.nodeId === 'c_awakening') {
      const stats = this.currentStats();
      this.potions = Math.min(stats.maxPotions, this.potions + 1);
    }
    this.refreshPlayerDerivedStats(true);

    for (const other of this.shrines) {
      if (other.id !== shrine.id) other.sinking = true;
    }

    soundEngine.playUpgrade();
    this.spawnParticles(shrine.x, 1.8, shrine.z, 20, 0x38bdf8, 7.5);
    this.setBanner(
      `EVOLUTION CLAIMED: ${UPGRADE_TREE[shrine.nodeId].name.toUpperCase()} · ENTER NORTH PORTAL`,
      2.6
    );
    this.emitHud();
  }

  public triggerNextWave(): boolean {
    if (
      this.screen !== 'playing' ||
      this.waveRewardState === 'none' ||
      this.waveRewardState === 'objective' ||
      this.portalActive
    ) {
      return false;
    }
    if (this.hasIncompleteObjective()) {
      this.setBanner(
        `COMPLETE ${this.objectiveTitle?.toUpperCase() ?? 'THE MAP OBJECTIVE'} FIRST!`,
        1.8
      );
      return false;
    }
    const nextIsBoss = this.wave >= MAPS[this.mapId].waves;
    this.clearRewardProps();
    this.clearObjectiveNodes();
    this.objectiveTitle = null;
    this.waveRewardState = 'none';
    this.pedestalClaimed = false;
    this.chestOpened = false;

    if (nextIsBoss) {
      this.startBossEncounter();
    } else {
      this.wave += 1;
      this.bellLastDoorUsedThisWave = false;
      this.wavePlan = buildWavePlan(this.mapId, this.wave);
      this.waveSpawned = 0;
      this.waveKills = 0;
      this.objectiveShardAwarded = false;
      this.spawnObjectiveNodesForWaveClear(this.wave);
      this.spawnTimer = 0.4;
      this.setBanner(`MAP ${this.mapId} · WAVE ${this.wave}/${MAPS[this.mapId].waves}`, 2.1);
      soundEngine.playWaveStart();
    }
    this.emitHud();
    return true;
  }

  private beginPortalWarp(): void {
    if (!this.portalActive || this.portalWarpTimer > 0) return;
    this.portalWarpTimer = 0.36;
    this.warpFlashOverlay.style.opacity = '0.92';
    soundEngine.playPortalWarp();
    this.spawnParticles(this.playerX, 1.2, this.playerZ, 24, MAPS[this.mapId].accentHex, 8);
  }

  private updateRewardsAndPortal(dt: number): void {
    const t = this.clock.elapsedTime;

    if (this.portalWarpTimer > 0) {
      this.portalWarpTimer -= dt;
      if (this.portalWarpTimer <= 0) {
        this.warpFlashOverlay.style.opacity = '0';
        this.advanceToNextMap();
        return;
      }
    }

    // Animate & auto-trigger Pedestals
    for (let i = this.pedestals.length - 1; i >= 0; i--) {
      const p = this.pedestals[i];
      if (!p.sinking && p.riseProgress < 1) {
        p.riseProgress = Math.min(1, p.riseProgress + dt * 2.8);
        p.root.position.y = -1.5 * (1 - p.riseProgress);
      }
      if (p.sinking) {
        p.sinkProgress = Math.min(1, p.sinkProgress + dt * 3.0);
        p.root.position.y = -1.6 * p.sinkProgress;
        if (p.sinkProgress >= 1) {
          this.scene.remove(p.root);
          this.pedestals.splice(i, 1);
          continue;
        }
      } else {
        p.displayGroup.rotation.y += dt * 1.4;
        p.displayGroup.position.y = 1.58 + Math.sin(t * 2.6 + p.id) * 0.1;
      }
    }

    // Animate Chests
    for (const c of this.chests) {
      if (c.riseProgress < 1) {
        c.riseProgress = Math.min(1, c.riseProgress + dt * 3.0);
        c.root.position.y = -1.2 * (1 - c.riseProgress);
      }
      if (!c.opened && Math.hypot(this.playerX - c.x, this.playerZ - c.z) <= 1.5) {
        this.openChest(c);
      }
    }

    // Animate Shrines
    for (let i = this.shrines.length - 1; i >= 0; i--) {
      const s = this.shrines[i];
      if (!s.sinking && s.riseProgress < 1) {
        s.riseProgress = Math.min(1, s.riseProgress + dt * 2.8);
        s.root.position.y = -1.6 * (1 - s.riseProgress);
      }
      if (s.sinking) {
        s.sinkProgress = Math.min(1, s.sinkProgress + dt * 3.0);
        s.root.position.y = -1.8 * s.sinkProgress;
        if (s.sinkProgress >= 1) {
          this.scene.remove(s.root);
          this.shrines.splice(i, 1);
          continue;
        }
      } else {
        s.crystal.rotation.y += dt * 1.8;
        s.crystal.position.y = 2.45 + Math.sin(t * 3 + s.id) * 0.12;
      }
    }

    // Animate Objective Nodes & Guardian Spirit Lantern
    this.updateObjectiveNodes(dt);

    // Animate Next Wave Rune & auto-start when stepping onto it after claiming pedestal + chest + objective
    if (this.nextWaveRune) {
      this.nextWaveRune.mesh.rotation.y += dt * 1.2;
      const dist = Math.hypot(this.playerX - this.nextWaveRune.x, this.playerZ - this.nextWaveRune.z);
      if (dist <= 1.35 && this.pedestalClaimed && this.chestOpened && !this.hasIncompleteObjective()) {
        this.triggerNextWave();
        return;
      }
    }

    // Walk into energized North Portal to warp to next map!
    if (this.portalActive && Math.hypot(this.playerX - PORTAL_PAD_X, this.playerZ - PORTAL_PAD_Z) <= 2.25) {
      if (this.mapId === 2 && !this.hasExitKey) {
        return;
      }
      if (this.mapId === 4 && this.hasIncompleteObjective()) {
        return;
      }
      this.beginPortalWarp();
    }
  }

  private updateObjectiveNodes(dt: number): void {
    const t = this.clock.elapsedTime;
    for (const node of this.objectiveNodes) {
      if (node.completed) continue;
      node.mesh.rotation.y += dt * 1.35;
      if (node.kind === 'corpse') {
        node.mesh.rotation.z = Math.sin(t * 5.2 + node.id) * 0.022;
        node.mesh.rotation.x = Math.cos(t * 3.8 + node.id) * 0.012;
        node.mesh.position.y = Math.max(0, Math.sin(t * 8.0 + node.id) - 0.94) * 0.06;
      } else if (node.kind === 'ritual_step' || node.kind === 'limbo_puzzle') {
        node.mesh.position.y = Math.sin(t * 2.8 + node.id) * 0.08;
      }
    }

    if (this.guardianLantern.active) {
      this.guardianLantern.life -= dt;
      if (this.guardianLantern.mesh) {
        this.guardianLantern.mesh.rotation.y += dt * 2.6;
        this.guardianLantern.mesh.position.y = Math.sin(t * 4) * 0.12;
      }
      for (const e of this.enemies) {
        if (e.state === 'ko') continue;
        if (
          e.kind === 'cult_spirit' ||
          e.kind === 'angered_spirit' ||
          e.kind === 'vengeful_spirit' ||
          e.kind === 'evil_spirit' ||
          e.kind === 'bitter_spirit'
        ) {
          if (Math.hypot(e.x - this.guardianLantern.x, e.z - this.guardianLantern.z) <= 5.5) {
            e.hp = Math.min(e.maxHp, e.hp + dt * 12);
          }
        }
      }
      if (this.guardianLantern.life <= 0) {
        if (this.guardianLantern.mesh) {
          this.scene.remove(this.guardianLantern.mesh);
          this.guardianLantern.mesh = null;
        }
        this.guardianLantern.active = false;
        const g = this.enemies.find((e) => e.kind === 'boss_guardian' && e.state !== 'ko');
        if (g?.rig.specialPart) g.rig.specialPart.visible = true;
      }
    }
  }

  public advanceToNextMap(): void {
    const nextId = Math.min(5, this.mapId + 1) as MapId;
    this.clearDynamicEntities();
    this.loadMap(nextId);

    this.screen = 'playing';
    this.waveRewardState = 'none';
    this.portalActive = false;
    this.bellLastDoorUsedThisWave = false;
    this.shrineClaimed = false;
    this.playerX = 0;
    this.playerZ = 0;
    this.playerVx = 0;
    this.playerVz = 0;
    this.playerInvulnTimer = 0.8;
    this.refreshPlayerDerivedStats(true);

    const mapSpec = MAPS[nextId];
    if (mapSpec.isBossOnly) {
      this.wave = 1;
      this.wavePlan = buildWavePlan(nextId, 1);
      this.waveSpawned = 0;
      this.waveKills = 0;
      this.startBossEncounter();
    } else {
      this.wave = 1;
      this.wavePlan = buildWavePlan(nextId, 1);
      this.waveSpawned = 0;
      this.waveKills = 0;
      this.isBossWave = false;
      this.spawnTimer = 0.45;
      this.objectiveShardAwarded = false;
      this.spawnObjectiveNodesForWaveClear(1);
      this.setBanner(`MAP ${nextId}: ${mapSpec.name.toUpperCase()}`, 2.4);
      soundEngine.playWaveStart();
    }

    this.syncBodyState();
    this.emitHud();
  }

  private refreshPlayerDerivedStats(topOffShield = false): void {
    const stats = this.currentStats();
    const oldMax = this.playerMaxHp;
    this.playerMaxHp = stats.maxHp;
    if (stats.maxHp > oldMax) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + (stats.maxHp - oldMax));
    } else if (this.playerHp > this.playerMaxHp) {
      this.playerHp = this.playerMaxHp;
    }
    if (topOffShield || this.shieldHp > stats.maxShieldHp) {
      this.shieldHp = stats.maxShieldHp;
    }
    this.dashCharges = Math.min(stats.maxDashCharges, Math.max(this.dashCharges, 1));
    this.playerRig.setOrbitalCount(stats.orbitalCount);
  }

  public toggleMute(): void {
    soundEngine.toggleMute();
    this.emitHud();
  }

  public pause(): void {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.keys.clear();
    this.touchMoveX = this.touchMoveZ = 0;
    this.hideAllCombatDom();
    this.syncBodyState();
    this.emitHud();
  }

  public resume(): void {
    if (this.screen !== 'paused') return;
    this.screen = 'playing';
    this.keys.clear();
    this.syncBodyState();
    this.emitHud();
  }

  public returnToTitle(): void {
    this.clearDynamicEntities();
    this.loadMap(1);
    this.screen = 'title';
    this.waveRewardState = 'none';
    this.portalActive = false;
    this.objectiveTitle = null;
    this.warpFlashOverlay.style.opacity = '0';
    this.playerX = 0;
    this.playerZ = 0;
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.rotation.y = 0;
    this.playerRig.setWeapon('sword');
    this.playerRig.setWearable(null);
    this.playerRig.setBansheeShieldActive(false);
    this.playerRig.setOrbitalCount(0);
    this.playerRig.boostAura.visible = false;
    this.playerRig.parryRing.visible = false;
    this.spawnTitleShowcaseActors();
    this.syncBodyState();
    this.emitHud();
  }

  public startNewRun(startMapId: MapId = 1): void {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.keys.clear();
    this.clearDynamicEntities();

    // Full Run Reset! Only customization & bestScore persist
    this.ownedWeapons = ['sword'];
    this.collectedWeapons = ['sword'];
    this.ownedWearables = [];
    this.equippedWearables = [];
    this.wearableId = null;
    this.fateShards = 0;
    this.freeRelicRerolls = 0;
    this.lastFreeRelicWave = -1;
    this.rejectedRelicsThisScreen = [];
    this.relicAbilityCooldown = 0;
    this.bellLastDoorCooldown = 0;
    this.bellLastDoorUsedThisWave = false;
    this.witchglassDamageTimer = 0;
    this.convergenceAttackType = null;
    this.convergenceTimer = 0;
    this.lastTargetEnemyId = null;
    this.objectiveShardAwarded = false;
    this.bossParryShardGranted = false;
    this.dashStartX = this.playerX;
    this.dashStartZ = this.playerZ;
    this.removeRelicAllies();
    this.afterimageEchoes.length = 0;
    this.activeUpgrades = {};
    this.violencePoints = 0;
    this.weaponParts = 0;
    this.soulShards = 0;
    this.saunfrdvUnlocked = startMapId >= 4;
    this.rushStacks = 0;
    this.rushTimer = 0;
    this.bansheeReady = false;
    this.bansheeCooldown = 0;
    this.jakshoStacks = 0;
    this.jakshoTimer = 0;
    this.jakshoDrained = false;
    this.jakshoResetTimer = 0;
    this.fonStacks = 0;
    this.fonTimer = 0;
    this.spellbladeReady = false;
    this.sunfireTimer = 0;
    this.sunfireTicks = 0;
    this.waveRewardState = 'none';
    this.waveClearDelayTimer = 0;
    this.pedestalClaimed = false;
    this.chestOpened = false;
    this.shrineClaimed = false;
    this.portalActive = false;
    this.portalWarpTimer = 0;
    this.warpFlashOverlay.style.opacity = '0';

    this.loadMap(startMapId);

    const stats = this.currentStats();
    this.screen = 'playing';
    this.playerX = 0;
    this.playerZ = startMapId === 2 ? 12.5 : startMapId === 4 ? 7.5 : 0;
    this.playerVx = 0;
    this.playerVz = 0;
    this.playerFacing = 0;
    this.playerMaxHp = stats.maxHp;
    this.playerHp = stats.maxHp;
    this.shieldHp = 0;
    this.hotRemaining = 0;
    this.potions = 1;
    this.playerInvulnTimer = 0.6;
    this.playerHitFlashTimer = 0;
    this.playerWalkCycle = 0;
    this.playerSquashY = 1;
    this.playerRig.setHitFlash(false);
    this.playerRig.setOrbitalCount(0);
    this.playerRig.setWearable(null);
    this.playerRig.setBansheeShieldActive(false);
    this.playerRig.parryRing.visible = false;

    this.weaponId = this.saunfrdvUnlocked ? 'saunfrdv' : 'sword';
    this.playerRig.setWeapon(this.weaponId);
    this.primaryCooldown = 0;
    this.secondaryCooldown = 0;
    this.attackPhase = 'idle';
    this.attackPhaseTimer = 0;
    this.attackCount = 0;
    this.gauntletComboStep = 0;
    this.blockTimer = 0;
    this.parryWindowTimer = 0;
    this.parryCooldown = 0;
    this.dashTimer = 0;
    this.dashCharges = stats.maxDashCharges;
    this.dashRechargeTimer = 0;
    this.boostSpeedTimer = 0;
    this.boostRageTimer = 0;
    this.boostShieldTimer = 0;
    this.bufferedPrimary = 0;
    this.bufferedSecondary = 0;
    this.bufferedDash = 0;

    const mapSpec = MAPS[startMapId];
    this.wave = 1;
    this.wavePlan = buildWavePlan(startMapId, 1);
    this.waveSpawned = 0;
    this.waveKills = 0;
    this.score = 0;
    this.kills = 0;
    this.noHitKills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.elapsedSeconds = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;

    if (mapSpec.isBossOnly) {
      this.isBossWave = true;
      this.startBossEncounter();
    } else {
      this.isBossWave = false;
      this.spawnTimer = 0.25;
      this.spawnObjectiveNodesForWaveClear(1);
      this.setBanner(`MAP ${startMapId}: ${mapSpec.name.toUpperCase()} · WAVE 1/${mapSpec.waves}`, 2.4);
      soundEngine.playWaveStart();
    }

    this.camPos.set(this.playerX, 15.5, this.playerZ + 13.8);
    this.camLook.set(this.playerX, 0.7, this.playerZ);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.syncBodyState();
    this.emitHud();
  }

  private syncBodyState(): void {
    document.body.dataset.state = this.screen;
  }

  private setBanner(text: string, duration = 2.0): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private spawnTitleShowcaseActors(): void {
    const previewKinds: EnemyKind[] = ['zombie_sword', 'cultist', 'wisp_lantern', 'hell_knight'];
    for (let i = 0; i < previewKinds.length; i++) {
      const a = i * (Math.PI / 2) + 0.55;
      const dist = 10.5 + (i % 2) * 3.0;
      this.spawnEnemyAt(previewKinds[i], Math.sin(a) * dist, Math.cos(a) * dist);
    }
  }

  private clearDynamicEntities(): void {
    this.afterimageEchoes.length = 0;
    for (const e of this.enemies) {
      e.rig.dispose?.();
      this.scene.remove(e.rig.root);
      if (e.webLine) this.scene.remove(e.webLine);
      if (e.telegraphRing) this.removeAndDisposeObject(e.telegraphRing);
    }
    this.enemies.length = 0;
    this.activeAttackTokens = 0;

    for (const d of this.pickups) this.scene.remove(d.group);
    this.pickups.length = 0;

    for (const h of this.hazards) this.removeAndDisposeObject(h.mesh);
    this.hazards.length = 0;

    for (const t of this.traps) this.removeAndDisposeObject(t.mesh);
    this.traps.length = 0;

    for (const v of this.slashVfxs) {
      this.scene.remove(v.mesh);
      v.mesh.geometry.dispose();
      (v.mesh.material as THREE.Material).dispose();
    }
    this.slashVfxs.length = 0;

    for (const decal of this.bloodDecals) {
      this.scene.remove(decal);
      decal.geometry.dispose();
      (decal.material as THREE.Material).dispose();
    }
    this.bloodDecals.length = 0;
    this.bloodDecalSerial = 0;
    for (const decal of this.rainBloodDecals) {
      this.scene.remove(decal);
      decal.geometry.dispose();
      (decal.material as THREE.Material).dispose();
    }
    this.rainBloodDecals.length = 0;
    this.rainBloodSerial = 0;
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
      _mat4.makeTranslation(0, -50, 0);
      this.particleInstanced.setMatrixAt(i, _mat4);
      this.particleTrails.setMatrixAt(i, _mat4);
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    this.particleTrails.instanceMatrix.needsUpdate = true;
    for (const effect of this.impactLights) {
      effect.life = 0;
      effect.light.intensity = 0;
    }

    this.clearRewardProps();
    this.clearObjectiveNodes();
    if (this.guardianLantern.mesh) {
      this.scene.remove(this.guardianLantern.mesh);
      this.guardianLantern.mesh = null;
    }
    this.guardianLantern.active = false;
    this.guardianLantern.life = 0;
    this.hideAllCombatDom();

    for (const p of this.projectiles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  private startLoop(): void {
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = clampDt(rawDt);

      this.update(dt);
      if (this.godRays) this.godRays.render(this.camera, this.arena.brazierLights);
      else this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) this.afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateGamepad(): void {
    const pad = !document.hidden && navigator.getGamepads
      ? Array.from(navigator.getGamepads()).find((gamepad) => gamepad?.connected && gamepad.mapping === 'standard')
      : null;
    this.gamepadMoveX = this.gamepadMoveZ = this.gamepadAimX = this.gamepadAimZ = 0;
    if (!pad) {
      this.gamepadButtons = [];
      this.gamepadMenuDirection = 0;
      return;
    }

    const buttons = pad.buttons.map((button) => button.pressed);
    const pressed = (index: number) => Boolean(buttons[index] && !this.gamepadButtons[index]);
    const move = gamepadStick(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const aim = gamepadStick(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
    const modal = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
    const inMenu = this.screen !== 'playing' || Boolean(modal);

    if (inMenu) {
      const direction = buttons[12] || buttons[14] || move.y < -0.5 || move.x < -0.5 ? -1
        : buttons[13] || buttons[15] || move.y > 0.5 || move.x > 0.5 ? 1 : 0;
      const menu = modal ?? document.querySelector<HTMLElement>('[data-gamepad-title]');
      const options = menu ? Array.from(menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')) : [];
      if (direction && direction !== this.gamepadMenuDirection && options.length) {
        const current = options.indexOf(document.activeElement as HTMLButtonElement);
        const next = current < 0 ? (direction > 0 ? 0 : options.length - 1)
          : (current + direction + options.length) % options.length;
        options[next].focus();
      }
      this.gamepadMenuDirection = direction;
      if (pressed(0) && options.length) {
        const active = options.find((option) => option === document.activeElement);
        (active ?? options[0]).click();
      } else if (pressed(1) || pressed(9)) {
        if (modal?.dataset.testid === 'customization-modal') options[0]?.click();
        else if (this.screen === 'paused') this.resume();
      }
    } else {
      this.gamepadMenuDirection = 0;
      this.gamepadMoveX = move.x;
      this.gamepadMoveZ = move.y;
      this.gamepadAimX = aim.x;
      this.gamepadAimZ = aim.y;
      if (Math.hypot(move.x, move.y, aim.x, aim.y) > 0.1) this.hasMouseMoved = false;
      if (pressed(9)) this.pause();
      else {
        if (pressed(0)) this.interactNearest();
        if (pressed(1) || pressed(6)) this.triggerDash();
        if (pressed(2) || pressed(5)) this.triggerPrimary();
        if (pressed(3) || pressed(7)) this.triggerSecondary();
        if (pressed(4)) this.triggerParry();
        if (pressed(12)) this.triggerNextWave();
        if (pressed(13)) this.usePotion();
        if (pressed(14)) this.cycleWeapon(-1);
        if (pressed(15)) this.cycleWeapon(1);
        if (pressed(11)) this.useRelicAbility();
      }
    }
    this.gamepadButtons = buttons;
  }

  private update(dt: number): void {
    this.updateGamepad();
    const t = this.clock.elapsedTime;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = this.atmosphere.setWave(this.wave, MAPS[this.mapId].fogDensity);
    }
    const rainIntensity = this.screen === 'playing' && this.mapId === 1 && this.wave >= 3
      ? this.wave === 3 ? 0.5 : 1
      : 0;
    soundEngine.setRain(rainIntensity);
    this.atmosphere.update(
      t, (this.camPos.x + this.camLook.x) * 0.5, (this.camPos.z + this.camLook.z) * 0.5,
      this.screen === 'playing' ? this.onBloodRainDrop : undefined,
    );
    for (const effect of this.impactLights) {
      effect.life = Math.max(0, effect.life - dt);
      effect.light.intensity = effect.life * 35;
    }
    for (let i = 0; i < this.arena.brazierLights.length; i++) {
      const flicker = 5.4 + Math.sin(t * 7.5 + i * 2.1) * 1.1 + Math.sin(t * 17.3 + i) * 0.45;
      this.arena.brazierLights[i].intensity = flicker;
      const flame = this.arena.brazierFlames[i];
      flame.rotation.y += dt * 3.5;
      flame.scale.setScalar(0.9 + Math.sin(t * 11 + i) * 0.14);
    }
    if (this.arena.portalCore) {
      this.arena.portalCore.rotation.z += dt * (this.portalActive ? 2.4 : 0.8);
      const mat = this.arena.portalCore.material as THREE.MeshBasicMaterial;
      mat.opacity = this.portalActive
        ? 0.78 + Math.sin(t * 6) * 0.16
        : 0.18 + Math.sin(t * 3) * 0.06;
    }
    if (this.arena.portalRing && this.portalActive) {
      this.arena.portalRing.scale.setScalar(1 + Math.sin(t * 5) * 0.06);
    }
    if (this.arena.lavaPlane) {
      const mat = this.arena.lavaPlane.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = (this.mapId === 4 ? 0.68 : 0.96) + Math.sin(t * 2.8) * 0.18;
    }
    for (let i = 0; i < this.arena.swayChains.length; i++) {
      const chain = this.arena.swayChains[i];
      chain.rotation.z = Math.sin(t * 1.45 + i * 1.1) * 0.085;
      chain.rotation.x = Math.cos(t * 1.15 + i * 0.8) * 0.045;
    }
    for (let i = 0; i < this.arena.swayPlants.length; i++) {
      const plant = this.arena.swayPlants[i];
      plant.rotation.z = Math.sin(t * 1.25 + i * 1.7) * 0.045;
      plant.rotation.x = Math.cos(t * 0.9 + i * 1.3) * 0.025;
    }
    for (let i = 0; i < this.arena.dynamicFlames.length; i++) {
      const flame = this.arena.dynamicFlames[i];
      flame.rotation.y += dt * 4.2;
      const sy = 0.78 + Math.sin(t * 12 + i * 1.7) * 0.28;
      const sx = 0.88 + Math.cos(t * 9 + i) * 0.14;
      flame.scale.set(sx, sy, sx);
    }
    for (let i = 0; i < (this.arena.ritualCandles?.length ?? 0); i++) {
      const candleFlame = this.arena.ritualCandles?.[i]?.children[1];
      if (!(candleFlame instanceof THREE.Mesh)) continue;
      const flicker = 0.82 + Math.sin(t * 13 + i * 1.9) * 0.16 + Math.sin(t * 23 + i) * 0.07;
      candleFlame.scale.set(0.86 + flicker * 0.12, flicker, 0.86 + flicker * 0.12);
      candleFlame.rotation.y += dt * (2.8 + i * 0.12);
    }
    for (let i = 0; i < this.arena.darkEyes.length; i++) {
      this.arena.darkEyes[i].visible = Math.sin(t * 0.95 + Math.floor(i / 2) * 2.1) > -0.9;
    }
    if (this.screen === 'playing') {
      this.ambientParticleTimer -= dt;
      if (this.ambientParticleTimer <= 0) {
        this.ambientParticleTimer = 0.55 + Math.random() * 0.75;
        const angle = Math.random() * Math.PI * 2;
        const radius = 9 + Math.random() * 15;
        const ambientColor = this.mapId === 1 ? 0xa34b52 : this.mapId === 2 ? 0x6ba4c7 : this.mapId === 3 ? 0xdd634c : this.mapId === 4 ? 0x85b78c : 0x9473bc;
        this.spawnParticles(Math.sin(angle) * radius, 0.25 + Math.random() * 1.2, Math.cos(angle) * radius, 1, ambientColor, 0.8);
      }
    }

    if (this.screen === 'title') {
      this.titleOrbitAngle += dt * 0.22;
      const r = 16.5;
      this.camPos.set(
        Math.sin(this.titleOrbitAngle) * r,
        8.2 + Math.sin(this.titleOrbitAngle * 0.5) * 1.4,
        Math.cos(this.titleOrbitAngle) * r
      );
      this.camLook.set(0, 1.3, 0);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      this.playerRig.bodyGroup.position.y = Math.sin(t * 2.4) * 0.06;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        e.rig.updateAnimation?.(dt, false);
        e.rig.bodyGroup.position.y = Math.sin(t * 2.8 + i) * 0.05;
        e.rig.root.rotation.y = Math.atan2(-e.x, -e.z);
        if (e.rig.coreWeakPoint) e.rig.coreWeakPoint.rotation.y += dt * 2.4;
      }
      return;
    }

    if (this.screen === 'paused' || this.screen === 'victory') {
      return;
    }

    this.updateParticles(dt);
    this.updateSlashVfxs(dt);
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.8);

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      this.updateCombatOverlay(dt);
      return;
    }

    if (this.screen === 'gameover') {
      this.updateCamera(dt);
      this.updateCombatOverlay(dt);
      return;
    }

    this.elapsedSeconds += dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    this.updatePlayer(dt);
    this.relicAbilityCooldown = Math.max(0, this.relicAbilityCooldown - dt);
    this.bellLastDoorCooldown = Math.max(0, this.bellLastDoorCooldown - dt);
    this.witchglassDamageTimer = Math.max(0, this.witchglassDamageTimer - dt);
    this.convergenceTimer = Math.max(0, this.convergenceTimer - dt);
    this.updateWearablePassives(dt);
    this.updateOrbitals(dt);
    this.updateWaveSpawner(dt);
    this.updateRewardsAndPortal(dt);
    this.updateEnemies(dt);
    this.updateRelicAllies(dt);
    this.updateAfterimageEchoes(dt);
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updateTraps(dt);
    this.updatePickups(dt);
    this.updateCamera(dt);
    this.updateCombatOverlay(dt);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateWearablePassives(dt: number): void {
    const t = this.clock.elapsedTime;
    if (this.playerRig.wearableAura.visible) {
      this.playerRig.wearableAura.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
    }

    // Banshee's Veil Spell Shield recharge
    if (this.hasRelic('banshees_veil') && !this.bansheeReady) {
      this.bansheeCooldown -= dt;
      if (this.bansheeCooldown <= 0) {
        this.bansheeReady = true;
        this.bansheeCooldown = 0;
        this.playerRig.setBansheeShieldActive(true);
        this.spawnParticles(this.playerX, 1.1, this.playerZ, 10, 0xc084fc, 5);
      }
    }
    if (this.playerRig.bansheeBubble.visible) {
      this.playerRig.bansheeBubble.rotation.y += dt * 1.4;
    }

    // Force of Nature stack decay
    if (this.fonTimer > 0) {
      this.fonTimer -= dt;
      if (this.fonTimer <= 0) this.fonStacks = 0;
    }

    // Sunfire Aegis Immolate burn aura
    const stats = this.currentStats();
    const aliveEnemies = this.enemies.some((e) => e.state !== 'ko' && e.state !== 'phase');
    if (this.hasRelic('sunfire_aegis') && aliveEnemies) {
      this.sunfireTimer -= dt;
      if (this.sunfireTimer <= 0) {
        this.sunfireTimer = 0.6;
        let hitAny = false;
        const dmg = 10 + Math.min(5, this.sunfireTicks) * 4;
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.state === 'phase') continue;
          const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
          if (d <= 3.6 + ENEMY_ARCHETYPES[e.kind].radius) {
            hitAny = true;
            this.damageEnemy(e, dmg, 1.0, this.playerX, this.playerZ, false, false, 'magic');
          }
        }
        if (hitAny) {
          this.sunfireTicks = Math.min(5, this.sunfireTicks + 1);
          this.spawnParticles(this.playerX, 0.5, this.playerZ, 6, 0xf97316, 4.5);
        } else {
          this.sunfireTicks = Math.max(0, this.sunfireTicks - 1);
        }
      }
    }

    // Jak'Sho, The Protean stacking Armor/MR + Voidborn Drain
    if (this.hasRelic('jaksho')) {
      if (this.waveRewardState === 'none' && !this.portalActive && aliveEnemies) {
        this.jakshoTimer += dt;
        if (this.jakshoTimer >= 1.0) {
          this.jakshoTimer = 0;
          if (this.jakshoStacks < 8) {
            this.jakshoStacks += 1;
          }
        }
        if (this.jakshoStacks >= 8 && !this.jakshoDrained) {
          this.jakshoDrained = true;
          this.jakshoResetTimer = 7.5;
          const healAmt = Math.round(12 * stats.healAmp);
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + healAmt);
          this.triggerAoeExplosion(this.playerX, this.playerZ, 4.6, 24, 0xa855f7, false, 'magic');
          this.spawnDamagePopup(this.playerX, 2.2, this.playerZ, `+${healAmt}`, {
            color: '#4ade80',
            fontSize: 15,
          });
          soundEngine.playHeal();
        }
        if (this.jakshoDrained) {
          this.jakshoResetTimer -= dt;
          if (this.jakshoResetTimer <= 0) this.jakshoDrained = false;
        }
      } else {
        this.jakshoStacks = 0;
        this.jakshoTimer = 0;
        this.jakshoDrained = false;
      }
    }
  }

  private updateOrbitals(dt: number): void {
    const stats = this.currentStats();
    if (stats.orbitalCount <= 0) return;

    this.playerRig.orbitalGroup.rotation.y += dt * 3.8;
    const radius = 2.4;
    for (let i = 0; i < stats.orbitalCount; i++) {
      const angle = (i / stats.orbitalCount) * Math.PI * 2;
      const m = this.playerRig.orbitals[i];
      if (!m) continue;
      m.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
      m.rotation.y = angle;
    }

    this.orbitalTimer -= dt;
    if (this.orbitalTimer <= 0) {
      this.orbitalTimer = 0.68;
      for (const e of this.enemies) {
        if (e.state === 'ko' || e.state === 'phase') continue;
        const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
        if (d <= radius + ENEMY_ARCHETYPES[e.kind].radius + 0.4) {
          this.damageEnemy(
            e,
            14 + (this.activeUpgrades.w_orbit ?? 0) * 6,
            2.5,
            this.playerX,
            this.playerZ,
            false,
            true,
            'magic'
          );
        }
      }
    }
  }

  private updatePlayer(dt: number): void {
    const stats = this.currentStats();

    this.boostSpeedTimer = Math.max(0, this.boostSpeedTimer - dt);
    this.boostRageTimer = Math.max(0, this.boostRageTimer - dt);
    this.boostShieldTimer = Math.max(0, this.boostShieldTimer - dt);

    if (this.rushTimer > 0) {
      this.rushTimer -= dt;
      if (this.rushTimer <= 0) this.rushStacks = 0;
    }

    const regen = computePlayerMods(this.activeUpgrades, this.equippedWearables).regen;
    if (regen > 0 && this.playerHp > 0) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + regen * dt);
    }

    // Heal-Over-Time Potion Tick
    if (this.hotRemaining > 0) {
      const healStep = Math.min(this.hotRemaining, this.hotRate * dt);
      this.hotRemaining -= healStep;
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + healStep);
      if (this.hotRemaining < 0.05) this.hotRemaining = 0;
    }

    // Aegis Shield Recharge
    if (stats.maxShieldHp > 0) {
      if (this.shieldRegenDelay > 0) {
        this.shieldRegenDelay -= dt;
      } else if (this.shieldHp < stats.maxShieldHp) {
        this.shieldHp = Math.min(stats.maxShieldHp, this.shieldHp + 8 * stats.healAmp * dt);
      }
    }

    // Dash Charge Regeneration
    if (this.dashCharges < stats.maxDashCharges) {
      this.dashRechargeTimer -= dt;
      if (this.dashRechargeTimer <= 0) {
        this.dashCharges += 1;
        this.dashRechargeTimer = this.dashCharges < stats.maxDashCharges ? stats.dashCooldown : 0;
      }
    }

    const speedBoostMult = this.boostSpeedTimer > 0 ? 1.4 : 1.0;
    const rateMult =
      stats.attackRateMult *
      (this.boostSpeedTimer > 0 ? 1.3 : 1.0) *
      (this.boostRageTimer > 0 ? 1.35 : 1.0);

    this.primaryCooldown = Math.max(0, this.primaryCooldown - dt * rateMult);
    this.secondaryCooldown = Math.max(0, this.secondaryCooldown - dt * rateMult);
    this.playerInvulnTimer = Math.max(0, this.playerInvulnTimer - dt);
    this.blockTimer = Math.max(0, this.blockTimer - dt);
    this.parryWindowTimer = Math.max(0, this.parryWindowTimer - dt);
    this.parryCooldown = Math.max(0, this.parryCooldown - dt);
    this.playerRig.parryRing.visible = this.parryWindowTimer > 0;
    if (this.parryWindowTimer > 0) {
      this.playerRig.parryRing.rotation.z += dt * 6.5;
    }

    if (this.mapId === 4) {
      this.conduitCooldowns[0] = Math.max(0, this.conduitCooldowns[0] - dt);
      this.conduitCooldowns[1] = Math.max(0, this.conduitCooldowns[1] - dt);
      if (this.curseActive) {
        for (let idx = 0; idx < TREACHERY_PILLAR_POSITIONS.length; idx++) {
          if (this.icePillarDestroyed[idx]) continue;
          const p = TREACHERY_PILLAR_POSITIONS[idx];
          if (Math.hypot(this.playerX - p.x, this.playerZ - p.z) <= 1.65) {
            this.curseActive = false;
            this.icePillarDestroyed[idx] = true;
            if (this.arena.icePillars?.[idx]) this.arena.icePillars[idx].visible = false;
            soundEngine.playIceShatter();
            this.spawnParticles(p.x, 1.4, p.z, 22, 0x67e8f9, 8.5);
            this.setBanner("ICE PILLAR SHATTERED · BETRAYER'S MARK CLEANSED!", 2.0);
            break;
          }
        }
        if (this.curseActive) {
          this.curseTickTimer -= dt;
          if (this.curseTickTimer <= 0) {
            this.curseTickTimer = 1.2;
            this.hurtPlayer(8, this.playerX, this.playerZ, 'true', undefined, true);
          }
        }
      }
    }

    if (this.mapId === 5 && this.satanPart === 5) {
      this.abyssRingRadius = Math.max(10.5, this.abyssRingRadius - dt * 0.45);
      if (this.arena.abyssRing) {
        this.arena.abyssRing.visible = true;
        this.arena.abyssRing.scale.setScalar(this.abyssRingRadius / 14.0);
      }
      this.violencePoints = Math.min(100, this.violencePoints + dt * 5);
      if (Math.hypot(this.playerX, this.playerZ) > this.abyssRingRadius) {
        this.curseTickTimer -= dt;
        if (this.curseTickTimer <= 0) {
          this.curseTickTimer = 0.65;
          this.hurtPlayer(10, 0, 0, 'magic', undefined, true);
        }
      }
    }

    this.bufferedPrimary = Math.max(0, this.bufferedPrimary - dt);
    this.bufferedSecondary = Math.max(0, this.bufferedSecondary - dt);
    this.bufferedDash = Math.max(0, this.bufferedDash - dt);

    if (this.playerHitFlashTimer > 0) {
      this.playerHitFlashTimer -= dt;
      if (this.playerHitFlashTimer <= 0) this.playerRig.setHitFlash(false);
    }

    const hasBoost =
      this.boostSpeedTimer > 0 ||
      this.boostRageTimer > 0 ||
      this.boostShieldTimer > 0 ||
      this.hotRemaining > 0;
    this.playerRig.boostAura.visible = hasBoost;
    if (hasBoost) {
      const auraColor =
        this.boostShieldTimer > 0
          ? 0xa855f7
          : this.boostRageTimer > 0
          ? 0xf97316
          : this.boostSpeedTimer > 0
          ? 0x38bdf8
          : 0x4ade80;
      (this.playerRig.boostAura.material as THREE.MeshBasicMaterial).color.setHex(auraColor);
      this.playerRig.boostAura.scale.setScalar(1 + Math.sin(this.clock.elapsedTime * 8) * 0.08);
    }

    let moveX = this.touchMoveX + this.gamepadMoveX;
    let moveZ = this.touchMoveZ + this.gamepadMoveZ;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    if (this.bufferedDash > 0 && this.dashCharges > 0 && this.dashTimer <= 0) {
      this.bufferedDash = 0;
      this.dashCharges -= 1;
      if (this.dashRechargeTimer <= 0) this.dashRechargeTimer = stats.dashCooldown;

      const dir =
        Math.hypot(moveX, moveZ) > 0.1
          ? normalize2D(moveX, moveZ)
          : { x: Math.sin(this.playerFacing), z: Math.cos(this.playerFacing) };
      this.dashStartX = this.playerX;
      this.dashStartZ = this.playerZ;
      this.dashDirX = dir.x;
      this.dashDirZ = dir.z;
      this.dashTimer = PLAYER_DASH_DURATION;
      this.playerInvulnTimer = Math.max(this.playerInvulnTimer, PLAYER_DASH_DURATION + 0.05);
      this.playerSquashY = 0.78;
      soundEngine.playDash();
      this.spawnParticles(this.playerX, 0.5, this.playerZ, 8, 0x93c5fd, 4.5);
      if (this.hasRelic('folded_map_elsewhere')) {
        const destination = clampToArena({ x: this.playerX + dir.x * 5.2, z: this.playerZ + dir.z * 5.2 }, PLAYER_RADIUS + 0.1);
        const safeDestination = this.mapId === 2 ? resolveCircleWallCollisions(destination, PLAYER_RADIUS, LIMBO_WALLS, this.limboUnlockedGates) : destination;
        this.playerX = safeDestination.x;
        this.playerZ = safeDestination.z;
        this.dashTimer = 0.02;
        this.playerVx = this.playerVz = 0;
        this.spawnParticles(this.dashStartX, 0.7, this.dashStartZ, 16, 0xa5b4fc, 6);
        this.spawnParticles(this.playerX, 0.7, this.playerZ, 18, 0xa5b4fc, 7);
        this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
      }
      if ((this.activeUpgrades.t_afterimages ?? 0) > 0) {
        const echoRank = this.activeUpgrades.t_afterimages ?? 0;
        const lastStrike = WEAPONS[this.weaponId].primary;
        this.afterimageEchoes.push({
          x: this.dashStartX,
          z: this.dashStartZ,
          timer: 0.24,
          radius: Math.max(1.7, lastStrike.range * 0.62 + echoRank * 0.22),
          damage: Math.round(this.scalePlayerDamage(lastStrike.damage) * (0.35 + echoRank * 0.12)),
        });
        this.spawnParticles(this.dashStartX, 0.8, this.dashStartZ, 15, 0xa5b4fc, 6);
      }
      if (this.hasRelic('witchglass_lens') && this.enemies.some((enemy) => ENEMY_ARCHETYPES[enemy.kind].isBoss && enemy.state === 'windup' && Math.hypot(enemy.x - this.playerX, enemy.z - this.playerZ) < 14)) {
        this.witchglassDamageTimer = 2.5;
        this.spawnParticles(this.playerX, 1.0, this.playerZ, 8, 0xfde68a, 5);
      }

      if (this.hasRelic('iceborn_gauntlet')) {
        this.spellbladeReady = true;
      }
      if ((this.activeUpgrades.c_phantom_dash ?? 0) > 0) {
        this.triggerAoeExplosion(this.playerX, this.playerZ, 3.0, 28, 0x818cf8, true, 'magic');
      }
      if ((this.activeUpgrades.c_reaper ?? 0) > 0) {
        this.fireHomingSoulBolts(2, 24);
      }
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.playerVx = this.dashDirX * PLAYER_DASH_SPEED;
      this.playerVz = this.dashDirZ * PLAYER_DASH_SPEED;
    } else {
      const blockMult = this.blockTimer > 0 ? 0.55 : 1.0;
      const maxSpd = stats.moveSpeed * speedBoostMult * blockMult;
      if (this.mapId === 4 && isOnBlackIce(this.playerX, this.playerZ)) {
        const dir = normalize2D(moveX, moveZ);
        const alpha = Math.min(1, dt * 2.2);
        this.playerVx += (dir.x * maxSpd - this.playerVx) * alpha;
        this.playerVz += (dir.z * maxSpd - this.playerVz) * alpha;
      } else {
        const snapV = computeSnapVelocity(moveX, moveZ, this.playerVx, this.playerVz, maxSpd, dt);
        this.playerVx = snapV.x;
        this.playerVz = snapV.z;
      }
    }

    this.playerX += this.playerVx * dt;
    this.playerZ += this.playerVz * dt;
    const clamped = clampToArena({ x: this.playerX, z: this.playerZ }, PLAYER_RADIUS);
    this.playerX = clamped.x;
    this.playerZ = clamped.z;
    if (this.mapId === 2) {
      const wallResolved = resolveCircleWallCollisions(
        { x: this.playerX, z: this.playerZ },
        PLAYER_RADIUS,
        LIMBO_WALLS,
        this.limboUnlockedGates
      );
      this.playerX = wallResolved.x;
      this.playerZ = wallResolved.z;
    } else if (this.mapId === 4 && this.arena.satanIcePrison?.visible) {
      const dPrison = Math.hypot(this.playerX, this.playerZ);
      if (dPrison < 2.25 && dPrison > 0.01) {
        this.playerX = (this.playerX / dPrison) * 2.25;
        this.playerZ = (this.playerZ / dPrison) * 2.25;
      }
    }

    if (Math.hypot(this.gamepadAimX, this.gamepadAimZ) > 0.1) {
      this.playerFacing = Math.atan2(this.gamepadAimX, this.gamepadAimZ);
    } else if (Math.hypot(this.touchAimX, this.touchAimZ) > 0.25) {
      this.playerFacing = Math.atan2(this.touchAimX, this.touchAimZ);
    } else if (this.hasMouseMoved && !this.touchControlsEnabled) {
      const dx = this.pointerWorldX - this.playerX;
      const dz = this.pointerWorldZ - this.playerZ;
      if (Math.hypot(dx, dz) > 0.2) this.playerFacing = Math.atan2(dx, dz);
    } else if (Math.hypot(moveX, moveZ) > 0.15) {
      this.playerFacing = Math.atan2(moveX, moveZ);
    }

    if (this.attackPhase === 'idle') {
      if (this.bufferedPrimary > 0 && this.primaryCooldown <= 0) {
        this.bufferedPrimary = 0;
        this.startPlayerAttack(false);
      } else if (this.bufferedSecondary > 0 && this.secondaryCooldown <= 0) {
        this.bufferedSecondary = 0;
        this.startPlayerAttack(true);
      }
    } else {
      this.advancePlayerAttack(dt);
    }

    const speed = Math.hypot(this.playerVx, this.playerVz);
    this.playerWalkCycle += speed * dt * 1.45;
    this.playerSquashY = THREE.MathUtils.damp(this.playerSquashY, 1, 14, dt);
    this.playerRecoilZ = THREE.MathUtils.damp(this.playerRecoilZ, 0, 14, dt);

    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.root.rotation.y = this.playerFacing;
    const invSquash = 1 / Math.sqrt(Math.max(0.5, this.playerSquashY));
    this.playerRig.bodyGroup.scale.set(invSquash, this.playerSquashY, invSquash);

    const idleBreath = Math.sin(this.clock.elapsedTime * 2.8) * 0.024;
    const strideBob = speed > 0.4 ? Math.abs(Math.sin(this.playerWalkCycle)) * 0.055 : idleBreath;
    this.playerRig.upperBody.position.y = 0.56 + strideBob;
    this.playerRig.upperBody.position.z = this.playerRecoilZ;
    this.playerRig.upperBody.rotation.x =
      this.dashTimer > 0 ? 0.36 : speed > 0.4 ? Math.min(0.18, speed * 0.014) : 0;

    this.playerRig.cloakTail.rotation.x =
      0.16 + Math.min(0.45, speed * 0.03) + Math.sin(this.clock.elapsedTime * 6 + this.playerWalkCycle) * 0.06;

    if (speed > 0.4) {
      this.playerRig.leftLeg.rotation.x = Math.sin(this.playerWalkCycle) * 0.62;
      this.playerRig.rightLeg.rotation.x = -Math.sin(this.playerWalkCycle) * 0.62;
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, dt);
    }

    const swingDir = this.attackCount % 2 === 0 ? 1 : -1;
    this.playerRig.blockShield.visible = this.blockTimer > 0;
    if (this.blockTimer > 0) {
      this.playerRig.upperBody.rotation.y = THREE.MathUtils.damp(this.playerRig.upperBody.rotation.y, -0.22, 16, dt);
      this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.y, 0.22, 16, dt);
      this.playerRig.rightArm.rotation.set(-1.1, 0.7, 0);
      this.playerRig.leftArm.rotation.set(-1.1, -0.5, 0);
    } else if (this.attackPhase === 'windup') {
      this.playerRig.upperBody.rotation.y = THREE.MathUtils.damp(this.playerRig.upperBody.rotation.y, -0.36 * swingDir, 18, dt);
      this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.y, 0.36 * swingDir, 18, dt);
      this.playerRig.rightArm.rotation.set(-1.45, -0.65 * swingDir, 0.25 * swingDir);
      this.playerRig.leftArm.rotation.set(0.35, 0.2 * swingDir, 0);
    } else if (this.attackPhase === 'active') {
      this.playerRig.upperBody.rotation.y = THREE.MathUtils.damp(this.playerRig.upperBody.rotation.y, 0.44 * swingDir, 22, dt);
      this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.y, -0.44 * swingDir, 22, dt);
      this.playerRig.rightArm.rotation.set(-0.35, this.attackIsSecondary ? 0.1 : 0.92 * swingDir, -0.2 * swingDir);
      this.playerRig.leftArm.rotation.set(-0.45, -0.25 * swingDir, 0);
    } else {
      const isRangedHold =
        this.behaviorId === 'pistol' ||
        this.behaviorId === 'sniper' ||
        this.behaviorId === 'shotgun' ||
        this.behaviorId === 'crossbow' ||
        this.behaviorId === 'flamethrower' ||
        this.behaviorId === 'railgun' ||
        this.behaviorId === 'minigun' ||
        this.behaviorId === 'starfire_bow' ||
        this.behaviorId === 'saunfrdv';
      const defaultPitch = isRangedHold ? -1.35 : -0.35;
      const runSwing = speed > 0.4 ? Math.sin(this.playerWalkCycle) * 0.35 : 0;
      this.playerRig.upperBody.rotation.y = THREE.MathUtils.damp(this.playerRig.upperBody.rotation.y, 0, 14, dt);
      this.playerRig.headGroup.rotation.y = THREE.MathUtils.damp(this.playerRig.headGroup.rotation.y, 0, 14, dt);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightArm.rotation.x,
        defaultPitch - runSwing * (isRangedHold ? 0.1 : 0.5),
        16,
        dt
      );
      this.playerRig.rightArm.rotation.y = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.y, 0, 16, dt);
      this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, 0, 16, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.x,
        (isRangedHold ? -0.9 : -0.2) + runSwing,
        14,
        dt
      );
    }

    this.playerAimLine.visible =
      (this.behaviorId === 'sniper' ||
        this.behaviorId === 'crossbow' ||
        this.behaviorId === 'railgun' ||
        this.behaviorId === 'starfire_bow' ||
        this.behaviorId === 'saunfrdv') &&
      this.screen === 'playing';
  }

  private startPlayerAttack(isSecondary: boolean): void {
    if (this.behaviorId === 'saunfrdv' && isSecondary && !this.satanKneeling && this.violencePoints < 25) {
      this.setBanner('NEED 25 VP FOR SAUNFRDV OVERCHARGE!', 1.2);
      return;
    }
    const spec = WEAPONS[this.weaponId];
    const move = isSecondary ? spec.secondary : spec.primary;
    const stats = this.currentStats();

    if (this.touchControlsEnabled && Math.hypot(this.touchAimX, this.touchAimZ) < 0.25) {
      let bestDist = Infinity;
      let bestAngle = this.playerFacing;
      for (const e of this.enemies) {
        if (e.state === 'ko' || e.state === 'phase') continue;
        const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
        if (d < bestDist && d < move.range + 4.5) {
          bestDist = d;
          bestAngle = Math.atan2(e.x - this.playerX, e.z - this.playerZ);
        }
      }
      this.playerFacing = bestAngle;
    }

    this.attackPhase = 'windup';
    this.attackIsSecondary = isSecondary;
    const convergenceRank = this.activeUpgrades.t_convergence ?? 0;
    if (convergenceRank > 0 && this.convergenceAttackType !== null && this.convergenceAttackType !== isSecondary && this.convergenceTimer <= 0) {
      const pt = this.resolveTargetPoint(8);
      this.triggerAoeExplosion(pt.x, pt.z, 2.8 + convergenceRank * 0.45, 24 * convergenceRank, isSecondary ? 0x60a5fa : 0xf97316, true, 'magic');
      this.spawnParticles(pt.x, 0.8, pt.z, 18, isSecondary ? 0x60a5fa : 0xf97316, 7);
      this.convergenceTimer = 2.0;
    }
    this.convergenceAttackType = isSecondary;
    this.attackPhaseTimer = move.windup;
    this.attackHitIds.clear();
    this.attackCount += 1;
    if (!isSecondary && this.behaviorId === 'runic_gauntlets') {
      this.gauntletComboStep += 1;
    }

    if (isSecondary) {
      this.secondaryCooldown = move.cooldown * stats.cooldownMult;
      const overclock = this.activeUpgrades.w_overclock ?? 0;
      if (overclock > 0) {
        this.primaryCooldown *= overclock >= 2 ? 0.45 : 0.65;
      }
      if (this.hasRelic('iceborn_gauntlet')) {
        this.spellbladeReady = true;
      }
    } else {
      this.primaryCooldown = move.cooldown * stats.cooldownMult;
    }

    soundEngine.playAttack(this.weaponId, isSecondary);

    const lungeBoost = (this.activeUpgrades.w_pierce ?? 0) > 0 ? 1.45 : 1.0;
    if (
      (this.behaviorId === 'sword' && isSecondary) ||
      (this.behaviorId === 'katana' && isSecondary) ||
      (this.behaviorId === 'axe' && isSecondary) ||
      (this.behaviorId === 'halberd' && isSecondary) ||
      (this.behaviorId === 'runic_gauntlets' && isSecondary)
    ) {
      const lunge = (this.behaviorId === 'katana' ? 20 : 14) * lungeBoost;
      this.playerVx += Math.sin(this.playerFacing) * lunge;
      this.playerVz += Math.cos(this.playerFacing) * lunge;
    }

    if (this.behaviorId === 'club' && isSecondary) {
      this.blockTimer = move.active;
      this.playerSquashY = 0.84;
    }
  }

  private advancePlayerAttack(dt: number): void {
    const spec = WEAPONS[this.weaponId];
    const move = this.attackIsSecondary ? spec.secondary : spec.primary;
    this.attackPhaseTimer -= dt;

    if (this.attackPhase === 'windup' && this.attackPhaseTimer <= 0) {
      this.attackPhase = 'active';
      this.attackPhaseTimer = move.active;
      this.executeActiveWeaponEffect();
    } else if (this.attackPhase === 'active') {
      const isMeleeMove =
        this.behaviorId === 'sword' ||
        this.behaviorId === 'club' ||
        this.behaviorId === 'chain' ||
        this.behaviorId === 'axe' ||
        this.behaviorId === 'katana' ||
        this.behaviorId === 'halberd' ||
        this.behaviorId === 'greatsword' ||
        this.behaviorId === 'frostbrand' ||
        (this.behaviorId === 'runic_gauntlets' && !this.attackIsSecondary) ||
        (this.behaviorId === 'scythe' && !this.attackIsSecondary) ||
        (this.behaviorId === 'fangs' && !this.attackIsSecondary) ||
        (this.behaviorId === 'railgun' && this.attackIsSecondary) ||
        (this.behaviorId === 'grimoire' && this.attackIsSecondary) ||
        (this.behaviorId === 'stormcaller_wand' && this.attackIsSecondary);

      if (isMeleeMove) {
        let dmg = this.scalePlayerDamage(move.damage);
        if (this.behaviorId === 'runic_gauntlets' && !this.attackIsSecondary && this.gauntletComboStep % 3 === 0) {
          dmg = Math.round(dmg * 1.45);
        }
        this.checkMeleeHits(dmg, move.range, move.arcRad, move.knockback, move.damageType);
      }
      if (this.attackPhaseTimer <= 0) {
        this.attackPhase = 'recovery';
        this.attackPhaseTimer = move.recovery;
      }
    } else if (this.attackPhase === 'recovery' && this.attackPhaseTimer <= 0) {
      this.attackPhase = 'idle';
    }
  }

  private scalePlayerDamage(base: number): number {
    const mods = computePlayerMods(this.activeUpgrades, this.equippedWearables);
    const rageMult = this.boostRageTimer > 0 ? 1.45 : 1.0;
    const tomeMult = 1 + (this.activeUpgrades.w_sanguine ?? 0) * 0.1;
    const relicMult = (this.hasRelic('forge_heart') ? 1.1 : 1) * (this.hasRelic('slag_crown') ? 1.06 : 1) * (this.witchglassDamageTimer > 0 ? 1.15 : 1);
    const lowHpMult = this.playerHp < this.playerMaxHp * 0.5 ? mods.lowHpDmgMult : 1;
    let critMult = 1;
    if (mods.crit > 0 && Math.random() < mods.crit) {
      critMult = 1.8;
      this.boostRageTimer = Math.max(this.boostRageTimer, mods.critRage);
      this.spawnDamagePopup(this.playerX, 2.3, this.playerZ, 'CRIT!', { color: '#fbbf24', fontSize: 13 });
    }
    return Math.round(base * rageMult * tomeMult * relicMult * mods.dmgMult * lowHpMult * critMult);
  }

  private resolveTargetPoint(maxDist = 14): { x: number; z: number } {
    if (this.hasMouseMoved && !this.touchControlsEnabled && Math.hypot(this.gamepadAimX, this.gamepadAimZ) < 0.1) {
      const dx = this.pointerWorldX - this.playerX;
      const dz = this.pointerWorldZ - this.playerZ;
      const d = Math.hypot(dx, dz);
      if (d <= maxDist) return clampToArena({ x: this.pointerWorldX, z: this.pointerWorldZ }, 2.2);
      const n = normalize2D(dx, dz);
      return clampToArena({ x: this.playerX + n.x * maxDist, z: this.playerZ + n.z * maxDist }, 2.2);
    }
    const fx = Math.sin(this.playerFacing);
    const fz = Math.cos(this.playerFacing);
    return clampToArena({ x: this.playerX + fx * Math.min(8, maxDist), z: this.playerZ + fz * Math.min(8, maxDist) }, 2.2);
  }

  private executeActiveWeaponEffect(): void {
    const spec = WEAPONS[this.weaponId];
    const move = this.attackIsSecondary ? spec.secondary : spec.primary;
    const fx = Math.sin(this.playerFacing);
    const fz = Math.cos(this.playerFacing);
    const dmg = this.scalePlayerDamage(move.damage);

    const twinRank = this.activeUpgrades.w_twin_arc ?? 0;
    const bounceRank = this.activeUpgrades.w_ricochet ?? 0;
    const pierceRank = this.activeUpgrades.w_pierce ?? 0;
    const exploRank = this.activeUpgrades.w_explosive ?? 0;

    const isExploProc =
      exploRank > 0 && ((this.attackCount % (exploRank >= 2 ? 2 : 3) === 0) || this.attackIsSecondary);

    const spawnShot = (
      kind: ProjectileKind,
      angleOffset: number,
      speed: number,
      life: number,
      pierce: boolean,
      color: number,
      homing = false,
      shotDmg = dmg,
      damageType: DamageType = move.damageType
    ) => {
      const a = this.playerFacing + angleOffset;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      this.playerRecoilZ = Math.max(this.playerRecoilZ - 0.1, -0.22);
      this.spawnProjectile({
        fromPlayer: true,
        kind,
        damageType,
        x: this.playerX + dx * 1.05,
        z: this.playerZ + dz * 1.05,
        dirX: dx,
        dirZ: dz,
        speed,
        damage: shotDmg,
        knockback: move.knockback,
        life,
        pierce: pierce || pierceRank > 0,
        bouncesLeft: bounceRank,
        homing,
        color,
      });
    };

    if (this.weaponId === 'blackwake_bell') {
      this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, move.range + 1.2, Math.PI * 1.85, 0xd6b66b);
      const pulse = this.attackIsSecondary ? 3.9 : 3.1;
      const offsets = this.attackIsSecondary ? [1.1, 4.0] : [1.8];
      offsets.forEach((distance, index) => this.triggerAoeExplosion(
        this.playerX + fx * distance,
        this.playerZ + fz * distance,
        pulse - index * 0.35,
        Math.round(dmg * (index ? 0.62 : 0.9)),
        0xd6b66b,
        false,
        'hybrid'
      ));
      for (const enemy of this.enemies) {
        if (enemy.state === 'ko' || enemy.state === 'phase') continue;
        if (Math.hypot(enemy.x - this.playerX, enemy.z - this.playerZ) <= pulse + ENEMY_ARCHETYPES[enemy.kind].radius) {
          enemy.rootTimer = Math.max(enemy.rootTimer, ENEMY_ARCHETYPES[enemy.kind].isBoss ? 0.16 : 0.55);
        }
      }
      this.spawnParticles(this.playerX + fx * 2, 0.32, this.playerZ + fz * 2, 16, 0xd6b66b, 7.0);
    } else if (this.weaponId === 'oathbreaker_pike') {
      if (!this.attackIsSecondary) {
        spawnShot('arc_crescent', 0, 28, 0.42, true, 0xd1d5db, false, Math.round(dmg * 0.55), 'hybrid');
        for (const enemy of this.enemies) {
          if (enemy.state === 'ko' || enemy.state === 'phase') continue;
          if (isPointInCone(this.playerX, this.playerZ, this.playerFacing, enemy.x, enemy.z, ENEMY_ARCHETYPES[enemy.kind].radius, move.range + 1.8, 0.42)) {
            this.damageEnemy(enemy, dmg, 5, this.playerX, this.playerZ, false, true, 'hybrid');
            enemy.coreExposedTimer = Math.max(enemy.coreExposedTimer, 1.35);
          }
        }
      } else {
        this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, move.range + 1.6, Math.PI * 0.82, 0x93c5fd);
        for (const enemy of this.enemies) {
          if (enemy.state === 'ko' || enemy.state === 'phase') continue;
          if (isPointInCone(this.playerX, this.playerZ, this.playerFacing, enemy.x, enemy.z, ENEMY_ARCHETYPES[enemy.kind].radius, move.range + 2.3, 0.62)) {
            this.damageEnemy(enemy, Math.round(dmg * 1.15), 8, this.playerX, this.playerZ, false, true, 'hybrid');
            enemy.rootTimer = Math.max(enemy.rootTimer, 0.3);
          }
        }
        this.spawnParticles(this.playerX + fx * 3, 0.45, this.playerZ + fz * 3, 20, 0x93c5fd, 8);
      }
    } else if (this.weaponId === 'penitents_chain') {
      const radius = move.range + (this.attackIsSecondary ? 2.1 : 0.5);
      this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, radius, this.attackIsSecondary ? Math.PI * 1.8 : Math.PI * 1.25, 0xa1a1aa);
      for (const enemy of this.enemies) {
        if (enemy.state === 'ko' || enemy.state === 'phase') continue;
        if (isPointInCone(this.playerX, this.playerZ, this.playerFacing, enemy.x, enemy.z, ENEMY_ARCHETYPES[enemy.kind].radius, radius, this.attackIsSecondary ? Math.PI * 0.9 : Math.PI * 0.62)) {
          this.damageEnemy(enemy, dmg, 4, this.playerX, this.playerZ, false, true, 'physical');
          const toward = normalize2D(this.playerX - enemy.x, this.playerZ - enemy.z);
          const pull = ENEMY_ARCHETYPES[enemy.kind].isBoss ? 1.6 : this.attackIsSecondary ? 7.5 : 4.2;
          enemy.vx += toward.x * pull;
          enemy.vz += toward.z * pull;
          enemy.rootTimer = Math.max(enemy.rootTimer, this.attackIsSecondary ? 0.72 : 0.22);
        }
      }
      this.spawnParticles(this.playerX + fx * 2.1, 0.55, this.playerZ + fz * 2.1, 18, 0xa1a1aa, 7.5);
    } else if (this.weaponId === 'wyrmglass_mortar') {
      if (!this.attackIsSecondary) {
        for (const spread of [-0.38, 0, 0.38]) {
          const angle = this.playerFacing + spread;
          const distance = 5.3 + Math.abs(spread) * 2.2;
          const x = this.playerX + Math.sin(angle) * distance;
          const z = this.playerZ + Math.cos(angle) * distance;
          this.spawnHazardPool(x, z, 2.2, 0xfb923c, Math.round(dmg * 0.78), 1.05, true, true, false, 'magic');
        }
      } else {
        let detonated = 0;
        for (const hazard of this.hazards) {
          if (!hazard.fromPlayer || !hazard.isMeteor) continue;
          hazard.life = Math.min(hazard.life, 0.08);
          detonated += 1;
        }
        if (detonated === 0) {
          const pt = this.resolveTargetPoint(11);
          this.spawnHazardPool(pt.x, pt.z, 3.4, 0xfb923c, Math.round(dmg * 1.25), 0.45, true, true, false, 'magic');
        }
        this.spawnParticles(this.playerX + fx * 1.1, 1.0, this.playerZ + fz * 1.1, 20, 0xffedd5, 8.5);
      }
    } else if (this.weaponId === 'coffin_nail_crossbow') {
      if (!this.attackIsSecondary) {
        spawnShot('bolt', 0, 39, 0.9, true, 0xc4b5a5, false, dmg, 'physical');
        let target: ActiveEnemy | null = null;
        let nearest = Infinity;
        for (const enemy of this.enemies) {
          if (enemy.state === 'ko' || enemy.state === 'phase') continue;
          const d = Math.hypot(enemy.x - this.playerX, enemy.z - this.playerZ);
          if (d < nearest && isPointInCone(this.playerX, this.playerZ, this.playerFacing, enemy.x, enemy.z, ENEMY_ARCHETYPES[enemy.kind].radius, 12, 0.14)) {
            nearest = d; target = enemy;
          }
        }
        if (target) target.rootTimer = Math.max(target.rootTimer, ENEMY_ARCHETYPES[target.kind].isBoss ? 0.2 : 1.3);
      } else {
        spawnShot('blast_bolt', 0, 34, 0.72, true, 0xe7d8c4, false, Math.round(dmg * 0.82), 'physical');
        this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, 9.5, 0.34, 0xc4b5a5);
        for (const enemy of this.enemies) {
          if (enemy.state === 'ko' || enemy.state === 'phase' || enemy.rootTimer <= 0) continue;
          if (isPointInCone(this.playerX, this.playerZ, this.playerFacing, enemy.x, enemy.z, ENEMY_ARCHETYPES[enemy.kind].radius, 10, 0.24)) {
            this.damageEnemy(enemy, Math.round(dmg * 0.62), 7, this.playerX, this.playerZ, false, true, 'physical');
            enemy.rootTimer = 0;
          }
        }
      }
    } else if (
      this.behaviorId === 'sword' ||
      this.behaviorId === 'katana' ||
      this.behaviorId === 'club' ||
      this.behaviorId === 'axe' ||
      this.behaviorId === 'halberd' ||
      this.behaviorId === 'greatsword' ||
      this.behaviorId === 'chain'
    ) {
      this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, move.range, move.arcRad, spec.accentInt);
      if (this.behaviorId === 'greatsword' && this.attackIsSecondary) {
        this.triggerAoeExplosion(this.playerX + fx * 1.5, this.playerZ + fz * 1.5, 4.4, Math.round(dmg * 0.65), 0xff6b35, false, 'magic');
      } else if (isExploProc) {
        this.triggerAoeExplosion(this.playerX + fx * 1.8, this.playerZ + fz * 1.8, 2.8, Math.round(dmg * 0.5), 0xf97316, false, move.damageType);
      }
      if (twinRank > 0) {
        spawnShot('arc_crescent', 0, 21, 0.45, true, spec.accentInt, false, Math.round(dmg * 0.55));
        if (twinRank >= 2) {
          spawnShot('arc_crescent', -0.22, 20, 0.42, true, spec.accentInt, false, Math.round(dmg * 0.45));
          spawnShot('arc_crescent', 0.22, 20, 0.42, true, spec.accentInt, false, Math.round(dmg * 0.45));
        }
      }
    } else if (this.behaviorId === 'frostbrand') {
      this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, move.range, move.arcRad, 0x67e8f9);
      if (!this.attackIsSecondary) {
        spawnShot('frost_wave', 0, 19, 0.55, true, 0x67e8f9, false, Math.round(dmg * 0.65), 'magic');
        if (twinRank > 0) {
          spawnShot('frost_wave', 0.2, 19, 0.5, true, 0x67e8f9, false, Math.round(dmg * 0.5), 'magic');
        }
      } else {
        // Glacial Shatter: extra +45% dmg vs chilled enemies
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.state === 'phase') continue;
          if (Math.hypot(e.x - this.playerX, e.z - this.playerZ) <= move.range + ENEMY_ARCHETYPES[e.kind].radius) {
            const shatterDmg = e.chillTimer > 0 ? Math.round(dmg * 0.45) : 0;
            if (shatterDmg > 0) {
              this.damageEnemy(e, shatterDmg, 4, this.playerX, this.playerZ, false, true, 'magic');
            }
            e.chillTimer = Math.max(e.chillTimer, 3.0);
          }
        }
        this.spawnParticles(this.playerX, 0.9, this.playerZ, 22, 0x67e8f9, 8.5);
      }
    } else if (this.behaviorId === 'runic_gauntlets') {
      if (!this.attackIsSecondary) {
        const isThird = this.gauntletComboStep % 3 === 0;
        this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, move.range, move.arcRad, isThird ? 0xfacc15 : 0xf59e0b);
        if (isThird && twinRank > 0) {
          spawnShot('palm_wave', 0, 20, 0.42, true, 0xf59e0b, false, Math.round(dmg * 0.7), 'magic');
        }
      } else {
        this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, 4.2, Math.PI * 0.65, 0xf59e0b);
        spawnShot('palm_wave', 0, 22, 0.45, true, 0xfacc15, false, dmg, 'magic');
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('palm_wave', t * 0.2, 22, 0.45, true, 0xfacc15, false, dmg, 'magic');
          spawnShot('palm_wave', -t * 0.2, 22, 0.45, true, 0xfacc15, false, dmg, 'magic');
        }
      }
    } else if (this.behaviorId === 'arcane_staff') {
      if (!this.attackIsSecondary) {
        spawnShot('arcane_bolt', 0, 22, 1.15, false, 0xc084fc, true, dmg, 'magic');
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('arcane_bolt', t * 0.2, 21, 1.1, false, 0xc084fc, true, dmg, 'magic');
          spawnShot('arcane_bolt', -t * 0.2, 21, 1.1, false, 0xc084fc, true, dmg, 'magic');
        }
      } else {
        const pt = this.resolveTargetPoint(15);
        this.spawnHazardPool(pt.x, pt.z, 3.6, 0xc084fc, dmg, 0.55, true, true, true, 'magic');
      }
    } else if (this.behaviorId === 'void_orb') {
      if (!this.attackIsSecondary) {
        spawnShot('void_orb', 0, 8.2, 2.2, true, 0xa855f7, false, dmg, 'magic');
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('void_orb', t * 0.22, 8.2, 2.0, true, 0xa855f7, false, Math.round(dmg * 0.8), 'magic');
          spawnShot('void_orb', -t * 0.22, 8.2, 2.0, true, 0xa855f7, false, Math.round(dmg * 0.8), 'magic');
        }
      } else {
        let detonatedAny = false;
        for (const p of this.projectiles) {
          if (p.active && p.fromPlayer && p.kind === 'void_orb') {
            detonatedAny = true;
            this.triggerAoeExplosion(p.x, p.z, 4.5, dmg, 0xa855f7, true, 'magic');
            p.active = false;
            p.mesh.visible = false;
          }
        }
        if (!detonatedAny) {
          const pt = this.resolveTargetPoint(11);
          this.triggerAoeExplosion(pt.x, pt.z, 4.4, dmg, 0xa855f7, true, 'magic');
        }
      }
    } else if (this.behaviorId === 'stormcaller_wand') {
      if (!this.attackIsSecondary) {
        let target: ActiveEnemy | null = null;
        let bestScore = Infinity;
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.state === 'phase') continue;
          const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
          if (d > move.range) continue;
          const angle = Math.atan2(e.x - this.playerX, e.z - this.playerZ);
          const diff = Math.abs(shortestAngleDiff(this.playerFacing, angle));
          if (diff <= 0.7 && d + diff * 6 < bestScore) {
            bestScore = d + diff * 6;
            target = e;
          }
        }
        if (target) {
          this.damageEnemy(target, dmg, move.knockback, this.playerX, this.playerZ, false, pierceRank > 0, 'magic');
          this.spawnParticles(target.x, 1.1, target.z, 10, 0x38bdf8, 7);
          this.triggerChainZap(target, Math.round(dmg * 0.78), 3 + twinRank, 0x38bdf8, 'magic');
          soundEngine.playMagicZap();
        } else {
          this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, 5.2, 0.5, 0x38bdf8);
        }
      } else {
        this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, 5.4, Math.PI * 2, 0x38bdf8);
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.state === 'phase') continue;
          if (Math.hypot(e.x - this.playerX, e.z - this.playerZ) <= 5.4 + ENEMY_ARCHETYPES[e.kind].radius) {
            e.rootTimer = Math.max(e.rootTimer, 1.25);
          }
        }
      }
    } else if (this.behaviorId === 'cursed_censer') {
      if (!this.attackIsSecondary) {
        spawnShot('blight_wave', 0, 18, 0.72, true, 0x4ade80, false, dmg, 'magic');
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('blight_wave', t * 0.2, 18, 0.68, true, 0x4ade80, false, dmg, 'magic');
          spawnShot('blight_wave', -t * 0.2, 18, 0.68, true, 0x4ade80, false, dmg, 'magic');
        }
      } else {
        const pt = this.resolveTargetPoint(10);
        this.spawnHazardPool(pt.x, pt.z, 4.4, 0x22c55e, Math.round(dmg * 0.55), 4.2, false, true, true, 'magic');
        this.setBanner('WAILING LANTERN DEPLOYED', 1.1);
      }
    } else if (this.behaviorId === 'starfire_bow') {
      if (!this.attackIsSecondary) {
        spawnShot('star_arrow', 0, 34, 0.75, false, 0xfde047, false, dmg, 'hybrid');
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('star_arrow', t * 0.14, 34, 0.72, false, 0xfde047, false, dmg, 'hybrid');
          spawnShot('star_arrow', -t * 0.14, 34, 0.72, false, 0xfde047, false, dmg, 'hybrid');
        }
      } else {
        const pt = this.resolveTargetPoint(15);
        this.spawnHazardPool(pt.x, pt.z, 4.2, 0xfde047, dmg, 0.5, true, true, false, 'magic');
      }
    } else if (this.behaviorId === 'scythe') {
      if (!this.attackIsSecondary) {
        this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, move.range, move.arcRad, 0xc084fc);
        if (twinRank > 0) spawnShot('scythe_wave', 0, 21, 0.55, true, 0xc084fc, false, Math.round(dmg * 0.6), 'magic');
      } else {
        spawnShot('scythe_wave', 0, 22, 0.7, true, 0xc084fc, false, dmg, 'magic');
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('scythe_wave', t * 0.18, 22, 0.65, true, 0xc084fc, false, dmg, 'magic');
          spawnShot('scythe_wave', -t * 0.18, 22, 0.65, true, 0xc084fc, false, dmg, 'magic');
        }
      }
    } else if (this.behaviorId === 'fangs') {
      if (!this.attackIsSecondary) {
        this.spawnSlashArc(this.playerX, this.playerZ, this.playerFacing, move.range, move.arcRad, 0x4ade80);
      } else {
        spawnShot('fang', 0, 21, 0.7, false, 0x4ade80, false, dmg, 'magic');
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('fang', t * 0.15, 21, 0.65, false, 0x4ade80, false, dmg, 'magic');
          spawnShot('fang', -t * 0.15, 21, 0.65, false, 0x4ade80, false, dmg, 'magic');
        }
      }
    } else if (this.behaviorId === 'pistol' || this.behaviorId === 'minigun') {
      const spd = this.behaviorId === 'minigun' ? 36 : 32;
      if (!this.attackIsSecondary) {
        const jitter = this.behaviorId === 'minigun' ? (Math.random() - 0.5) * 0.12 : 0;
        spawnShot('pistol', jitter, spd, 0.62, false, spec.accentInt);
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('pistol', jitter + t * 0.12, spd, 0.6, false, spec.accentInt);
          spawnShot('pistol', jitter - t * 0.12, spd, 0.6, false, spec.accentInt);
        }
      } else {
        const spread = this.behaviorId === 'minigun' ? 3 : 2;
        for (let i = -spread; i <= spread; i++) {
          spawnShot('pistol', i * 0.11, spd - 2, 0.55, false, 0xfde047);
        }
      }
    } else if (this.behaviorId === 'shotgun') {
      if (!this.attackIsSecondary) {
        const half = 2.5 + twinRank;
        for (let i = -half; i <= half; i += 1) {
          spawnShot('shotgun', i * 0.085, 28, 0.42, false, 0xfb7185);
        }
      } else {
        spawnShot('slug', 0, 36, 0.52, false, 0xfda4af);
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('slug', t * 0.12, 35, 0.5, false, 0xfda4af);
          spawnShot('slug', -t * 0.12, 35, 0.5, false, 0xfda4af);
        }
      }
    } else if (this.behaviorId === 'crossbow') {
      const k: ProjectileKind = this.attackIsSecondary ? 'blast_bolt' : 'bolt';
      spawnShot(k, 0, 34, 0.72, !this.attackIsSecondary, this.attackIsSecondary ? 0xf97316 : 0xa78bfa);
      for (let t = 1; t <= twinRank; t++) {
        spawnShot(k, t * 0.14, 34, 0.7, !this.attackIsSecondary, 0xa78bfa);
        spawnShot(k, -t * 0.14, 34, 0.7, !this.attackIsSecondary, 0xa78bfa);
      }
    } else if (this.behaviorId === 'flamethrower') {
      if (!this.attackIsSecondary) {
        for (let i = -1 - twinRank; i <= 1 + twinRank; i++) {
          spawnShot('flame', i * 0.14, 17, 0.45, true, 0xf97316, false, dmg, 'magic');
        }
      } else {
        spawnShot('fireball', 0, 20, 0.75, false, 0xfb923c, false, dmg, 'magic');
        if (twinRank > 0) {
          spawnShot('fireball', -0.2, 20, 0.7, false, 0xfb923c, false, dmg, 'magic');
          spawnShot('fireball', 0.2, 20, 0.7, false, 0xfb923c, false, dmg, 'magic');
        }
      }
    } else if (this.behaviorId === 'sniper' || this.behaviorId === 'railgun') {
      if (!this.attackIsSecondary) {
        const k: ProjectileKind = this.behaviorId === 'railgun' ? 'rail' : 'sniper';
        spawnShot(k, 0, 52, 0.62, true, spec.accentInt);
        for (let t = 1; t <= twinRank; t++) {
          spawnShot(k, t * 0.1, 50, 0.6, true, spec.accentInt);
          spawnShot(k, -t * 0.1, 50, 0.6, true, spec.accentInt);
        }
      } else if (this.behaviorId === 'sniper') {
        this.deploySnareTrap(this.playerX + fx * 1.4, this.playerZ + fz * 1.4);
      } else {
        this.triggerAoeExplosion(this.playerX, this.playerZ, 5.2, dmg, 0x22d3ee, true, 'magic');
      }
    } else if (this.behaviorId === 'chakram') {
      if (!this.attackIsSecondary) {
        spawnShot('chakram', 0, 24, 1.15, true, 0xfda4af);
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('chakram', t * 0.18, 24, 1.1, true, 0xfda4af);
          spawnShot('chakram', -t * 0.18, 24, 1.1, true, 0xfda4af);
        }
      } else {
        for (let i = -1 - twinRank; i <= 1 + twinRank; i++) {
          spawnShot('chakram', i * 0.24, 24, 1.1, true, 0xf43f5e);
        }
      }
    } else if (this.behaviorId === 'grimoire') {
      if (!this.attackIsSecondary) {
        spawnShot('skull', 0, 18, 1.25, false, 0x4ade80, true, dmg, 'magic');
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('skull', t * 0.25, 18, 1.2, false, 0x4ade80, true, dmg, 'magic');
          spawnShot('skull', -t * 0.25, 18, 1.2, false, 0x4ade80, true, dmg, 'magic');
        }
      } else {
        this.triggerAoeExplosion(this.playerX, this.playerZ, 5.6, dmg, 0x4ade80, true, 'magic');
      }
    } else if (this.behaviorId === 'saunfrdv') {
      if (!this.attackIsSecondary) {
        spawnShot('saunfrdv_shot', 0, 38, 0.72, true, 0xfacc15, false, dmg, 'true');
        for (let t = 1; t <= twinRank; t++) {
          spawnShot('saunfrdv_shot', t * 0.14, 38, 0.7, true, 0xfacc15, false, dmg, 'true');
          spawnShot('saunfrdv_shot', -t * 0.14, 38, 0.7, true, 0xfacc15, false, dmg, 'true');
        }
      } else {
        if (!this.satanKneeling) {
          this.violencePoints = Math.max(0, this.violencePoints - 25);
        }
        this.triggerAoeExplosion(
          this.playerX + fx * 2.8,
          this.playerZ + fz * 2.8,
          4.4,
          Math.round(dmg * 0.75),
          0xf43f5e,
          false,
          'true'
        );
        for (const off of [-0.14, 0, 0.14]) {
          spawnShot('saunfrdv_shot', off, 44, 0.85, true, 0xf43f5e, false, dmg, 'true');
        }
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
      }
    }
  }

  private fireHomingSoulBolts(count: number, damage: number): void {
    for (let i = 0; i < count; i++) {
      const a = this.playerFacing + (i === 0 ? -0.45 : 0.45);
      this.spawnProjectile({
        fromPlayer: true,
        kind: 'soul_bolt',
        damageType: 'magic',
        x: this.playerX,
        z: this.playerZ,
        dirX: Math.sin(a),
        dirZ: Math.cos(a),
        speed: 20,
        damage,
        knockback: 4,
        life: 1.4,
        pierce: false,
        bouncesLeft: 0,
        homing: true,
        color: 0xe11d48,
      });
    }
  }

  private deploySnareTrap(x: number, z: number): void {
    const clamped = clampToArena({ x, z }, 0.8);
    if (this.traps.length >= 4) {
      const oldest = this.traps.shift();
      if (oldest) this.removeAndDisposeObject(oldest.mesh);
    }
    const mesh = createSnareTrapMesh();
    mesh.position.set(clamped.x, 0, clamped.z);
    this.scene.add(mesh);
    this.traps.push({ id: this.nextEntityId++, x: clamped.x, z: clamped.z, life: 24, mesh });
  }

  private checkMeleeHits(
    damage: number,
    range: number,
    arcRad: number,
    knockback: number,
    damageType: DamageType
  ): void {
    const bypassArmor = (this.activeUpgrades.w_pierce ?? 0) > 0;
    const bounceRank = this.activeUpgrades.w_ricochet ?? 0;
    const overclockRank = this.activeUpgrades.w_overclock ?? 0;

    for (const enemy of this.enemies) {
      if (enemy.state === 'ko' || enemy.state === 'phase' || this.attackHitIds.has(enemy.id)) continue;
      const spec = ENEMY_ARCHETYPES[enemy.kind];
      if (isPointInCone(this.playerX, this.playerZ, this.playerFacing, enemy.x, enemy.z, spec.radius, range, arcRad)) {
        this.attackHitIds.add(enemy.id);
        this.damageEnemy(
          enemy,
          damage,
          knockback,
          this.playerX,
          this.playerZ,
          this.behaviorId === 'fangs',
          bypassArmor,
          damageType
        );
        if (this.behaviorId === 'frostbrand') {
          enemy.chillTimer = Math.max(enemy.chillTimer, 2.5);
        }
        if (this.spellbladeReady && !this.attackIsSecondary) {
          this.triggerSpellbladeProc(enemy.x, enemy.z);
        }
        if (overclockRank > 0) this.secondaryCooldown = Math.max(0, this.secondaryCooldown - 0.14 * overclockRank);
        if (bounceRank > 0) this.triggerChainZap(enemy, Math.round(damage * 0.55), bounceRank, 0xa78bfa, 'magic');
      }
    }
  }

  private triggerSpellbladeProc(x: number, z: number): void {
    this.spellbladeReady = false;
    this.spawnHazardPool(x, z, 3.2, 0x22d3ee, 18, 2.4, false, true, true, 'magic');
    this.spawnParticles(x, 0.8, z, 14, 0x67e8f9, 7.5);
  }

  private triggerChainZap(
    sourceEnemy: ActiveEnemy,
    dmg: number,
    count: number,
    colorHex = 0xa78bfa,
    damageType: DamageType = 'magic'
  ): void {
    let left = count;
    for (const other of this.enemies) {
      if (other.id === sourceEnemy.id || other.state === 'ko' || other.state === 'phase') continue;
      if (Math.hypot(other.x - sourceEnemy.x, other.z - sourceEnemy.z) <= 6.2) {
        this.damageEnemy(other, dmg, 2, sourceEnemy.x, sourceEnemy.z, false, true, damageType);
        this.spawnParticles((sourceEnemy.x + other.x) * 0.5, 1.0, (sourceEnemy.z + other.z) * 0.5, 6, colorHex, 5);
        left -= 1;
        if (left <= 0) break;
      }
    }
  }

  private triggerAoeExplosion(
    x: number,
    z: number,
    radius: number,
    damage: number,
    colorHex: number,
    chill = false,
    damageType: DamageType = 'magic'
  ): void {
    soundEngine.playExplosion();
    this.spawnParticles(x, 0.9, z, 22, colorHex, 9.5);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
    for (const enemy of this.enemies) {
      if (enemy.state === 'ko' || enemy.state === 'phase') continue;
      const d = Math.hypot(enemy.x - x, enemy.z - z);
      if (d <= radius + ENEMY_ARCHETYPES[enemy.kind].radius) {
        if (chill) enemy.chillTimer = Math.max(enemy.chillTimer, 2.6);
        this.damageEnemy(enemy, damage, 9, x, z, false, true, damageType);
      }
    }
  }

  private damageEnemy(
    enemy: ActiveEnemy,
    baseDamage: number,
    knockback: number,
    originX: number,
    originZ: number,
    applyVenom: boolean,
    bypassArmor: boolean,
    damageType: DamageType = 'physical',
    impactDirection?: { x: number; z: number }
  ): void {
    if (enemy.kind === 'boss_satan') {
      if (this.satanPart === 3 && this.enemies.some((a) => a.kind === 'anchor_lord' && a.state !== 'ko')) {
        this.spawnDamagePopup(enemy.x, 2.8, enemy.z, 'SLAY ANCHOR LORDS!', { color: '#ef4444', fontSize: 14 });
        this.spawnParticles(enemy.x, 2.0, enemy.z, 6, 0xef4444, 5);
        return;
      }
      if (this.satanPart === 4 && this.satanAltarsLit.filter(Boolean).length < 4) {
        this.spawnDamagePopup(enemy.x, 2.8, enemy.z, 'LIGHT 4 ALTARS [E]!', { color: '#a855f7', fontSize: 14 });
        this.spawnParticles(enemy.x, 2.0, enemy.z, 6, 0xa855f7, 5);
        return;
      }
    }

    const elemRank = this.activeUpgrades.w_elemental ?? 0;
    const pierceRank = this.activeUpgrades.w_pierce ?? 0;
    const result = computeEnemyDamage({
      baseDamage,
      damageType,
      enemyKind: enemy.kind,
      enemyFacing: enemy.facing,
      enemyX: enemy.x,
      enemyZ: enemy.z,
      hitOriginX: originX,
      hitOriginZ: originZ,
      coreExposed: enemy.coreExposedTimer > 0,
      bypassArmor: bypassArmor || pierceRank > 0,
      shatterRank: pierceRank,
      magicAmpRank: elemRank,
    });

    if (enemy.kind === 'boss_dragon' && enemy.coreExposedTimer <= 0) {
      result.damage = Math.max(2, Math.round(result.damage * 0.15));
      result.isArmored = true;
      result.isWeakPoint = false;
    } else if (enemy.kind === 'boss_satan') {
      if (this.satanPart === 1 && this.satanStaggerTimer <= 0 && damageType !== 'true' && !bypassArmor) {
        result.damage = Math.max(4, Math.round(result.damage * 0.35));
        result.isArmored = true;
      } else if (this.satanPart === 2 && damageType !== 'true') {
        result.damage = Math.max(5, Math.round(result.damage * 0.42));
        result.isArmored = true;
      }
    }

    if (enemy.kind === 'boss_cain' && this.cainMarkDimTimer <= 0 && baseDamage >= 12) {
      const refl = Math.max(4, Math.round(result.damage * 0.25));
      this.playerHp = Math.max(1, this.playerHp - refl);
      this.spawnDamagePopup(this.playerX, 2.2, this.playerZ, `MARK -${refl}`, {
        color: '#ef4444',
        fontSize: 13,
      });
    }

    const prevSatanPart = this.satanPart;
    enemy.hp -= result.damage;
    const fractureRank = this.activeUpgrades.t_fractures ?? 0;
    if (fractureRank > 0) {
      enemy.fractureCount += 1;
      if (enemy.fractureCount >= 4) {
        enemy.fractureCount = 0;
        const shardDamage = Math.round(8 + 8 * fractureRank);
        enemy.hp -= shardDamage;
        this.spawnParticles(enemy.x, 1.0, enemy.z, 10 + fractureRank * 2, 0xfca5a5, 6.5);
        this.spawnDamagePopup(enemy.x, 2.0, enemy.z, `FRACTURE -${shardDamage}`, { color: '#fca5a5', fontSize: 11 });
        if (ENEMY_ARCHETYPES[enemy.kind].isBoss) enemy.coreExposedTimer = Math.max(enemy.coreExposedTimer, 1.25 + fractureRank * 0.25);
      }
    }
    this.lastTargetEnemyId = enemy.id;
    const lifesteal = computePlayerMods(this.activeUpgrades, this.equippedWearables).lifesteal;
    if (lifesteal > 0 && this.playerHp > 0) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + result.damage * lifesteal);
    }

    if (enemy.kind === 'boss_satan') {
      if (prevSatanPart < 3 && enemy.hp <= enemy.maxHp * 0.6) {
        enemy.hp = Math.max(1, Math.round(enemy.maxHp * 0.59));
        this.transitionSatanPart(enemy, 3);
      } else if (prevSatanPart === 1 && getSatanPartForHp(enemy.hp, enemy.maxHp) === 2) {
        this.transitionSatanPart(enemy, 2);
      } else if (this.satanPart === 5 && enemy.hp <= 0) {
        const isSaunfrdvFinish = damageType === 'true' || this.behaviorId === 'saunfrdv';
        if (!isSaunfrdvFinish) {
          enemy.hp = 1;
          if (!this.satanKneeling) {
            this.satanKneeling = true;
            this.setBanner('SATAN KNEELS AT 1 HP! FINISH WITH SAUNFRDV [4]!', 3.2);
          }
        }
      }
    }

    enemy.recentHitTimer = ENEMY_HEALTHBAR_VISIBLE_SECONDS;
    enemy.lastHitWasWeakPoint = result.isWeakPoint;
    enemy.hitFlashTimer = 0.07;
    enemy.squashY = 1.24;
    enemy.rig.setHitFlash(true, result.isWeakPoint ? 0xfacc15 : result.isArmored ? 0x94a3b8 : 0xffffff);

    // Spawn color-coded floating damage number
    const popupColor = result.isWeakPoint
      ? '#facc15'
      : result.isArmored
      ? '#94a3b8'
      : result.damageType === 'magic'
      ? '#38bdf8'
      : result.damageType === 'hybrid' || result.damageType === 'true'
      ? '#fde047'
      : '#fb923c';
    const popupText =
      enemy.kind === 'boss_dragon' && enemy.coreExposedTimer <= 0
        ? `⛨${result.damage} PARRY [F]`
        : result.isWeakPoint
        ? `${result.damage}!`
        : result.isArmored
        ? `⛨${result.damage}`
        : `${result.damage}`;
    this.spawnDamagePopup(enemy.x, 1.85, enemy.z, popupText, {
      color: popupColor,
      fontSize: result.isWeakPoint ? 17 : result.isArmored ? 12 : 14,
    });

    if (applyVenom || elemRank > 0) {
      enemy.poisonTicks = Math.max(enemy.poisonTicks, 3 + elemRank);
      enemy.poisonTickTimer = 0.7;
      if (elemRank > 0) enemy.chillTimer = Math.max(enemy.chillTimer, 2.4 + elemRank * 0.8);
    }

    const push = normalize2D(enemy.x - originX, enemy.z - originZ);
    const kbMult = ENEMY_ARCHETYPES[enemy.kind].isBoss ? 0.15 : ENEMY_ARCHETYPES[enemy.kind].hasWeakPoint ? 0.45 : 1.0;
    enemy.vx += push.x * knockback * kbMult;
    enemy.vz += push.z * knockback * kbMult;

    soundEngine.playHit(result.isWeakPoint, result.isArmored);

    const blood = this.getEnemyBloodColors(enemy.kind);
    const bloodOriginX = impactDirection ? enemy.x - impactDirection.x : originX;
    const bloodOriginZ = impactDirection ? enemy.z - impactDirection.z : originZ;
    if (result.isWeakPoint) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.28);
      this.spawnParticles(enemy.x, 1.1, enemy.z, 10, 0xff8c00, 8);
      this.spawnBloodSplash(enemy.x, enemy.z, bloodOriginX, bloodOriginZ, 12, blood.burstColor, blood.decalColor);
    } else if (result.isArmored) {
      this.spawnParticles(enemy.x, 1.0, enemy.z, 8, 0x94a3b8, 5.5);
      if (blood.decalColor !== null) {
        this.spawnBloodSplash(enemy.x, enemy.z, bloodOriginX, bloodOriginZ, 9, blood.burstColor, blood.decalColor);
      }
    } else {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.024);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.14);
      this.spawnBloodSplash(enemy.x, enemy.z, bloodOriginX, bloodOriginZ, 9, blood.burstColor, blood.decalColor);
    }

    if (enemy.hp <= 0 && enemy.state !== 'ko') {
      this.koEnemy(enemy);
    }
  }

  private koEnemy(enemy: ActiveEnemy): void {
    enemy.state = 'ko';
    enemy.koTimer = 0.34;
    if (enemy.hasToken) {
      enemy.hasToken = false;
      this.activeAttackTokens = Math.max(0, this.activeAttackTokens - 1);
    }
    if (enemy.webLine) {
      this.scene.remove(enemy.webLine);
      enemy.webLine = null;
    }
    if (enemy.telegraphRing) {
      this.removeAndDisposeObject(enemy.telegraphRing);
      enemy.telegraphRing = null;
    }
    if (enemy.rig.laserLine) enemy.rig.laserLine.visible = false;

    const spec = ENEMY_ARCHETYPES[enemy.kind];
    this.kills += 1;
    this.noHitKills += 1;
    this.waveKills += 1;
    this.combo += 1;
    this.comboTimer = 3.8;
    const comboMult = Math.min(4, 1 + Math.floor(this.combo / 3) * 0.5);
    const noHitMult = computeNoHitScoreMultiplier(this.noHitKills);
    this.score += Math.round(spec.scoreValue * comboMult * noHitMult);
    this.updateBestScore();

    // Magma Slime splits into 2 Molten Shards unless finished by Weak-Point Crit!
    if (enemy.kind === 'magma_slime' && !enemy.lastHitWasWeakPoint) {
      this.spawnEnemyAt('magma_mite', enemy.x - 0.85, enemy.z + 0.55);
      this.spawnEnemyAt('magma_mite', enemy.x + 0.85, enemy.z - 0.55);
      this.spawnParticles(enemy.x, 0.8, enemy.z, 14, 0xff6b00, 7);
    }

    if (this.hasRelic('hollow_hound_reliquary') && (spec.isBoss || spec.maxHp >= 220)) this.spawnRelicAlly('hound');
    if (!spec.isBoss && spec.maxHp >= 220) this.grantFateShards(1, 'ELITE HUNT');

    const killMods = computePlayerMods(this.activeUpgrades, this.equippedWearables);
    if (killMods.killHeal > 0) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + killMods.killHeal);
    }
    if (killMods.killRage > 0) {
      this.boostRageTimer = Math.max(this.boostRageTimer, killMods.killRage);
    }
    if (killMods.deathBlast > 0) {
      this.triggerAoeExplosion(enemy.x, enemy.z, 2.6 + killMods.deathBlast * 0.5, 18 + killMods.deathBlast * 14, 0xf97316, false, 'magic');
    }

    // Character Tree: Executioner Momentum stacks on kills
    if ((this.activeUpgrades.c_rush ?? 0) > 0) {
      this.rushStacks = Math.min(5, this.rushStacks + 1);
      this.rushTimer = 4.0;
    }

    // Weapon Tree: Soul Siphon every 4th kill refills Dash & extends Potion HoT
    const siphonRank = this.activeUpgrades.w_siphon ?? 0;
    if (siphonRank > 0 && this.kills % 4 === 0) {
      const stats = this.currentStats();
      this.dashCharges = Math.min(stats.maxDashCharges, this.dashCharges + 1);
      if (this.hotRemaining > 0) this.hotRemaining += 8 * siphonRank;
      this.spawnParticles(this.playerX, 1.0, this.playerZ, 8, 0xf43f5e, 6);
    }

    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
    soundEngine.playKill();
    const koBlood = this.getEnemyBloodColors(enemy.kind);
    this.spawnBloodSplash(
      enemy.x,
      enemy.z,
      this.playerX,
      this.playerZ,
      spec.isBoss ? 28 : 16,
      koBlood.burstColor,
      koBlood.decalColor
    );

    // Super rare Potions, Temp Boost crystals, Map 3 Weapon Parts, Map 4 Soul Shards
    this.violencePoints = Math.min(100, this.violencePoints + (spec.isBoss ? 50 : 12));
    const drops = rollEnemyDrops(enemy.kind, Math.random, this.mapId);
    if (drops.extraPickup) {
      this.spawnWorldPickup(drops.extraPickup, enemy.x, enemy.z);
    }

    if (enemy.kind === 'anchor_lord') {
      const anchorsLeft = this.enemies.filter(
        (other) => other.id !== enemy.id && other.kind === 'anchor_lord' && other.state !== 'ko'
      ).length;
      if (anchorsLeft === 2) {
        this.spawnEnemyAt('skeleton', -5.5, 7.0);
        this.spawnEnemyAt('skeleton_archer', 5.5, 7.0);
        this.spawnParticles(enemy.x, 1.1, enemy.z, 20, 0xa855f7, 7.0);
        this.setBanner('ANCHOR BROKEN · THE DEAD RISE TO DEFEND THE SEAL', 2.0);
      }
      if (anchorsLeft === 0) {
        const satan = this.enemies.find((other) => other.kind === 'boss_satan' && other.state !== 'ko');
        if (satan) {
          satan.hp = Math.min(satan.hp, Math.round(satan.maxHp * 0.39));
          this.transitionSatanPart(satan, 4);
        }
      }
    }

    if (spec.isBoss) {
      this.handleBossDefeated();
    }

    this.emitHud();
  }

  private handleBossDefeated(): void {
    this.isBossWave = false;
    if (this.guardianLantern.mesh) {
      this.scene.remove(this.guardianLantern.mesh);
      this.guardianLantern.mesh = null;
    }
    this.guardianLantern.active = false;
    this.curseActive = false;

    if (this.mapId === 5) {
      this.screen = 'victory';
      soundEngine.playVictory();
      this.setBanner('SATAN DEFEATED · HELL VANQUISHED!', 4.0);
      this.syncBodyState();
    } else {
      // Physical Transition: Free Potion Chest + Character Evolution Shrines + North Portal
      this.clearRewardProps();
      this.shrineClaimed = false;
      this.chestOpened = false;
      this.waveRewardState = 'portal_open';

      if (this.mapId === 2) {
        this.spawnWorldPickup('exit_key', 0, -4.5);
        this.setPortalVisualActive(true);
      } else if (this.mapId === 3) {
        this.saunfrdvUnlocked = true;
        this.equipWeapon('saunfrdv');
        this.setPortalVisualActive(true);
      } else if (this.mapId === 4) {
        this.setPortalVisualActive(false);
        this.objectiveTitle = "Shatter Satan's Ice Prison";
        this.ritualProgress = 0;
        this.ritualRequired = 1;
        const prisonNodeMesh = createRitualNodeMesh(0x38bdf8, false);
        prisonNodeMesh.position.set(0, 0, 0);
        this.scene.add(prisonNodeMesh);
        this.objectiveNodes.push({
          id: this.nextEntityId++,
          kind: 'ice_prison',
          x: 0,
          z: 0,
          title: "Satan's Cosmic Ice Prison",
          subtitle: 'Interact [E] or shoot with SaunFRDV [4] to shatter',
          actionLabel: '[E] Shatter Prison',
          accentHex: '#38bdf8',
          completed: false,
          mesh: prisonNodeMesh,
        });
      } else {
        this.setPortalVisualActive(true);
      }

      const shrineChoices = generateBossShrineChoices(this.activeUpgrades);
      const sxOffsets =
        shrineChoices.map((_, i) => (i - (shrineChoices.length - 1) / 2) * 3.4);
      for (let i = 0; i < shrineChoices.length; i++) {
        const nodeId = shrineChoices[i];
        const sx = sxOffsets[i] ?? 0;
        const sz = -2.8;
        const built = createShrineMesh(nodeId);
        built.root.position.set(sx, -1.6, sz);
        this.scene.add(built.root);
        this.shrines.push({
          id: this.nextEntityId++,
          x: sx,
          z: sz,
          nodeId,
          claimed: false,
          sinking: false,
          sinkProgress: 0,
          riseProgress: 0,
          root: built.root,
          crystal: built.crystal,
        });
      }

      this.spawnWorldChest(0, 2.6);
      soundEngine.playVictory();
      if (this.mapId === 2) {
        this.setBanner('THE GUARDIAN SLAIN · COLLECT EXIT KEY & SHRINE FOR VIOLENCE!', 4.0);
      } else if (this.mapId === 3) {
        this.setBanner('THE DRAGON SLAIN · SAUNFRDV RELIC UNLOCKED & EQUIPPED ([4])!', 4.2);
      } else if (this.mapId === 4) {
        this.setBanner("CAIN DEFEATED · SHATTER SATAN'S ICE PRISON AT CENTER!", 4.2);
      } else {
        this.setBanner(`MAP ${this.mapId} CLEARED · CLAIM A SHRINE & ENTER THE NORTH PORTAL!`, 4.0);
      }
    }
  }

  private updateBestScore(): void {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // Ignore storage errors
      }
    }
  }

  private spawnWorldPickup(
    kind: PickupKind,
    x: number,
    z: number,
    vel?: { vx: number; vz: number; vy: number }
  ): void {
    if (this.pickups.length >= 20) {
      const oldest = this.pickups.shift();
      if (oldest) this.scene.remove(oldest.group);
    }
    const clamped = clampToArena({ x, z }, 0.9, ARENA_RADIUS - 1);
    const group = new THREE.Group();
    group.position.set(clamped.x, 0, clamped.z);

    const mapColor: Record<PickupKind, number> = {
      potion: 0xf43f5e,
      boost_speed: 0x38bdf8,
      boost_rage: 0xf97316,
      boost_shield: 0xa855f7,
      weapon_part: 0xf97316,
      soul_shard: 0x67e8f9,
      exit_key: 0xfacc15,
    };
    const accent = mapColor[kind];
    const propMesh = createPickupPropMesh(kind);
    propMesh.position.y = 0.72;

    const ringGeo = new THREE.RingGeometry(0.55, 0.76, 14);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.03;

    group.add(ringMesh, propMesh, createContactShadow(this.textures, 0.6));
    this.scene.add(group);
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      x: clamped.x,
      z: clamped.z,
      vx: vel?.vx ?? 0,
      vz: vel?.vz ?? 0,
      vy: vel?.vy ?? 0,
      y: vel ? 0.45 : 0,
      life: kind === 'exit_key' ? 120 : 26,
      group,
      propMesh,
      ringMesh,
    });
  }

  private updatePickups(dt: number): void {
    const t = this.clock.elapsedTime;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.life -= dt;

      if (p.y > 0 || p.vy > 0) {
        p.vy -= 18 * dt;
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        if (p.y <= 0) {
          p.y = 0;
          p.vy = 0;
          p.vx = 0;
          p.vz = 0;
        }
        const c = clampToArena({ x: p.x, z: p.z }, 0.9);
        p.x = c.x;
        p.z = c.z;
      }

      p.propMesh.rotation.y += dt * 2.4;
      p.propMesh.position.y = 0.72 + p.y + Math.sin(t * 3.5 + p.id) * 0.14;
      p.ringMesh.scale.setScalar(0.92 + Math.sin(t * 5 + p.id) * 0.1);
      p.group.position.set(p.x, 0, p.z);

      const dx = this.playerX - p.x;
      const dz = this.playerZ - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 4.5 && dist > 0.05 && p.y <= 0.15) {
        const pull = 11.0 * dt;
        p.x += (dx / dist) * pull;
        p.z += (dz / dist) * pull;
        p.group.position.set(p.x, 0, p.z);
      }
      if (dist < 1.25 && p.y <= 0.35) {
        this.collectPickup(p);
        this.scene.remove(p.group);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.life <= 0) {
        this.scene.remove(p.group);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(p: WorldPickup): void {
    if (p.kind === 'potion') {
      const stats = this.currentStats();
      if (this.potions < stats.maxPotions) {
        this.potions += 1;
        soundEngine.playPickup();
        this.spawnParticles(this.playerX, 1.0, this.playerZ, 12, 0xf43f5e, 6);
        this.setBanner(`POTION COLLECTED (${this.potions}/${stats.maxPotions}) · PRESS [H] TO DRINK`, 1.9);
      } else {
        this.hotRemaining += Math.round(stats.potionHealTotal * 0.35);
        this.hotRate = stats.potionHealTotal / stats.potionDuration;
        soundEngine.playHeal();
        this.setBanner('SATCHEL FULL · SIPPED BONUS HEAL OVER TIME', 1.4);
      }
    } else if (p.kind === 'weapon_part') {
      this.weaponParts += 1;
      this.violencePoints = Math.min(100, this.violencePoints + 15);
      soundEngine.playPickup();
      this.spawnParticles(this.playerX, 1.0, this.playerZ, 12, 0xf97316, 6);
      this.setBanner(`WEAPON FRAGMENT (+15 VP · ${this.weaponParts} PARTS)`, 1.5);
    } else if (p.kind === 'soul_shard') {
      this.soulShards += 1;
      this.violencePoints = Math.min(100, this.violencePoints + 20);
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 8);
      soundEngine.playPickup();
      this.spawnParticles(this.playerX, 1.0, this.playerZ, 12, 0x67e8f9, 6);
      this.setBanner('SOUL SHARD (+20 VP · +8 HP)', 1.5);
    } else if (p.kind === 'exit_key') {
      this.hasExitKey = true;
      soundEngine.playUpgrade();
      this.spawnParticles(this.playerX, 1.2, this.playerZ, 22, 0xfacc15, 8);
      this.setBanner('EXIT KEY CLAIMED · ENTER NORTH PORTAL TO VIOLENCE!', 2.8);
    } else if (p.kind === 'boost_speed') {
      this.boostSpeedTimer = 10.0;
      soundEngine.playBoost();
      this.spawnParticles(this.playerX, 1.0, this.playerZ, 14, 0x38bdf8, 7);
      this.setBanner('HASTE CRYSTAL · +40% SPEED (10s)', 1.7);
    } else if (p.kind === 'boost_rage') {
      this.boostRageTimer = 10.0;
      soundEngine.playBoost();
      this.spawnParticles(this.playerX, 1.0, this.playerZ, 14, 0xf97316, 7);
      this.setBanner('FURY CRYSTAL · +45% POWER & RATE (10s)', 1.7);
    } else if (p.kind === 'boost_shield') {
      this.boostShieldTimer = 10.0;
      soundEngine.playBoost();
      this.spawnParticles(this.playerX, 1.0, this.playerZ, 14, 0xa855f7, 7);
      this.setBanner('AEGIS CRYSTAL · 70% DAMAGE REDUCTION (10s)', 1.7);
    }
    this.emitHud();
  }

  private updateWaveSpawner(dt: number): void {
    if (this.isBossWave || this.waveRewardState !== 'none' || this.portalActive) return;

    const aliveCount = this.enemies.filter((e) => e.state !== 'ko').length;
    if (this.waveSpawned < this.wavePlan.totalEnemies && aliveCount < this.wavePlan.maxConcurrent) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = this.wavePlan.spawnInterval;
        const pool = this.wavePlan.pool;
        const kind = pool[(this.waveSpawned * 3 + Math.floor(Math.random() * pool.length)) % pool.length];
        const angle = Math.random() * Math.PI * 2;
        const pt = computeOffscreenSpawnPoint(this.playerX, this.playerZ, angle);
        this.spawnEnemyAt(kind, pt.x, pt.z);
        this.waveSpawned += 1;
      }
    } else if (this.waveSpawned >= this.wavePlan.totalEnemies && aliveCount === 0) {
      if (this.waveClearDelayTimer <= 0) {
        this.waveClearDelayTimer = 0.65;
      } else {
        this.waveClearDelayTimer -= dt;
        if (this.waveClearDelayTimer <= 0) {
          this.enterWaveRewardPhase();
        }
      }
    }
  }

  private startBossEncounter(): void {
    this.bossParryShardGranted = false;
    const mapSpec = MAPS[this.mapId];
    this.isBossWave = true;
    const boss = this.spawnEnemyAt(mapSpec.bossKind, 0, -16.5);
    if (this.mapId === 5) {
      this.spawnEnemyAt('imp', -8.0, -7.5);
      this.spawnEnemyAt('cultist_dagger', 8.0, -7.5);
      this.spawnEnemyAt('demon_dog', 0.0, 2.5);
    }
    soundEngine.playBossRoar();
    this.cameraTrauma = 0.45;
    this.setBanner(`BOSS: ${mapSpec.bossName.toUpperCase()}`, 3.0);
    this.spawnParticles(boss.x, 1.5, boss.z, 28, mapSpec.accentHex, 10);
    this.emitHud();
  }

  private spawnEnemyAt(kind: EnemyKind, x: number, z: number): ActiveEnemy {
    const spec = ENEMY_ARCHETYPES[kind];
    if (this.mapId === 2) {
      const position = resolveCircleWallCollisions({ x, z }, spec.radius, LIMBO_WALLS, this.limboUnlockedGates);
      x = position.x;
      z = position.z;
    }
    const mapSpec = MAPS[this.mapId];
    const rig = createEnemyRig(kind, this.textures);
    this.enableCharacterShadows(rig.bodyGroup);
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    const hpMult = spec.isBoss ? 1.0 : mapSpec.enemyHpMult;
    const maxHp = Math.round(spec.maxHp * hpMult);
    if (kind === 'boss_satan' && rig.specialPart) {
      rig.specialPart.visible = false;
    }
    if (kind === 'boss_dragon' && rig.coreWeakPoint) {
      rig.coreWeakPoint.visible = false;
    }

    const enemy: ActiveEnemy = {
      id: this.nextEntityId++,
      kind,
      rig,
      x,
      z,
      vx: 0,
      vz: 0,
      facing: Math.atan2(this.playerX - x, this.playerZ - z),
      hp: maxHp,
      maxHp,
      ghostHp: maxHp,
      recentHitTimer: 0,
      lastHitWasWeakPoint: false,
      fractureCount: 0,
      damageMult: spec.isBoss ? 1.0 : mapSpec.enemyDmgMult,
      speedMult: spec.isBoss ? 1.0 : mapSpec.enemySpeedMult,
      state: 'chase',
      attackVariant: 'normal',
      stateTimer: 0,
      attackCooldown: spec.isBoss ? 1.0 : 0.4 + Math.random() * 0.5,
      hasToken: false,
      hitFlashTimer: 0,
      poisonTicks: 0,
      poisonTickTimer: 0,
      chillTimer: 0,
      rootTimer: 0,
      coreExposedTimer: 0,
      phaseCooldown: 3.5 + Math.random() * 2.5,
      projDodgeCounter: 0,
      leapStartX: x,
      leapStartZ: z,
      leapTargetX: x,
      leapTargetZ: z,
      chargeDirX: 0,
      chargeDirZ: 1,
      chargeSpeed: 0,
      chargeHitDone: false,
      tongueTimer: 0,
      webLine: null,
      telegraphRing: null,
      burstShotsLeft: 0,
      burstTimer: 0,
      bossPattern: 0,
      koTimer: 0,
      squashY: 1,
      navWaypoint: null,
      navTimer: 0,
      navGateState: -1,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const spec = ENEMY_ARCHETYPES[e.kind];
      e.rig.updateAnimation?.(dt, e.state === 'chase');

      e.ghostHp = THREE.MathUtils.damp(e.ghostHp, Math.max(0, e.hp), 8.5, dt);
      if (e.recentHitTimer > 0) e.recentHitTimer = Math.max(0, e.recentHitTimer - dt);

      if (e.state === 'ko') {
        e.koTimer -= dt;
        const p = 1 - Math.max(0, e.koTimer / 0.34);
        e.rig.bodyGroup.rotation.x = p * 1.45;
        e.rig.bodyGroup.position.y = -p * 0.35;
        e.rig.root.position.x += e.vx * dt;
        e.rig.root.position.z += e.vz * dt;
        e.vx *= Math.exp(-8 * dt);
        e.vz *= Math.exp(-8 * dt);
        if (e.koTimer <= 0) {
          e.rig.dispose?.();
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) e.rig.setHitFlash(false);
      }

      if (e.poisonTicks > 0) {
        e.rig.setPoisonTint(true);
        e.poisonTickTimer -= dt;
        if (e.poisonTickTimer <= 0) {
          e.poisonTickTimer = 0.72;
          e.poisonTicks -= 1;
          this.damageEnemy(e, 10, 0.4, e.x, e.z, false, true, 'magic');
          if (e.hp <= 0) continue;
        }
      } else {
        e.rig.setPoisonTint(false);
      }

      if (e.chillTimer > 0) e.chillTimer = Math.max(0, e.chillTimer - dt);
      if (e.coreExposedTimer > 0) e.coreExposedTimer -= dt;
      if (e.rig.coreWeakPoint) {
        if (e.kind === 'boss_dragon') {
          e.rig.coreWeakPoint.visible = e.coreExposedTimer > 0;
        }
        e.rig.coreWeakPoint.rotation.y += dt * (e.coreExposedTimer > 0 ? 12 : 3);
        e.rig.coreWeakPoint.scale.setScalar(e.coreExposedTimer > 0 ? 1.45 : 1.0);
      }
      if (e.rig.wingGroup) {
        const wingSpeed = e.kind === 'crow_flock' ? (e.state === 'charge' ? 24 : 15) : 7;
        const wingAmp = e.kind === 'crow_flock' ? 0.55 : 0.18;
        e.rig.wingGroup.rotation.x = Math.sin(this.clock.elapsedTime * wingSpeed + e.id) * wingAmp;
      }
      if (e.kind === 'plague_frog' && e.rig.specialPart) {
        if (e.tongueTimer > 0) {
          e.tongueTimer = Math.max(0, e.tongueTimer - dt);
          e.rig.specialPart.visible = true;
          const p = Math.sin((e.tongueTimer / 0.24) * Math.PI);
          e.rig.specialPart.scale.set(1, 1, Math.max(0.25, 4.1 * p));
        } else {
          e.rig.specialPart.visible = false;
        }
      }

      if (e.kind === 'boss_guardian' && e.rig.specialPart) {
        e.rig.specialPart.visible = !this.guardianLantern.active;
      }

      if (e.kind === 'boss_cain') {
        this.cainMarkDimTimer = Math.max(0, this.cainMarkDimTimer - dt);
        if (e.rig.specialPart) {
          e.rig.specialPart.visible = this.cainMarkDimTimer <= 0;
        }
        this.cainCurseTimer -= dt;
        if (this.cainCurseTimer <= 0) {
          this.cainCurseTimer = 11.0;
          this.curseActive = true;
          this.curseTickTimer = 1.2;
          this.setBanner("CAIN'S BETRAYER'S MARK! TOUCH AN ICE PILLAR TO CLEANSE!", 2.5);
        }
      }

      if (e.kind === 'boss_satan') {
        this.satanStaggerTimer = Math.max(0, this.satanStaggerTimer - dt);
        if (e.rig.specialPart) {
          e.rig.specialPart.visible = this.satanPart === 3 || this.satanPart === 4;
        }
        if (this.satanKneeling) {
          e.vx = 0;
          e.vz = 0;
          e.state = 'chase';
          e.rig.bodyGroup.position.y = -0.55;
          e.rig.root.position.set(e.x, 0, e.z);
          e.rig.root.rotation.y = e.facing;
          continue;
        }
        e.rig.bodyGroup.position.y =
          this.satanPart === 2 ? 1.8 + Math.sin(this.clock.elapsedTime * 4) * 0.25 : 0;
      }

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.rootTimer = Math.max(0, e.rootTimer - dt);
      e.phaseCooldown = Math.max(0, e.phaseCooldown - dt);
      e.squashY = THREE.MathUtils.damp(e.squashY, 1, 12, dt);

      const dx = this.playerX - e.x;
      const dz = this.playerZ - e.z;
      const dist = Math.hypot(dx, dz);
      const dirToPlayer = normalize2D(dx, dz);
      const desiredFacing = Math.atan2(dx, dz);
      const wallBlocksSight = this.mapId === 2 && Boolean(firstWallHit(
        { x: e.x, z: e.z }, { x: this.playerX, z: this.playerZ },
        0, LIMBO_WALLS, this.limboUnlockedGates,
      ));
      const wallBlocksMovement = this.mapId === 2 && Boolean(firstWallHit(
        { x: e.x, z: e.z }, { x: this.playerX, z: this.playerZ },
        Math.max(0, spec.radius - 0.01), LIMBO_WALLS, this.limboUnlockedGates,
      ));

      if (e.kind === 'wailing_shade' && dist <= 5.2 && e.phaseCooldown <= 0) {
        e.phaseCooldown = 1.4;
        this.playerVx *= 0.55;
        this.playerVz *= 0.55;
        this.spawnParticles(this.playerX, 0.9, this.playerZ, 6, 0x67e8f9, 4);
      }

      const chillMult = e.chillTimer > 0 ? 0.6 : 1.0;
      const frozenHeartSlow =
        this.hasRelic('frozen_heart') && dist <= 6.0 ? 0.78 : 1.0;
      const bossEnraged = Boolean(spec.isBoss && e.hp < e.maxHp * 0.55);
      const effSpeed = spec.speed * e.speedMult * chillMult * frozenHeartSlow * (bossEnraged ? 1.24 : 1.0);

      if (e.rootTimer > 0) {
        e.vx *= Math.exp(-14 * dt);
        e.vz *= Math.exp(-14 * dt);
      } else if (e.state === 'phase') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          const destAngle =
            e.kind === 'hell_warlock'
              ? Math.atan2(e.x - this.playerX, e.z - this.playerZ) + (Math.random() - 0.5) * 1.1
              : this.playerFacing + Math.PI + (Math.random() - 0.5) * 1.4;
          const destDist = e.kind === 'hell_warlock' ? 11.5 : 3.2;
          const dest = clampToArena(
            { x: this.playerX + Math.sin(destAngle) * destDist, z: this.playerZ + Math.cos(destAngle) * destDist },
            spec.radius
          );
          const safeDest = this.mapId === 2
            ? resolveCircleWallCollisions(dest, spec.radius, LIMBO_WALLS, this.limboUnlockedGates)
            : dest;
          e.x = safeDest.x;
          e.z = safeDest.z;
          e.rig.root.visible = true;
          e.state = 'chase';
          e.phaseCooldown = 4.5;
          this.spawnParticles(e.x, 1.0, e.z, 10, e.kind === 'void_reaper' ? 0x22c55e : 0xf97316, 6);
        }
        continue;
      } else if (e.state === 'chase') {
        const turnSpeed = spec.hasWeakPoint ? 4.2 : 9.0;
        e.facing += shortestAngleDiff(e.facing, desiredFacing) * Math.min(1, turnSpeed * dt);

        // Creature-specific locomotion animation
        const tNow = this.clock.elapsedTime;
        if (e.kind === 'plague_frog') {
          const hop = Math.abs(Math.sin(tNow * 6.8 + e.id));
          e.rig.bodyGroup.position.y = hop * 0.44;
          e.rig.bodyGroup.rotation.x = Math.cos(tNow * 6.8 + e.id) * 0.2;
        } else if (e.kind === 'crow_flock') {
          e.rig.bodyGroup.position.y = 0.25 + Math.sin(tNow * 5.2 + e.id) * 0.16;
          e.rig.bodyGroup.rotation.z = Math.sin(tNow * 4 + e.id) * 0.22;
        } else if (e.kind === 'scolopendra') {
          // Its segmented wave and many legs are animated by the procedural rig.
        } else if (
          e.kind.includes('spirit') ||
          e.kind === 'wailing_shade' ||
          e.kind === 'spectral_banshee' ||
          e.kind === 'wisp_lantern' ||
          e.kind === 'wraith' ||
          e.kind === 'void_reaper'
        ) {
          e.rig.bodyGroup.position.y = 0.2 + Math.sin(tNow * 3.8 + e.id) * 0.12;
          e.rig.bodyGroup.rotation.z = Math.sin(tNow * 2.5 + e.id) * 0.08;
        } else if (!spec.isBoss) {
          const stride = Math.sin(tNow * Math.max(5.5, effSpeed * 1.3) + e.id);
          e.rig.bodyGroup.position.y = Math.abs(stride) * 0.08;
          e.rig.bodyGroup.rotation.z = stride * 0.07;
          e.rig.bodyGroup.rotation.x = 0.08;
        }

        if ((e.kind === 'wraith' || e.kind === 'void_reaper') && dist > 6.0 && dist < 14 && e.phaseCooldown <= 0) {
          this.spawnParticles(e.x, 1.0, e.z, 10, e.kind === 'void_reaper' ? 0x22c55e : 0xa855f7, 5);
          e.rig.root.visible = false;
          e.state = 'phase';
          e.stateTimer = 0.4;
          continue;
        }
        if (e.kind === 'hell_warlock' && dist < 3.6 && e.phaseCooldown <= 0) {
          this.spawnParticles(e.x, 1.0, e.z, 10, 0xf97316, 5);
          e.rig.root.visible = false;
          e.state = 'phase';
          e.stateTimer = 0.35;
          continue;
        }

        if (wallBlocksMovement) {
          e.navTimer -= dt;
          if (e.navTimer <= 0 || e.navGateState !== this.limboUnlockedGates ||
            (e.navWaypoint && Math.hypot(e.navWaypoint.x - e.x, e.navWaypoint.z - e.z) < 0.4)) {
            const target = resolveCircleWallCollisions(
              { x: this.playerX, z: this.playerZ }, spec.radius + 0.1, LIMBO_WALLS, this.limboUnlockedGates,
            );
            e.navWaypoint = findLimboWaypoint({ x: e.x, z: e.z }, target, spec.radius, this.limboUnlockedGates);
            e.navTimer = 0.65;
            e.navGateState = this.limboUnlockedGates;
          }
          const direction = e.navWaypoint
            ? normalize2D(e.navWaypoint.x - e.x, e.navWaypoint.z - e.z)
            : { x: 0, z: 0 };
          e.vx = THREE.MathUtils.damp(e.vx, direction.x * effSpeed, 10, dt);
          e.vz = THREE.MathUtils.damp(e.vz, direction.z * effSpeed, 10, dt);
          if (e.navWaypoint) {
            const navFacing = Math.atan2(direction.x, direction.z);
            e.facing += shortestAngleDiff(e.facing, navFacing) * Math.min(1, turnSpeed * dt);
          }
        } else if (e.kind === 'robot_pistol' || e.kind === 'robot_sniper' || e.kind === 'robot_pyro') {
          const idealDist = e.kind === 'robot_sniper' ? 13.5 : e.kind === 'robot_pyro' ? 6.5 : 8.5;
          let mx = 0;
          let mz = 0;
          if (dist > idealDist + 1.5) { mx = dirToPlayer.x; mz = dirToPlayer.z; }
          else if (dist < idealDist - 2.0) { mx = -dirToPlayer.x * 0.7; mz = -dirToPlayer.z * 0.7; }
          else {
            const s = e.id % 2 === 0 ? 1 : -1;
            mx = -dirToPlayer.z * s * 0.75;
            mz = dirToPlayer.x * s * 0.75;
          }
          e.vx = THREE.MathUtils.damp(e.vx, mx * effSpeed, 10, dt);
          e.vz = THREE.MathUtils.damp(e.vz, mz * effSpeed, 10, dt);
        } else if (spec.isRanged && !spec.isBoss) {
          const ideal = spec.attackRange * 0.78;
          const strafe = e.id % 2 === 0 ? 1 : -1;
          let mx = dirToPlayer.x;
          let mz = dirToPlayer.z;
          if (dist < ideal) {
            mx = -dirToPlayer.z * strafe * 0.9 - dirToPlayer.x * 0.4;
            mz = dirToPlayer.x * strafe * 0.9 - dirToPlayer.z * 0.4;
          }
          e.vx = THREE.MathUtils.damp(e.vx, mx * effSpeed, 12, dt);
          e.vz = THREE.MathUtils.damp(e.vz, mz * effSpeed, 12, dt);
        } else if (
          e.kind === 'spider' ||
          e.kind === 'ash_gargoyle' ||
          e.kind === 'cinder_hound' ||
          e.kind === 'demon_dog' ||
          e.kind === 'panther' ||
          e.kind === 'wolf' ||
          e.kind === 'wild_boar' ||
          e.kind === 'animal_demon' ||
          e.kind === 'frost_beast' ||
          e.kind === 'crow_flock'
        ) {
          const weave = Math.sin(this.clock.elapsedTime * 5 + e.id) * 0.65;
          const n = normalize2D(dirToPlayer.x - dirToPlayer.z * weave, dirToPlayer.z + dirToPlayer.x * weave);
          e.vx = THREE.MathUtils.damp(e.vx, n.x * effSpeed, 14, dt);
          e.vz = THREE.MathUtils.damp(e.vz, n.z * effSpeed, 14, dt);
        } else {
          e.vx = THREE.MathUtils.damp(e.vx, dirToPlayer.x * effSpeed, 10, dt);
          e.vz = THREE.MathUtils.damp(e.vz, dirToPlayer.z * effSpeed, 10, dt);
        }

        const canTrigger =
          dist <= spec.attackRange &&
          !wallBlocksSight &&
          e.attackCooldown <= 0 &&
          (spec.isBoss || this.activeAttackTokens < MAX_ATTACK_TOKENS) &&
          Math.hypot(e.x, e.z) <= ARENA_RADIUS + 0.5;

        if (canTrigger) {
          if (!spec.isBoss) {
            e.hasToken = true;
            this.activeAttackTokens += 1;
          }
          e.state = 'windup';
          e.stateTimer = (spec.isBoss ? Math.max(0.95, spec.windupTime * 1.7) : spec.windupTime) / frozenHeartSlow;
          e.facing = desiredFacing;
          e.attackVariant = 'normal';

          const isFrogLeap = e.kind === 'plague_frog' && dist >= 2.7;
          const isChargeKind =
            e.kind === 'crow_flock' ||
            e.kind === 'possessed_deer' ||
            e.kind === 'wild_boar' ||
            e.kind === 'oathbreaker' ||
            e.kind === 'scolopendra';
          const isLeapKind =
            isFrogLeap ||
            e.kind === 'spider' ||
            e.kind === 'ash_gargoyle' ||
            e.kind === 'cinder_hound' ||
            e.kind === 'demon_dog' ||
            e.kind === 'panther' ||
            e.kind === 'wolf' ||
            e.kind === 'animal_demon' ||
            e.kind === 'frost_beast' ||
            (e.kind === 'boss_hellhound' && e.bossPattern % 2 === 0);

          if (isLeapKind) {
            e.attackVariant = 'leap';
            e.leapStartX = e.x;
            e.leapStartZ = e.z;
            e.leapTargetX = this.playerX;
            e.leapTargetZ = this.playerZ;
            e.telegraphRing = this.createGroundTelegraphRing(
              e.leapTargetX,
              e.leapTargetZ,
              e.kind === 'boss_hellhound'
                ? 3.8
                : e.kind === 'cinder_hound' || e.kind === 'demon_dog'
                ? 1.7
                : e.kind === 'plague_frog'
                ? 1.25
                : 1.35,
              e.kind === 'boss_hellhound' || e.kind === 'cinder_hound' || e.kind === 'demon_dog'
                ? 0xf97316
                : e.kind === 'frost_beast'
                ? 0x38bdf8
                : 0x84cc16
            );
          } else if (e.kind === 'plague_frog') {
            e.attackVariant = 'tongue';
            e.telegraphRing = this.createGroundLineTelegraph(e.x, e.z, e.facing, 4.2, 0.65, 0xf43f5e);
          } else if (isChargeKind) {
            e.attackVariant = 'charge';
            e.chargeDirX = Math.sin(e.facing);
            e.chargeDirZ = Math.cos(e.facing);
            e.chargeSpeed =
              e.kind === 'scolopendra' ? 10.5 : e.kind === 'crow_flock' ? 23.0 : e.kind === 'oathbreaker' ? 21.0 : 19.0;
            e.chargeHitDone = false;
            e.telegraphRing = this.createGroundLineTelegraph(
              e.x,
              e.z,
              e.facing,
              spec.attackRange,
              e.kind === 'crow_flock' ? 0.72 : 0.92,
              e.kind === 'oathbreaker' ? 0x38bdf8 : e.kind === 'scolopendra' ? 0xef4444 : 0xf97316
            );
          } else if (e.kind === 'zombie_bomber' || e.kind === 'demon_suicider' || e.kind === 'frost_suicider') {
            e.telegraphRing = this.createGroundTelegraphRing(
              e.x,
              e.z,
              3.3,
              e.kind === 'frost_suicider' ? 0x38bdf8 : e.kind === 'demon_suicider' ? 0xf97316 : 0xa3e635
            );
          } else if (e.kind === 'robot_tesla') {
            e.telegraphRing = this.createGroundTelegraphRing(e.x, e.z, 4.0, 0x38bdf8);
          } else if (spec.isBoss) {
            const satanPhase = e.kind === 'boss_satan' ? this.satanPart : 0;
            if (e.kind === 'boss_satan' && (satanPhase === 1 || satanPhase === 5)) {
              if (satanPhase === 5 && e.bossPattern % 2 === 1) {
                e.telegraphRing = this.createGroundTelegraphRing(this.playerX, this.playerZ, 2.9, 0xfacc15);
              } else if (satanPhase === 1 && e.bossPattern % 2 === 0) {
                e.telegraphRing = this.createGroundTelegraphRing(e.x, e.z, 7.2, 0xe11d48);
              } else {
                e.telegraphRing = this.createGroundLineTelegraph(
                  e.x, e.z, e.facing,
                  satanPhase === 5 ? 11.5 : 8.3,
                  satanPhase === 5 ? 1.25 : 1.0,
                  satanPhase === 5 ? 0xfacc15 : 0xe11d48
                );
              }
            } else if (e.kind === 'boss_zombie') {
              if (e.bossPattern % 2 === 0) {
                e.telegraphRing = this.createGroundTelegraphRing(e.x, e.z, 6.6, 0x84cc16);
              } else if (e.hp < e.maxHp * 0.58) {
                e.telegraphRing = this.createGroundTelegraphRing(this.playerX, this.playerZ, 2.1, 0x84cc16);
              } else {
                e.telegraphRing = this.createGroundLineTelegraph(e.x, e.z, e.facing, 10.5, 2.6, 0x84cc16);
              }
            } else if (e.kind === 'boss_skeleton3') {
              e.telegraphRing = e.bossPattern % 3 === 0
                ? this.createGroundLineTelegraph(e.x, e.z, e.facing, 10.5, 2.8, 0x4ade80)
                : this.createGroundTelegraphRing(e.x, e.z, e.bossPattern % 3 === 1 ? 7.6 : 6.8, 0x4ade80);
            } else if (e.kind === 'boss_golem') {
              e.telegraphRing = e.bossPattern % 2 === 0
                ? this.createGroundLineTelegraph(e.x, e.z, e.facing, 10.5, 2.8, 0xff5500)
                : this.createGroundTelegraphRing(e.x, e.z, 7.4, 0xff5500);
            } else if (e.kind === 'boss_satan' && (satanPhase === 2 || satanPhase === 3)) {
              const radius = satanPhase === 2 ? 2.8 : 2.6;
              const color = satanPhase === 2 ? 0xe11d48 : 0xa855f7;
              e.telegraphRing = this.createGroundTelegraphRing(this.playerX, this.playerZ, radius, color);
            } else if (e.kind === 'boss_satan' && satanPhase === 4) {
              e.telegraphRing = this.createGroundCrossTelegraph(this.playerX, this.playerZ, 5.2, 2.0, 0xa855f7);
            } else if (e.kind === 'boss_guardian') {
              if (e.bossPattern % 3 === 1) {
                e.telegraphRing = this.createGroundLineTelegraph(e.x, e.z, e.facing, 12.5, 0.95, 0x94a3b8);
              } else if (e.bossPattern % 3 === 2) {
                const ally = this.enemies.find((x) => x.id !== e.id && x.state !== 'ko');
                const lx = this.guardianLantern.active ? e.x - 3.0 : ally ? ally.x : e.x * 0.45;
                const lz = this.guardianLantern.active ? e.z + 2.0 : ally ? ally.z : e.z * 0.45;
                e.telegraphRing = this.createGroundTelegraphRing(lx, lz, 1.75, 0x38bdf8);
              } else {
                e.telegraphRing = this.createGroundTelegraphRing(e.x, e.z, 7.2, 0x38bdf8);
              }
            } else if (e.kind === 'boss_dragon' || e.kind === 'boss_cain') {
              const dragon = e.kind === 'boss_dragon';
              const color = dragon ? 0xf97316 : 0xef4444;
              if (e.bossPattern % 3 === 1) {
                e.telegraphRing = this.createGroundTelegraphRing(this.playerX, this.playerZ, 2.7, color);
              } else if (!dragon && e.bossPattern % 3 === 2) {
                e.telegraphRing = this.createGroundLineTelegraph(e.x, e.z, e.facing, 9.0, 0.9, color);
              } else {
                const radius = dragon
                  ? e.bossPattern % 3 === 2 ? 8.2 : 7.2
                  : 6.8;
                e.telegraphRing = this.createGroundTelegraphRing(e.x, e.z, radius, color);
              }
            } else {
              e.telegraphRing = this.createGroundTelegraphRing(e.x, e.z, Math.max(4.4, spec.radius * 1.65), MAPS[this.mapId].accentHex);
            }
          } else if (
            (e.kind === 'robot_sniper' || e.kind === 'skeleton_archer' || e.kind === 'frost_traitor') &&
            e.rig.laserLine
          ) {
            e.rig.laserLine.visible = true;
          } else if (e.kind === 'skeleton' || e.kind === 'possessed_skeleton' || e.kind === 'obsidian_sentinel') {
            e.telegraphRing = this.createGroundTelegraphRing(
              e.x + Math.sin(e.facing) * 2.8,
              e.z + Math.cos(e.facing) * 2.8,
              e.kind === 'obsidian_sentinel' ? 1.4 : 0.9,
              e.kind === 'obsidian_sentinel' ? 0xf97316 : 0xf43f5e
            );
          }
        }
      } else if (e.state === 'windup') {
        e.vx *= Math.exp(-14 * dt);
        e.vz *= Math.exp(-14 * dt);
        e.stateTimer -= dt;
        const tellPulse = Math.sin(this.clock.elapsedTime * 19) * 0.055;
        const tellStrength = spec.isBoss ? THREE.MathUtils.clamp(1 - e.stateTimer / Math.max(0.95, spec.windupTime * 1.7), 0, 1) : 0;
        e.rig.weaponArm.rotation.x = spec.isBoss ? -1.42 - tellPulse : -1.25;
        e.rig.bodyGroup.rotation.x = e.attackVariant === 'charge' || e.attackVariant === 'leap' ? -0.25 : spec.isBoss ? -0.2 - tellPulse : -0.14;
        if (spec.isBoss) {
          const pulse = Math.abs(tellPulse) + tellStrength * 0.08;
          e.rig.bodyGroup.position.y = 0.08 + pulse * 0.5;
          // Each boss loads a different body part before striking. The pose is held
          // through the final lock window, after which the facing direction commits.
          switch (e.kind) {
            case 'boss_zombie':
              e.rig.bodyGroup.rotation.x = -0.18 - tellStrength * 0.34 - pulse;
              e.rig.weaponArm.rotation.x = -1.05 - tellStrength * 0.72 - pulse;
              break;
            case 'boss_skeleton3':
              e.rig.bodyGroup.rotation.x = -0.12 - tellStrength * 0.26 - pulse;
              e.rig.weaponArm.rotation.x = -1.12 - tellStrength * 0.82 - pulse;
              e.rig.weaponArm.rotation.z = -0.12 - tellStrength * 0.24;
              break;
            case 'boss_golem':
              e.rig.weaponArm.rotation.x = -1.05 - tellStrength * 0.8 - pulse;
              e.rig.bodyGroup.rotation.x = -0.16 - tellStrength * 0.2;
              if (e.rig.coreWeakPoint) e.rig.coreWeakPoint.scale.setScalar(1 + tellStrength * 0.28 + Math.abs(tellPulse));
              break;
            case 'boss_hellhound':
              e.rig.bodyGroup.rotation.x = -0.12 - tellStrength * 0.26 - pulse;
              e.rig.weaponArm.rotation.z = -0.08 - tellStrength * 0.12;
              break;
            case 'boss_guardian':
              e.rig.weaponArm.rotation.x = -1.35 - tellStrength * 0.62 - pulse;
              e.rig.weaponArm.rotation.z = -0.18 - tellStrength * 0.12;
              if (e.rig.specialPart) e.rig.specialPart.rotation.z = Math.sin(this.clock.elapsedTime * 14) * (0.06 + tellStrength * 0.18);
              break;
            case 'boss_dragon':
              e.rig.bodyGroup.rotation.x = -0.12 - tellStrength * 0.28 - pulse;
              e.rig.weaponArm.rotation.x = -1.1 - tellStrength * 0.55;
              break;
            case 'boss_cain':
              e.rig.weaponArm.rotation.x = -1.4 - tellStrength * 0.7 - pulse;
              if (e.rig.specialPart) e.rig.specialPart.scale.setScalar(1 + tellStrength * 0.32 + Math.abs(tellPulse));
              break;
            case 'boss_satan':
              e.rig.weaponArm.rotation.x = -1.55 - tellStrength * 0.7 - pulse;
              e.rig.bodyGroup.rotation.x = -0.14 - tellStrength * 0.22;
              break;
            default:
              break;
          }
          if (e.rig.wingGroup) {
            const wind = e.kind === 'boss_satan' ? 0.55 : 0.38;
            e.rig.wingGroup.rotation.x = -0.12 - tellStrength * wind - Math.abs(tellPulse) * 1.7;
            e.rig.wingGroup.rotation.z = Math.sin(this.clock.elapsedTime * 12) * (0.04 + tellStrength * 0.09);
          }
        }
        e.rig.setHitFlash(
          Math.floor(e.stateTimer * 18) % 2 === 0,
          e.kind === 'zombie_bomber'
            ? 0xa3e635
            : e.kind === 'frost_suicider' || e.kind === 'robot_tesla' || e.kind === 'frost_traitor'
            ? 0x38bdf8
            : e.kind === 'plague_frog'
            ? 0xf43f5e
            : 0xfbbf24
        );

        if (e.kind === 'zombie_bomber' || e.kind === 'demon_suicider' || e.kind === 'frost_suicider') {
          e.squashY = 1.15 + Math.sin(e.stateTimer * 28) * 0.14;
        }
        if (spec.isBoss && e.stateTimer > 0.36) {
          e.facing += shortestAngleDiff(e.facing, desiredFacing) * Math.min(1, 2.3 * dt);
        }
        if (
          (e.kind === 'robot_sniper' || e.kind === 'skeleton_archer' || e.kind === 'frost_traitor') &&
          e.stateTimer > 0.25
        ) {
          e.facing += shortestAngleDiff(e.facing, desiredFacing) * Math.min(1, 3.2 * dt);
        }

        if (e.stateTimer <= 0) {
          e.rig.setHitFlash(false);
          e.rig.bodyGroup.rotation.x = 0;
          e.rig.bodyGroup.position.y = 0;
          e.rig.weaponArm.rotation.x = 0;
          e.rig.weaponArm.rotation.z = 0;
          if (e.rig.specialPart && e.kind === 'boss_cain') e.rig.specialPart.scale.setScalar(1);
          if (e.rig.coreWeakPoint && e.kind === 'boss_golem') e.rig.coreWeakPoint.scale.setScalar(1);
          if (e.rig.specialPart && e.kind === 'boss_guardian') e.rig.specialPart.rotation.z = 0;
          if (e.rig.wingGroup) { e.rig.wingGroup.rotation.x = 0; e.rig.wingGroup.rotation.z = 0; }
          if (e.telegraphRing) {
            this.removeAndDisposeObject(e.telegraphRing);
            e.telegraphRing = null;
          }

          if (e.attackVariant === 'leap') {
            e.state = 'leap';
            e.stateTimer = 0.28;
            if (e.kind === 'spider') {
              e.webLine = this.createWebStrandLine(e.leapStartX, e.leapStartZ, e.leapTargetX, e.leapTargetZ);
            }
          } else if (e.attackVariant === 'charge') {
            e.state = 'charge';
            e.stateTimer = e.kind === 'crow_flock' ? 0.3 : 0.38;
            e.chargeHitDone = false;
            this.spawnParticles(e.x, 0.7, e.z, 8, e.kind === 'oathbreaker' ? 0x38bdf8 : 0xe2e8f0, 5.5);
          } else if (e.kind === 'zombie_bomber' || e.kind === 'demon_suicider' || e.kind === 'frost_suicider') {
            this.detonateBomber(e);
            continue;
          } else {
            e.state = 'attack';
            e.stateTimer = 0.18;
            this.executeEnemyAttack(e);
          }
        }
      } else if (e.state === 'charge') {
        e.stateTimer -= dt;
        e.vx = e.chargeDirX * e.chargeSpeed;
        e.vz = e.chargeDirZ * e.chargeSpeed;
        e.rig.bodyGroup.rotation.x = 0.28;
        if (e.kind === 'crow_flock') {
          e.rig.bodyGroup.position.y = 0.45;
          e.rig.bodyGroup.rotation.z = Math.sin(this.clock.elapsedTime * 22) * 0.25;
        }
        if (!e.chargeHitDone) {
          const hitRad = PLAYER_RADIUS + spec.radius * 0.9;
          if (!wallBlocksSight && Math.hypot(this.playerX - e.x, this.playerZ - e.z) <= hitRad) {
            e.chargeHitDone = true;
            this.hurtPlayer(Math.round(spec.attackDamage * e.damageMult), e.x, e.z, spec.damageType, e);
            this.spawnParticles(this.playerX, 0.9, this.playerZ, 10, 0xf97316, 7);
          }
        }
        if (e.stateTimer <= 0) {
          e.rig.bodyGroup.rotation.set(0, 0, 0);
          e.rig.bodyGroup.position.y = 0;
          e.squashY = 0.82;
          e.state = 'recover';
          e.stateTimer = 0.32;
          e.attackCooldown = spec.cooldown;
          if (e.hasToken) {
            e.hasToken = false;
            this.activeAttackTokens = Math.max(0, this.activeAttackTokens - 1);
          }
        }
      } else if (e.state === 'leap') {
        e.stateTimer -= dt;
        const p = 1 - Math.max(0, e.stateTimer / 0.28);
        const next = {
          x: THREE.MathUtils.lerp(e.leapStartX, e.leapTargetX, p),
          z: THREE.MathUtils.lerp(e.leapStartZ, e.leapTargetZ, p),
        };
        const hit = this.mapId === 2
          ? firstWallHit({ x: e.x, z: e.z }, next, Math.max(0, spec.radius - 0.01), LIMBO_WALLS, this.limboUnlockedGates)
          : null;
        const t = hit ? Math.max(0, hit.t - 0.001) : 1;
        e.x += (next.x - e.x) * t;
        e.z += (next.z - e.z) * t;
        if (hit) e.stateTimer = 0;
        e.rig.bodyGroup.position.y =
          e.kind === 'cinder_hound' || e.kind === 'demon_dog' || e.kind === 'wolf'
            ? Math.sin(p * Math.PI) * 0.9
            : e.kind === 'plague_frog'
            ? Math.sin(p * Math.PI) * 1.45
            : Math.sin(p * Math.PI) * 2.1;

        if (e.stateTimer <= 0) {
          e.rig.bodyGroup.position.y = 0;
          e.squashY = 0.7;
          if (e.webLine) {
            this.scene.remove(e.webLine);
            e.webLine = null;
          }
          const hitRad =
            e.kind === 'boss_hellhound'
              ? 4.0
              : e.kind === 'cinder_hound' || e.kind === 'demon_dog'
              ? 1.85
              : e.kind === 'plague_frog'
              ? 1.35
              : 1.55;
          if (Math.hypot(this.playerX - e.x, this.playerZ - e.z) <= hitRad &&
            (this.mapId !== 2 || !firstWallHit(
              { x: e.x, z: e.z }, { x: this.playerX, z: this.playerZ }, 0, LIMBO_WALLS, this.limboUnlockedGates,
            ))) {
            this.hurtPlayer(Math.round(spec.attackDamage * e.damageMult), e.x, e.z, spec.damageType, e);
          }
          if (e.kind === 'boss_hellhound') {
            this.spawnHazardPool(e.x, e.z, 3.0, 0xf97316, 13, 4.5, false, false, false, 'magic');
            e.bossPattern += 1;
          } else if (e.kind === 'cinder_hound' || e.kind === 'demon_dog') {
            this.spawnHazardPool(e.x, e.z, 1.7, 0xf97316, 9, 3.0, false, false, false, 'magic');
          } else if (e.kind === 'plague_frog') {
            this.spawnParticles(e.x, 0.3, e.z, 10, 0x84cc16, 5.5);
          }
          e.state = 'recover';
          e.stateTimer = spec.isBoss ? (bossEnraged ? 0.62 : 0.82) : 0.26;
          e.attackCooldown = spec.cooldown * (bossEnraged ? 0.68 : 1.0);
          if (e.hasToken) {
            e.hasToken = false;
            this.activeAttackTokens = Math.max(0, this.activeAttackTokens - 1);
          }
        }
      } else if (e.state === 'attack') {
        e.rig.weaponArm.rotation.x = 0.25;
        e.rig.bodyGroup.rotation.x = 0.2;
        if ((e.kind === 'robot_pistol' || e.kind === 'robot_pyro') && e.burstShotsLeft > 0) {
          e.burstTimer -= dt;
          if (e.burstTimer <= 0) {
            e.burstShotsLeft -= 1;
            e.burstTimer = 0.14;
            const dmg = Math.round(spec.attackDamage * e.damageMult);
            if (e.kind === 'robot_pyro') {
              const offset = (e.burstShotsLeft - 1) * 0.18;
              this.fireEnemyProjectile(e, 'enemy_fire', 14, dmg, 0xf97316, offset, 'hybrid');
            } else {
              this.fireEnemyProjectile(e, 'enemy_bullet', 17, dmg, 0xfacc15, 0, 'physical');
            }
          }
        }
        e.stateTimer -= dt;
        if (e.stateTimer <= 0 && e.burstShotsLeft <= 0) {
          if (e.rig.laserLine) e.rig.laserLine.visible = false;
          e.rig.bodyGroup.rotation.x = 0;
          e.state = 'recover';
          e.stateTimer = spec.hasWeakPoint ? (spec.isBoss ? 0.95 : 0.52) : spec.isBoss ? (bossEnraged ? 0.62 : 0.82) : 0.24;
          e.attackCooldown = spec.cooldown * (bossEnraged ? 0.68 : 1.0);
          if (spec.hasWeakPoint) e.coreExposedTimer = 1.4;
          if (e.hasToken) {
            e.hasToken = false;
            this.activeAttackTokens = Math.max(0, this.activeAttackTokens - 1);
          }
        }
      } else if (e.state === 'recover') {
        e.vx *= Math.exp(-10 * dt);
        e.vz *= Math.exp(-10 * dt);
        e.rig.weaponArm.rotation.x = THREE.MathUtils.damp(e.rig.weaponArm.rotation.x, 0, 10, dt);
        e.rig.bodyGroup.rotation.x = THREE.MathUtils.damp(e.rig.bodyGroup.rotation.x, 0, 10, dt);
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      }

      if (e.state !== 'leap') {
        const previous = { x: e.x, z: e.z };
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        if (this.mapId === 2) {
          const hit = firstWallHit(previous, { x: e.x, z: e.z }, Math.max(0, spec.radius - 0.01), LIMBO_WALLS, this.limboUnlockedGates);
          if (hit) {
            const t = Math.max(0, hit.t - 0.001);
            e.x = previous.x + (e.x - previous.x) * t;
            e.z = previous.z + (e.z - previous.z) * t;
          }
        }
        for (let j = i - 1; j >= 0; j--) {
          const other = this.enemies[j];
          if (other.state === 'ko' || other.state === 'leap' || other.state === 'phase') continue;
          const sdx = e.x - other.x;
          const sdz = e.z - other.z;
          const minSep = spec.radius + ENEMY_ARCHETYPES[other.kind].radius;
          const d = Math.hypot(sdx, sdz);
          if (d > 0.001 && d < minSep) {
            if (this.mapId === 2 && firstWallHit(
              { x: e.x, z: e.z }, { x: other.x, z: other.z }, 0, LIMBO_WALLS, this.limboUnlockedGates,
            )) continue;
            const push = (minSep - d) * 0.5;
            const previousE = { x: e.x, z: e.z };
            const previousOther = { x: other.x, z: other.z };
            e.x += (sdx / d) * push;
            e.z += (sdz / d) * push;
            other.x -= (sdx / d) * push;
            other.z -= (sdz / d) * push;
            if (this.mapId === 2) {
              const eHit = firstWallHit(previousE, { x: e.x, z: e.z }, Math.max(0, spec.radius - 0.01), LIMBO_WALLS, this.limboUnlockedGates);
              const otherHit = firstWallHit(previousOther, { x: other.x, z: other.z }, Math.max(0, ENEMY_ARCHETYPES[other.kind].radius - 0.01), LIMBO_WALLS, this.limboUnlockedGates);
              if (eHit) {
                e.x = previousE.x + (e.x - previousE.x) * Math.max(0, eHit.t - 0.001);
                e.z = previousE.z + (e.z - previousE.z) * Math.max(0, eHit.t - 0.001);
              }
              if (otherHit) {
                other.x = previousOther.x + (other.x - previousOther.x) * Math.max(0, otherHit.t - 0.001);
                other.z = previousOther.z + (other.z - previousOther.z) * Math.max(0, otherHit.t - 0.001);
              }
            }
          }
        }
        if (this.mapId === 2) {
          const resolved = resolveCircleWallCollisions(
            { x: e.x, z: e.z },
            spec.radius,
            LIMBO_WALLS,
            this.limboUnlockedGates
          );
          e.x = resolved.x;
          e.z = resolved.z;
        }
        if (Math.hypot(e.x, e.z) <= ARENA_RADIUS) {
          const c = clampToArena({ x: e.x, z: e.z }, spec.radius);
          e.x = c.x;
          e.z = c.z;
        }
      }

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.facing;
      const invS = 1 / Math.sqrt(Math.max(0.5, e.squashY));
      e.rig.bodyGroup.scale.set(invS, e.squashY, invS);
    }
  }

  private detonateBomber(e: ActiveEnemy): void {
    const spec = ENEMY_ARCHETYPES[e.kind];
    soundEngine.playExplosion();
    this.spawnParticles(e.x, 0.9, e.z, 26, 0xa3e635, 9.5);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.4);
    if (Math.hypot(this.playerX - e.x, this.playerZ - e.z) <= 3.4 &&
      (this.mapId !== 2 || !firstWallHit(
        { x: e.x, z: e.z }, { x: this.playerX, z: this.playerZ }, 0, LIMBO_WALLS, this.limboUnlockedGates,
      ))) {
      this.hurtPlayer(Math.round(spec.attackDamage * e.damageMult), e.x, e.z, spec.damageType, e);
    }
    this.koEnemy(e);
  }

  private transitionSatanPart(boss: ActiveEnemy, nextPart: 1 | 2 | 3 | 4 | 5): void {
    this.satanPart = nextPart;
    if (boss.rig.specialPart) {
      boss.rig.specialPart.visible = nextPart === 3 || nextPart === 4;
    }
    boss.rig.bodyGroup.position.y = nextPart === 2 ? 1.8 : 0;
    soundEngine.playBossRoar();
    this.cameraTrauma = 0.55;
    this.spawnParticles(boss.x, 2.2, boss.z, 34, SATAN_PART_META[nextPart].colorHex, 10);
    this.setBanner(
      `${SATAN_PART_META[nextPart].name.toUpperCase()} · ${SATAN_PART_META[nextPart].subtitle.toUpperCase()}`,
      3.4
    );

    if (nextPart === 2) {
      this.spawnEnemyAt('cultist_empowered', -7.0, -5.5);
      this.spawnEnemyAt('magma_imp', 7.0, -5.5);
      this.spawnEnemyAt('demon_dog', 0.0, 5.8);
      this.setBanner('PART II · THE ABYSS OPENS · KEEP MOVING THROUGH THE FIRE RING', 3.4);
    } else if (nextPart === 3) {
      this.spawnEnemyAt('anchor_lord', -8.0, -6.0);
      this.spawnEnemyAt('anchor_lord', 8.0, -6.0);
      this.spawnEnemyAt('anchor_lord', 0.0, 8.5);
      this.spawnEnemyAt('possessed_skeleton', -5.5, 7.5);
      this.spawnEnemyAt('skeleton_archer', 5.5, 7.5);
    } else if (nextPart === 4) {
      this.satanAltarsLit = [false, false, false, false];
      this.objectiveTitle = 'Break the Four Altar Circuits';
      this.ritualProgress = 0;
      this.ritualRequired = 12;
      for (let i = 0; i < SATAN_ALTAR_POSITIONS.length; i++) {
        const pos = SATAN_ALTAR_POSITIONS[i];
        if (this.arena.satanAltars?.[i]) {
          this.arena.satanAltars[i].visible = true;
        }
        const nodeMesh = createRitualNodeMesh(0xa855f7, false);
        nodeMesh.position.set(pos.x, 0, pos.z);
        this.scene.add(nodeMesh);
        this.objectiveNodes.push({
          id: this.nextEntityId++,
          kind: 'satan_altar',
          x: pos.x,
          z: pos.z,
          title: `Ritual Seal Altar ${i + 1}/4`,
          subtitle: 'PARRY [F] → STRIKE [J] → DASH [SPACE] · repeat in order',
          actionLabel: '[F] Ring Bell',
          accentHex: '#a855f7',
          completed: false,
          sequenceProgress: 0,
          mesh: nodeMesh,
        });
      }
      this.spawnEnemyAt('plague_archon', -7.5, -6.0);
      this.spawnEnemyAt('high_demon', 7.5, -6.0);
      this.spawnEnemyAt('cultist_dagger', 0.0, 8.0);
    } else if (nextPart === 5) {
      if (this.arena.abyssRing) {
        this.arena.abyssRing.visible = true;
      }
      this.spawnEnemyAt('demon_suicider', -7, -4);
      this.spawnEnemyAt('demon_suicider', 7, -4);
      this.spawnEnemyAt('high_demon', 0, 8.5);
    }
    this.emitHud();
  }

  private executeEnemyAttack(e: ActiveEnemy): void {
    if (this.mapId === 2 && firstWallHit(
      { x: e.x, z: e.z }, { x: this.playerX, z: this.playerZ }, 0, LIMBO_WALLS, this.limboUnlockedGates,
    )) return;
    const spec = ENEMY_ARCHETYPES[e.kind];
    const dmg = Math.round(spec.attackDamage * e.damageMult);
    const fx = Math.sin(e.facing);
    const fz = Math.cos(e.facing);

    if (e.kind === 'plague_frog') {
      // Tongue whip attack in a tight narrow line directly in front of frog!
      e.tongueTimer = 0.24;
      const tipX = e.x + fx * 4.2;
      const tipZ = e.z + fz * 4.2;
      this.spawnParticles(tipX, 0.5, tipZ, 6, 0xf43f5e, 4.5);
      const dLine = distancePointToSegment2D(this.playerX, this.playerZ, e.x, e.z, tipX, tipZ);
      if (dLine <= PLAYER_RADIUS + 0.34) {
        const pull = normalize2D(e.x - this.playerX, e.z - this.playerZ);
        this.playerX += pull.x * 1.8;
        this.playerZ += pull.z * 1.8;
        this.hurtPlayer(dmg, e.x, e.z, 'magic', e);
      }
    } else if (e.kind === 'bone_construct') {
      for (const a of [-0.18, 0, 0.18]) {
        this.fireEnemyProjectile(e, 'enemy_arrow', 18, dmg, 0xe7e5e4, a, 'physical');
      }
    } else if (e.kind === 'frost_traitor') {
      this.fireEnemyProjectile(e, 'enemy_sniper', 31, dmg, 0x22d3ee, 0, 'physical');
    } else if (e.kind === 'scorpion') {
      this.spawnSlashArc(e.x, e.z, e.facing, spec.attackRange, Math.PI * 0.45, 0x84cc16);
      if (isPointInCone(e.x, e.z, e.facing, this.playerX, this.playerZ, PLAYER_RADIUS, spec.attackRange, Math.PI * 0.45)) {
        this.hurtPlayer(dmg, e.x, e.z, spec.damageType, e);
      }
      this.spawnHazardPool(e.x + fx * 1.4, e.z + fz * 1.4, 1.15, 0x84cc16, 6, 3.0, false, false, false, 'magic');
    } else if (e.kind === 'alligator') {
      this.spawnSlashArc(e.x, e.z, e.facing, spec.attackRange, Math.PI * 0.45, 0x4ade80);
      if (isPointInCone(e.x, e.z, e.facing, this.playerX, this.playerZ, PLAYER_RADIUS, spec.attackRange, Math.PI * 0.45)) {
        this.playerVx *= 0.35;
        this.playerVz *= 0.35;
        this.hurtPlayer(dmg, e.x, e.z, spec.damageType, e);
      }
    } else if (e.kind === 'dire_capybara') {
      this.spawnSlashArc(e.x, e.z, e.facing, spec.attackRange, Math.PI * 0.55, 0x4ade80);
      if (isPointInCone(e.x, e.z, e.facing, this.playerX, this.playerZ, PLAYER_RADIUS, spec.attackRange, Math.PI * 0.55)) {
        this.hurtPlayer(dmg, e.x, e.z, spec.damageType, e);
      }
      let healed = 0;
      for (const ally of this.enemies) {
        if (ally.id === e.id || ally.state === 'ko' || ENEMY_ARCHETYPES[ally.kind].isBoss) continue;
        if (ally.hp < ally.maxHp && Math.hypot(ally.x - e.x, ally.z - e.z) <= 5.5) {
          ally.hp = Math.min(ally.maxHp, ally.hp + 8);
          this.spawnDamagePopup(ally.x, 1.8, ally.z, '+8', { color: '#4ade80', fontSize: 12 });
          healed += 1;
          if (healed >= 2) break;
        }
      }
    } else if (e.kind === 'rat_swarm') {
      this.spawnSlashArc(e.x, e.z, e.facing, spec.attackRange, Math.PI * 0.48, 0xef4444);
      if (isPointInCone(e.x, e.z, e.facing, this.playerX, this.playerZ, PLAYER_RADIUS, spec.attackRange, Math.PI * 0.48)) {
        this.hurtPlayer(dmg, e.x, e.z, spec.damageType, e);
      }
    } else if (
      e.kind === 'zombie_sword' ||
      e.kind === 'zombie_club' ||
      e.kind === 'wraith' ||
      e.kind === 'void_reaper' ||
      e.kind === 'magma_slime' ||
      e.kind === 'magma_mite' ||
      e.kind === 'cultist_dagger' ||
      e.kind === 'frost_undead'
    ) {
      const col =
        e.kind === 'void_reaper'
          ? 0x22c55e
          : e.kind === 'wraith'
          ? 0xa855f7
          : e.kind.startsWith('frost')
          ? 0x38bdf8
          : 0xef4444;
      const arc = e.kind === 'zombie_club' ? Math.PI * 0.62 : Math.PI * 0.54;
      this.spawnSlashArc(e.x, e.z, e.facing, spec.attackRange, arc, col);
      if (isPointInCone(e.x, e.z, e.facing, this.playerX, this.playerZ, PLAYER_RADIUS, spec.attackRange, arc)) {
        this.hurtPlayer(dmg, e.x, e.z, spec.damageType, e);
      }
    } else if (
      e.kind === 'stone_construct' ||
      e.kind === 'hell_knight' ||
      e.kind === 'abyss_brute' ||
      e.kind === 'demon_tyrant' ||
      e.kind === 'frost_tyrant' ||
      e.kind === 'abyss_paladin'
    ) {
      const dist = Math.hypot(this.playerX - e.x, this.playerZ - e.z);
      const col = e.kind === 'frost_tyrant' ? 0x38bdf8 : e.kind === 'stone_construct' ? 0x94a3b8 : 0xe11d48;
      if (dist <= spec.attackRange || e.kind === 'stone_construct' || e.kind === 'hell_knight' || e.kind === 'abyss_brute') {
        const slamRange = Math.min(spec.attackRange, 3.6);
        this.spawnSlashArc(e.x, e.z, e.facing, slamRange, Math.PI * 0.62, col);
        if (isPointInCone(e.x, e.z, e.facing, this.playerX, this.playerZ, PLAYER_RADIUS, slamRange, Math.PI * 0.62)) {
          this.hurtPlayer(dmg, e.x, e.z, spec.damageType, e);
        }
      } else {
        this.fireEnemyProjectile(e, 'enemy_paladin_wave', 17, dmg, col, 0, spec.damageType);
      }
    } else if (e.kind === 'high_demon') {
      const dist = Math.hypot(this.playerX - e.x, this.playerZ - e.z);
      if (dist <= 2.9) {
        this.spawnSlashArc(e.x, e.z, e.facing, 2.9, Math.PI * 0.6, 0xef4444);
        if (isPointInCone(e.x, e.z, e.facing, this.playerX, this.playerZ, PLAYER_RADIUS, 2.9, Math.PI * 0.6)) {
          this.hurtPlayer(dmg, e.x, e.z, 'hybrid', e);
        }
      } else {
        for (const a of [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5]) {
          this.fireEnemyProjectile(e, 'enemy_fire', 16, Math.round(dmg * 0.85), 0xf97316, a, 'magic');
        }
      }
    } else if (e.kind === 'anchor_lord') {
      const dist = Math.hypot(this.playerX - e.x, this.playerZ - e.z);
      if (dist <= 3.3) {
        this.spawnSlashArc(e.x, e.z, e.facing, 3.3, Math.PI * 0.65, 0xa855f7);
        if (isPointInCone(e.x, e.z, e.facing, this.playerX, this.playerZ, PLAYER_RADIUS, 3.3, Math.PI * 0.65)) {
          this.hurtPlayer(dmg, e.x, e.z, 'physical', e);
        }
      } else {
        this.spawnSlashArc(e.x, e.z, e.facing, 8.0, 0.28, 0xa855f7);
        const dLine = distancePointToSegment2D(this.playerX, this.playerZ, e.x, e.z, e.x + fx * 8.0, e.z + fz * 8.0);
        if (dLine <= PLAYER_RADIUS + 0.55) {
          const pull = normalize2D(e.x - this.playerX, e.z - this.playerZ);
          this.playerX += pull.x * 3.0;
          this.playerZ += pull.z * 3.0;
          this.hurtPlayer(dmg, e.x, e.z, 'physical', e);
        }
      }
    } else if (e.kind === 'skeleton' || e.kind === 'possessed_skeleton' || e.kind === 'obsidian_sentinel') {
      const range = spec.attackRange;
      this.spawnSlashArc(
        e.x,
        e.z,
        e.facing,
        range,
        e.kind === 'obsidian_sentinel' ? 0.55 : 0.25,
        e.kind === 'obsidian_sentinel' ? 0xf97316 : 0xf43f5e
      );
      const dLine = distancePointToSegment2D(this.playerX, this.playerZ, e.x, e.z, e.x + fx * range, e.z + fz * range);
      if (dLine <= PLAYER_RADIUS + (e.kind === 'obsidian_sentinel' ? 1.15 : 0.55)) {
        this.hurtPlayer(dmg, e.x, e.z, spec.damageType, e);
      }
    } else if (e.kind === 'robot_tesla') {
      this.spawnSlashArc(e.x, e.z, e.facing, 4.0, Math.PI * 2, 0x38bdf8);
      this.spawnParticles(e.x, 1.4, e.z, 16, 0x38bdf8, 8);
      soundEngine.playMagicZap();
      if (Math.hypot(this.playerX - e.x, this.playerZ - e.z) <= 4.0) {
        this.hurtPlayer(dmg, e.x, e.z, 'magic', e);
      }
    } else if (e.kind === 'skeleton_archer') {
      this.fireEnemyProjectile(e, 'enemy_arrow', 22, dmg, 0xa78bfa, 0, 'physical');
    } else if (e.kind === 'cultist' || e.kind === 'cultist_empowered' || e.kind === 'cult_spirit') {
      this.fireEnemyProjectile(
        e,
        'enemy_bullet',
        16,
        dmg,
        e.kind === 'cult_spirit' ? 0x67e8f9 : 0x8b5cf6,
        0,
        'magic'
      );
      if (e.kind === 'cultist_empowered') {
        this.fireEnemyProjectile(e, 'enemy_bullet', 16, dmg, 0xc084fc, 0.22, 'magic');
      }
    } else if (e.kind === 'wisp_lantern' || e.kind === 'evil_spirit' || e.kind === 'phantom_fox' || e.kind === 'wailing_shade') {
      this.fireEnemyProjectile(
        e,
        'enemy_wisp',
        13,
        dmg,
        e.kind === 'wailing_shade' ? 0x67e8f9 : 0x5eead4,
        0,
        'magic',
        true
      );
    } else if (e.kind === 'angered_spirit' || e.kind === 'vengeful_spirit' || e.kind === 'bitter_spirit') {
      const spread = e.kind === 'angered_spirit' ? [0] : [-0.18, 0.18];
      for (const a of spread) {
        this.fireEnemyProjectile(e, 'enemy_green_orb', 15, dmg, 0x38bdf8, a, 'magic', e.kind === 'vengeful_spirit');
      }
    } else if (e.kind === 'bog_shaman') {
      this.fireEnemyProjectile(e, 'enemy_blight', 14, dmg, 0xa3e635, 0, 'magic');
    } else if (e.kind === 'hell_warlock' || e.kind === 'tempter' || e.kind === 'frost_tempter' || e.kind === 'demon_lord') {
      const col = e.kind === 'frost_tempter' ? 0x38bdf8 : 0xf97316;
      for (const a of [-0.24, 0, 0.24]) {
        this.fireEnemyProjectile(e, 'enemy_fire', 17, dmg, col, a, 'magic');
      }
    } else if (e.kind === 'spectral_banshee') {
      for (const a of [-0.22, 0, 0.22]) {
        this.fireEnemyProjectile(e, 'enemy_green_orb', 15, dmg, 0x6ee7b7, a, 'magic');
      }
    } else if (e.kind === 'plague_alchemist') {
      this.fireEnemyProjectile(e, 'enemy_flask', 15, dmg, 0x4ade80, 0, 'magic');
      let healed = 0;
      for (const ally of this.enemies) {
        if (ally.id === e.id || ally.state === 'ko' || ENEMY_ARCHETYPES[ally.kind].isBoss) continue;
        if (ally.hp < ally.maxHp && Math.hypot(ally.x - e.x, ally.z - e.z) <= 6.5) {
          ally.hp = Math.min(ally.maxHp, ally.hp + 12);
          this.spawnDamagePopup(ally.x, 1.9, ally.z, '+12', { color: '#4ade80', fontSize: 13 });
          this.spawnParticles(ally.x, 1.0, ally.z, 6, 0x4ade80, 4);
          healed += 1;
          if (healed >= 2) break;
        }
      }
    } else if (e.kind === 'imp' || e.kind === 'magma_imp') {
      this.fireEnemyProjectile(e, 'enemy_fire', 17, dmg, e.kind === 'magma_imp' ? 0xff5500 : 0xf97316, 0, 'magic');
    } else if (e.kind === 'plague_archon') {
      for (const a of [-0.22, 0, 0.22]) {
        this.fireEnemyProjectile(e, 'enemy_green_orb', 16, dmg, 0x4ade80, a, 'magic');
      }
    } else if (e.kind === 'spider_spitter') {
      this.fireEnemyProjectile(e, 'enemy_acid', 15, dmg, 0x84cc16, 0, 'magic');
    } else if (e.kind === 'robot_pistol' || e.kind === 'robot_pyro') {
      e.burstShotsLeft = 3;
      e.burstTimer = 0;
      e.stateTimer = 0.45;
    } else if (e.kind === 'robot_sniper') {
      this.fireEnemyProjectile(e, 'enemy_sniper', 34, dmg, 0xf43f5e, 0, 'physical');
    } else if (spec.isBoss) {
      this.executeBossAttack(e, dmg);
    }
  }

  private executeBossAttack(boss: ActiveEnemy, dmg: number): void {
    const p = boss.bossPattern;
    boss.bossPattern += 1;
    const phase2 = boss.hp < boss.maxHp * 0.58;

    if (boss.kind === 'boss_zombie') {
      if (p % 2 === 0) {
        this.spawnSlashArc(boss.x, boss.z, boss.facing, 6.6, Math.PI * 2, 0xa3e635);
        this.spawnParticles(boss.x, 0.6, boss.z, 28, 0x84cc16, 11);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.42);
        if (Math.hypot(this.playerX - boss.x, this.playerZ - boss.z) <= 6.6) {
          this.hurtPlayer(dmg, boss.x, boss.z, 'physical', boss);
        }
        if (phase2) {
          for (let i = 0; i < 6; i++) {
            this.fireEnemyProjectile(boss, 'enemy_acid', 16, Math.round(dmg * 0.72), 0x84cc16, (i / 6) * Math.PI * 2, 'magic');
          }
        }
        if (this.enemies.length < 4) {
          this.spawnEnemyAt(phase2 ? 'zombie_bomber' : 'zombie_club', boss.x + 3.2, boss.z);
        }
      } else {
        for (const off of [-0.4, -0.2, 0, 0.2, 0.4]) {
          this.fireEnemyProjectile(boss, 'enemy_acid', 17, Math.round(dmg * 0.78), 0x84cc16, off, 'magic');
        }
        if (phase2) {
          this.spawnHazardPool(this.playerX, this.playerZ, 2.1, 0x84cc16, Math.round(dmg * 0.65), 4.0, false, false, false, 'magic');
        }
      }
    } else if (boss.kind === 'boss_hellhound') {
      for (let i = -3; i <= 3; i++) {
        this.fireEnemyProjectile(boss, 'enemy_fire', 20, Math.round(dmg * 0.78), 0xf97316, i * 0.14, 'magic');
      }
      if (phase2) {
        this.spawnHazardPool(this.playerX, this.playerZ, 2.2, 0xf97316, Math.round(dmg * 0.7), 4.0, false, false, false, 'magic');
      }
      if (this.enemies.length < (phase2 ? 5 : 4)) {
        this.spawnEnemyAt(phase2 ? 'demon_dog' : 'cultist_empowered', boss.x + 3.2, boss.z);
      }
    } else if (boss.kind === 'boss_guardian') {
      if (p % 3 === 0) {
        this.spawnSlashArc(boss.x, boss.z, boss.facing, 7.2, Math.PI * 2, 0x38bdf8);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.4);
        if (Math.hypot(this.playerX - boss.x, this.playerZ - boss.z) <= 7.2) {
          this.hurtPlayer(dmg, boss.x, boss.z, 'physical', boss);
        }
      } else if (p % 3 === 1) {
        this.spawnSlashArc(boss.x, boss.z, boss.facing, 12.5, 0.42, 0x94a3b8);
        if (isPointInCone(boss.x, boss.z, boss.facing, this.playerX, this.playerZ, PLAYER_RADIUS, 12.5, 0.65)) {
          const pull = normalize2D(boss.x - this.playerX, boss.z - this.playerZ);
          this.playerX += pull.x * 4.2;
          this.playerZ += pull.z * 4.2;
          this.hurtPlayer(Math.round(dmg * 0.75), boss.x, boss.z, 'physical', boss);
          this.setBanner('CHAIN HOOK PULL!', 1.4);
        }
      } else {
        if (!this.guardianLantern.active) {
          const ally = this.enemies.find((x) => x.id !== boss.id && x.state !== 'ko');
          const lx = ally ? ally.x : boss.x * 0.45;
          const lz = ally ? ally.z : boss.z * 0.45;
          const mesh = createGuardianLanternMesh();
          mesh.position.set(lx, 0, lz);
          this.scene.add(mesh);
          this.guardianLantern = { active: true, x: lx, z: lz, life: 8.5, mesh };
          this.setBanner('GUARDIAN THREW SPIRIT LANTERN · SHOOT IT FOR CRIT!', 2.6);
        }
        if (this.enemies.length < (phase2 ? 5 : 4)) {
          this.spawnEnemyAt(phase2 ? 'vengeful_spirit' : 'angered_spirit', boss.x - 3.0, boss.z + 2.0);
        }
      }
    } else if (boss.kind === 'boss_dragon') {
      if (p % 3 === 0) {
        this.spawnSlashArc(boss.x, boss.z, boss.facing, 7.2, Math.PI * 1.15, 0xf97316);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.42);
        if (isPointInCone(boss.x, boss.z, boss.facing, this.playerX, this.playerZ, PLAYER_RADIUS, 7.2, Math.PI * 1.15)) {
          this.hurtPlayer(dmg, boss.x, boss.z, 'physical', boss);
        }
      } else if (p % 3 === 1) {
        for (let i = -4; i <= 4; i++) {
          this.fireEnemyProjectile(boss, 'enemy_fire', 20, Math.round(dmg * 0.8), 0xf97316, i * 0.13, 'magic');
        }
        this.spawnHazardPool(this.playerX, this.playerZ, 2.4, 0xf97316, Math.round(dmg * 0.65), 1.1, true, false, false, 'magic');
      } else {
        this.spawnSlashArc(boss.x, boss.z, boss.facing, 8.2, Math.PI * 2, 0xdc2626);
        if (Math.hypot(this.playerX - boss.x, this.playerZ - boss.z) <= 8.2) {
          this.hurtPlayer(Math.round(dmg * 0.85), boss.x, boss.z, 'hybrid', boss);
        }
        if (this.enemies.length < 4) {
          this.spawnEnemyAt('animal_demon', boss.x - 3.4, boss.z);
        }
      }
    } else if (boss.kind === 'boss_cain') {
      if (p % 3 === 0) {
        this.spawnSlashArc(boss.x, boss.z, boss.facing, 6.8, Math.PI * 1.2, 0xef4444);
        if (isPointInCone(boss.x, boss.z, boss.facing, this.playerX, this.playerZ, PLAYER_RADIUS, 6.8, Math.PI * 1.2)) {
          this.hurtPlayer(dmg, boss.x, boss.z, 'physical', boss);
        }
      } else if (p % 3 === 1) {
        const count = phase2 ? 12 : 8;
        for (let i = 0; i < count; i++) {
          this.fireEnemyProjectile(boss, 'enemy_green_orb', 18, Math.round(dmg * 0.78), 0x38bdf8, (i / count) * Math.PI * 2, 'magic');
        }
        this.spawnHazardPool(this.playerX, this.playerZ, 2.6, 0x38bdf8, Math.round(dmg * 0.75), 1.05, true, false, false, 'magic');
      } else {
        if (this.enemies.length < 5) {
          this.spawnEnemyAt('frost_traitor', boss.x + 3.2, boss.z);
        }
        for (const off of [-0.3, 0, 0.3]) {
          this.fireEnemyProjectile(boss, 'enemy_paladin_wave', 20, Math.round(dmg * 0.85), 0xef4444, off, 'hybrid');
        }
      }
    } else if (boss.kind === 'boss_golem') {
      if (p % 2 === 0) {
        for (const off of [-0.4, -0.2, 0, 0.2, 0.4]) {
          this.fireEnemyProjectile(boss, 'enemy_boulder', 18, dmg, 0xff5500, off, 'physical');
        }
      } else {
        this.spawnSlashArc(boss.x, boss.z, boss.facing, 7.4, Math.PI * 2, 0xff5500);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
        if (Math.hypot(this.playerX - boss.x, this.playerZ - boss.z) <= 7.4) {
          this.hurtPlayer(dmg, boss.x, boss.z, 'physical', boss);
        }
        if (phase2) {
          for (let i = 0; i < 8; i++) {
            this.fireEnemyProjectile(boss, 'enemy_fire', 17, Math.round(dmg * 0.75), 0xff5500, (i / 8) * Math.PI * 2, 'magic');
          }
        }
        if (this.enemies.length < 4) {
          this.spawnEnemyAt('ash_gargoyle', boss.x - 3.4, boss.z);
        }
      }
    } else if (boss.kind === 'boss_skeleton3') {
      if (p % 3 === 0) {
        for (let i = -3; i <= 3; i++) {
          this.fireEnemyProjectile(boss, 'enemy_green_orb', 19, Math.round(dmg * 0.82), 0x4ade80, i * 0.14, 'magic');
        }
      } else if (p % 3 === 1) {
        const count = phase2 ? 14 : 10;
        for (let i = 0; i < count; i++) {
          this.fireEnemyProjectile(boss, 'enemy_green_orb', 16, Math.round(dmg * 0.78), 0x22c55e, (i / count) * Math.PI * 2, 'magic');
        }
      } else {
        this.spawnSlashArc(boss.x, boss.z, boss.facing, 6.8, Math.PI * 1.25, 0x4ade80);
        if (Math.hypot(this.playerX - boss.x, this.playerZ - boss.z) <= 6.8) {
          this.hurtPlayer(dmg, boss.x, boss.z, 'hybrid', boss);
        }
        if (this.enemies.length < 5) {
          this.spawnEnemyAt(phase2 ? 'void_reaper' : 'skeleton_archer', boss.x - 3.2, boss.z);
        }
      }
    } else if (boss.kind === 'boss_satan') {
      if (this.satanPart === 1) {
        if (p % 2 === 0) {
          this.spawnSlashArc(boss.x, boss.z, boss.facing, 7.2, Math.PI * 1.15, 0xe11d48);
          if (Math.hypot(this.playerX - boss.x, this.playerZ - boss.z) <= 7.2) {
            this.hurtPlayer(dmg, boss.x, boss.z, 'physical', boss);
          }
        } else {
          for (let i = -2; i <= 2; i++) {
            this.fireEnemyProjectile(boss, 'enemy_fire', 20, Math.round(dmg * 0.78), 0xf97316, i * 0.16, 'magic');
          }
        }
      } else if (this.satanPart === 2) {
        const count = 12;
        for (let i = 0; i < count; i++) {
          this.fireEnemyProjectile(boss, 'enemy_fire', 17, Math.round(dmg * 0.72), 0xf97316, (i / count) * Math.PI * 2 + p * 0.35, 'magic');
        }
        // One clearly marked impact zone keeps the phase threatening without
        // adding untelegraphed random pools behind the projectile barrage.
        this.spawnHazardPool(this.playerX, this.playerZ, 2.8, 0xe11d48, Math.round(dmg * 0.85), 1.15, true, false, false, 'magic');
      } else if (this.satanPart === 3) {
        const count = 10;
        for (let i = 0; i < count; i++) {
          this.fireEnemyProjectile(boss, 'enemy_fire', 17, Math.round(dmg * 0.74), 0xa855f7, (i / count) * Math.PI * 2 + p * 0.25, 'magic');
        }
        this.spawnHazardPool(this.playerX, this.playerZ, 2.6, 0xa855f7, Math.round(dmg * 0.82), 1.0, true, false, false, 'magic');
      } else if (this.satanPart === 4) {
        // The Architect draws four staggered lanes; open gaps are safe while the altar circuits are active.
        const lanes = [[-5.2, 0], [5.2, 0], [0, -5.2], [0, 5.2]];
        const shift = p % 2 === 0 ? 1 : -1;
        for (let i = 0; i < lanes.length; i++) {
          const lane = lanes[i];
          this.spawnHazardPool(
            this.playerX + (lane[0] ?? 0) * shift,
            this.playerZ + (lane[1] ?? 0) * shift,
            2.0,
            0xa855f7,
            Math.round(dmg * 0.72),
            1.15,
            true,
            false,
            false,
            'magic'
          );
        }
        for (const angle of [-0.22, 0, 0.22]) {
          this.fireEnemyProjectile(boss, 'enemy_fire', 21, Math.round(dmg * 0.7), 0xc084fc, angle, 'magic');
        }
      } else {
        // Part 5: The True Devil alternates a committed rush with a marked arena burst.
        if (p % 2 === 0) {
          const dash = normalize2D(this.playerX - boss.x, this.playerZ - boss.z);
          boss.vx += dash.x * 18;
          boss.vz += dash.z * 18;
          this.spawnSlashArc(boss.x, boss.z, boss.facing, 7.6, Math.PI * 1.35, 0xfacc15);
          const impactX = boss.x + dash.x * 4.6;
          const impactZ = boss.z + dash.z * 4.6;
          this.spawnHazardPool(impactX, impactZ, 2.35, 0xfacc15, Math.round(dmg * 0.78), 1.1, true, false, false, 'magic');
          if (Math.hypot(this.playerX - boss.x, this.playerZ - boss.z) <= 7.6) {
            this.hurtPlayer(Math.round(dmg * 1.05), boss.x, boss.z, 'hybrid', boss);
          }
          for (const offset of [-0.22, 0, 0.22]) {
            this.fireEnemyProjectile(boss, 'enemy_fire', 20, Math.round(dmg * 0.58), 0xe11d48, offset, 'magic');
          }
        } else {
          // The gold circle shown during anticipation is the center of this burst.
          this.spawnHazardPool(this.playerX, this.playerZ, 2.9, 0xfacc15, Math.round(dmg * 0.82), 1.2, true, false, false, 'magic');
          const count = 16;
          for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + p * 0.17;
            this.fireEnemyProjectile(boss, 'enemy_fire', 17, Math.round(dmg * 0.72), 0xe11d48, angle - boss.facing, 'magic');
          }
          if (this.enemies.filter((enemy) => enemy.state !== 'ko').length < 5) {
            this.spawnEnemyAt('demon_suicider', boss.x + 3.8, boss.z - 2.2);
          }
        }
      }
    }
  }

  private fireEnemyProjectile(
    e: ActiveEnemy,
    kind: ProjectileKind,
    speed: number,
    damage: number,
    color: number,
    angleOffset: number,
    damageType: DamageType,
    homing = false
  ): void {
    const spec = ENEMY_ARCHETYPES[e.kind];
    const spawnOffset = spec.isBoss ? spec.radius + 0.35 : 1.1;
    const a = e.facing + angleOffset;
    const fx = Math.sin(a);
    const fz = Math.cos(a);
    this.spawnProjectile({
      fromPlayer: false,
      kind,
      damageType,
      x: e.x + fx * spawnOffset,
      z: e.z + fz * spawnOffset,
      dirX: fx,
      dirZ: fz,
      speed,
      damage,
      knockback: 4,
      life: kind === 'enemy_acid' || kind === 'enemy_boulder' || kind === 'enemy_blight' || kind === 'enemy_flask'
        ? 0.65
        : kind === 'enemy_wisp'
        ? 1.9
        : 1.4,
      pierce: false,
      bouncesLeft: 0,
      homing,
      color,
    });
    soundEngine.playAttack(kind === 'enemy_sniper' ? 'sniper' : kind === 'enemy_arrow' ? 'crossbow' : 'pistol', false);
  }

  private removeAndDisposeObject(root: THREE.Object3D): void {
    this.scene.remove(root);
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) material.dispose();
    });
  }

  private resolveHazardGround(x: number, z: number): { point: THREE.Vector3; normal: THREE.Vector3 } {
    this.arena.group.updateMatrixWorld(true);
    this.bloodRaycaster.set(new THREE.Vector3(x, 48, z), new THREE.Vector3(0, -1, 0));
    this.bloodRaycaster.near = 0;
    this.bloodRaycaster.far = 96;
    const hit = this.bloodRaycaster.intersectObjects(this.arena.bloodGrounds, false)[0];
    if (hit?.face) {
      const normal = hit.face.normal.clone().applyNormalMatrix(
        new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)
      ).normalize();
      return { point: hit.point.clone().addScaledVector(normal, 0.045), normal };
    }
    return { point: new THREE.Vector3(x, 0.08, z), normal: new THREE.Vector3(0, 1, 0) };
  }

  private spawnHazardPool(
    x: number,
    z: number,
    radius: number,
    colorHex: number,
    damage: number,
    life: number,
    isMeteor: boolean,
    fromPlayer = false,
    chill = false,
    damageType: DamageType = 'magic'
  ): void {
    const c = clampToArena({ x, z }, radius);
    if (this.hazards.length >= 12) {
      const oldest = this.hazards.shift();
      if (oldest) this.removeAndDisposeObject(oldest.mesh);
    }
    const mesh = createAcidPoolMesh(radius, colorHex);
    const ground = this.resolveHazardGround(c.x, c.z);
    mesh.position.copy(ground.point);
    mesh.quaternion.setFromUnitVectors(_up, ground.normal);
    this.scene.add(mesh);
    this.spawnParticles(c.x, ground.point.y + 0.12, c.z, isMeteor ? 18 : 10, colorHex, isMeteor ? 5.6 : 3.8);
    this.spawnGroundBurst(c.x, ground.point.y + 0.08, c.z, colorHex, isMeteor ? 14 : 8, isMeteor ? 5.2 : 3.1);
    this.hazards.push({
      x: c.x,
      z: c.z,
      radius,
      life,
      tickTimer: isMeteor ? life : 0.2,
      damage,
      damageType,
      fromPlayer,
      chill,
      isMeteor,
      detonated: false,
      colorHex,
      particleTimer: 0.08,
      groundY: ground.point.y,
      mesh,
    });
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      h.particleTimer -= dt;
      if (h.particleTimer <= 0 && h.life > 0) {
        h.particleTimer = h.isMeteor ? 0.16 : 0.28;
        const angle = Math.random() * Math.PI * 2;
        const edge = h.radius * (0.55 + Math.random() * 0.35);
        const px = h.x + Math.cos(angle) * edge;
        const pz = h.z + Math.sin(angle) * edge;
        this.spawnParticles(px, h.groundY + 0.14, pz, h.isMeteor ? 2 : 1, h.colorHex, 2.8);
        if (h.life > 0.35) this.spawnGroundBurst(px, h.groundY + 0.08, pz, h.colorHex, 2, 1.2);
      }
      if (h.isMeteor) {
        const mat = h.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.35 + Math.abs(Math.sin(this.clock.elapsedTime * 16)) * 0.45;
        if (h.life <= 0 && !h.detonated) {
          h.detonated = true;
          soundEngine.playExplosion();
          this.spawnParticles(h.x, Math.max(0.35, h.groundY + 0.75), h.z, 34, h.colorHex, 11.5);
          this.spawnParticles(h.x, h.groundY + 0.12, h.z, 14, 0xfef3c7, 6.5);
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.38);
          if (h.fromPlayer) {
            for (const enemy of this.enemies) {
              if (enemy.state === 'ko' || enemy.state === 'phase') continue;
              if (Math.hypot(enemy.x - h.x, enemy.z - h.z) <= h.radius + ENEMY_ARCHETYPES[enemy.kind].radius) {
                if (h.chill) enemy.chillTimer = Math.max(enemy.chillTimer, 2.5);
                this.damageEnemy(enemy, h.damage, 8, h.x, h.z, false, true, h.damageType);
              }
            }
          } else if (Math.hypot(this.playerX - h.x, this.playerZ - h.z) <= h.radius + 0.3) {
            this.hurtPlayer(h.damage, h.x, h.z, h.damageType);
          }
          this.removeAndDisposeObject(h.mesh);
          this.hazards.splice(i, 1);
          continue;
        }
      } else {
        const pulse = 1 + Math.sin(this.clock.elapsedTime * 5.2 + h.x * 0.31 + h.z * 0.23) * 0.035;
        h.mesh.scale.set(pulse, 1, pulse);
        (h.mesh.material as THREE.MeshBasicMaterial).opacity = 0.44 + (pulse - 0.965) * 0.65;
        h.tickTimer -= dt;
        if (h.tickTimer <= 0) {
          h.tickTimer = 0.55;
          if (h.fromPlayer) {
            for (const enemy of this.enemies) {
              if (enemy.state === 'ko' || enemy.state === 'phase') continue;
              if (Math.hypot(enemy.x - h.x, enemy.z - h.z) <= h.radius + ENEMY_ARCHETYPES[enemy.kind].radius) {
                if (h.chill) enemy.chillTimer = Math.max(enemy.chillTimer, 2.2);
                this.damageEnemy(enemy, h.damage, 1, h.x, h.z, false, false, h.damageType);
              }
            }
          } else if (Math.hypot(this.playerX - h.x, this.playerZ - h.z) <= h.radius) {
            this.hurtPlayer(h.damage, h.x, h.z, h.damageType, undefined, true);
          }
        }
        if (h.life <= 0) {
          this.removeAndDisposeObject(h.mesh);
          this.hazards.splice(i, 1);
        }
      }
    }
  }

  private hurtPlayer(
    rawDamage: number,
    sourceX: number,
    sourceZ: number,
    damageType: DamageType = 'physical',
    attacker?: ActiveEnemy,
    isDot = false
  ): void {
    if (this.playerInvulnTimer > 0 || this.screen !== 'playing') return;

    // Timed Parry [F]: Negates hit, generates VP, exposes boss weakpoints & staggers enemies!
    if (this.parryWindowTimer > 0 && !isDot) {
      this.parryWindowTimer = 0;
      this.playerRig.parryRing.visible = false;
      this.playerInvulnTimer = 0.55;
      this.violencePoints = Math.min(100, this.violencePoints + 18);
      if (attacker && ENEMY_ARCHETYPES[attacker.kind].isBoss && !this.bossParryShardGranted) {
        this.bossParryShardGranted = true;
        this.grantFateShards(1, 'BOSS PARRY');
      }
      const counterRank = this.activeUpgrades.t_counter_rites ?? 0;
      const perfectParry = this.parryWindowTimer <= 0.12;
      if (counterRank > 0) {
        this.primaryCooldown *= 0.76;
        this.secondaryCooldown *= 0.76;
        if (perfectParry) {
          this.triggerAoeExplosion(this.playerX, this.playerZ, 2.7 + counterRank * 0.4, 12 * counterRank, 0xfde68a, true, 'magic');
          this.setBanner('PERFECT RITE · COUNTER-PULSE', 1.2);
        }
      } else if (perfectParry) {
        this.setBanner('PERFECT PARRY', 1.0);
      }
      soundEngine.playParrySuccess();
      this.spawnParticles(this.playerX, 1.2, this.playerZ, 20, 0xfacc15, 8.5);
      this.spawnDamagePopup(this.playerX, 2.2, this.playerZ, 'PARRY!', { color: '#facc15', fontSize: 16 });
      if (attacker && attacker.state !== 'ko') {
        if (attacker.kind === 'boss_dragon') {
          attacker.coreExposedTimer = 4.5;
          this.setBanner('DRAGON HEART EXPOSED! STRIKE NOW!', 2.2);
        } else if (attacker.kind === 'boss_cain') {
          this.cainMarkDimTimer = 5.0;
          this.setBanner('MARK OF CAIN SHATTERED! STRIKE FREELY!', 2.2);
        } else if (attacker.kind === 'boss_satan') {
          this.satanStaggerTimer = 3.5;
          attacker.coreExposedTimer = 3.0;
          this.setBanner('SATAN STAGGERED! PUNISH HIM!', 2.0);
        } else {
          attacker.rootTimer = 1.6;
          this.damageEnemy(attacker, 28, 12, this.playerX, this.playerZ, false, true, 'true');
        }
      }
      this.emitHud();
      return;
    }

    // Banshee's Veil Spell Shield Annul
    if (this.hasRelic('banshees_veil') && this.bansheeReady) {
      this.bansheeReady = false;
      this.bansheeCooldown = 14.0;
      this.playerInvulnTimer = 0.45;
      this.playerRig.setBansheeShieldActive(false);
      soundEngine.playSpellShieldPop();
      this.spawnParticles(this.playerX, 1.1, this.playerZ, 18, 0xc084fc, 8);
      this.spawnDamagePopup(this.playerX, 2.2, this.playerZ, 'ANNUL!', { color: '#c084fc', fontSize: 15 });
      for (const e of this.enemies) {
        if (e.state === 'ko' || e.state === 'phase') continue;
        const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
        if (d <= 3.8 && d > 0.05) {
          e.vx += ((e.x - this.playerX) / d) * 10;
          e.vz += ((e.z - this.playerZ) / d) * 10;
        }
      }
      this.emitHud();
      return;
    }

    if (this.hasRelic('force_of_nature')) {
      this.fonStacks = Math.min(4, this.fonStacks + 1);
      this.fonTimer = 6.0;
    }

    const effectiveRaw = isDot && this.hasRelic('force_of_nature') ? rawDamage * 0.75 : rawDamage;
    if (this.hasRelic('bell_last_door') && !this.bellLastDoorUsedThisWave && this.playerHp - effectiveRaw < this.playerMaxHp * 0.15) {
      const away = normalize2D(this.playerX - sourceX, this.playerZ - sourceZ);
      const target = clampToArena({ x: this.playerX + away.x * 5.2, z: this.playerZ + away.z * 5.2 }, PLAYER_RADIUS + 0.2);
      const safeTarget = this.mapId === 2 ? resolveCircleWallCollisions(target, PLAYER_RADIUS, LIMBO_WALLS, this.limboUnlockedGates) : target;
      this.dashStartX = this.playerX;
      this.dashStartZ = this.playerZ;
      this.playerX = safeTarget.x;
      this.playerZ = safeTarget.z;
      this.playerHp = Math.max(this.playerHp, Math.ceil(this.playerMaxHp * 0.16));
      this.playerInvulnTimer = 0.9;
      this.bellLastDoorCooldown = 9999;
      this.bellLastDoorUsedThisWave = true;
      this.spawnParticles(this.dashStartX, 0.8, this.dashStartZ, 14, 0xc4b5fd, 6);
      this.spawnParticles(this.playerX, 0.8, this.playerZ, 18, 0xc4b5fd, 7);
      this.spawnDamagePopup(this.playerX, 2.0, this.playerZ, 'LAST DOOR', { color: '#c4b5fd', fontSize: 13 });
      this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
      this.emitHud();
      return;
    }
    const stats = this.currentStats();
    const result = computePlayerDamageTaken(
      effectiveRaw,
      this.blockTimer > 0,
      this.boostShieldTimer > 0,
      damageType,
      stats.armorPct,
      stats.mrPct
    );
    let dmgLeft = result.damage;

    // Aegis Barrier absorbs hits before HP
    this.shieldRegenDelay = 14.0;
    if (this.shieldHp > 0) {
      const absorbed = Math.min(this.shieldHp, dmgLeft);
      this.shieldHp -= absorbed;
      dmgLeft -= absorbed;
    }

    this.playerHp = Math.max(0, this.playerHp - dmgLeft);
    this.playerInvulnTimer = result.blocked ? 0.22 : 0.34;
    this.playerHitFlashTimer = 0.08;
    this.playerRig.setHitFlash(true);

    this.spawnDamagePopup(
      this.playerX,
      2.1,
      this.playerZ,
      result.blocked ? `BLOCKED -${result.damage}` : `-${result.damage}`,
      { color: result.blocked ? '#facc15' : '#f43f5e', fontSize: 14 }
    );

    const push = normalize2D(this.playerX - sourceX, this.playerZ - sourceZ);
    this.playerVx += push.x * (result.blocked ? 4 : 9);
    this.playerVz += push.z * (result.blocked ? 4 : 9);

    // Thornmail reflect & chill
    if (this.hasRelic('thornmail')) {
      const reflectDmg = Math.round(18 + 30 * stats.armorPct);
      const target =
        attacker && attacker.state !== 'ko'
          ? attacker
          : this.enemies.find(
              (e) => e.state !== 'ko' && Math.hypot(e.x - this.playerX, e.z - this.playerZ) <= 3.6
            );
      if (target && Math.hypot(target.x - this.playerX, target.z - this.playerZ) <= 5.5) {
        target.chillTimer = Math.max(target.chillTimer, 2.0);
        this.damageEnemy(target, reflectDmg, 2, this.playerX, this.playerZ, false, false, 'magic');
      }
    }

    // Character Tree: Retribution Pulse shockwave on taking damage
    if ((this.activeUpgrades.c_thorns ?? 0) > 0) {
      const thornsRank = this.activeUpgrades.c_thorns ?? 0;
      this.triggerAoeExplosion(this.playerX, this.playerZ, 4.0, 22 * thornsRank, 0xfb923c, false, 'magic');
    }

    if (result.blocked) {
      soundEngine.playBlockParry();
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.2);
      this.spawnParticles(this.playerX, 1.0, this.playerZ, 12, 0xf59e0b, 7.5);
    } else {
      this.noHitKills = 0;
      soundEngine.playPlayerHurt();
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
      this.spawnBloodSplash(this.playerX, this.playerZ, sourceX, sourceZ, 12, 0xef4444, 0x991b1b);
    }

    if (this.playerHp <= 0) {
      this.screen = 'gameover';
      soundEngine.playGameOver();
      this.hideAllCombatDom();
      this.syncBodyState();
    }
    this.emitHud();
  }

  private spawnProjectile(opts: {
    fromPlayer: boolean;
    kind: ProjectileKind;
    damageType: DamageType;
    x: number;
    z: number;
    dirX: number;
    dirZ: number;
    speed: number;
    damage: number;
    knockback: number;
    life: number;
    pierce: boolean;
    bouncesLeft: number;
    homing: boolean;
    color: number;
  }): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.fromPlayer = opts.fromPlayer;
    slot.kind = opts.kind;
    slot.damageType = opts.damageType;
    slot.x = opts.x;
    slot.z = opts.z;
    slot.vx = opts.dirX * opts.speed;
    slot.vz = opts.dirZ * opts.speed;
    slot.damage = opts.damage;
    slot.knockback = opts.knockback;
    slot.life = opts.life;
    slot.maxLife = opts.life;
    slot.tickAccum = 0;
    slot.radius =
      opts.kind === 'void_orb'
        ? 0.88
        : opts.kind === 'sniper' ||
          opts.kind === 'rail' ||
          opts.kind === 'scythe_wave' ||
          opts.kind === 'fireball' ||
          opts.kind === 'chakram' ||
          opts.kind === 'blight_wave' ||
          opts.kind === 'palm_wave' ||
          opts.kind === 'enemy_paladin_wave'
        ? 0.58
        : 0.34;
    slot.pierce = opts.pierce;
    slot.bouncesLeft = opts.bouncesLeft;
    slot.homing = opts.homing;
    slot.hitIds.clear();
    slot.mesh.visible = true;
    slot.mesh.position.set(opts.x, 1.0, opts.z);
    slot.mesh.scale.set(
      opts.kind === 'scythe_wave' ||
        opts.kind === 'arc_crescent' ||
        opts.kind === 'frost_wave' ||
        opts.kind === 'blight_wave' ||
        opts.kind === 'palm_wave' ||
        opts.kind === 'enemy_paladin_wave'
        ? 2.4
        : opts.kind === 'void_orb'
        ? 2.1
        : opts.kind === 'chakram'
        ? 1.7
        : opts.kind === 'fireball'
        ? 1.8
        : 0.95,
      opts.kind === 'chakram' ? 0.35 : opts.kind === 'void_orb' ? 2.1 : 0.9,
      opts.kind === 'sniper' || opts.kind === 'rail' || opts.kind === 'enemy_sniper' || opts.kind === 'star_arrow'
        ? 2.8
        : opts.kind === 'void_orb'
        ? 2.1
        : 1.35
    );
    slot.mesh.rotation.y = Math.atan2(opts.dirX, opts.dirZ);
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(opts.color);
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      const prevX = p.x;
      const prevZ = p.z;

      if (p.kind === 'chakram') {
        p.mesh.rotation.y += dt * 16;
        if (p.life < p.maxLife * 0.5) {
          const toP = normalize2D(this.playerX - p.x, this.playerZ - p.z);
          const spd = Math.hypot(p.vx, p.vz) || 24;
          p.vx = toP.x * spd;
          p.vz = toP.z * spd;
          if (p.life < p.maxLife * 0.45 && Math.hypot(this.playerX - p.x, this.playerZ - p.z) < 1.2) {
            p.active = false;
            p.mesh.visible = false;
            continue;
          }
        }
      }

      if (p.kind === 'void_orb') {
        p.mesh.rotation.y += dt * 5;
        p.tickAccum += dt;
        // Gravity pull on nearby enemies!
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.state === 'phase') continue;
          const d = Math.hypot(p.x - e.x, p.z - e.z);
          if (d <= 4.8 && d > 0.25 && !ENEMY_ARCHETYPES[e.kind].isBoss) {
            const start = { x: e.x, z: e.z };
            const end = { x: e.x + ((p.x - e.x) / d) * 4.2 * dt, z: e.z + ((p.z - e.z) / d) * 4.2 * dt };
            const hit = this.mapId === 2
              ? firstWallHit(start, end, Math.max(0, ENEMY_ARCHETYPES[e.kind].radius - 0.01), LIMBO_WALLS, this.limboUnlockedGates)
              : null;
            const t = hit ? Math.max(0, hit.t - 0.001) : 1;
            e.x = start.x + (end.x - start.x) * t;
            e.z = start.z + (end.z - start.z) * t;
          }
        }
        if (p.tickAccum >= 0.28) {
          p.tickAccum = 0;
          p.hitIds.clear(); // allow multi-tick damage
        }
      }

      if (p.homing && p.fromPlayer) {
        let bestEnemy: ActiveEnemy | null = null;
        let bestD = 16;
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.state === 'phase' || p.hitIds.has(e.id)) continue;
          const d = Math.hypot(e.x - p.x, e.z - p.z);
          if (d < bestD) { bestD = d; bestEnemy = e; }
        }
        if (bestEnemy) {
          const spd = Math.hypot(p.vx, p.vz) || 18;
          const desired = normalize2D(bestEnemy.x - p.x, bestEnemy.z - p.z);
          const cur = normalize2D(p.vx, p.vz);
          const nx = THREE.MathUtils.lerp(cur.x, desired.x, Math.min(1, dt * 8));
          const nz = THREE.MathUtils.lerp(cur.z, desired.z, Math.min(1, dt * 8));
          const nn = normalize2D(nx, nz);
          p.vx = nn.x * spd;
          p.vz = nn.z * spd;
        }
      } else if (p.homing && !p.fromPlayer) {
        // Wisp orb gently steers toward player
        const spd = Math.hypot(p.vx, p.vz) || 12;
        const desired = normalize2D(this.playerX - p.x, this.playerZ - p.z);
        const cur = normalize2D(p.vx, p.vz);
        const nx = THREE.MathUtils.lerp(cur.x, desired.x, Math.min(1, dt * 2.2));
        const nz = THREE.MathUtils.lerp(cur.z, desired.z, Math.min(1, dt * 2.2));
        const nn = normalize2D(nx, nz);
        p.vx = nn.x * spd;
        p.vz = nn.z * spd;
      }

      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const wallHit = this.mapId === 2
        ? firstWallHit({ x: prevX, z: prevZ }, { x: p.x, z: p.z }, p.radius, LIMBO_WALLS, this.limboUnlockedGates)
        : null;
      if (wallHit) {
        p.x = prevX + (p.x - prevX) * wallHit.t;
        p.z = prevZ + (p.z - prevZ) * wallHit.t;
      }
      p.mesh.position.set(p.x, 1.0, p.z);

      // Map 4 & Map 5 Cover Ice/Stone Pillars block enemy projectiles
      if (!p.fromPlayer && (this.mapId === 4 || this.mapId === 5)) {
        let hitPillar = false;
        for (let idx = 0; idx < TREACHERY_PILLAR_POSITIONS.length; idx++) {
          if (this.mapId === 4 && this.icePillarDestroyed[idx]) continue;
          const pillar = TREACHERY_PILLAR_POSITIONS[idx];
          if (Math.hypot(p.x - pillar.x, p.z - pillar.z) <= 1.25) {
            hitPillar = true;
            this.spawnParticles(p.x, 1.1, p.z, 6, 0x67e8f9, 5);
            break;
          }
        }
        if (hitPillar) {
          p.active = false;
          p.mesh.visible = false;
          continue;
        }
      }

      if (p.life <= 0 || Math.hypot(p.x, p.z) > ARENA_RADIUS + 6) {
        if (p.kind === 'enemy_acid') this.spawnHazardPool(p.x, p.z, 1.85, 0x84cc16, 8, 5.0, false, false, false, 'magic');
        else if (p.kind === 'enemy_blight' || p.kind === 'enemy_flask') this.spawnHazardPool(p.x, p.z, 2.0, 0x22c55e, 9, 3.6, false, false, false, 'magic');
        else if (p.kind === 'enemy_boulder') this.spawnHazardPool(p.x, p.z, 2.3, 0xff5500, 11, 5.5, false, false, false, 'magic');
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      if (p.fromPlayer) {
        if (this.guardianLantern.active) {
          const dLantern = distancePointToSegment2D(
            this.guardianLantern.x,
            this.guardianLantern.z,
            prevX,
            prevZ,
            p.x,
            p.z
          );
          if (dLantern <= 1.35) {
            const guardian = this.enemies.find((x) => x.kind === 'boss_guardian' && x.state !== 'ko');
            if (guardian) {
              this.damageEnemy(guardian, Math.round(p.damage * 2.5), 2, p.x, p.z, false, true, 'true');
              this.spawnDamagePopup(this.guardianLantern.x, 2.2, this.guardianLantern.z, 'LANTERN CRIT!', {
                color: '#facc15',
                fontSize: 16,
              });
              this.spawnParticles(this.guardianLantern.x, 1.4, this.guardianLantern.z, 16, 0xfacc15, 7);
            }
            if (!p.pierce) {
              p.active = false;
              p.mesh.visible = false;
              continue;
            }
          }
        }

        if (p.kind === 'saunfrdv_shot') {
          for (const node of this.objectiveNodes) {
            if (node.completed) continue;
            if (node.kind === 'seal_pylon' || node.kind === 'ice_prison') {
              if (Math.hypot(p.x - node.x, p.z - node.z) <= 1.85) {
                this.interactObjectiveNode(node);
              }
            }
          }
          if (this.mapId === 4) {
            for (let idx = 0; idx < TREACHERY_CONDUIT_POSITIONS.length; idx++) {
              const cond = TREACHERY_CONDUIT_POSITIONS[idx];
              if (this.conduitCooldowns[idx] <= 0 && Math.hypot(p.x - cond.x, p.z - cond.z) <= 1.85) {
                this.conduitCooldowns[idx] = 8.0;
                soundEngine.playExplosion();
                this.spawnParticles(cond.x, 1.6, cond.z, 26, 0x38bdf8, 10);
                const cain = this.enemies.find((x) => x.kind === 'boss_cain' && x.state !== 'ko');
                if (cain) {
                  this.cainMarkDimTimer = 5.5;
                  this.setBanner('CONDUIT OVERLOADED · CAIN MARK DIMMED!', 2.4);
                }
              }
            }
          }
        }

        for (const enemy of this.enemies) {
          if (enemy.state === 'ko' || enemy.state === 'phase' || p.hitIds.has(enemy.id)) continue;
          const spec = ENEMY_ARCHETYPES[enemy.kind];
          const d = distancePointToSegment2D(enemy.x, enemy.z, prevX, prevZ, p.x, p.z);
          if (d <= spec.radius + p.radius && (this.mapId !== 2 || limboProjectileCanReach(
            { x: prevX, z: prevZ }, { x: p.x, z: p.z }, { x: enemy.x, z: enemy.z }, this.limboUnlockedGates,
          ))) {
            // Spectral Banshee dodges every 4th projectile unless chilled/rooted!
            if (enemy.kind === 'spectral_banshee' && enemy.chillTimer <= 0 && enemy.rootTimer <= 0) {
              enemy.projDodgeCounter += 1;
              if (enemy.projDodgeCounter % 4 === 0) {
                const side = enemy.id % 2 === 0 ? 1 : -1;
                const pdx = -p.vz;
                const pdz = p.vx;
                const n = normalize2D(pdx, pdz);
                const shifted = clampToArena({ x: enemy.x + n.x * 1.9 * side, z: enemy.z + n.z * 1.9 * side }, spec.radius);
                enemy.x = shifted.x;
                enemy.z = shifted.z;
                this.spawnParticles(enemy.x, 1.2, enemy.z, 8, 0x6ee7b7, 5);
                this.spawnDamagePopup(enemy.x, 2.0, enemy.z, 'DODGE', { color: '#6ee7b7', fontSize: 11 });
                p.hitIds.add(enemy.id);
                continue;
              }
            }

            p.hitIds.add(enemy.id);
            if (p.kind === 'blast_bolt' || p.kind === 'fireball') {
              this.triggerAoeExplosion(p.x, p.z, 3.4, p.damage, 0xf97316, false, p.damageType);
              p.active = false;
              p.mesh.visible = false;
              break;
            }
            if (p.kind === 'slug') enemy.rootTimer = 1.1;
            if (p.kind === 'frost_wave') enemy.chillTimer = Math.max(enemy.chillTimer, 2.5);

            this.damageEnemy(
              enemy,
              p.damage,
              p.knockback,
              prevX,
              prevZ,
              p.kind === 'fang' || p.kind === 'flame' || p.kind === 'blight_wave',
              p.kind === 'sniper' || p.kind === 'rail' || p.kind === 'slug',
              p.damageType,
              { x: p.vx, z: p.vz }
            );

            if (p.kind === 'arcane_bolt') {
              this.secondaryCooldown = Math.max(0, this.secondaryCooldown - 0.15);
            }
            if (this.spellbladeReady) {
              this.triggerSpellbladeProc(enemy.x, enemy.z);
            }

            // Starfire Bow splits into 2 homing star shards!
            if (p.kind === 'star_arrow') {
              const baseAngle = Math.atan2(p.vx, p.vz);
              for (const off of [-0.55, 0.55]) {
                this.spawnProjectile({
                  fromPlayer: true,
                  kind: 'star_shard',
                  damageType: 'magic',
                  x: p.x,
                  z: p.z,
                  dirX: Math.sin(baseAngle + off),
                  dirZ: Math.cos(baseAngle + off),
                  speed: 22,
                  damage: Math.round(p.damage * 0.45),
                  knockback: 2,
                  life: 0.9,
                  pierce: false,
                  bouncesLeft: 0,
                  homing: true,
                  color: 0xfef08a,
                });
              }
            }

            if ((this.activeUpgrades.w_overclock ?? 0) > 0) {
              this.secondaryCooldown = Math.max(0, this.secondaryCooldown - 0.12);
            }

            if (p.bouncesLeft > 0) {
              let nextTarget: ActiveEnemy | null = null;
              let bestDist = 9.0;
              for (const cand of this.enemies) {
                if (cand.state === 'ko' || cand.state === 'phase' || p.hitIds.has(cand.id)) continue;
                const cd = Math.hypot(cand.x - p.x, cand.z - p.z);
                if (cd < bestDist) { bestDist = cd; nextTarget = cand; }
              }
              if (nextTarget) {
                p.bouncesLeft -= 1;
                const spd = Math.hypot(p.vx, p.vz) || 22;
                const bDir = normalize2D(nextTarget.x - p.x, nextTarget.z - p.z);
                p.vx = bDir.x * spd;
                p.vz = bDir.z * spd;
                p.mesh.rotation.y = Math.atan2(bDir.x, bDir.z);
                continue;
              }
            }

            if (!p.pierce) {
              p.active = false;
              p.mesh.visible = false;
              break;
            }
          }
        }
      } else {
        const d = distancePointToSegment2D(this.playerX, this.playerZ, prevX, prevZ, p.x, p.z);
        if (d <= PLAYER_RADIUS + p.radius && (this.mapId !== 2 || limboProjectileCanReach(
          { x: prevX, z: prevZ }, { x: p.x, z: p.z }, { x: this.playerX, z: this.playerZ }, this.limboUnlockedGates,
        ))) {
          if (p.kind === 'enemy_acid') this.spawnHazardPool(p.x, p.z, 1.85, 0x84cc16, 8, 5.0, false, false, false, 'magic');
          else if (p.kind === 'enemy_blight' || p.kind === 'enemy_flask') this.spawnHazardPool(p.x, p.z, 2.0, 0x22c55e, 9, 3.6, false, false, false, 'magic');
          else if (p.kind === 'enemy_boulder') this.spawnHazardPool(p.x, p.z, 2.3, 0xff5500, 11, 5.5, false, false, false, 'magic');
          p.active = false;
          p.mesh.visible = false;
          this.hurtPlayer(p.damage, prevX, prevZ, p.damageType);
        }
      }
      if (wallHit && p.active) {
        this.spawnParticles(p.x, 1.0, p.z, 5, 0x94a3b8, 3.5);
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  private updateTraps(dt: number): void {
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const trap = this.traps[i];
      trap.life -= dt;
      if (trap.life <= 0) {
        this.removeAndDisposeObject(trap.mesh);
        this.traps.splice(i, 1);
        continue;
      }

      for (const enemy of this.enemies) {
        if (enemy.state === 'ko' || enemy.state === 'phase') continue;
        const spec = ENEMY_ARCHETYPES[enemy.kind];
        if (Math.hypot(enemy.x - trap.x, enemy.z - trap.z) <= spec.radius + 0.82) {
          enemy.rootTimer = 2.2;
          this.damageEnemy(
            enemy,
            this.scalePlayerDamage(WEAPONS.sniper.secondary.damage),
            2,
            trap.x,
            trap.z,
            false,
            true,
            'physical'
          );
          soundEngine.playTrapSnap();
          this.spawnParticles(trap.x, 0.5, trap.z, 16, 0xf43f5e, 7.5);
          this.removeAndDisposeObject(trap.mesh);
          this.traps.splice(i, 1);
          break;
        }
      }
    }
  }

  private spawnSlashArc(x: number, z: number, facing: number, range: number, arcRad: number, colorHex: number): void {
    const clampedArc = Math.min(Math.PI * 2, Math.max(0.25, arcRad));
    const geo = new THREE.RingGeometry(Math.max(0.4, range * 0.45), range, 14, 1, -clampedArc * 0.5, clampedArc);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.95, z);
    mesh.rotation.y = facing - Math.PI / 2;
    this.scene.add(mesh);
    this.slashVfxs.push({ mesh, timer: 0.14, maxTimer: 0.14 });
  }

  private updateSlashVfxs(dt: number): void {
    for (let i = this.slashVfxs.length - 1; i >= 0; i--) {
      const v = this.slashVfxs[i];
      v.timer -= dt;
      const ratio = Math.max(0, v.timer / v.maxTimer);
      (v.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.72;
      v.mesh.scale.setScalar(1 + (1 - ratio) * 0.12);
      if (v.timer <= 0) {
        this.scene.remove(v.mesh);
        v.mesh.geometry.dispose();
        (v.mesh.material as THREE.Material).dispose();
        this.slashVfxs.splice(i, 1);
      }
    }
  }

  private createGroundTelegraphRing(x: number, z: number, radius: number, colorHex: number): THREE.Mesh {
    const geo = new THREE.RingGeometry(radius * 0.75, radius, 16);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0.1, z);
    this.scene.add(mesh);
    return mesh;
  }

  private createGroundCrossTelegraph(
    x: number,
    z: number,
    offset: number,
    radius: number,
    colorHex: number
  ): THREE.Group {
    const group = new THREE.Group();
    for (const [dx, dz] of [[-offset, 0], [offset, 0], [0, -offset], [0, offset]]) {
      const geometry = new THREE.RingGeometry(radius * 0.72, radius, 14);
      geometry.rotateX(-Math.PI / 2);
      const material = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const marker = new THREE.Mesh(geometry, material);
      marker.position.set(x + dx, 0.1, z + dz);
      group.add(marker);
    }
    this.scene.add(group);
    return group;
  }

  private createGroundLineTelegraph(
    x: number,
    z: number,
    facing: number,
    length: number,
    width: number,
    colorHex: number
  ): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(width, length);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x + Math.sin(facing) * (length * 0.5), 0.1, z + Math.cos(facing) * (length * 0.5));
    mesh.rotation.y = facing;
    this.scene.add(mesh);
    return mesh;
  }

  private getEnemyBloodColors(kind: EnemyKind): { burstColor: number; decalColor: number | null } {
    if (
      kind === 'robot_pistol' ||
      kind === 'robot_pyro' ||
      kind === 'robot_sniper' ||
      kind === 'robot_tesla' ||
      kind === 'stone_construct' ||
      kind === 'obsidian_sentinel'
    ) {
      return { burstColor: 0xfbbf24, decalColor: null };
    }
    if (
      kind === 'plague_frog' ||
      kind === 'spider' ||
      kind === 'spider_spitter' ||
      kind === 'zombie_sword' ||
      kind === 'zombie_club' ||
      kind === 'zombie_bomber' ||
      kind === 'boss_zombie' ||
      kind === 'bog_shaman' ||
      kind === 'plague_alchemist' ||
      kind === 'plague_archon'
    ) {
      return { burstColor: 0x65a30d, decalColor: 0x4d7c0f };
    }
    if (kind === 'magma_slime' || kind === 'magma_mite' || kind === 'magma_imp' || kind === 'boss_golem') {
      return { burstColor: 0xff5500, decalColor: null };
    }
    if (
      kind.includes('spirit') ||
      kind === 'wraith' ||
      kind === 'wailing_shade' ||
      kind === 'spectral_banshee' ||
      kind === 'wisp_lantern' ||
      kind === 'phantom_fox'
    ) {
      return { burstColor: 0x38bdf8, decalColor: null };
    }
    return { burstColor: 0xdc2626, decalColor: 0x991b1b };
  }

  private spawnBloodSplash(
    x: number,
    z: number,
    originX: number,
    originZ: number,
    count: number,
    burstColor: number,
    decalColor: number | null
  ): void {
    const dir = normalize2D(x - originX, z - originZ);
    const direction = dir.x === 0 && dir.z === 0 ? { x: 0, z: 1 } : dir;
    this.flashImpact(x, 1, z, burstColor);
    for (let i = 0; i < count * 2; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const spreadAngle = (Math.random() - 0.5) * 1.35;
      const cosA = Math.cos(spreadAngle);
      const sinA = Math.sin(spreadAngle);
      const dx = direction.x * cosA - direction.z * sinA;
      const dz = direction.x * sinA + direction.z * cosA;
      const spd = 4.2 + Math.random() * 6.5;
      p.active = true;
      p.x = x;
      p.y = 0.75 + Math.random() * 0.45;
      p.z = z;
      p.vx = dx * spd;
      p.vy = 2.6 + Math.random() * 3.8;
      p.vz = dz * spd;
      p.maxLife = 1.6;
      p.life = p.maxLife;
      p.size = 0.75 + Math.random() * 0.75;
      p.color.setHex(burstColor);
      p.decalColor = decalColor;
    }

    if (decalColor !== null) {
      this.bloodRaycaster.set(new THREE.Vector3(x, 1, z), new THREE.Vector3(direction.x, 0, direction.z));
      this.bloodRaycaster.far = 4;
      this.arena.group.updateMatrixWorld(true);
      const hit = this.bloodRaycaster.intersectObject(this.arena.group, true).find((intersection) => {
        const object = intersection.object;
        if (!(object instanceof THREE.Mesh) || !intersection.face) return false;
        for (let parent: THREE.Object3D | null = object; parent; parent = parent.parent) {
          if (!parent.visible) return false;
        }
        return !Array.isArray(object.material) && !object.material.transparent;
      });
      if (hit?.face) {
        const worldMatrix = hit.object.matrixWorld.clone();
        if (hit.object instanceof THREE.InstancedMesh && hit.instanceId !== undefined) {
          const instanceMatrix = new THREE.Matrix4();
          hit.object.getMatrixAt(hit.instanceId, instanceMatrix);
          worldMatrix.multiply(instanceMatrix);
        }
        const normal = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(worldMatrix));
        if (Math.abs(normal.y) < 0.7) {
          const decal = this.makeBloodDecal(decalColor);
          decal.position.copy(hit.point).addScaledVector(normal, 0.025);
          decal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
          decal.scale.set(0.8, 1, 0.8);
        }
      }
    }
  }

  private makeBloodDecal(color: number): THREE.Mesh {
    if (this.bloodDecals.length >= 128) {
      const oldest = this.bloodDecals.shift();
      if (oldest) {
        this.scene.remove(oldest);
        oldest.geometry.dispose();
        (oldest.material as THREE.Material).dispose();
      }
    }
    const decal = createBloodDecalMesh(this.textures);
    this.bloodDecalSerial++;
    (decal.material as THREE.MeshBasicMaterial).color.setHex(color);
    this.scene.add(decal);
    this.bloodDecals.push(decal);
    return decal;
  }

  private spawnBloodRainSplat(x: number, z: number): void {
    if (Math.hypot(x - this.playerX, z - this.playerZ) > 18) return;
    this.bloodRaycaster.set(new THREE.Vector3(x, 4, z), new THREE.Vector3(0, -1, 0));
    this.bloodRaycaster.far = 6;
    const hit = this.bloodRaycaster.intersectObjects(this.arena.bloodGrounds, false)[0];
    if (!hit?.face) return;
    if (this.rainBloodDecals.length >= 64) {
      const oldest = this.rainBloodDecals.shift();
      if (oldest) {
        this.scene.remove(oldest);
        oldest.geometry.dispose();
        (oldest.material as THREE.Material).dispose();
      }
    }
    const decal = createBloodDecalMesh(this.textures);
    (decal.material as THREE.MeshBasicMaterial).color.setHex(0x991b1b);
    this.rainBloodSerial++;
    const normal = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld));
    decal.position.copy(hit.point).addScaledVector(normal, 0.046 + (this.rainBloodSerial % 64) * 0.00015);
    decal.quaternion.setFromUnitVectors(_up, normal);
    decal.rotateY(Math.random() * Math.PI * 2);
    const scale = 0.18 + Math.random() * 0.12;
    decal.scale.set(scale, 1, scale);
    this.scene.add(decal);
    this.rainBloodDecals.push(decal);
  }

  private flashImpact(x: number, y: number, z: number, color: number): void {
    const effect = this.impactLights[this.impactLightCursor];
    this.impactLightCursor = (this.impactLightCursor + 1) % this.impactLights.length;
    effect.life = 0.18;
    effect.light.position.set(x, y, z);
    effect.light.color.setHex(color);
    effect.light.intensity = 6.3;
  }

  private createWebStrandLine(x1: number, z1: number, x2: number, z2: number): THREE.Line {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x1, 0.5, z1),
      new THREE.Vector3((x1 + x2) * 0.5, 2.3, (z1 + z2) * 0.5),
      new THREE.Vector3(x2, 0.3, z2),
    ]);
    const mat = new THREE.LineBasicMaterial({ color: 0xd9f99d, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    return line;
  }

  private spawnParticles(x: number, y: number, z: number, count: number, colorHex: number, speed: number): void {
    this.flashImpact(x, y, z, colorHex);
    for (let i = 0; i < Math.ceil(count * 1.5); i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(a) * spd;
      p.vy = 2.2 + Math.random() * speed * 0.6;
      p.vz = Math.sin(a) * spd;
      p.maxLife = 0.4 + Math.random() * 0.3;
      p.life = p.maxLife;
      p.size = 0.75 + Math.random() * 0.85;
      p.color.setHex(colorHex);
      p.decalColor = null;
    }
  }

  private spawnGroundBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      const velocity = speed * (0.72 + Math.random() * 0.38);
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(angle) * velocity;
      p.vy = 0.35 + Math.random() * 1.15;
      p.vz = Math.sin(angle) * velocity;
      p.maxLife = 0.2 + Math.random() * 0.18;
      p.life = p.maxLife;
      p.size = 0.8 + Math.random() * 0.7;
      p.color.setHex(colorHex);
      p.decalColor = null;
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeTranslation(0, -50, 0);
        this.particleInstanced.setMatrixAt(i, _mat4);
        this.particleTrails.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 18 * dt;
      const nextX = p.x + p.vx * dt;
      const nextY = p.y + p.vy * dt;
      const nextZ = p.z + p.vz * dt;
      const groundThreshold = Math.hypot(nextX, nextZ) < 30 ? 0.1 : 12;
      if (p.decalColor !== null && p.vy < 0 && nextY <= groundThreshold) {
        _vec3.set(p.x, p.y, p.z);
        _velocity.set(nextX - p.x, nextY - p.y, nextZ - p.z);
        const distance = _velocity.length();
        if (distance > 0) {
          this.bloodRaycaster.set(_vec3, _velocity.multiplyScalar(1 / distance));
          this.bloodRaycaster.far = distance;
          const hit = this.bloodRaycaster.intersectObjects(this.arena.bloodGrounds, false)[0];
          if (hit?.face) {
            const normal = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld));
            const decal = this.makeBloodDecal(p.decalColor);
            decal.position.copy(hit.point).addScaledVector(normal, 0.025 + (this.bloodDecalSerial % 128) * 0.00015);
            decal.quaternion.setFromUnitVectors(_up, normal);
            decal.rotateY(Math.random() * Math.PI * 2);
            const scale = 0.35 + p.size * 0.3;
            decal.scale.set(scale, 1, scale);
            p.active = false;
            _mat4.makeTranslation(0, -50, 0);
            this.particleInstanced.setMatrixAt(i, _mat4);
            this.particleTrails.setMatrixAt(i, _mat4);
            continue;
          }
        }
      }
      p.x = nextX;
      p.y = p.decalColor === null ? Math.max(0.08, nextY) : nextY;
      p.z = nextZ;
      const s = p.size * (p.life / p.maxLife);
      _vec3.set(p.x, p.y, p.z);
      _scaleVec.set(s, s, s);
      _quat.identity();
      _mat4.compose(_vec3, _quat, _scaleVec);
      this.particleInstanced.setMatrixAt(i, _mat4);
      this.particleInstanced.setColorAt(i, p.color);
      _velocity.set(p.vx, p.vy, p.vz);
      const trailLength = Math.min(3, _velocity.length() * 0.2);
      _quat.setFromUnitVectors(_up, _velocity.normalize());
      _vec3.set(p.x - p.vx * 0.025, p.y - p.vy * 0.025, p.z - p.vz * 0.025);
      _scaleVec.set(s * 0.28, s * trailLength, s * 0.28);
      _mat4.compose(_vec3, _quat, _scaleVec);
      this.particleTrails.setMatrixAt(i, _mat4);
      this.particleTrails.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleInstanced.instanceMatrix.needsUpdate = true;
      if (this.particleInstanced.instanceColor) this.particleInstanced.instanceColor.needsUpdate = true;
      this.particleTrails.instanceMatrix.needsUpdate = true;
      if (this.particleTrails.instanceColor) this.particleTrails.instanceColor.needsUpdate = true;
    }
  }

  private updateCamera(dt: number): void {
    const targetX = this.playerX;
    const targetZ = this.playerZ;
    const k = 9.5;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, targetX, k, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, 15.8, k, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, targetZ + 13.8, k, dt);

    this.camLook.x = THREE.MathUtils.damp(this.camLook.x, targetX, k, dt);
    this.camLook.y = THREE.MathUtils.damp(this.camLook.y, 0.8, k, dt);
    this.camLook.z = THREE.MathUtils.damp(this.camLook.z, targetZ, k, dt);

    const shake = this.cameraTrauma * this.cameraTrauma;
    const sx = (Math.random() * 2 - 1) * shake * 0.65;
    const sy = (Math.random() * 2 - 1) * shake * 0.45;
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
  }

  private emitHud(): void {
    const spec = WEAPONS[this.weaponId];
    const mapSpec = MAPS[this.mapId];
    const stats = this.currentStats();
    const aliveCount = this.enemies.filter((e) => e.state !== 'ko').length;
    const activeBoss = this.enemies.find((e) => e.state !== 'ko' && ENEMY_ARCHETYPES[e.kind].isBoss);

    let bossStatusText: string | null = null;
    if (activeBoss) {
      if (activeBoss.kind === 'boss_dragon') {
        bossStatusText =
          activeBoss.coreExposedTimer > 0
            ? 'HEART EXPOSED · STRIKE NOW!'
            : 'SCALES IMPERVIOUS · PARRY [F] CLAW TO EXPOSE HEART';
      } else if (activeBoss.kind === 'boss_cain') {
        bossStatusText =
          this.cainMarkDimTimer > 0
            ? 'MARK SHATTERED · FULL DAMAGE'
            : 'MARK REFLECTIVE · PARRY [F] OR HIT CONDUIT';
      } else if (activeBoss.kind === 'boss_guardian') {
        bossStatusText = this.guardianLantern.active
          ? 'LANTERN THROWN · SHOOT LANTERN FOR 2.5x CRIT!'
          : 'CHAIN WARDEN · WATCH FOR LANTERN THROW';
      } else if (activeBoss.kind === 'boss_satan') {
        bossStatusText = this.satanKneeling
          ? 'KNEELING · FINISH WITH SAUNFRDV [4]!'
          : this.satanPart === 5
          ? 'TRUE DEVIL · ONLY SAUNFRDV CAN SEAL THE FINAL FORM'
          : this.satanPart === 4
          ? 'ALTAR CIRCUITS · SET BELL → EYE → FLAME AT EACH SEAL'
          : `${SATAN_PART_META[this.satanPart as 1 | 2 | 3 | 4 | 5]?.name ?? 'SATAN'} · WATCH THE WEAPON, WINGS AND GROUND MARKERS`;
      } else if (activeBoss.kind === 'boss_hellhound') {
        bossStatusText = 'THREE-HEADED INFERNAL HOUND';
      }
    }

    this.onHudUpdate({
      screen: this.screen,
      mapId: this.mapId,
      mapName: mapSpec.name,
      mapSubtitle: mapSpec.subtitle,
      hp: Math.round(this.playerHp),
      maxHp: Math.round(this.playerMaxHp),
      shieldHp: Math.round(this.shieldHp),
      maxShieldHp: stats.maxShieldHp,
      hotRemaining: Math.round(this.hotRemaining),
      potions: this.potions,
      maxPotions: stats.maxPotions,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      noHitKills: this.noHitKills,
      noHitScoreMult: computeNoHitScoreMultiplier(this.noHitKills),
      kills: this.kills,
      wave: this.wave,
      totalWavesInMap: mapSpec.waves,
      waveKillsRemaining: this.isBossWave
        ? aliveCount
        : this.waveRewardState !== 'none'
        ? 0
        : Math.max(0, this.wavePlan.totalEnemies - this.waveKills),
      isBossWave: this.isBossWave,
      bossName: activeBoss ? ENEMY_ARCHETYPES[activeBoss.kind].name : null,
      bossHp: activeBoss ? Math.max(0, Math.round(activeBoss.hp)) : 0,
      bossMaxHp: activeBoss ? activeBoss.maxHp : 0,
      bossStatusText,
      satanPart: this.satanPart,
      combo: this.combo,
      weaponId: this.weaponId,
      ownedWeapons: [...this.ownedWeapons],
      wearableId: this.wearableId,
      equippedWearables: [...this.equippedWearables],
      ownedWearables: [...this.ownedWearables],
      collectedWeapons: [...this.collectedWeapons],
      fateShards: this.fateShards,
      freeRelicRerolls: this.freeRelicRerolls,
      relicAbilityCooldown: this.relicAbilityCooldown,
      armorPct: stats.armorPct,
      mrPct: stats.mrPct,
      bansheeShieldReady: this.hasRelic('banshees_veil') && this.bansheeReady,
      jakshoStacks: this.jakshoStacks,
      fonStacks: this.fonStacks,
      spellbladeReady: this.spellbladeReady,
      activeUpgrades: { ...this.activeUpgrades },
      primaryCooldownRatio: Math.min(1, this.primaryCooldown / (spec.primary.cooldown * stats.cooldownMult)),
      secondaryCooldownRatio: Math.min(1, this.secondaryCooldown / (spec.secondary.cooldown * stats.cooldownMult)),
      dashCooldownRatio: this.dashCharges > 0 ? 0 : Math.min(1, this.dashRechargeTimer / stats.dashCooldown),
      dashCharges: this.dashCharges,
      maxDashCharges: stats.maxDashCharges,
      parryCooldownRatio: Math.min(1, this.parryCooldown / 1.0),
      isParrying: this.parryWindowTimer > 0,
      isBlocking: this.blockTimer > 0,
      boosts: {
        speedTimer: Number(this.boostSpeedTimer.toFixed(1)),
        rageTimer: Number(this.boostRageTimer.toFixed(1)),
        shieldTimer: Number(this.boostShieldTimer.toFixed(1)),
      },
      rushStacks: this.rushStacks,
      violencePoints: Math.round(this.violencePoints),
      weaponParts: this.weaponParts,
      saunfrdvUnlocked: this.saunfrdvUnlocked,
      saunfrdvOvercharge: Math.min(100, Math.round(this.violencePoints)),
      curseActive: this.curseActive,
      objectiveTitle: this.objectiveTitle,
      objectiveProgressText: this.getObjectiveProgressText(),
      elapsedSeconds: Math.round(this.elapsedSeconds),
      activeEnemyCount: aliveCount,
      bannerText: this.bannerText,
      nearbyPrompt: this.getNearbyInteractable(),
      waveRewardState: this.waveRewardState,
      muted: soundEngine.isMuted(),
      touchControlsEnabled: this.touchControlsEnabled,
    });
  }

  public dispose(): void {
    this.disposed = true;
    soundEngine.setRain(0);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.unbindInputListeners();
    this.clearDynamicEntities();
    this.atmosphere.dispose();
    this.particleInstanced.geometry.dispose();
    (this.particleInstanced.material as THREE.Material).dispose();
    this.particleInstanced.dispose();
    this.particleTrails.dispose();
    this.godRays?.dispose();
    this.textures.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (this.combatOverlayRoot.parentNode === this.container) {
      this.container.removeChild(this.combatOverlayRoot);
    }
    if (this.warpFlashOverlay.parentNode === this.container) {
      this.container.removeChild(this.warpFlashOverlay);
    }
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
