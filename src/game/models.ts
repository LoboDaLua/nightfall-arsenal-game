import * as THREE from 'three';
import {
  LIMBO_WALLS,
  RITUAL_STAR_POINTS,
  SATAN_ALTAR_POSITIONS,
  TREACHERY_CONDUIT_POSITIONS,
  TREACHERY_PILLAR_POSITIONS,
} from './campaign';
import { applyPS1VertexSnap } from './ps1Shaders';
import { CLOTHING_OPTIONS, MAPS, UPGRADE_TREE, WEAPONS, WEARABLES } from './rules';
import type { ProceduralTextures } from './textures';
import type {
  CharacterCustomization,
  EnemyKind,
  MapId,
  PedestalRewardItem,
  PickupKind,
  RelicShape,
  UpgradeNodeId,
  WeaponId,
  WearableId,
} from './types';

function makeMat(
  params: THREE.MeshStandardMaterialParameters,
  snapRes = 165
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    flatShading: true,
    ...params,
  });
  return applyPS1VertexSnap(mat, snapRes);
}

function makeTatteredRobe(topRadius: number, bottomRadius: number, height: number): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, height, 7, 1, false);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    if (y < -height / 2 + 0.001 && Math.hypot(x, z) > bottomRadius * 0.9) {
      const tooth = Math.round(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 7);
      positions.setY(i, y + (tooth % 2 === 0 ? 0.18 : 0));
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function makeWing(width: number, height: number, membrane: THREE.Material, bone: THREE.Material): THREE.Group {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(width * 0.35, height * 0.45);
  shape.lineTo(width, height * 0.8);
  shape.lineTo(width * 0.78, height * 0.05);
  shape.lineTo(width * 0.62, height * 0.2);
  shape.lineTo(width * 0.46, -height * 0.18);
  shape.lineTo(width * 0.3, -height * 0.03);
  shape.lineTo(width * 0.14, -height * 0.34);
  shape.closePath();
  const wing = new THREE.Group();
  wing.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false }), membrane));
  for (const [x, y] of [[1, 0.8], [0.62, 0.2], [0.3, -0.03]]) {
    const end = new THREE.Vector3(width * x, height * y, 0.065);
    const start = new THREE.Vector3(0, 0, 0.065);
    const direction = end.clone().sub(start);
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, direction.length(), 4), bone);
    rib.position.copy(start).add(end).multiplyScalar(0.5);
    rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    wing.add(rib);
  }
  return wing;
}

function makeBlade(width: number, length: number, thickness: number, chipped = false): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, length * 0.53);
  if (chipped) {
    shape.lineTo(width * 0.25, length * 0.6);
    shape.lineTo(width / 2, length * 0.65);
  }
  shape.lineTo(width * 0.43, length * 0.82);
  shape.lineTo(0, length);
  shape.lineTo(-width * 0.43, length * 0.82);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, thickness / 2, 0);
  return geometry;
}

function addQuadrupedLegs(
  body: THREE.Group, material: THREE.Material, spread: number, depth: number, height: number, radius: number,
): (dt: number, moving: boolean) => void {
  const geometry = new THREE.CylinderGeometry(radius, radius * 0.75, height, 5);
  geometry.translate(0, -height / 2, 0);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[-spread, depth], [spread, depth], [-spread, -depth], [spread, -depth]]) {
    const leg = new THREE.Mesh(geometry, material);
    leg.position.set(x, height, z);
    body.add(leg);
    legs.push(leg);
  }
  let gait = 0;
  return (dt, moving) => {
    if (moving) gait += dt * 7;
    legs.forEach((leg, index) => {
      const diagonal = index === 0 || index === 3 ? 1 : -1;
      const target = moving ? Math.sin(gait) * 0.38 * diagonal : 0;
      leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, target, 10, dt);
    });
  };
}

function addBipedLegs(
  body: THREE.Group, material: THREE.Material, spread: number, height: number, radius: number,
): (dt: number, moving: boolean) => void {
  const geometry = new THREE.CylinderGeometry(radius, radius * 0.8, height, 5);
  geometry.translate(0, -height / 2, 0);
  const legs = [-spread, spread].map((x) => {
    const leg = new THREE.Mesh(geometry, material);
    leg.position.set(x, height, 0);
    body.add(leg);
    return leg;
  });
  let gait = 0;
  return (dt, moving) => {
    if (moving) gait += dt * 6;
    legs.forEach((leg, index) => {
      const target = moving ? Math.sin(gait) * (index === 0 ? 0.38 : -0.38) : 0;
      leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, target, 10, dt);
    });
  };
}

function addSpikedPauldrons(body: THREE.Group, armor: THREE.Material, accent: THREE.Material, spread: number): void {
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 0), armor);
    plate.scale.set(1.15, 0.7, 1);
    plate.position.set(side * spread, 1.31, 0);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 4), accent);
    spike.position.set(side * spread, 1.55, 0);
    spike.rotation.z = side * -0.28;
    body.add(plate, spike);
  }
}

function makeGothicBook(coverMaterial: THREE.Material, pageMaterial: THREE.Material, accentMaterial: THREE.Material): THREE.Group {
  const book = new THREE.Group();
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.3), pageMaterial);
  const coverGeo = new THREE.BoxGeometry(0.46, 0.035, 0.36);
  for (const y of [-0.078, 0.078]) {
    const cover = new THREE.Mesh(coverGeo, coverMaterial);
    cover.position.y = y;
    book.add(cover);
  }
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.19, 0.36), coverMaterial);
  spine.position.x = -0.23;
  const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), accentMaterial);
  seal.scale.set(1, 0.28, 1);
  seal.position.y = 0.12;
  book.add(pages, spine, seal);
  return book;
}

function makeLanternCage(radius: number, height: number, material: THREE.Material): THREE.Group {
  const cage = new THREE.Group();
  for (const y of [-height / 2, height / 2]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.035, 4, 6), material);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y;
    cage.add(rim);
  }
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, height, 4), material);
    bar.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
    cage.add(bar);
  }
  return cage;
}

export function createContactShadow(textures: ProceduralTextures, radius = 0.9): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 12);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  mesh.renderOrder = 1;
  return mesh;
}

export function createBloodDecalMesh(textures: ProceduralTextures): THREE.Mesh {
  const geo = new THREE.CircleGeometry(0.68, 10);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: textures.bloodSplatter,
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.018;
  mesh.renderOrder = 2;
  return mesh;
}

function createVariantWeaponMesh(id: WeaponId): THREE.Group {
  const spec = WEAPONS[id];
  const group = createCoreWeaponMesh(spec.behavior as WeaponId);
  const tint = new THREE.Color(spec.accentInt);
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
    mat.color.lerp(tint, 0.6);
    if (mat.emissive && mat.emissiveIntensity > 0) mat.emissive.copy(tint).multiplyScalar(0.55);
    mesh.material = mat;
  });
  const glow = makeMat({ color: spec.accentInt, emissive: spec.accentInt, emissiveIntensity: 1.1, roughness: 0.25 });
  const extra = new THREE.Group();
  switch (spec.meshStyle) {
    case 'gem': {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), glow);
      gem.position.set(0, 0.12, 0.38);
      extra.add(gem);
      break;
    }
    case 'spikes':
      for (let i = 0; i < 3; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 4), glow);
        spike.position.set(0, 0.1, 0.3 + i * 0.16);
        extra.add(spike);
      }
      break;
    case 'ring': {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 4, 8), glow);
      ring.position.set(0, 0, 0.34);
      extra.add(ring);
      break;
    }
    case 'skull': {
      const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), makeMat({ color: 0xe7e5e4, roughness: 0.8 }));
      skull.position.set(0, 0.1, 0.4);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.03), glow);
      eye.position.set(0, 0.12, 0.5);
      extra.add(skull, eye);
      break;
    }
    default: {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 5), glow);
      flame.position.set(0, 0.14, 0.4);
      extra.add(flame);
    }
  }
  group.add(extra);
  group.scale.set(1, 1, 0.92 + ((spec.iconHue ?? 0) % 7) * 0.035);
  return group;
}

export function createWeaponMesh(id: WeaponId): THREE.Group {
  return WEAPONS[id].behavior ? createVariantWeaponMesh(id) : createCoreWeaponMesh(id);
}

/** Shared by the player rig and pedestals so every relic shape looks the same in both places. */
function addRelicShape(group: THREE.Group, shape: RelicShape | undefined, mat: THREE.Material): void {
  switch (shape) {
    case 'crown':
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const tine = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 4), mat);
        tine.position.set(Math.cos(a) * 0.24, 1.72, Math.sin(a) * 0.24);
        group.add(tine);
      }
      break;
    case 'horns':
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 5), mat);
        horn.position.set(sx * 0.26, 1.72, 0);
        horn.rotation.z = -sx * 0.55;
        group.add(horn);
      }
      break;
    case 'mask': {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.08), mat);
      plate.position.set(0, 1.42, 0.3);
      group.add(plate);
      break;
    }
    case 'halo': {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 4, 10), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 1.9, 0);
      group.add(ring);
      break;
    }
    case 'wings':
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.34), mat);
        wing.position.set(sx * 0.46, 0.7, -0.34);
        wing.rotation.set(0.3, sx * 0.35, sx * -0.55);
        group.add(wing);
      }
      break;
    case 'spikes':
      for (let i = -1; i <= 1; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 4), mat);
        spike.position.set(i * 0.2, 0.98, -0.28);
        spike.rotation.x = -0.5;
        group.add(spike);
      }
      break;
    case 'banner': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 4), mat);
      pole.position.set(0.3, 1.1, -0.36);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.03), mat);
      cloth.position.set(0.48, 1.62, -0.36);
      group.add(pole, cloth);
      break;
    }
    default:
      for (const sx of [-0.45, 0.45]) {
        const paul = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.38), mat);
        paul.position.set(sx, 0.78, 0);
        paul.rotation.z = sx < 0 ? 0.25 : -0.25;
        group.add(paul);
      }
  }
}

function createCoreWeaponMesh(id: WeaponId): THREE.Group {
  const group = new THREE.Group();
  const steelMat = makeMat({ color: 0xb8c7d9, roughness: 0.28, metalness: 0.8 });
  const darkIronMat = makeMat({ color: 0x3b4454, roughness: 0.38, metalness: 0.72 });
  const woodMat = makeMat({ color: 0x5c3c24, roughness: 0.85, metalness: 0.05 });

  if (id === 'sword') {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.34, 6), woodMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = 0.14;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.09), darkIronMat);
    guard.position.z = 0.32;
    const blade = new THREE.Mesh(makeBlade(0.16, 1.25, 0.04, true), steelMat);
    blade.position.z = 0.34;
    group.add(grip, guard, blade);
  } else if (id === 'club') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.72, 6), woodMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.34;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.56, 7), woodMat);
    head.rotation.x = Math.PI / 2;
    head.position.z = 0.92;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.14, 7), darkIronMat);
    band.rotation.x = Math.PI / 2;
    band.position.z = 0.98;
    const spike1 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 4), steelMat);
    spike1.position.set(0.24, 0, 0.98);
    spike1.rotation.z = -Math.PI / 2;
    const spike2 = spike1.clone();
    spike2.position.set(-0.24, 0, 0.98);
    spike2.rotation.z = Math.PI / 2;
    group.add(shaft, head, band, spike1, spike2);
  } else if (id === 'chain') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.32, 6), woodMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.14;
    group.add(handle);
    for (let i = 0; i < 4; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.022, 4, 6), darkIronMat);
      link.position.z = 0.36 + i * 0.13;
      if (i % 2 === 1) link.rotation.z = Math.PI / 2;
      group.add(link);
    }
    const knifeBase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.42), steelMat);
    knifeBase.position.z = 1.04;
    const knifeTip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 4), steelMat);
    knifeTip.rotation.x = Math.PI / 2;
    knifeTip.position.z = 1.38;
    group.add(knifeBase, knifeTip);
  } else if (id === 'fangs') {
    const chitinMat = makeMat({ color: 0x1b2b22, roughness: 0.6, metalness: 0.15 });
    const venomMat = makeMat({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.85, roughness: 0.25 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.24), chitinMat);
    base.position.z = 0.16;
    const fangL = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.56, 5), venomMat);
    fangL.rotation.x = Math.PI / 2 + 0.12;
    fangL.position.set(-0.1, 0, 0.48);
    const fangR = fangL.clone();
    fangR.position.x = 0.1;
    group.add(base, fangL, fangR);
  } else if (id === 'pistol') {
    const gunMat = makeMat({ color: 0x2a3240, roughness: 0.35, metalness: 0.78 });
    const brassMat = makeMat({ color: 0xfacc15, roughness: 0.3, metalness: 0.8, emissive: 0x713f12, emissiveIntensity: 0.25 });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.14), woodMat);
    grip.position.set(0, -0.1, 0.12);
    grip.rotation.x = -0.22;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.54), gunMat);
    body.position.set(0, 0.02, 0.3);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.2, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, 0.62);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.05), brassMat);
    sight.position.set(0, 0.1, 0.52);
    group.add(grip, body, barrel, sight);
  } else if (id === 'sniper') {
    const bodyMat = makeMat({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
    const opticMat = makeMat({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.9, roughness: 0.2 });
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.34), woodMat);
    stock.position.set(0, -0.02, 0.06);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.62), bodyMat);
    receiver.position.set(0, 0.02, 0.45);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.92, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, 1.15);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 6), darkIronMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.14, 0.48);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.04), opticMat);
    lens.position.set(0, 0.14, 0.67);
    group.add(stock, receiver, barrel, scope, lens);
  } else if (id === 'axe') {
    const axeMat = makeMat({ color: 0xfb923c, roughness: 0.32, metalness: 0.72 });
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 1.25, 6), woodMat);
    haft.rotation.x = Math.PI / 2;
    haft.position.z = 0.6;
    const headBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.24), darkIronMat);
    headBase.position.z = 1.05;
    const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.44), axeMat);
    bladeL.position.set(-0.2, 0, 1.06);
    const bladeR = bladeL.clone();
    bladeR.position.x = 0.2;
    group.add(haft, headBase, bladeL, bladeR);
  } else if (id === 'scythe') {
    const soulMat = makeMat({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.75, roughness: 0.25 });
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.48, 6), darkIronMat);
    staff.rotation.x = Math.PI / 2;
    staff.position.z = 0.72;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), steelMat);
    collar.position.z = 1.38;
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.16), soulMat);
    blade1.position.set(0.24, 0, 1.42);
    blade1.rotation.y = -0.3;
    const blade2 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 4), soulMat);
    blade2.rotation.z = -Math.PI / 2;
    blade2.rotation.y = -0.45;
    blade2.position.set(0.56, 0, 1.28);
    group.add(staff, collar, blade1, blade2);
  } else if (id === 'shotgun') {
    const bodyMat = makeMat({ color: 0x334155, roughness: 0.4, metalness: 0.75 });
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.3), woodMat);
    stock.position.set(0, -0.06, 0.12);
    stock.rotation.x = -0.25;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.44), bodyMat);
    receiver.position.set(0, 0.02, 0.36);
    const barrelL = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.56, 6), steelMat);
    barrelL.rotation.x = Math.PI / 2;
    barrelL.position.set(-0.04, 0.05, 0.76);
    const barrelR = barrelL.clone();
    barrelR.position.x = 0.04;
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.26), woodMat);
    pump.position.set(0, -0.02, 0.7);
    group.add(stock, receiver, barrelL, barrelR, pump);
  } else if (id === 'crossbow') {
    const bowMat = makeMat({ color: 0xa78bfa, emissive: 0x6d28d9, emissiveIntensity: 0.45, roughness: 0.35 });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.85), woodMat);
    rail.position.z = 0.42;
    const prod = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.07, 0.1), darkIronMat);
    prod.position.z = 0.78;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.52, 5), bowMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0, 0.08, 0.58);
    group.add(rail, prod, bolt);
  } else if (id === 'flamethrower') {
    const tankMat = makeMat({ color: 0xea580c, roughness: 0.45, metalness: 0.4 });
    const nozzleMat = makeMat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.2 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.62), darkIronMat);
    body.position.set(0, 0.02, 0.38);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.38, 7), tankMat);
    tank.position.set(0, -0.14, 0.42);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.46, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, 0.85);
    const pilot = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), nozzleMat);
    pilot.position.set(0, 0.04, 1.12);
    group.add(body, tank, barrel, pilot);
  } else if (id === 'katana') {
    const glowEdge = makeMat({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.85 });
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.38, 6), darkIronMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.z = 0.15;
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 8), woodMat);
    tsuba.rotation.x = Math.PI / 2;
    tsuba.position.z = 0.35;
    const blade = new THREE.Mesh(makeBlade(0.1, 1.24, 0.06), glowEdge);
    blade.position.z = 0.36;
    group.add(hilt, tsuba, blade);
  } else if (id === 'halberd') {
    const runeMat = makeMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.25 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.65, 6), woodMat);
    pole.rotation.x = Math.PI / 2;
    pole.position.z = 0.75;
    const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 4), runeMat);
    spearTip.rotation.x = Math.PI / 2;
    spearTip.position.z = 1.75;
    const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.34), runeMat);
    axeHead.position.set(0.18, 0, 1.38);
    group.add(pole, spearTip, axeHead);
  } else if (id === 'chakram') {
    const discMat = makeMat({ color: 0xfda4af, emissive: 0xe11d48, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.85 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 5, 12), discMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.z = 0.42;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 6), darkIronMat);
    hub.position.z = 0.42;
    group.add(ring, hub);
  } else if (id === 'railgun') {
    const coilMat = makeMat({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.3, roughness: 0.2 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.78), darkIronMat);
    frame.position.set(0, 0.02, 0.48);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.08, 0.72), steelMat);
    railL.position.set(-0.06, 0.06, 1.04);
    const railR = railL.clone();
    railR.position.x = 0.06;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.65), coilMat);
    core.position.set(0, 0.06, 1.0);
    group.add(frame, railL, railR, core);
  } else if (id === 'grimoire') {
    const coverMat = makeMat({ color: 0x1e293b, roughness: 0.7 });
    const pageMat = makeMat({ color: 0x4ade80, emissive: 0x16a34a, emissiveIntensity: 1.1 });
    const book = makeGothicBook(coverMat, pageMat, steelMat);
    book.position.z = 0.36;
    group.add(book);
  } else if (id === 'minigun') {
    const drumMat = makeMat({ color: 0xfde047, roughness: 0.35, metalness: 0.75 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.48), darkIronMat);
    body.position.set(0, 0.0, 0.36);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 8), drumMat);
    drum.position.set(0, -0.16, 0.38);
    const barrels = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.72, 6), steelMat);
    barrels.rotation.x = Math.PI / 2;
    barrels.position.set(0, 0.02, 0.92);
    group.add(body, drum, barrels);
  } else if (id === 'greatsword') {
    const magmaEdge = makeMat({ color: 0xff6b35, emissive: 0xea580c, emissiveIntensity: 0.85, roughness: 0.3, metalness: 0.7 });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.46, 6), woodMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = 0.18;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.14), darkIronMat);
    guard.position.z = 0.42;
    const blade = new THREE.Mesh(makeBlade(0.3, 1.78, 0.06, true), magmaEdge);
    blade.position.z = 0.44;
    group.add(grip, guard, blade);
  } else if (id === 'arcane_staff') {
    const arcaneMat = makeMat({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 1.2, roughness: 0.2 });
    const goldMat = makeMat({ color: 0xfacc15, roughness: 0.3, metalness: 0.8 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.55, 6), woodMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.72;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 5, 8, Math.PI * 1.4), goldMat);
    crown.position.set(0, 0, 1.54);
    crown.rotation.z = -Math.PI * 0.2;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), arcaneMat);
    crystal.position.set(0, 0, 1.58);
    group.add(shaft, crown, crystal);
  } else if (id === 'void_orb') {
    const voidMat = makeMat({ color: 0x1e1b4b, emissive: 0x7e22ce, emissiveIntensity: 1.4, roughness: 0.2 });
    const ringMat = makeMat({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 0.9, roughness: 0.25 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 6), darkIronMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.18;
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), voidMat);
    core.position.z = 0.56;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 4, 12), ringMat);
    ring.rotation.x = Math.PI / 3;
    ring.position.z = 0.56;
    group.add(handle, core, ring);
  } else if (id === 'stormcaller_wand') {
    const copperMat = makeMat({ color: 0xd97706, roughness: 0.3, metalness: 0.8 });
    const sparkMat = makeMat({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, roughness: 0.18 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.86, 6), copperMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.42;
    const forkL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.3), sparkMat);
    forkL.position.set(-0.08, 0, 0.94);
    forkL.rotation.y = -0.25;
    const forkR = forkL.clone();
    forkR.position.x = 0.08;
    forkR.rotation.y = 0.25;
    const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), sparkMat);
    node.position.z = 0.96;
    group.add(shaft, forkL, forkR, node);
  } else if (id === 'frostbrand') {
    const iceMat = makeMat({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.45 });
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.36, 6), darkIronMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = 0.15;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.11), iceMat);
    guard.position.z = 0.35;
    const blade = new THREE.Mesh(makeBlade(0.18, 1.42, 0.045, true), iceMat);
    blade.position.z = 0.37;
    group.add(grip, guard, blade);
  } else if (id === 'cursed_censer') {
    const bronzeMat = makeMat({ color: 0x92400e, roughness: 0.45, metalness: 0.72 });
    const blightMat = makeMat({ color: 0x4ade80, emissive: 0x16a34a, emissiveIntensity: 1.35, roughness: 0.2 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.72, 6), woodMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.z = 0.34;
    const cage = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), bronzeMat);
    cage.position.set(0, -0.14, 0.82);
    const flame = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), blightMat);
    flame.position.set(0, -0.14, 0.82);
    group.add(rod, cage, flame);
  } else if (id === 'runic_gauntlets') {
    const plateMat = makeMat({ color: 0x78350f, roughness: 0.38, metalness: 0.76 });
    const runeMat = makeMat({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.2, roughness: 0.2 });
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.36), plateMat);
    cuff.position.set(0, -0.02, 0.16);
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.16), runeMat);
    knuckle.position.set(0, 0, 0.38);
    group.add(cuff, knuckle);
  } else if (id === 'starfire_bow') {
    const bowMat = makeMat({ color: 0xfde047, emissive: 0xca8a04, emissiveIntensity: 0.55, roughness: 0.28, metalness: 0.65 });
    const starMat = makeMat({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.35, roughness: 0.2 });
    const limbTop = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.07), bowMat);
    limbTop.position.set(0, 0.26, 0.42);
    limbTop.rotation.x = -0.35;
    const limbBot = limbTop.clone();
    limbBot.position.y = -0.26;
    limbBot.rotation.x = 0.35;
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.12), darkIronMat);
    riser.position.set(0, 0, 0.35);
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 5), starMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 0, 0.58);
    group.add(limbTop, limbBot, riser, arrow);
  } else if (id === 'saunfrdv') {
    const obsidianMat = makeMat({ color: 0x18181b, roughness: 0.35, metalness: 0.78 });
    const goldMat = makeMat({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.85 });
    const hellCoreMat = makeMat({ color: 0xf97316, emissive: 0xef4444, emissiveIntensity: 1.5, roughness: 0.18 });
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.44), obsidianMat);
    stock.position.set(0, -0.02, 0.1);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.74), obsidianMat);
    receiver.position.set(0, 0.04, 0.56);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), hellCoreMat);
    core.scale.set(0.85, 0.85, 2.2);
    core.position.set(0, 0.06, 0.72);
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.86), goldMat);
    railTop.position.set(0, 0.16, 1.04);
    const railBot = railTop.clone();
    railBot.position.y = -0.06;
    const bayonetL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.46, 4), goldMat);
    bayonetL.rotation.x = Math.PI / 2;
    bayonetL.position.set(-0.1, 0.05, 1.56);
    const bayonetR = bayonetL.clone();
    bayonetR.position.x = 0.1;
    group.add(stock, receiver, core, railTop, railBot, bayonetL, bayonetR);
  }

  return group;
}

export interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  cloakTail: THREE.Mesh;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  weaponMount: THREE.Group;
  blockShield: THREE.Mesh;
  parryRing: THREE.Mesh;
  carriedCorpse: THREE.Group;
  boostAura: THREE.Mesh;
  orbitalGroup: THREE.Group;
  orbitals: THREE.Mesh[];
  bansheeBubble: THREE.Mesh;
  wearableAura: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  setWeapon: (id: WeaponId) => void;
  setWearable: (id: WearableId | null, secondaryId?: WearableId | null) => void;
  setBansheeShieldActive: (active: boolean) => void;
  setHitFlash: (active: boolean) => void;
  applyCustomization: (custom: CharacterCustomization) => void;
  setOrbitalCount: (count: number) => void;
}

export function createPlayerRig(
  textures: ProceduralTextures,
  initialCustom?: CharacterCustomization
): PlayerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const upperBody = new THREE.Group();
  upperBody.position.y = 0.56;

  const cloakMat = makeMat({ color: 0x26354d, roughness: 0.82, metalness: 0.08 });
  const secondaryMat = makeMat({ color: 0x1a2233, roughness: 0.85, metalness: 0.06 });
  const trimMat = makeMat({ color: 0x64748b, roughness: 0.35, metalness: 0.72 });
  const skinMat = makeMat({ color: 0xf1d2bd, roughness: 0.75, metalness: 0.04 });
  const bootMat = makeMat({ color: 0x1e1815, roughness: 0.9, metalness: 0.05 });
  const eyeMat = makeMat({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, roughness: 0.2 });

  const flashables = [cloakMat, secondaryMat, trimMat, bootMat];

  const legGeo = new THREE.BoxGeometry(0.24, 0.6, 0.26);
  legGeo.translate(0, -0.3, 0);
  const leftLeg = new THREE.Mesh(legGeo, bootMat);
  leftLeg.position.set(-0.2, 0.6, 0);
  const rightLeg = new THREE.Mesh(legGeo, bootMat);
  rightLeg.position.set(0.2, 0.6, 0);

  const bootToeGeo = new THREE.BoxGeometry(0.25, 0.18, 0.36);
  for (const leg of [leftLeg, rightLeg]) {
    const bootToe = new THREE.Mesh(bootToeGeo, bootMat);
    bootToe.position.set(0, -0.51, 0.08);
    leg.add(bootToe);
  }

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.88, 7), cloakMat);
  torso.position.y = 0.42;
  torso.castShadow = true;

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.26, 7), secondaryMat);
  belt.position.y = 0.08;
  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), trimMat);
  buckle.scale.set(1, 0.8, 0.45);
  buckle.position.set(0, 0.1, 0.475);

  const cloakShape = new THREE.Shape();
  cloakShape.moveTo(-0.28, 0);
  cloakShape.lineTo(0.28, 0);
  cloakShape.lineTo(0.31, -0.68);
  cloakShape.lineTo(0.17, -0.56);
  cloakShape.lineTo(0.06, -0.72);
  cloakShape.lineTo(-0.05, -0.57);
  cloakShape.lineTo(-0.19, -0.69);
  cloakShape.lineTo(-0.31, -0.6);
  cloakShape.closePath();
  const cloakGeo = new THREE.ExtrudeGeometry(cloakShape, { depth: 0.05, bevelEnabled: false });
  const cloakTail = new THREE.Mesh(cloakGeo, secondaryMat);
  cloakTail.position.set(0, 0.64, -0.28);
  cloakTail.rotation.x = 0.16;

  const pauldronGeo = new THREE.BoxGeometry(0.28, 0.18, 0.34);
  const pLeft = new THREE.Mesh(pauldronGeo, trimMat);
  pLeft.position.set(-0.42, 0.74, 0);
  pLeft.rotation.z = 0.22;
  const pRight = new THREE.Mesh(pauldronGeo, trimMat);
  pRight.position.set(0.42, 0.74, 0);
  pRight.rotation.z = -0.22;

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.0, 0);

  const face = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), skinMat);
  face.position.set(0, 0, 0.04);
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.055, 0.05), eyeMat);
  eyes.position.set(0, 0.02, 0.185);

  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.1, 0);

  const hoodMesh = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.56, 6), cloakMat);
  const hunterBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.54, 0.06, 8), secondaryMat);
  hunterBrim.position.y = 0.04;
  const hunterCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.32, 7), cloakMat);
  hunterCrown.position.y = 0.2;
  const hunterHat = new THREE.Group();
  hunterHat.add(hunterBrim, hunterCrown);

  const knightHelm = new THREE.Group();
  const helmBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.36), trimMat);
  helmBox.position.y = -0.06;
  const helmCrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.42), secondaryMat);
  helmCrest.position.y = 0.16;
  knightHelm.add(helmBox, helmCrest);

  const roninHat = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.32, 8), trimMat);
  roninHat.position.y = 0.14;

  const alchemistGoggles = new THREE.Group();
  const goggleBand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.32), secondaryMat);
  goggleBand.position.y = -0.06;
  const lensL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 6), eyeMat);
  lensL.rotation.x = Math.PI / 2;
  lensL.position.set(-0.08, -0.06, 0.16);
  const lensR = lensL.clone();
  lensR.position.x = 0.08;
  alchemistGoggles.add(goggleBand, lensL, lensR);

  const collarMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.22, 7, 1, true), trimMat);
  collarMesh.position.y = -0.22;

  hatGroup.add(hoodMesh, hunterHat, knightHelm, roninHat, alchemistGoggles, collarMesh);
  headGroup.add(face, eyes, hatGroup);

  const armGeo = new THREE.BoxGeometry(0.17, 0.44, 0.17);
  armGeo.translate(0, -0.16, 0.08);
  const handGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 0.68, 0);
  const leftSleeve = new THREE.Mesh(armGeo, cloakMat);
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(0, -0.38, 0.12);
  leftArm.add(leftSleeve, leftHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 0.68, 0);
  const rightSleeve = new THREE.Mesh(armGeo, cloakMat);
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0, -0.38, 0.12);
  rightArm.add(rightSleeve, rightHand);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.24, 0.22);
  rightArm.add(weaponMount);

  const blockShield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 1.2, 8, 1, true, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
  );
  blockShield.position.set(0, 1.0, 0.25);
  blockShield.visible = false;

  const boostAura = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.08, 16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
  );
  boostAura.rotation.x = -Math.PI / 2;
  boostAura.position.y = 0.05;
  boostAura.visible = false;

  // Spectral orbital blades (unlocked via Upgrade Tree!)
  const orbitalGroup = new THREE.Group();
  orbitalGroup.position.y = 1.05;
  const orbitals: THREE.Mesh[] = [];
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
  const orbGeo = new THREE.OctahedronGeometry(0.24, 0);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(orbGeo, orbMat);
    m.scale.set(0.6, 0.35, 1.5);
    m.visible = false;
    orbitalGroup.add(m);
    orbitals.push(m);
  }

  const bansheeBubble = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.05, 1),
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
      depthWrite: false,
    })
  );
  bansheeBubble.position.y = 1.02;
  bansheeBubble.visible = false;

  const wearableAura = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.32, 16),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  wearableAura.rotation.x = -Math.PI / 2;
  wearableAura.position.y = 0.04;
  wearableAura.visible = false;

  const wearableGroup = new THREE.Group();
  const secondaryWearableGroup = new THREE.Group();
  secondaryWearableGroup.position.set(0.42, 0.18, 0.22);
  secondaryWearableGroup.scale.setScalar(0.42);
  const frostFistMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.24, 0.24),
    makeMat({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.9, roughness: 0.2 })
  );
  frostFistMesh.position.set(0, -0.38, 0.14);
  frostFistMesh.visible = false;
  leftArm.add(frostFistMesh);

  const parryRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.08, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 })
  );
  parryRing.rotation.x = Math.PI / 2;
  parryRing.position.y = 1.05;
  parryRing.visible = false;

  const carriedCorpse = new THREE.Group();
  carriedCorpse.position.set(0, 0.34, -0.52);
  const corpseMat = makeMat({ color: 0x475569, roughness: 0.88 });
  const corpseBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.72), corpseMat);
  const corpseHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), corpseMat);
  corpseHead.position.set(0, 0.14, 0.42);
  carriedCorpse.add(corpseBody, corpseHead);
  carriedCorpse.visible = false;

  upperBody.add(torso, belt, buckle, cloakTail, pLeft, pRight, headGroup, leftArm, rightArm, carriedCorpse, wearableGroup, secondaryWearableGroup);
  bodyGroup.add(leftLeg, rightLeg, upperBody, blockShield, parryRing, bansheeBubble);
  root.add(boostAura, wearableAura, orbitalGroup, createContactShadow(textures, 0.85));

  const weaponIds = Object.keys(WEAPONS) as WeaponId[];
  const weaponMeshes = {} as Record<WeaponId, THREE.Group>;
  for (const wid of weaponIds) weaponMeshes[wid] = createWeaponMesh(wid);

  let currentWeapon: WeaponId = 'sword';
  let currentWearables: Array<WearableId | null> = [null, null];
  weaponMount.add(weaponMeshes.sword);

  const applyCustomization = (custom: CharacterCustomization) => {
    skinMat.color.set(custom.skinColor);
    const cloth = CLOTHING_OPTIONS.find((c) => c.id === custom.clothing) ?? CLOTHING_OPTIONS[0];
    cloakMat.color.setHex(cloth.primaryHex);
    secondaryMat.color.setHex(cloth.secondaryHex);
    trimMat.color.setHex(cloth.trimHex);

    if (custom.gender === 'male') {
      torso.scale.set(1.18, 1.04, 1.1);
      pLeft.scale.set(1.22, 1.15, 1.15);
      pRight.scale.set(1.22, 1.15, 1.15);
      pLeft.position.x = -0.48;
      pRight.position.x = 0.48;
      leftArm.position.x = -0.48;
      rightArm.position.x = 0.48;
      belt.scale.set(1.02, 1, 1.02);
    } else if (custom.gender === 'female') {
      torso.scale.set(0.86, 1.0, 0.9);
      pLeft.scale.set(0.82, 0.85, 0.85);
      pRight.scale.set(0.82, 0.85, 0.85);
      pLeft.position.x = -0.36;
      pRight.position.x = 0.36;
      leftArm.position.x = -0.36;
      rightArm.position.x = 0.36;
      belt.scale.set(1.12, 1.15, 1.08);
    } else {
      torso.scale.set(1.0, 1.0, 1.0);
      pLeft.scale.set(1.0, 1.0, 1.0);
      pRight.scale.set(1.0, 1.0, 1.0);
      pLeft.position.x = -0.42;
      pRight.position.x = 0.42;
      leftArm.position.x = -0.42;
      rightArm.position.x = 0.42;
      belt.scale.set(1.0, 1.0, 1.0);
    }

    hoodMesh.visible = custom.clothing === 'shadow_cloak';
    hunterHat.visible = custom.clothing === 'hunter_coat';
    knightHelm.visible = custom.clothing === 'iron_plate';
    roninHat.visible = custom.clothing === 'ronin_garb';
    alchemistGoggles.visible = custom.clothing === 'alchemist';
    collarMesh.visible = custom.clothing === 'wasteland_jacket';
  };

  if (initialCustom) applyCustomization(initialCustom);
  else applyCustomization({ skinColor: '#f1d2bd', gender: 'neuter', clothing: 'shadow_cloak' });

  const setWearable = (id: WearableId | null, secondaryId: WearableId | null = null) => {
    if (id === currentWearables[0] && secondaryId === currentWearables[1]) return;
    currentWearables = [id, secondaryId === id ? null : secondaryId];
    while (wearableGroup.children.length > 0) wearableGroup.remove(wearableGroup.children[0]);
    while (secondaryWearableGroup.children.length > 0) secondaryWearableGroup.remove(secondaryWearableGroup.children[0]);
    frostFistMesh.visible = id === 'iceborn_gauntlet' || secondaryId === 'iceborn_gauntlet';
    wearableAura.visible = false;
    if (!id && !secondaryId) return;

    const spec = id ? WEARABLES[id] : null;
    const plateMat = spec ? makeMat({
      color: spec.accentInt,
      emissive: spec.accentInt,
      emissiveIntensity: 0.32,
      roughness: 0.35,
      metalness: 0.65,
    }) : null;

    const auraId = id === 'sunfire_aegis' || id === 'frozen_heart'
      ? id
      : secondaryId === 'sunfire_aegis' || secondaryId === 'frozen_heart'
      ? secondaryId
      : null;
    if (auraId) {
      const auraMat = wearableAura.material as THREE.MeshBasicMaterial;
      auraMat.color.setHex(WEARABLES[auraId].accentInt);
      wearableAura.visible = true;
    }

    if (id === 'thornmail' && plateMat) {
      for (const sx of [-0.46, 0.46]) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 4), plateMat);
        spike.position.set(sx, 0.94, 0);
        spike.rotation.z = sx < 0 ? 0.45 : -0.45;
        wearableGroup.add(spike);
      }
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.44), plateMat);
      plate.position.set(0, 0.49, 0);
      wearableGroup.add(plate);
    } else if (id === 'force_of_nature' && plateMat) {
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.85, 0.08), plateMat);
      cape.position.set(0, 0.36, -0.32);
      cape.rotation.x = 0.16;
      wearableGroup.add(cape);
    } else if (id === 'jaksho' && plateMat) {
      const carapace = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), plateMat);
      carapace.scale.set(1.2, 1.1, 0.85);
      carapace.position.set(0, 0.5, -0.14);
      wearableGroup.add(carapace);
    } else if (spec && plateMat) {
      addRelicShape(wearableGroup, spec.shape, plateMat);
    }

    if (secondaryId) {
      const secondarySpec = WEARABLES[secondaryId];
      const secondaryMat = makeMat({
        color: secondarySpec.accentInt,
        emissive: secondarySpec.accentInt,
        emissiveIntensity: 0.42,
        roughness: 0.35,
        metalness: 0.65,
      });
      const charm = new THREE.Group();
      addRelicShape(charm, secondarySpec.shape, secondaryMat);
      secondaryWearableGroup.add(charm);
    }
  };

  return {
    root,
    bodyGroup,
    upperBody,
    headGroup,
    cloakTail,
    rightArm,
    leftArm,
    weaponMount,
    blockShield,
    parryRing,
    carriedCorpse,
    boostAura,
    orbitalGroup,
    orbitals,
    bansheeBubble,
    wearableAura,
    leftLeg,
    rightLeg,
    setWeapon: (id: WeaponId) => {
      if (id === currentWeapon) return;
      weaponMount.remove(weaponMeshes[currentWeapon]);
      currentWeapon = id;
      weaponMount.add(weaponMeshes[id]);
    },
    setWearable,
    setBansheeShieldActive: (active: boolean) => {
      bansheeBubble.visible = active && currentWearables.includes('banshees_veil');
    },
    setHitFlash: (active: boolean) => {
      for (const m of flashables) {
        m.emissive.setHex(active ? 0xffffff : 0x000000);
        m.emissiveIntensity = active ? 0.85 : 0;
      }
    },
    applyCustomization,
    setOrbitalCount: (count: number) => {
      for (let i = 0; i < orbitals.length; i++) {
        orbitals[i].visible = i < count;
      }
    },
  };
}

export interface EnemyRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  weaponArm: THREE.Group;
  coreWeakPoint: THREE.Mesh | null;
  laserLine: THREE.Line | null;
  wingGroup?: THREE.Group;
  specialPart?: THREE.Group;
  setHitFlash: (active: boolean, colorHex?: number) => void;
  setPoisonTint: (active: boolean) => void;
  updateAnimation?: (dt: number, moving: boolean) => void;
  dispose?: () => void;
}

export function createEnemyRig(kind: EnemyKind, textures: ProceduralTextures): EnemyRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const flashables: THREE.MeshStandardMaterial[] = [];
  const weaponArm = new THREE.Group();
  let coreWeakPoint: THREE.Mesh | null = null;
  let laserLine: THREE.Line | null = null;
  let wingGroup: THREE.Group | undefined;
  let specialPart: THREE.Group | undefined;
  let updateAnimation: EnemyRig['updateAnimation'];

  if (kind === 'zombie_sword' || kind === 'zombie_club' || kind === 'zombie_bomber' || kind === 'boss_zombie') {
    const isBoss = kind === 'boss_zombie';
    const isBrute = kind === 'zombie_club';
    const isBomber = kind === 'zombie_bomber';
    const scale = isBoss ? 3.6 : isBrute ? 1.18 : 1.0;
    bodyGroup.scale.setScalar(scale);

    const skinMat = makeMat({
      color: isBoss ? 0x3a5a38 : isBomber ? 0x65a30d : isBrute ? 0x4d6b47 : 0x5c7c54,
      roughness: 0.85,
    });
    const ragMat = makeMat({
      color: isBoss ? 0x281e24 : isBomber ? 0x3f2e18 : isBrute ? 0x3b2a26 : 0x2b3340,
      roughness: 0.92,
    });
    const eyeMat = makeMat({
      color: isBoss ? 0xa3e635 : isBomber ? 0xf97316 : 0xfef08a,
      emissive: isBoss ? 0x65a30d : isBomber ? 0xea580c : 0xeab308,
      emissiveIntensity: 1.4,
    });
    flashables.push(skinMat, ragMat);

    const legGeometry = new THREE.CylinderGeometry(0.12, 0.09, 0.56, 5);
    legGeometry.translate(0, -0.28, 0);
    const leftLeg = new THREE.Mesh(legGeometry, ragMat);
    const rightLeg = new THREE.Mesh(legGeometry, ragMat);
    leftLeg.position.set(-0.15, 0.56, 0);
    rightLeg.position.set(0.15, 0.56, 0);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.74, 5), ragMat);
    torso.position.y = 0.9;
    torso.rotation.x = 0.14;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), skinMat);
    head.position.set(0, 1.44, 0.08);
    head.rotation.z = 0.12;
    const woundMat = makeMat({ color: 0x321016, roughness: 0.9 });
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.045, 0.035), woundMat);
    mouth.position.set(0, 1.34, 0.284);
    const eyes = new THREE.Group();
    for (const x of [-0.085, 0.085]) {
      const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), eyeMat);
      eye.position.set(x, 1.48, 0.29);
      eyes.add(eye);
    }
    const exposedBoneMat = makeMat({ color: 0xafa08b, roughness: 0.95 });
    const wound = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.04), woundMat);
    wound.position.set(-0.06, 0.92, 0.315);
    wound.rotation.z = 0.2;
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.025, 0.025), exposedBoneMat);
      rib.position.set(-0.06, 0.84 + i * 0.07, 0.342);
      bodyGroup.add(rib);
    }

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.18), skinMat);
    leftArm.position.set(-0.4, 1.05, 0.18);
    leftArm.rotation.x = -0.9;

    weaponArm.position.set(0.4, 1.08, 0.05);
    const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.18), skinMat);
    armMesh.position.set(0, -0.18, 0.12);
    armMesh.rotation.x = -0.6;
    weaponArm.add(armMesh);

    if (isBomber) {
      const sacMat = makeMat({ color: 0xa3e635, emissive: 0x84cc16, emissiveIntensity: 1.4 });
      const sac1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), sacMat);
      sac1.position.set(0, 1.02, 0.18);
      bodyGroup.add(sac1);
    } else if (isBoss) {
      const cleaver = createWeaponMesh('greatsword');
      cleaver.scale.setScalar(1.05);
      cleaver.position.set(0, -0.28, 0.22);
      weaponArm.add(cleaver);
      const pustule = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.28, 0),
        makeMat({ color: 0x84cc16, emissive: 0x4d7c0f, emissiveIntensity: 1.2 })
      );
      pustule.position.set(-0.24, 1.25, -0.15);
      bodyGroup.add(pustule);
    } else {
      const wMesh = createWeaponMesh(isBrute ? 'club' : 'sword');
      wMesh.scale.setScalar(0.85);
      wMesh.position.set(0, -0.25, 0.22);
      weaponArm.add(wMesh);
    }

    bodyGroup.add(leftLeg, rightLeg, torso, head, eyes, mouth, wound, leftArm, weaponArm);
    let gait = 0;
    updateAnimation = (dt, moving) => {
      if (moving) gait += dt * 7;
      const stride = moving ? Math.sin(gait) * 0.5 : 0;
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, stride, 12, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -stride, 12, dt);
    };
    root.add(createContactShadow(textures, 0.85 * scale));
  } else if (kind === 'cultist' || kind === 'plague_archon') {
    const isArchon = kind === 'plague_archon';
    const robeMat = makeMat({ color: isArchon ? 0x123026 : 0x311d52, roughness: 0.8 });
    const glowMat = makeMat({
      color: isArchon ? 0x4ade80 : 0xa78bfa,
      emissive: isArchon ? 0x22c55e : 0x7c3aed,
      emissiveIntensity: 1.4,
    });
    flashables.push(robeMat);
    const robe = new THREE.Mesh(makeTatteredRobe(0.18, 0.48, 1.45), robeMat);
    robe.position.y = isArchon ? 1.05 : 0.82;
    const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 6), robeMat);
    cowl.position.y = isArchon ? 1.85 : 1.62;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), glowMat);
    eyes.position.set(0, isArchon ? 1.65 : 1.42, 0.2);

    weaponArm.position.set(0.36, isArchon ? 1.3 : 1.08, 0.1);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 5), robeMat);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), glowMat);
    orb.position.y = 0.72;
    weaponArm.add(staff, orb);
    bodyGroup.add(robe, cowl, eyes, weaponArm);
    root.add(createContactShadow(textures, 0.82));
  } else if (kind === 'skeleton' || kind === 'skeleton_archer' || kind === 'boss_skeleton3') {
    const isArcher = kind === 'skeleton_archer';
    const isBoss3 = kind === 'boss_skeleton3';
    const scale = isBoss3 ? 3.55 : 1.0;
    bodyGroup.scale.setScalar(scale);

    const boneMat = makeMat({ color: isBoss3 ? 0xcfd8cc : isArcher ? 0xcbd5e1 : 0xd6d3c9, roughness: 0.65 });
    const darkMat = makeMat({ color: 0x161b22, roughness: 0.9 });
    const eyeMat = makeMat({
      color: isBoss3 ? 0x4ade80 : isArcher ? 0xa78bfa : 0xf43f5e,
      emissive: isBoss3 ? 0x22c55e : isArcher ? 0x7c3aed : 0xe11d48,
      emissiveIntensity: 1.5,
    });
    flashables.push(boneMat);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.24), boneMat);
    pelvis.position.y = 0.56;
    updateAnimation = addBipedLegs(bodyGroup, boneMat, 0.14, 0.56, 0.06);
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.64, 5), boneMat);
    spine.position.y = 0.92;
    const ribs = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.22 - i * 0.015, 0.035, 4, 8, Math.PI * 1.45), boneMat);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = -Math.PI * 0.22;
      rib.position.y = 0.84 + i * 0.16;
      ribs.add(rib);
    }

    if (isBoss3) {
      // Three menacing skulls side by side with green fire crowns!
      for (const ox of [-0.32, 0, 0.32]) {
        const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 0), boneMat);
        s.position.set(ox, ox === 0 ? 1.56 : 1.44, 0.04);
        const e = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.05), eyeMat);
        e.position.set(ox, s.position.y, 0.22);
        const crown = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 5), eyeMat);
        crown.position.set(ox, s.position.y + 0.24, 0.04);
        bodyGroup.add(s, e, crown);
      }
    } else {
      const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), boneMat);
      skull.position.set(0, 1.48, 0.03);
      const sockets = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.1), darkMat);
      sockets.position.set(0, 1.48, 0.19);
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.04), eyeMat);
      eyes.position.set(0, 1.48, 0.24);
      bodyGroup.add(skull, sockets, eyes);
    }

    weaponArm.position.set(0.36, 1.15, 0.06);
    const armBone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.46, 5), boneMat);
    armBone.rotation.x = -0.8;
    armBone.position.set(0, -0.1, 0.15);
    const wMesh = createWeaponMesh(isBoss3 ? 'scythe' : isArcher ? 'crossbow' : 'chain');
    wMesh.scale.setScalar(0.95);
    wMesh.position.set(0, -0.18, 0.25);
    weaponArm.add(armBone, wMesh);

    if (isArcher) {
      const laserGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0.3, 1.15, 0.8),
        new THREE.Vector3(0.3, 1.15, 16),
      ]);
      laserLine = new THREE.Line(
        laserGeo,
        new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.65 })
      );
      laserLine.visible = false;
      bodyGroup.add(laserLine);
    }

    bodyGroup.add(pelvis, spine, ribs, weaponArm);
    root.add(createContactShadow(textures, 0.78 * scale));
  } else if (kind === 'imp' || kind === 'magma_imp' || kind === 'ash_gargoyle') {
    const isMagma = kind === 'magma_imp';
    const isGarg = kind === 'ash_gargoyle';
    const skinMat = makeMat({
      color: isGarg ? 0x475569 : isMagma ? 0x9a3412 : 0x991b1b,
      roughness: isGarg ? 0.88 : 0.6,
    });
    const glowMat = makeMat({
      color: isGarg ? 0xf59e0b : isMagma ? 0xff5500 : 0xfbbf24,
      emissive: isGarg ? 0xd97706 : 0xea580c,
      emissiveIntensity: 1.4,
    });
    flashables.push(skinMat);

    const scale = isGarg ? 1.12 : 0.88;
    bodyGroup.scale.setScalar(scale);
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), skinMat);
    torso.scale.set(0.85, 1.15, 0.8);
    torso.position.y = 0.96;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.23, 0), skinMat);
    head.position.set(0, 1.4, 0.06);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 4), glowMat);
    hornL.position.set(-0.14, 1.62, 0.04);
    hornL.rotation.z = 0.3;
    const hornR = hornL.clone();
    hornR.position.x = 0.14;
    hornR.rotation.z = -0.3;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.04), glowMat);
    eyes.position.set(0, 1.43, 0.265);
    const mouthMat = makeMat({ color: 0x160a10, roughness: 0.9 });
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.04), mouthMat);
    mouth.position.set(0, 1.32, 0.25);
    const legs: THREE.Mesh[] = [];
    const legGeo = new THREE.CylinderGeometry(0.075, 0.05, 0.48, 5);
    legGeo.translate(0, -0.24, 0);
    for (const x of [-0.13, 0.13]) {
      const leg = new THREE.Mesh(legGeo, skinMat);
      leg.position.set(x, 0.66, 0);
      bodyGroup.add(leg);
      legs.push(leg);
    }
    let gait = 0;
    updateAnimation = (dt, moving) => {
      if (moving) gait += dt * 9;
      legs.forEach((leg, index) => {
        const target = moving ? Math.sin(gait) * (index === 0 ? 0.5 : -0.5) : 0;
        leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, target, 12, dt);
      });
    };

    wingGroup = new THREE.Group();
    wingGroup.position.set(0, 1.05, -0.18);
    for (const side of [-1, 1]) {
      const wing = makeWing(0.88, 0.65, skinMat, skinMat);
      wing.scale.x = side;
      wing.rotation.y = side * -0.3;
      wingGroup.add(wing);
    }

    weaponArm.position.set(0.32, 1.05, 0.1);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 4), glowMat);
    claw.rotation.x = Math.PI / 2;
    weaponArm.add(claw);

    const freeArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.44, 5), skinMat);
    freeArm.position.set(-0.3, 0.99, 0.04);
    freeArm.rotation.z = -0.3;
    bodyGroup.add(torso, head, hornL, hornR, eyes, mouth, freeArm, wingGroup, weaponArm);
    root.add(createContactShadow(textures, 0.72));
  } else if (kind === 'hell_knight' || kind === 'abyss_brute') {
    const isAbyss = kind === 'abyss_brute';
    const scale = isAbyss ? 1.42 : 1.18;
    bodyGroup.scale.setScalar(scale);
    const armorMat = makeMat({
      color: isAbyss ? 0x1c2826 : 0x3b1719,
      roughness: 0.42,
      metalness: 0.65,
    });
    const glowMat = makeMat({
      color: isAbyss ? 0x4ade80 : 0xf97316,
      emissive: isAbyss ? 0x22c55e : 0xea580c,
      emissiveIntensity: 1.5,
    });
    flashables.push(armorMat);

    updateAnimation = addBipedLegs(bodyGroup, armorMat, 0.17, 0.6, 0.13);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.29, 0.78, 6), armorMat);
    chest.scale.z = 0.6;
    chest.position.y = 0.96;
    const helm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), armorMat);
    helm.position.set(0, 1.52, 0.04);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 5), glowMat);
    hornL.position.set(-0.22, 1.74, 0.04);
    hornL.rotation.z = 0.35;
    const hornR = hornL.clone();
    hornR.position.x = 0.22;
    hornR.rotation.z = -0.35;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), glowMat);
    visor.position.set(0, 1.54, 0.24);

    weaponArm.position.set(0.5, 1.1, 0.1);
    const weapon = createWeaponMesh(isAbyss ? 'axe' : 'greatsword');
    weapon.scale.setScalar(0.95);
    weaponArm.add(weapon);

    addSpikedPauldrons(bodyGroup, armorMat, glowMat, 0.43);
    bodyGroup.add(chest, helm, hornL, hornR, visor, weaponArm);
    root.add(createContactShadow(textures, 0.95 * scale));
  } else if (kind === 'spider' || kind === 'spider_spitter') {
    const isSpitter = kind === 'spider_spitter';
    const chitinMat = makeMat({ color: isSpitter ? 0x16241f : 0x1b1726, roughness: 0.45, metalness: 0.25 });
    const venomMat = makeMat({
      color: isSpitter ? 0x84cc16 : 0x22c55e,
      emissive: isSpitter ? 0x4d7c0f : 0x15803d,
      emissiveIntensity: 0.95,
    });
    const eyeMat = makeMat({ color: isSpitter ? 0xfacc15 : 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.5 });
    flashables.push(chitinMat, venomMat);

    const thorax = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.56), chitinMat);
    thorax.position.set(0, 0.44, 0.15);
    const abdomen = new THREE.Mesh(new THREE.DodecahedronGeometry(isSpitter ? 0.58 : 0.48, 0), chitinMat);
    abdomen.scale.set(1.0, 0.85, 1.25);
    abdomen.position.set(0, 0.56, -0.5);
    const venomSac = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.52), venomMat);
    venomSac.position.set(0, 0.74, -0.5);
    const eyeCluster = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.08), eyeMat);
    eyeCluster.position.set(0, 0.5, 0.44);
    const fangs = createWeaponMesh('fangs');
    fangs.position.set(0, 0.35, 0.36);
    weaponArm.add(fangs);

    const legGeo = new THREE.CylinderGeometry(0.045, 0.065, 0.55, 4);
    legGeo.translate(0, -0.275, 0);
    const legs: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.25, 0.43, 0.28 - i * 0.2);
        pivot.rotation.z = side * Math.PI / 2.8;
        pivot.rotation.y = side * (0.4 - i * 0.25);
        const upper = new THREE.Mesh(legGeo, chitinMat);
        const lower = new THREE.Mesh(legGeo, chitinMat);
        lower.position.y = -0.5;
        lower.rotation.z = side * -1;
        pivot.add(upper, lower);
        bodyGroup.add(pivot);
        legs.push(pivot);
      }
    }
    let gait = 0;
    updateAnimation = (dt, moving) => {
      if (moving) gait += dt * 9;
      legs.forEach((leg, index) => {
        const target = moving ? Math.sin(gait + (index % 2) * Math.PI + Math.floor(index / 4) * Math.PI) * 0.25 : 0;
        leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, target, 12, dt);
      });
    };
    bodyGroup.add(thorax, abdomen, venomSac, eyeCluster, weaponArm);
    root.add(createContactShadow(textures, 1.0));
  } else if (kind === 'wraith' || kind === 'void_reaper') {
    const isVoid = kind === 'void_reaper';
    const shroudMat = makeMat({
      color: isVoid ? 0x0e3b2e : 0x3b1d5e,
      emissive: isVoid ? 0x064e3b : 0x1e1035,
      emissiveIntensity: 0.55,
      roughness: 0.75,
    });
    const skullMat = makeMat({
      color: isVoid ? 0x86efac : 0xe9d5ff,
      emissive: isVoid ? 0x22c55e : 0xa855f7,
      emissiveIntensity: 0.9,
    });
    flashables.push(shroudMat, skullMat);

    const robe = new THREE.Mesh(makeTatteredRobe(0.18, 0.48, 1.45), shroudMat);
    robe.position.y = 0.92;
    const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.48, 6), shroudMat);
    cowl.position.y = 1.72;
    const mask = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), skullMat);
    mask.position.set(0, 1.58, 0.14);

    weaponArm.position.set(0.38, 1.25, 0.08);
    const scythe = createWeaponMesh('scythe');
    scythe.scale.setScalar(0.95);
    weaponArm.add(scythe);

    bodyGroup.add(robe, cowl, mask, weaponArm);
    root.add(createContactShadow(textures, 0.8));
  } else if (kind === 'boss_hellhound') {
    // Cerberus, 3-headed blazing Gate Hound!
    bodyGroup.scale.setScalar(3.0);
    const furMat = makeMat({ color: 0x2b0d0d, roughness: 0.8 });
    const emberMat = makeMat({ color: 0xff5500, emissive: 0xea580c, emissiveIntensity: 1.5 });
    flashables.push(furMat);

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.67, 0), furMat);
    torso.scale.set(0.85, 0.78, 1.3);
    torso.position.set(0, 0.75, 0);
    const mane = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.7, 6), emberMat);
    mane.rotation.x = Math.PI / 2;
    mane.position.set(0, 0.88, 0.55);

    const animateLegs = addQuadrupedLegs(bodyGroup, furMat, 0.32, 0.5, 0.65, 0.12);
    const headRigs: Array<{ group: THREE.Group; jaw: THREE.Group; phase: number }> = [];
    let houndClock = 0;
    for (const [index, hx] of [-0.34, 0, 0.34].entries()) {
      const headRig = new THREE.Group();
      const headY = hx === 0 ? 1.12 : 0.96;
      headRig.position.set(hx, headY, 0.95);
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), furMat);
      head.scale.set(0.8, 0.8, 1.2);
      const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.3), furMat);
      muzzle.position.set(0, -0.05, 0.2);
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.05), emberMat);
      eyes.position.set(0, 0.04, 0.25);
      const jaw = new THREE.Group();
      jaw.position.set(0, -0.105, 0.16);
      const jawPlate = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 0.28), emberMat);
      jawPlate.position.set(0, -0.035, 0.08);
      jaw.add(jawPlate);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.27, 4), furMat);
      horn.position.set(0, 0.23, -0.05);
      horn.rotation.x = -0.35;
      headRig.add(head, muzzle, eyes, jaw, horn);
      bodyGroup.add(headRig);
      headRigs.push({ group: headRig, jaw, phase: index * 2.1 });
    }
    updateAnimation = (dt, moving) => {
      animateLegs(dt, moving);
      houndClock += dt;
      for (const head of headRigs) {
        const breath = Math.sin(houndClock * 3.2 + head.phase) * 0.035;
        head.group.rotation.x = (moving ? -0.08 : 0) + breath;
        head.group.rotation.z = Math.sin(houndClock * 1.8 + head.phase) * 0.035;
        head.jaw.rotation.x = Math.max(0, Math.sin(houndClock * 5.4 + head.phase)) * 0.16;
      }
    };

    bodyGroup.add(torso, mane, weaponArm);
    root.add(createContactShadow(textures, 2.85));
  } else if (kind === 'boss_golem') {
    // Giant Molten Lava Golem with glowing rear weak core!
    bodyGroup.scale.setScalar(3.85);
    const rockMat = makeMat({ color: 0x292524, roughness: 0.92, metalness: 0.1 });
    const lavaMat = makeMat({ color: 0xff6b00, emissive: 0xff4500, emissiveIntensity: 1.8 });
    flashables.push(rockMat);

    updateAnimation = addBipedLegs(bodyGroup, rockMat, 0.26, 0.6, 0.19);
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), rockMat);
    torso.position.y = 1.05;
    const chestCrack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.65), lavaMat);
    chestCrack.position.y = 1.05;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.44), rockMat);
    head.position.set(0, 1.65, 0.1);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.06), lavaMat);
    visor.position.set(0, 1.68, 0.33);

    coreWeakPoint = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lavaMat);
    coreWeakPoint.position.set(0, 1.12, -0.64);

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.85, 0.34), rockMat);
    armL.position.set(-0.78, 1.02, 0.14);
    weaponArm.position.set(0.78, 1.1, 0.1);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.9, 0.36), rockMat);
    armR.position.set(0, -0.2, 0.15);
    weaponArm.add(armR);

    for (const x of [-0.62, 0.62]) {
      const shard = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), rockMat);
      shard.scale.set(1, 0.75, 1);
      shard.position.set(x, 1.46, 0);
      const lava = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), lavaMat);
      lava.position.set(x, 1.58, 0.2);
      bodyGroup.add(shard, lava);
    }
    bodyGroup.add(torso, chestCrack, head, visor, coreWeakPoint, armL, weaponArm);
    root.add(createContactShadow(textures, 3.4));
  } else if (kind === 'boss_satan') {
    // Satan, Lord of the Abyss: Towering crimson archfiend with giant horns, blazing bat wings & Hellfire Trident!
    bodyGroup.scale.setScalar(4.0);
    const skinMat = makeMat({ color: 0x7f1d1d, roughness: 0.48, metalness: 0.22 });
    const obsidianMat = makeMat({ color: 0x18181b, roughness: 0.4, metalness: 0.7 });
    const fireMat = makeMat({ color: 0xf97316, emissive: 0xef4444, emissiveIntensity: 1.75 });
    flashables.push(skinMat, obsidianMat);

    const legs: THREE.Mesh[] = [];
    const legGeo = new THREE.CylinderGeometry(0.16, 0.12, 0.66, 5);
    legGeo.translate(0, -0.33, 0);
    for (const x of [-0.2, 0.2]) {
      const leg = new THREE.Mesh(legGeo, obsidianMat);
      leg.position.set(x, 0.66, 0);
      const hoof = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), obsidianMat);
      hoof.scale.set(1, 0.65, 1.4);
      hoof.position.set(0, -0.59, 0.08);
      leg.add(hoof);
      bodyGroup.add(leg);
      legs.push(leg);
    }
    let gait = 0;
    let satanMotion = 0;
    updateAnimation = (dt, moving) => {
      gait += dt * (moving ? 4.8 : 1.2);
      satanMotion += dt;
      legs.forEach((leg, index) => {
        const target = moving ? Math.sin(gait) * (index === 0 ? 0.28 : -0.28) : Math.sin(satanMotion * 1.1 + index) * 0.025;
        leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, target, 8, dt);
      });
      if (wingGroup) {
        const breath = Math.sin(satanMotion * 1.65) * 0.035;
        wingGroup.rotation.x = breath + (moving ? -0.06 : 0);
        wingGroup.rotation.z = Math.sin(satanMotion * 0.8) * 0.035;
      }
      sternum.scale.y = 1.4 + Math.sin(satanMotion * 4.2) * 0.1;
    };
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.92, 6), skinMat);
    chest.position.y = 1.05;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.36), skinMat);
    head.position.set(0, 1.66, 0.04);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), fireMat);
    eyes.position.set(0, 1.68, 0.23);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.18), obsidianMat);
    jaw.position.set(0, 1.53, 0.21);
    const sternum = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), fireMat);
    sternum.scale.set(0.75, 1.4, 0.4);
    sternum.position.set(0, 1.1, 0.44);
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.75, 5), skinMat);
    armL.position.set(-0.58, 1.12, 0);
    armL.rotation.z = -0.2;
    const claw = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), obsidianMat);
    claw.position.set(-0.67, 0.75, 0.05);
    for (const x of [-0.68, -0.57]) {
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 4), fireMat);
      talon.rotation.z = Math.PI;
      talon.position.set(x, 0.57, 0.12);
      bodyGroup.add(talon);
    }

    // Layered black-metal shoulder guards and rib plates break up the torso silhouette.
    const shoulderLeft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), obsidianMat);
    shoulderLeft.scale.set(1.25, 0.82, 1.1);
    shoulderLeft.position.set(-0.62, 1.55, -0.02);
    const shoulderRight = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), obsidianMat);
    shoulderRight.scale.set(0.9, 1.2, 1.0);
    shoulderRight.position.set(0.53, 1.52, 0.02);
    bodyGroup.add(shoulderLeft, shoulderRight);
    for (let rib = 0; rib < 3; rib++) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.48 - rib * 0.04, 0.075, 0.095), obsidianMat);
      plate.position.set(0, 0.78 + rib * 0.2, 0.36 - rib * 0.035);
      plate.rotation.x = -0.15;
      plate.rotation.z = rib % 2 === 0 ? 0.06 : -0.06;
      bodyGroup.add(plate);
    }
    // Uneven back spines make the profile readable in silhouette.
    for (let spine = 0; spine < 5; spine++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09 + (spine % 2) * 0.035, 0.38 + (spine % 2) * 0.18, 4), obsidianMat);
      spike.position.set((spine - 2) * 0.18, 1.45 - Math.abs(spine - 2) * 0.08, -0.43);
      spike.rotation.x = -Math.PI / 2.7;
      bodyGroup.add(spike);
    }
    const leftGreave = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.34, 0.3), obsidianMat);
    leftGreave.position.set(-0.2, 0.42, 0.14);
    const rightGreave = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 0), obsidianMat);
    rightGreave.position.set(0.2, 0.48, 0.13);
    bodyGroup.add(leftGreave, rightGreave);

    // Towering curved horns
    for (const sx of [-1, 1]) {
      const horn1 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.48, 5), obsidianMat);
      horn1.position.set(sx * 0.22, 1.94, 0);
      horn1.rotation.z = sx * -0.42;
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 4), fireMat);
      hornTip.position.set(sx * 0.36, 2.22, 0.04);
      hornTip.rotation.z = sx * -0.15;
      bodyGroup.add(horn1, hornTip);
    }

    // Blazing Bat Wings
    wingGroup = new THREE.Group();
    wingGroup.position.set(0, 1.28, -0.24);
    for (const sx of [-1, 1]) {
      const wing = makeWing(1.55, 1.15, skinMat, obsidianMat);
      wing.scale.x = sx;
      wing.rotation.y = sx * -0.35;
      wing.rotation.z = sx * 0.12;
      wingGroup.add(wing);
    }

    // Giant Hellfire Trident
    weaponArm.position.set(0.58, 1.24, 0.08);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 6), obsidianMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.85;
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.08), fireMat);
    crossbar.position.z = 1.65;
    for (const px of [-0.22, 0, 0.22]) {
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.06, px === 0 ? 0.52 : 0.38, 4), fireMat);
      prong.rotation.x = Math.PI / 2;
      prong.position.set(px, 0, px === 0 ? 1.92 : 1.84);
      weaponArm.add(prong);
    }
    weaponArm.add(shaft, crossbar);

    bodyGroup.add(chest, head, eyes, jaw, sternum, armL, claw, wingGroup, weaponArm);
    specialPart = new THREE.Group();
    const shieldSphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.55, 1),
      new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        transparent: true,
        opacity: 0.34,
        wireframe: true,
        depthWrite: false,
      })
    );
    shieldSphere.position.y = 1.1;
    specialPart.add(shieldSphere);
    specialPart.visible = false;
    bodyGroup.add(specialPart);
    root.add(createContactShadow(textures, 3.6));
  } else if (kind === 'wisp_lantern') {
    const ironMat = makeMat({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
    const glowMat = makeMat({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 1.7 });
    flashables.push(ironMat);
    const cage = makeLanternCage(0.32, 0.65, ironMat);
    cage.position.y = 1.25;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 6), ironMat);
    cap.position.y = 1.7;
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
    flame.position.y = 1.25;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 5), glowMat);
    tail.rotation.x = Math.PI;
    tail.position.y = 0.7;
    bodyGroup.add(cage, cap, flame, tail, weaponArm);
    root.add(createContactShadow(textures, 0.68));
  } else if (kind === 'bog_shaman' || kind === 'hell_warlock' || kind === 'plague_alchemist') {
    const isWarlock = kind === 'hell_warlock';
    const isAlch = kind === 'plague_alchemist';
    const robeMat = makeMat({
      color: isWarlock ? 0x450a0a : isAlch ? 0x14532d : 0x1e3a2f,
      roughness: 0.85,
    });
    const glowMat = makeMat({
      color: isWarlock ? 0xf97316 : isAlch ? 0x4ade80 : 0xa3e635,
      emissive: isWarlock ? 0xea580c : 0x16a34a,
      emissiveIntensity: 1.45,
    });
    flashables.push(robeMat);
    const robe = new THREE.Mesh(makeTatteredRobe(0.2, 0.5, 1.4), robeMat);
    robe.position.y = 0.78;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), robeMat);
    head.position.set(0, 1.56, 0.04);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.06), glowMat);
    eyes.position.set(0, 1.58, 0.22);

    if (isWarlock) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 4, 10), glowMat);
      halo.position.set(0, 1.85, -0.05);
      bodyGroup.add(halo);
    } else if (isAlch) {
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 4), glowMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 1.52, 0.32);
      const vat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.56, 6), glowMat);
      vat.position.set(0, 1.05, -0.34);
      bodyGroup.add(beak, vat);
    } else {
      for (const sx of [-1, 1]) {
        const antler = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 4), glowMat);
        antler.position.set(sx * 0.22, 1.86, 0);
        antler.rotation.z = sx * -0.45;
        bodyGroup.add(antler);
      }
    }

    weaponArm.position.set(0.38, 1.12, 0.1);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 5), robeMat);
    const orb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), glowMat);
    orb.position.y = 0.72;
    weaponArm.add(staff, orb);
    bodyGroup.add(robe, head, eyes, weaponArm);
    root.add(createContactShadow(textures, 0.82));
  } else if (kind === 'cinder_hound') {
    const furMat = makeMat({ color: 0x261210, roughness: 0.78 });
    const emberMat = makeMat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 });
    flashables.push(furMat);
    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), furMat);
    body.scale.set(0.8, 0.75, 1.2);
    body.position.set(0, 0.58, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.46), furMat);
    head.position.set(0, 0.76, 0.65);
    const mane = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.46, 5), emberMat);
    mane.rotation.x = Math.PI / 2;
    mane.position.set(0, 0.76, 0.36);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.05), emberMat);
    eyes.position.set(0, 0.82, 0.89);
    updateAnimation = addQuadrupedLegs(bodyGroup, furMat, 0.22, 0.38, 0.44, 0.08);
    for (const x of [-0.13, 0.13]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.25, 4), furMat);
      ear.position.set(x, 1.0, 0.57);
      bodyGroup.add(ear);
    }
    bodyGroup.add(body, head, mane, eyes, weaponArm);
    root.add(createContactShadow(textures, 0.95));
  } else if (kind === 'magma_slime' || kind === 'magma_mite') {
    const isMite = kind === 'magma_mite';
    const rockMat = makeMat({ color: 0x3f231d, roughness: 0.65 });
    const lavaMat = makeMat({ color: 0xff6b00, emissive: 0xea580c, emissiveIntensity: 1.6 });
    flashables.push(rockMat, lavaMat);
    const scale = isMite ? 0.55 : 1.0;
    bodyGroup.scale.setScalar(scale);
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), lavaMat);
    mound.scale.set(1.15, 0.82, 1.15);
    mound.position.y = 0.52;
    const crust = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.16, 5, 8), rockMat);
    crust.rotation.x = Math.PI / 2;
    crust.position.y = 0.18;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.08), makeMat({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.8 }));
    eyes.position.set(0, 0.68, 0.65);
    for (const [x, z] of [[-0.42, -0.18], [0.35, -0.28], [0.02, 0.38]]) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 4), rockMat);
      shard.position.set(x, 0.7, z);
      shard.rotation.z = x * -0.5;
      bodyGroup.add(shard);
    }
    bodyGroup.add(mound, crust, eyes, weaponArm);
    root.add(createContactShadow(textures, 0.9 * scale));
  } else if (kind === 'obsidian_sentinel' || kind === 'abyss_paladin') {
    const isPaladin = kind === 'abyss_paladin';
    const scale = isPaladin ? 1.24 : 1.32;
    bodyGroup.scale.setScalar(scale);
    const armorMat = makeMat({
      color: isPaladin ? 0x3b1320 : 0x1c1917,
      roughness: 0.4,
      metalness: 0.72,
    });
    const glowMat = makeMat({
      color: isPaladin ? 0xe11d48 : 0xf97316,
      emissive: isPaladin ? 0xbe123c : 0xea580c,
      emissiveIntensity: 1.5,
    });
    flashables.push(armorMat);
    updateAnimation = addBipedLegs(bodyGroup, armorMat, 0.18, 0.6, 0.14);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.82, 6), armorMat);
    chest.scale.z = 0.62;
    chest.position.y = 0.98;
    const helm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), armorMat);
    helm.position.set(0, 1.56, 0.04);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.06), glowMat);
    visor.position.set(0, 1.58, 0.25);

    if (!isPaladin) {
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.25, 0.18), armorMat);
      shield.position.set(-0.28, 0.9, 0.42);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 0.22), glowMat);
      trim.position.set(-0.28, 0.9, 0.43);
      bodyGroup.add(shield, trim);
    } else {
      for (const sx of [-0.22, 0.22]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 4), glowMat);
        horn.position.set(sx, 1.84, 0);
        horn.rotation.z = sx < 0 ? 0.35 : -0.35;
        bodyGroup.add(horn);
      }
    }

    weaponArm.position.set(0.52, 1.12, 0.1);
    const w = createWeaponMesh(isPaladin ? 'greatsword' : 'club');
    w.scale.setScalar(0.95);
    weaponArm.add(w);
    addSpikedPauldrons(bodyGroup, armorMat, glowMat, 0.45);
    bodyGroup.add(chest, helm, visor, weaponArm);
    root.add(createContactShadow(textures, 1.05 * scale));
  } else if (kind === 'spectral_banshee') {
    const shroudMat = makeMat({ color: 0x064e3b, emissive: 0x10b981, emissiveIntensity: 0.65, roughness: 0.65 });
    const glowMat = makeMat({ color: 0x6ee7b7, emissive: 0x34d399, emissiveIntensity: 1.5 });
    flashables.push(shroudMat);
    const gown = new THREE.Mesh(makeTatteredRobe(0.18, 0.52, 1.55), shroudMat);
    gown.position.y = 0.95;
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glowMat);
    head.position.set(0, 1.65, 0.06);
    const veil = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 6), shroudMat);
    veil.position.set(0, 1.82, -0.05);
    const clawL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 4), glowMat);
    clawL.rotation.x = Math.PI / 2;
    clawL.position.set(-0.36, 1.25, 0.28);
    const clawR = clawL.clone();
    clawR.position.x = 0.36;
    bodyGroup.add(gown, head, veil, clawL, clawR, weaponArm);
    root.add(createContactShadow(textures, 0.85));
  } else if (kind.startsWith('robot_')) {
    // robot_pistol | robot_sniper | robot_pyro | robot_tesla
    const isSniper = kind === 'robot_sniper';
    const isPyro = kind === 'robot_pyro';
    const isTesla = kind === 'robot_tesla';
    const chassisMat = makeMat({ color: isTesla ? 0x1e3a5f : isPyro ? 0x5c3a2e : 0x475569, roughness: 0.35, metalness: 0.78 });
    const shieldMat = makeMat({ map: textures.metalHazard, color: 0xffffff, roughness: 0.45, metalness: 0.55 });
    const visorMat = makeMat({
      color: isTesla ? 0x38bdf8 : isPyro ? 0xf97316 : isSniper ? 0xf43f5e : 0xfacc15,
      emissive: isTesla ? 0x0ea5e9 : isPyro ? 0xea580c : isSniper ? 0xe11d48 : 0xeab308,
      emissiveIntensity: 1.4,
    });
    const coreMat = makeMat({ color: 0xff6b00, emissive: 0xff5500, emissiveIntensity: 1.8, roughness: 0.2 });
    flashables.push(chassisMat, shieldMat);

    const treadGeo = new THREE.BoxGeometry(0.32, 0.46, 0.62);
    const treadL = new THREE.Mesh(treadGeo, chassisMat);
    treadL.position.set(-0.34, 0.23, 0);
    const treadR = new THREE.Mesh(treadGeo, chassisMat);
    treadR.position.set(0.34, 0.23, 0);
    const wheelMat = makeMat({ color: 0x20242b, roughness: 0.5, metalness: 0.65 });
    const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 6);
    for (const side of [-1, 1]) {
      for (const z of [-0.18, 0.18]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(side * 0.525, 0.23, z);
        bodyGroup.add(wheel);
      }
    }

    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.66), chassisMat);
    hull.position.y = 0.92;
    const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.78, 0.16), shieldMat);
    frontShield.position.set(0, 0.92, 0.38);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.42), chassisMat);
    head.position.set(0, 1.56, 0.04);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.06), visorMat);
    visor.position.set(0, 1.58, 0.26);

    coreWeakPoint = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), coreMat);
    coreWeakPoint.position.set(0, 1.02, -0.45);

    weaponArm.position.set(0.56, 1.12, 0.1);
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.34), chassisMat);
    const gun = createWeaponMesh(isTesla ? 'stormcaller_wand' : isPyro ? 'flamethrower' : isSniper ? 'sniper' : 'pistol');
    gun.scale.setScalar(1.1);
    gun.position.set(0, 0, 0.16);
    weaponArm.add(mount, gun);

    if (isTesla) {
      const coilPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.65, 6), chassisMat);
      coilPole.position.set(0, 2.02, -0.05);
      const coilRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 5, 10), visorMat);
      coilRing.rotation.x = Math.PI / 2;
      coilRing.position.set(0, 2.25, -0.05);
      bodyGroup.add(coilPole, coilRing);
    }

    if (isSniper) {
      const laserGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 1.16, 1.1),
        new THREE.Vector3(0, 1.16, 20),
      ]);
      laserLine = new THREE.Line(
        laserGeo,
        new THREE.LineBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.78 })
      );
      laserLine.visible = false;
      bodyGroup.add(laserLine);
    }

    bodyGroup.add(treadL, treadR, hull, frontShield, head, visor, coreWeakPoint, weaponArm);
    root.add(createContactShadow(textures, 1.15));
  } else if (kind === 'cultist_dagger' || kind === 'cultist_empowered' || kind === 'frost_traitor') {
    const isFrost = kind === 'frost_traitor';
    const isEmp = kind === 'cultist_empowered';
    bodyGroup.scale.setScalar(isEmp ? 1.24 : 0.96);
    const robeMat = makeMat({
      color: isFrost ? 0x164e63 : isEmp ? 0x581c87 : 0x2e1065,
      roughness: 0.75,
    });
    const eyeMat = makeMat({
      color: isFrost ? 0x67e8f9 : isEmp ? 0xfacc15 : 0xf43f5e,
      emissive: isFrost ? 0x06b6d4 : isEmp ? 0xeab308 : 0xe11d48,
      emissiveIntensity: 1.5,
    });
    flashables.push(robeMat);
    const cloak = new THREE.Mesh(makeTatteredRobe(0.18, 0.46, 1.38), robeMat);
    cloak.position.y = 0.74;
    const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.48, 6), robeMat);
    cowl.position.y = 1.54;
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), eyeMat);
    eyes.position.set(0, 1.38, 0.22);
    weaponArm.position.set(0.34, 1.02, 0.12);
    const blade = createWeaponMesh(isFrost ? 'crossbow' : isEmp ? 'halberd' : 'katana');
    blade.scale.setScalar(isEmp ? 0.85 : isFrost ? 0.75 : 0.6);
    weaponArm.add(blade);
    if (isEmp) {
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 4, 8), eyeMat);
      crown.position.set(0, 1.82, 0);
      bodyGroup.add(crown);
    }
    if (isFrost) {
      const laserGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 1.08, 0.35),
        new THREE.Vector3(0, 1.05, 16.5),
      ]);
      laserLine = new THREE.Line(
        laserGeo,
        new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.8 })
      );
      laserLine.visible = false;
      bodyGroup.add(laserLine);
    }
    bodyGroup.add(cloak, cowl, eyes, weaponArm);
    root.add(createContactShadow(textures, 0.78));
  } else if (kind === 'rat_swarm' || kind === 'crow_flock' || kind === 'scorpion' || kind === 'plague_frog') {
    if (kind === 'crow_flock') {
      const featherMat = makeMat({ color: 0x18181b, roughness: 0.78 });
      const beakMat = makeMat({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.8 });
      flashables.push(featherMat);
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 6), featherMat);
      body.rotation.x = Math.PI / 2;
      body.position.y = 1.25;
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 4), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 1.28, 0.46);
      wingGroup = new THREE.Group();
      wingGroup.position.set(0, 1.28, 0.05);
      for (const sx of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.3), featherMat);
        w.position.set(sx * 0.4, 0, 0);
        w.rotation.z = sx * 0.2;
        wingGroup.add(w);
      }
      bodyGroup.add(body, beak, wingGroup, weaponArm);
      root.add(createContactShadow(textures, 0.62));
    } else if (kind === 'scorpion') {
      const chitinMat = makeMat({ color: 0x451a03, roughness: 0.5, metalness: 0.3 });
      const venomMat = makeMat({ color: 0x84cc16, emissive: 0x65a30d, emissiveIntensity: 1.5 });
      flashables.push(chitinMat);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.74), chitinMat);
      hull.position.set(0, 0.28, 0);
      const clawL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.42), chitinMat);
      clawL.position.set(-0.34, 0.3, 0.46);
      const clawR = clawL.clone();
      clawR.position.x = 0.34;
      const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.16), chitinMat);
      tail1.position.set(0, 0.54, -0.34);
      const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 4), venomMat);
      stinger.rotation.x = Math.PI / 2.2;
      stinger.position.set(0, 0.82, -0.18);
      bodyGroup.add(hull, clawL, clawR, tail1, stinger, weaponArm);
      root.add(createContactShadow(textures, 0.72));
    } else if (kind === 'plague_frog') {
      const frogMat = makeMat({ color: 0x3f6212, roughness: 0.62 });
      const bellyMat = makeMat({ color: 0x65a30d, roughness: 0.72 });
      const pustuleMat = makeMat({ color: 0xa3e635, emissive: 0x65a30d, emissiveIntensity: 1.3 });
      const tongueMat = makeMat({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.9 });
      flashables.push(frogMat);
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), frogMat);
      body.scale.set(1.22, 0.74, 1.12);
      body.position.y = 0.34;
      const throat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.36), bellyMat);
      throat.position.set(0, 0.24, 0.28);
      for (const sx of [-0.24, 0.24]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), pustuleMat);
        eye.position.set(sx, 0.62, 0.28);
        const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.34), frogMat);
        thigh.position.set(sx * 1.9, 0.2, -0.18);
        thigh.rotation.x = 0.35;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.28), bellyMat);
        foot.position.set(sx * 2.0, 0.06, -0.02);
        bodyGroup.add(eye, thigh, foot);
      }
      specialPart = new THREE.Group();
      specialPart.position.set(0, 0.34, 0.42);
      const tongueGeo = new THREE.BoxGeometry(0.14, 0.09, 1.0);
      tongueGeo.translate(0, 0, 0.5);
      const tongueBeam = new THREE.Mesh(tongueGeo, tongueMat);
      specialPart.add(tongueBeam);
      specialPart.visible = false;
      bodyGroup.add(body, throat, specialPart, weaponArm);
      root.add(createContactShadow(textures, 0.72));
    } else {
      // rat_swarm
      const furMat = makeMat({ color: 0x44403c, roughness: 0.85 });
      const eyeMat = makeMat({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.5 });
      flashables.push(furMat);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.72), furMat);
      body.position.y = 0.28;
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 5), furMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, 0.32, 0.48);
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.65, 5), furMat);
      tail.rotation.x = Math.PI / 2.3;
      tail.position.set(0, 0.26, -0.58);
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), eyeMat);
      eyes.position.set(0, 0.38, 0.38);
      bodyGroup.add(body, snout, tail, eyes, weaponArm);
      root.add(createContactShadow(textures, 0.62));
    }
  } else if (
    kind === 'wolf' ||
    kind === 'possessed_deer' ||
    kind === 'wild_boar' ||
    kind === 'phantom_fox' ||
    kind === 'dire_capybara' ||
    kind === 'panther' ||
    kind === 'alligator' ||
    kind === 'demon_dog' ||
    kind === 'animal_demon' ||
    kind === 'frost_beast'
  ) {
    const isFox = kind === 'phantom_fox';
    const isDeer = kind === 'possessed_deer';
    const isBoar = kind === 'wild_boar';
    const isCapy = kind === 'dire_capybara';
    const isPanther = kind === 'panther';
    const isGator = kind === 'alligator';
    const isDemonDog = kind === 'demon_dog';
    const isAnimalDemon = kind === 'animal_demon';
    const isFrostBeast = kind === 'frost_beast';

    const scale = isGator
      ? 1.18
      : isPanther || isAnimalDemon || isFrostBeast
      ? 1.24
      : isDeer
      ? 1.15
      : isFox
      ? 0.94
      : 1.0;
    bodyGroup.scale.setScalar(scale);

    const furColor = isFrostBeast
      ? 0xbbeeff
      : isAnimalDemon
      ? 0x7f1d1d
      : isDemonDog
      ? 0x2b0d0d
      : isPanther
      ? 0x0f172a
      : isGator
      ? 0x14532d
      : isFox
      ? 0x4338ca
      : isDeer
      ? 0x5c4033
      : isBoar
      ? 0x3f3632
      : isCapy
      ? 0x855e3c
      : 0x52525b;
    const eyeColor = isFrostBeast
      ? 0x38bdf8
      : isFox
      ? 0xc084fc
      : isGator
      ? 0xa3e635
      : isCapy
      ? 0x4ade80
      : isPanther
      ? 0xfacc15
      : 0xf97316;
    const furMat = makeMat({ color: furColor, roughness: isGator ? 0.52 : 0.84 });
    const accentMat = makeMat({
      color: isFrostBeast ? 0x67e8f9 : isBoar || isDeer ? 0xe7e5e4 : isCapy ? 0x22c55e : 0x334155,
      roughness: isFrostBeast ? 0.25 : 0.72,
    });
    const glowMat = makeMat({ color: eyeColor, emissive: eyeColor, emissiveIntensity: 1.55 });
    flashables.push(furMat);

    const torsoGeo = isCapy
      ? new THREE.DodecahedronGeometry(0.46, 0)
      : isGator
      ? new THREE.BoxGeometry(0.56, 0.26, 1.55)
      : isBoar
      ? new THREE.BoxGeometry(0.64, 0.56, 0.92)
      : isPanther
      ? new THREE.BoxGeometry(0.42, 0.36, 1.18)
      : new THREE.BoxGeometry(0.48, 0.46, 1.02);
    const torso = new THREE.Mesh(torsoGeo, furMat);
    if (isCapy) torso.scale.set(1.05, 0.9, 1.35);
    torso.position.set(0, isGator ? 0.26 : isDeer ? 0.68 : 0.54, 0);

    const headGeo = isCapy
      ? new THREE.BoxGeometry(0.44, 0.36, 0.48)
      : isGator
      ? new THREE.BoxGeometry(0.38, 0.22, 0.72)
      : isFox
      ? new THREE.ConeGeometry(0.22, 0.52, 5)
      : isDeer
      ? new THREE.BoxGeometry(0.26, 0.28, 0.46)
      : new THREE.BoxGeometry(0.34, 0.3, 0.44);
    const head = new THREE.Mesh(headGeo, isDeer ? accentMat : furMat);
    if (isFox) head.rotation.x = Math.PI / 2;
    head.position.set(
      0,
      isGator ? 0.32 : isDeer ? 1.12 : isCapy ? 0.68 : 0.74,
      isGator ? 0.98 : isFox ? 0.66 : 0.62
    );

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.05), glowMat);
    eyes.position.set(0, head.position.y + 0.04, head.position.z + (isGator ? 0.24 : 0.22));

    const legH = isGator ? 0.2 : isDeer ? 0.66 : isBoar ? 0.36 : 0.46;
    const legW = isDeer ? 0.1 : isBoar || isFrostBeast ? 0.17 : 0.14;
    const legs: THREE.Mesh[] = [];
    const legGeometry = new THREE.CylinderGeometry(legW * 0.6, legW * 0.42, legH, 5);
    legGeometry.translate(0, -legH / 2, 0);
    for (const [lx, lz] of [
      [-0.22, 0.36],
      [0.22, 0.36],
      [-0.22, -0.36],
      [0.22, -0.36],
    ]) {
      const leg = new THREE.Mesh(legGeometry, furMat);
      leg.position.set(lx, legH, lz);
      bodyGroup.add(leg);
      legs.push(leg);
    }
    let gait = 0;
    updateAnimation = (dt, moving) => {
      if (moving) gait += dt * 8;
      legs.forEach((leg, index) => {
        const diagonal = index === 0 || index === 3 ? 1 : -1;
        const target = moving ? Math.sin(gait) * 0.45 * diagonal : 0;
        leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, target, 12, dt);
      });
    };

    if (!isDeer && !isBoar && !isCapy && !isGator) {
      const toothMat = makeMat({ color: 0xc3b7a3, roughness: 0.8 });
      for (const side of [-1, 1]) {
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 4), toothMat);
        fang.rotation.z = Math.PI;
        fang.position.set(side * 0.11, head.position.y - 0.15, head.position.z + 0.2);
        bodyGroup.add(fang);
      }
    }

    if (isDeer) {
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.48, 0.24), furMat);
      neck.position.set(0, 0.9, 0.46);
      neck.rotation.x = 0.25;
      bodyGroup.add(neck);
      for (const sx of [-1, 1]) {
        const mainBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.72, 5), glowMat);
        mainBeam.position.set(sx * 0.22, 1.48, 0.56);
        mainBeam.rotation.z = sx * -0.45;
        const fork = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.34, 4), glowMat);
        fork.position.set(sx * 0.32, 1.62, 0.68);
        fork.rotation.x = 0.4;
        bodyGroup.add(mainBeam, fork);
      }
    } else if (isBoar) {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.75), accentMat);
      ridge.position.set(0, 0.84, 0.05);
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 6), accentMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, 0.68, 0.88);
      bodyGroup.add(ridge, snout);
      for (const sx of [-0.15, 0.15]) {
        const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.28, 4), accentMat);
        tusk.rotation.x = Math.PI / 3;
        tusk.position.set(sx, 0.68, 0.92);
        bodyGroup.add(tusk);
      }
    } else if (isFox) {
      for (const sx of [-0.13, 0.13]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), glowMat);
        ear.position.set(sx, 0.94, 0.54);
        bodyGroup.add(ear);
      }
      for (const sx of [-0.18, 0, 0.18]) {
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.68, 5), glowMat);
        tail.rotation.x = -Math.PI / 2.6;
        tail.rotation.z = sx * 0.8;
        tail.position.set(sx, 0.68, -0.68);
        bodyGroup.add(tail);
      }
    } else if (isCapy) {
      for (const sx of [-0.18, 0.18]) {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.08), furMat);
        ear.position.set(sx, 0.9, 0.48);
        bodyGroup.add(ear);
      }
      const aura = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.15, 14),
        new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.y = 0.05;
      bodyGroup.add(aura);
    } else if (isPanther) {
      const whipTail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.85, 5), furMat);
      whipTail.rotation.x = -Math.PI / 2.4;
      whipTail.position.set(0, 0.56, -0.82);
      for (const sx of [-0.12, 0.12]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), furMat);
        ear.position.set(sx, 0.92, 0.54);
        bodyGroup.add(ear);
      }
      bodyGroup.add(whipTail);
    } else if (isGator) {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.05, 4), furMat);
      tail.rotation.x = -Math.PI / 2;
      tail.position.set(0, 0.24, -1.15);
      bodyGroup.add(tail);
      for (let r = -2; r <= 2; r++) {
        const scute = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 4), glowMat);
        scute.position.set(0, 0.44, r * 0.26);
        bodyGroup.add(scute);
      }
    } else if (isDemonDog) {
      const mane = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.5, 5), glowMat);
      mane.rotation.x = Math.PI / 2;
      mane.position.set(0, 0.76, 0.34);
      bodyGroup.add(mane);
    } else if (isAnimalDemon) {
      for (let k = 0; k < 3; k++) {
        const rib = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 4), glowMat);
        rib.position.set((k % 2 === 0 ? -1 : 1) * 0.18, 0.85, -0.2 + k * 0.22);
        rib.rotation.z = (k % 2 === 0 ? 1 : -1) * 0.4;
        bodyGroup.add(rib);
      }
    } else if (isFrostBeast) {
      for (let k = -1; k <= 1; k++) {
        const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 4), accentMat);
        crystal.position.set(0, 0.92, k * 0.28);
        bodyGroup.add(crystal);
      }
    } else {
      // wolf: pointed ears + bushy tail
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.52, 5), furMat);
      tail.rotation.x = -Math.PI / 2.6;
      tail.position.set(0, 0.62, -0.68);
      for (const sx of [-0.12, 0.12]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), furMat);
        ear.position.set(sx, 0.92, 0.56);
        bodyGroup.add(ear);
      }
      bodyGroup.add(tail);
    }

    bodyGroup.add(torso, head, eyes, weaponArm);
    root.add(createContactShadow(textures, 0.9 * scale));
  } else if (kind === 'possessed_skeleton') {
    const boneMat = makeMat({ color: 0xc4b5fd, roughness: 0.6 });
    const glowMat = makeMat({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 1.5 });
    flashables.push(boneMat);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), boneMat);
    legs.position.y = 0.28;
    const ribs = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.58, 0.3), boneMat);
    ribs.position.y = 0.96;
    const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), boneMat);
    skull.position.set(0, 1.48, 0.04);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.04), glowMat);
    eyes.position.set(0, 1.5, 0.26);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 4), glowMat);
    crown.position.set(0, 1.78, 0.04);
    weaponArm.position.set(0.38, 1.15, 0.08);
    const w = createWeaponMesh('scythe');
    w.scale.setScalar(0.82);
    weaponArm.add(w);
    bodyGroup.add(legs, ribs, skull, eyes, crown, weaponArm);
    root.add(createContactShadow(textures, 0.82));
  } else if (
    kind === 'tempter' ||
    kind === 'frost_tempter' ||
    kind === 'evil_spirit' ||
    kind === 'cult_spirit' ||
    kind === 'angered_spirit' ||
    kind === 'vengeful_spirit' ||
    kind === 'bitter_spirit' ||
    kind === 'wailing_shade'
  ) {
    const isTempter = kind === 'tempter' || kind === 'frost_tempter';
    const isFrost = kind === 'frost_tempter' || kind === 'bitter_spirit' || kind === 'wailing_shade';
    const isAngry = kind === 'angered_spirit';
    const isVengeful = kind === 'vengeful_spirit';
    const isWailing = kind === 'wailing_shade';
    const isCult = kind === 'cult_spirit';

    const bodyColor = isFrost
      ? 0x0e7490
      : isAngry
      ? 0x991b1b
      : isVengeful
      ? 0x581c87
      : isCult
      ? 0x1e293b
      : isTempter
      ? 0x4c1d95
      : 0x312e81;
    const glowColor = isFrost
      ? 0x67e8f9
      : isAngry
      ? 0xf97316
      : isVengeful
      ? 0x4ade80
      : isTempter
      ? 0xf43f5e
      : 0x38bdf8;

    const robeMat = makeMat({ color: bodyColor, emissive: bodyColor, emissiveIntensity: 0.45, roughness: 0.65 });
    const glowMat = makeMat({ color: glowColor, emissive: glowColor, emissiveIntensity: 1.55 });
    flashables.push(robeMat);

    if (isTempter) {
      // Horned winged fiend with halo & staff
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.26), robeMat);
      legs.position.y = 0.28;
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.34), robeMat);
      chest.position.y = 0.88;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), robeMat);
      head.position.set(0, 1.42, 0.04);
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), glowMat);
      eyes.position.set(0, 1.44, 0.21);
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 4), glowMat);
        horn.position.set(sx * 0.16, 1.68, 0.02);
        horn.rotation.z = sx * -0.35;
        bodyGroup.add(horn);
      }
      wingGroup = new THREE.Group();
      wingGroup.position.set(0, 1.15, -0.18);
      for (const sx of [-1, 1]) {
        const wing = makeWing(1.0, 0.65, robeMat, glowMat);
        wing.scale.x = sx;
        wing.rotation.y = sx * -0.35;
        wingGroup.add(wing);
      }
      weaponArm.position.set(0.38, 1.05, 0.1);
      const w = createWeaponMesh('arcane_staff');
      w.scale.setScalar(0.72);
      weaponArm.add(w);
      bodyGroup.add(legs, chest, head, eyes, wingGroup, weaponArm);
    } else {
      // Distinct floating spectral forms
      const shroud = new THREE.Mesh(makeTatteredRobe(0.16, isWailing ? 0.55 : 0.42, 1.32), robeMat);
      shroud.position.y = 1.02;
      const head = new THREE.Mesh(
        isVengeful ? new THREE.DodecahedronGeometry(0.25, 0) : new THREE.OctahedronGeometry(0.23, 0),
        glowMat
      );
      head.position.set(0, 1.72, 0.06);
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.06), robeMat);
      eyes.position.set(0, 1.72, 0.24);

      if (isAngry) {
        // Raised burning claw arms & flame crown
        for (const sx of [-0.34, 0.34]) {
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.48, 4), glowMat);
          claw.rotation.x = Math.PI / 2.2;
          claw.position.set(sx, 1.32, 0.32);
          bodyGroup.add(claw);
        }
      } else if (isVengeful) {
        // Orbiting spectral dagger shards
        for (const sx of [-0.48, 0.48]) {
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
          shard.scale.set(0.6, 1.8, 0.6);
          shard.position.set(sx, 1.45, 0.15);
          bodyGroup.add(shard);
        }
      } else if (isWailing) {
        const frostAura = new THREE.Mesh(
          new THREE.RingGeometry(1.15, 1.42, 16),
          new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
        );
        frostAura.rotation.x = -Math.PI / 2;
        frostAura.position.y = 0.05;
        bodyGroup.add(frostAura);
      } else if (isCult) {
        const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.48, 6), robeMat);
        cowl.position.set(0, 1.86, 0);
        bodyGroup.add(cowl);
      } else {
        // evil_spirit / bitter_spirit twin horns or crystal shoulders
        for (const sx of [-0.22, 0.22]) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 4), glowMat);
          spike.position.set(sx, 1.88, 0.04);
          bodyGroup.add(spike);
        }
      }

      weaponArm.position.set(0.36, 1.24, 0.1);
      const w = createWeaponMesh('void_orb');
      w.scale.setScalar(0.62);
      weaponArm.add(w);
      bodyGroup.add(shroud, head, eyes, weaponArm);
    }
    root.add(createContactShadow(textures, 0.78));
  } else if (kind === 'stone_construct' || kind === 'bone_construct') {
    const isBone = kind === 'bone_construct';
    bodyGroup.scale.setScalar(isBone ? 1.28 : 1.4);
    const mat = makeMat({ color: isBone ? 0xe7e5e4 : 0x475569, roughness: isBone ? 0.55 : 0.9 });
    const glowMat = makeMat({
      color: isBone ? 0x38bdf8 : 0xf59e0b,
      emissive: isBone ? 0x0284c7 : 0xd97706,
      emissiveIntensity: 1.55,
    });
    flashables.push(mat);

    if (isBone) {
      const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.3), mat);
      pelvis.position.y = 0.56;
      updateAnimation = addBipedLegs(bodyGroup, mat, 0.18, 0.56, 0.08);
      const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.76, 5), mat);
      spine.position.y = 1.02;
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 4, 8, Math.PI * 1.4), mat);
        rib.rotation.x = Math.PI / 2;
        rib.rotation.z = -Math.PI * 0.2;
        rib.position.set(0, 0.85 + r * 0.18, 0);
        bodyGroup.add(rib);
      }
      const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mat);
      skull.position.set(0, 1.58, 0.06);
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), glowMat);
      eyes.position.set(0, 1.58, 0.28);
      weaponArm.position.set(0.48, 1.15, 0.1);
      const xbow = createWeaponMesh('crossbow');
      xbow.scale.setScalar(0.95);
      weaponArm.add(xbow);
      bodyGroup.add(pelvis, spine, skull, eyes, weaponArm);
    } else {
      updateAnimation = addBipedLegs(bodyGroup, mat, 0.2, 0.56, 0.19);
      const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), mat);
      chest.position.y = 1.08;
      const shieldFront = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.88, 0.22), mat);
      shieldFront.position.set(0, 1.02, 0.48);
      coreWeakPoint = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat);
      coreWeakPoint.position.set(0, 1.12, -0.56);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.36), mat);
      head.position.set(0, 1.66, 0.06);
      weaponArm.position.set(0.58, 1.12, 0.1);
      const fist = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.72, 0.34), mat);
      fist.position.set(0, -0.18, 0.16);
      weaponArm.add(fist);
      bodyGroup.add(chest, shieldFront, coreWeakPoint, head, weaponArm);
    }
    root.add(createContactShadow(textures, 1.12));
  } else if (kind === 'scolopendra') {
    // A low-slung, many-plated centipede. Each shell segment and leg pair has
    // its own pivot so the gait travels down the body instead of bobbing as one block.
    const shellMat = makeMat({ color: 0x32171f, roughness: 0.58, metalness: 0.18 });
    const plateMat = makeMat({ color: 0x704039, roughness: 0.48, metalness: 0.2 });
    const bellyMat = makeMat({ color: 0x170f15, roughness: 0.86 });
    const jointMat = makeMat({
      color: 0x9b3428,
      emissive: 0x5d160f,
      emissiveIntensity: 0.62,
      roughness: 0.62,
    });
    const eyeMat = makeMat({
      color: 0xff4b25,
      emissive: 0xe52b12,
      emissiveIntensity: 2.0,
      roughness: 0.3,
    });
    const fangMat = makeMat({ color: 0xc9b9a4, roughness: 0.4, metalness: 0.08 });
    const legMat = makeMat({ color: 0x24151d, roughness: 0.68, metalness: 0.16 });
    flashables.push(shellMat, plateMat, bellyMat);

    const segmentGeometry = new THREE.IcosahedronGeometry(0.235, 0);
    const legGeometry = new THREE.CylinderGeometry(0.014, 0.038, 0.34, 4);
    const legInstances = new THREE.InstancedMesh(legGeometry, legMat, 26);
    legInstances.name = 'scolopendra-leg-instances';
    legInstances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    legInstances.frustumCulled = false;
    bodyGroup.add(legInstances);
    const bellyCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), bellyMat);
    bellyCore.position.set(0, 0.255, -0.05);
    bellyCore.scale.set(0.9, 0.48, 5.2);
    bodyGroup.add(bellyCore);
    const spineGeometry = new THREE.ConeGeometry(0.046, 0.16, 4);
    const segments: THREE.Group[] = [];
    const legPivots: { pivot: THREE.Group; segment: THREE.Group; phase: number; side: number }[] = [];
    const antennaPivots: THREE.Group[] = [];
    const mandiblePivots: { pivot: THREE.Group; side: number }[] = [];
    let animationTime = 0;
    const legInstanceMatrix = new THREE.Matrix4();
    const legLocalMatrix = new THREE.Matrix4();
    const legPosition = new THREE.Vector3();
    const legQuaternion = new THREE.Quaternion();
    const legEuler = new THREE.Euler();
    const legScale = new THREE.Vector3(1, 1, 1);

    const segmentCount = 13;
    for (let i = 0; i < segmentCount; i++) {
      const taper = 1 - (i / (segmentCount - 1)) * 0.34;
      const segment = new THREE.Group();
      segment.name = `scolopendra-segment-${i}`;
      segment.position.set(0, 0.34, 1.02 - i * 0.18);
      segment.scale.setScalar(taper);

      const shell = new THREE.Mesh(segmentGeometry, i % 2 === 0 ? plateMat : shellMat);
      shell.scale.set(1.24, 0.56, 0.94);
      shell.castShadow = true;
      shell.receiveShadow = true;
      segment.add(shell);

      // Raised dorsal ridges catch the low, warm arena lighting.
      if (i < 11 && i % 2 === 0) {
        const spine = new THREE.Mesh(spineGeometry, jointMat);
        spine.position.set(0, 0.17, -0.015);
        spine.rotation.x = -0.14;
        segment.add(spine);
      }

      for (const side of [-1, 1]) {
        const legPivot = new THREE.Group();
        legPivot.name = `scolopendra-leg-${side < 0 ? 'left' : 'right'}-${i}`;
        legPivot.position.set(side * 0.145, -0.005, 0.005);
        segment.add(legPivot);
        legPivots.push({ pivot: legPivot, segment, phase: i * 0.72 + (side > 0 ? Math.PI : 0), side });
      }

      bodyGroup.add(segment);
      segments.push(segment);
    }

    // Broad armored head with clustered eyes, hooked mandibles and restless feelers.
    const headGroup = new THREE.Group();
    headGroup.name = 'scolopendra-head';
    headGroup.position.set(0, 0.37, 1.13);
    const headShell = new THREE.Mesh(new THREE.DodecahedronGeometry(0.29, 0), plateMat);
    headShell.scale.set(1.0, 0.62, 1.12);
    headShell.castShadow = true;
    const facePlate = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), shellMat);
    facePlate.position.set(0, -0.045, 0.19);
    facePlate.scale.set(1.05, 0.68, 0.78);
    headGroup.add(headShell, facePlate);

    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), bellyMat);
      socket.position.set(side * 0.19, 0.075, 0.205);
      const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), eyeMat);
      eye.position.set(side * 0.19, 0.078, 0.265);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.014, 4, 3), fangMat);
      glint.position.set(side * 0.175, 0.094, 0.302);
      headGroup.add(socket, eye, glint);

      const mandible = new THREE.Group();
      mandible.name = `scolopendra-mandible-${side}`;
      mandible.position.set(side * 0.15, -0.12, 0.27);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.27, 4), fangMat);
      fang.rotation.set(-0.2, 0, Math.PI + side * -0.12);
      fang.position.set(side * 0.045, -0.085, 0.055);
      const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), jointMat);
      base.scale.set(0.9, 0.62, 1.15);
      mandible.add(base, fang);
      headGroup.add(mandible);
      mandiblePivots.push({ pivot: mandible, side });

      const antennaPivot = new THREE.Group();
      antennaPivot.name = `scolopendra-antenna-${side}`;
      antennaPivot.position.set(side * 0.105, 0.14, 0.22);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.035, 0.72, 4), legMat);
      antenna.position.set(side * 0.035, 0.3, 0.19);
      antenna.rotation.x = 0.94;
      antenna.rotation.z = side * 0.19;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 5, 4), jointMat);
      tip.position.set(side * 0.07, 0.58, 0.43);
      antennaPivot.add(antenna, tip);
      headGroup.add(antennaPivot);
      antennaPivots.push(antennaPivot);
    }
    bodyGroup.add(headGroup);

    // A narrow, lifted terminal segment gives the creature a recognizable rear silhouette.
    const tail = new THREE.Group();
    tail.name = 'scolopendra-tail';
    tail.position.set(0, 0.38, -1.25);
    const tailSpike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.42, 5), jointMat);
    tailSpike.rotation.x = -Math.PI / 2;
    tailSpike.position.set(0, 0.045, -0.18);
    tail.add(tailSpike);
    bodyGroup.add(tail);

    updateAnimation = (dt: number, moving: boolean) => {
      animationTime += dt;
      const gaitSpeed = moving ? 17.5 : 4.1;
      const gaitAmp = moving ? 0.48 : 0.11;
      for (let i = 0; i < segments.length; i++) {
        const phase = animationTime * (moving ? 12.5 : 2.8) - i * 0.58;
        segments[i].rotation.y = Math.sin(phase) * (moving ? 0.035 + i * 0.004 : 0.012 + i * 0.0015);
        segments[i].rotation.x = Math.cos(phase * 0.55) * 0.018;
      }
      for (let i = 0; i < legPivots.length; i++) {
        const leg = legPivots[i];
        const phase = animationTime * gaitSpeed - leg.phase;
        leg.pivot.rotation.y = Math.sin(phase) * gaitAmp;
        leg.pivot.rotation.z = leg.side * (0.025 + Math.max(0, Math.cos(phase)) * (moving ? 0.08 : 0.025));
        leg.segment.updateMatrix();
        leg.pivot.updateMatrix();
        legPosition.set(leg.side * 0.105, -0.115, 0);
        legEuler.set(0, 0, -leg.side * 1.02);
        legQuaternion.setFromEuler(legEuler);
        legLocalMatrix.compose(legPosition, legQuaternion, legScale);
        legInstanceMatrix.multiplyMatrices(leg.segment.matrix, leg.pivot.matrix).multiply(legLocalMatrix);
        legInstances.setMatrixAt(i, legInstanceMatrix);
      }
      legInstances.instanceMatrix.needsUpdate = true;
      for (const mandible of mandiblePivots) {
        mandible.pivot.rotation.y = mandible.side * (0.08 + Math.sin(animationTime * 10.5) * 0.08);
        mandible.pivot.rotation.z = mandible.side * (0.08 + Math.sin(animationTime * 13.2) * 0.06);
      }
      for (let i = 0; i < antennaPivots.length; i++) {
        const side = i === 0 ? -1 : 1;
        antennaPivots[i].rotation.y = side * (0.12 + Math.sin(animationTime * 5.8 + i * 1.4) * 0.18);
        antennaPivots[i].rotation.z = side * Math.sin(animationTime * 4.2 + i) * 0.13;
      }
      headGroup.rotation.y = Math.sin(animationTime * 3.7) * (moving ? 0.055 : 0.12);
      headGroup.rotation.x = Math.sin(animationTime * 6.5) * 0.025;
      tail.rotation.y = Math.sin(animationTime * (moving ? 13 : 3.2) - 1.5) * (moving ? 0.2 : 0.1);
      tail.rotation.x = Math.sin(animationTime * 5.2) * 0.055;
    };

    const shadow = createContactShadow(textures, 1.42);
    shadow.scale.set(0.72, 1, 1.55);
    root.add(shadow);
  } else if (
    kind === 'demon_lord' ||
    kind === 'demon_suicider' ||
    kind === 'demon_tyrant' ||
    kind === 'frost_undead' ||
    kind === 'frost_suicider' ||
    kind === 'frost_tyrant' ||
    kind === 'oathbreaker' ||
    kind === 'high_demon' ||
    kind === 'anchor_lord'
  ) {
    const isFrost = kind.startsWith('frost_') || kind === 'oathbreaker' || kind === 'high_demon';
    const isSuicider = kind === 'demon_suicider' || kind === 'frost_suicider';
    const isTyrant = kind === 'demon_tyrant' || kind === 'frost_tyrant';
    const isHighDemon = kind === 'high_demon';
    const isOathbreaker = kind === 'oathbreaker';
    const isDemonLord = kind === 'demon_lord';
    const isAnchor = kind === 'anchor_lord';
    const scale = isTyrant ? 1.52 : isHighDemon ? 1.44 : isAnchor || isDemonLord ? 1.32 : isOathbreaker ? 1.24 : 1.05;
    bodyGroup.scale.setScalar(scale);

    const armorMat = makeMat({
      color: isFrost ? 0x0c4a6e : isSuicider ? 0x7c2d12 : isDemonLord ? 0x450a0a : 0x3b0712,
      roughness: 0.42,
      metalness: isSuicider ? 0.25 : 0.62,
    });
    const glowMat = makeMat({
      color: isFrost ? 0x67e8f9 : isSuicider ? 0xfacc15 : 0xef4444,
      emissive: isFrost ? 0x06b6d4 : isSuicider ? 0xea580c : 0xdc2626,
      emissiveIntensity: 1.65,
    });
    flashables.push(armorMat);

    updateAnimation = addBipedLegs(bodyGroup, armorMat, 0.17, 0.58, 0.13);

    if (isSuicider) {
      // Hunched volatile barrel chest + sputtering fuse spike
      const barrel = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), glowMat);
      barrel.position.set(0, 0.88, 0.08);
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.52, 5), armorMat);
      fuse.position.set(0, 1.48, -0.08);
      fuse.rotation.x = -0.3;
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat);
      spark.position.set(0, 1.76, -0.15);
      bodyGroup.add(barrel, fuse, spark, weaponArm);
    } else {
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(isTyrant ? 0.46 : 0.38, 0.29, 0.82, 6), armorMat);
      chest.scale.z = isTyrant ? 0.55 : 0.62;
      chest.position.y = 0.96;
      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), armorMat);
      head.position.set(0, 1.54, 0.04);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), glowMat);
      visor.position.set(0, 1.56, 0.25);

      if (isTyrant) {
        // Wide spiked pauldrons + tower shield + glowing rear weak-point
        for (const sx of [-0.56, 0.56]) {
          const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.44), armorMat);
          pauldron.position.set(sx, 1.32, 0);
          bodyGroup.add(pauldron);
        }
        const shield = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.15, 0.72), armorMat);
        shield.position.set(-0.62, 0.92, 0.22);
        coreWeakPoint = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat);
        coreWeakPoint.position.set(0, 1.02, -0.38);
        bodyGroup.add(shield, coreWeakPoint);
      } else if (isHighDemon) {
        // 4 swept horns + bat wings
        for (const sx of [-1, 1]) {
          const horn1 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 4), glowMat);
          horn1.position.set(sx * 0.22, 1.88, 0);
          horn1.rotation.z = sx * -0.35;
          const horn2 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 4), glowMat);
          horn2.position.set(sx * 0.34, 1.74, -0.08);
          horn2.rotation.z = sx * -0.7;
          bodyGroup.add(horn1, horn2);
        }
        wingGroup = new THREE.Group();
        wingGroup.position.set(0, 1.24, -0.24);
        for (const sx of [-1, 1]) {
          const wing = makeWing(1.2, 0.85, armorMat, glowMat);
          wing.scale.x = sx;
          wing.rotation.y = sx * -0.3;
          wingGroup.add(wing);
        }
        bodyGroup.add(wingGroup);
      } else if (isOathbreaker) {
        // Cracked frost knight + broken half-halo + cloak
        const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.15, 0.1), armorMat);
        cloak.position.set(0, 0.94, -0.28);
        cloak.rotation.x = 0.12;
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 4, 8, Math.PI * 1.2), glowMat);
        halo.position.set(0, 1.88, 0);
        bodyGroup.add(cloak, halo);
      } else if (isDemonLord) {
        const cape = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.2, 0.08), glowMat);
        cape.position.set(0, 0.95, -0.28);
        cape.rotation.x = 0.14;
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 4, 6), glowMat);
        crown.rotation.x = Math.PI / 2;
        crown.position.set(0, 1.78, 0.04);
        bodyGroup.add(cape, crown);
      } else if (isAnchor) {
        specialPart = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.07, 5, 12), glowMat);
        ring.position.set(0, 1.25, -0.3);
        specialPart.add(ring);
        bodyGroup.add(specialPart);
      } else {
        // frost_undead icicles
        for (const sx of [-0.2, 0.2]) {
          const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 4), glowMat);
          icicle.position.set(sx, 1.78, 0);
          bodyGroup.add(icicle);
        }
      }

      weaponArm.position.set(0.54, 1.12, 0.1);
      const w = createWeaponMesh(
        isTyrant ? 'axe' : isOathbreaker ? 'frostbrand' : isDemonLord ? 'halberd' : 'greatsword'
      );
      w.scale.setScalar(0.95);
      weaponArm.add(w);
      if (!isTyrant) addSpikedPauldrons(bodyGroup, armorMat, glowMat, 0.43);
      bodyGroup.add(chest, head, visor, weaponArm);
    }
    root.add(createContactShadow(textures, 0.95 * scale));
  } else if (kind === 'boss_guardian') {
    // Huge Ancient Limbo Warden holding a spirit-filled lantern & massive chain
    bodyGroup.scale.setScalar(3.6);
    const armorMat = makeMat({ color: 0x1e293b, roughness: 0.5, metalness: 0.7 });
    const lanternMat = makeMat({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 1.8 });
    flashables.push(armorMat);

    updateAnimation = addBipedLegs(bodyGroup, armorMat, 0.2, 0.62, 0.16);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.33, 0.88, 6), armorMat);
    chest.scale.z = 0.6;
    chest.position.y = 1.02;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), armorMat);
    head.position.set(0, 1.62, 0.04);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.06), lanternMat);
    eyes.position.set(0, 1.64, 0.27);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 5), armorMat);
      horn.position.set(sx * 0.24, 1.94, 0);
      horn.rotation.z = sx * -0.42;
      bodyGroup.add(horn);
    }
    const chestPlate = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), armorMat);
    chestPlate.scale.set(1.15, 0.85, 0.38);
    chestPlate.position.set(0, 1.1, 0.29);
    const chestSigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), lanternMat);
    chestSigil.position.set(0, 1.12, 0.48);
    const haloCage = new THREE.Group();
    haloCage.position.set(0, 2.04, -0.24);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.055, 5, 10), lanternMat);
    haloRing.rotation.x = Math.PI / 2;
    const haloSpokes = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 4), armorMat);
      const angle = (i / 6) * Math.PI * 2;
      spoke.position.set(Math.cos(angle) * 0.48, Math.sin(angle) * 0.48, 0);
      spoke.rotation.z = -angle;
      haloSpokes.add(spoke);
    }
    haloCage.add(haloRing, haloSpokes);
    specialPart = new THREE.Group();
    specialPart.position.set(-0.62, 1.1, 0.25);
    const heldLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.27, 0), lanternMat);
    heldLantern.scale.set(0.82, 1.25, 0.82);
    const lanternCage = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 4, 8), armorMat);
    lanternCage.rotation.x = Math.PI / 2;
    specialPart.add(heldLantern, lanternCage);
    for (let i = 0; i < 3; i++) {
      const chainLink = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 4, 6), armorMat);
      chainLink.position.set(0, -0.35 - i * 0.1, 0);
      chainLink.rotation.x = i % 2 === 0 ? 0 : Math.PI / 2;
      specialPart.add(chainLink);
    }

    weaponArm.position.set(0.58, 1.18, 0.1);
    const chainWep = createWeaponMesh('chain');
    chainWep.scale.setScalar(1.15);
    weaponArm.add(chainWep);
    addSpikedPauldrons(bodyGroup, armorMat, lanternMat, 0.48);
    bodyGroup.add(chest, chestPlate, chestSigil, head, eyes, haloCage, specialPart, weaponArm);
    root.add(createContactShadow(textures, 3.2));
  } else if (kind === 'boss_dragon') {
    // Huge Dragon of Violence: impervious scales until Parry exposes Heart WeakPoint!
    bodyGroup.scale.setScalar(3.8);
    const scaleMat = makeMat({ color: 0x271216, roughness: 0.45, metalness: 0.55 });
    const bellyMat = makeMat({ color: 0x7f1d1d, roughness: 0.6 });
    const heartMat = makeMat({ color: 0x38bdf8, emissive: 0x06b6d4, emissiveIntensity: 1.9 });
    flashables.push(scaleMat, bellyMat);

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), scaleMat);
    torso.scale.set(0.95, 0.85, 1.4);
    torso.position.set(0, 0.95, 0);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.62, 0.52), bellyMat);
    neck.position.set(0, 1.48, 0.65);
    neck.rotation.x = 0.28;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.72), scaleMat);
    head.position.set(0, 1.76, 1.02);
    const eyeMat = makeMat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.7 });
    const eyes = new THREE.Group();
    for (const x of [-0.17, 0.17]) {
      const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), eyeMat);
      eye.position.set(x, 1.9, 1.25);
      eyes.add(eye);
    }
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.58), bellyMat);
    jaw.position.set(0, 1.53, 1.08);
    const toothMat = makeMat({ color: 0xc3b7a3, roughness: 0.8 });
    for (const x of [-0.17, 0.17]) {
      for (const z of [0.96, 1.19]) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.13, 4), toothMat);
        tooth.position.set(x, 1.65, z);
        bodyGroup.add(tooth);
      }
    }

    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 5), scaleMat);
      horn.position.set(sx * 0.22, 2.02, 0.85);
      horn.rotation.x = -0.45;
      bodyGroup.add(horn);
    }

    wingGroup = new THREE.Group();
    wingGroup.position.set(0, 1.28, -0.15);
    for (const sx of [-1, 1]) {
      const wing = makeWing(1.85, 1.2, bellyMat, scaleMat);
      wing.scale.x = sx;
      wing.rotation.y = sx * -0.35;
      wing.rotation.z = sx * 0.12;
      wingGroup.add(wing);
    }

    const dragonLegs: THREE.Mesh[] = [];
    const dragonLegGeo = new THREE.CylinderGeometry(0.16, 0.1, 0.78, 5);
    dragonLegGeo.translate(0, -0.39, 0);
    for (const [x, z] of [[-0.42, 0.48], [0.42, 0.48], [-0.42, -0.5], [0.42, -0.5]]) {
      const leg = new THREE.Mesh(dragonLegGeo, scaleMat);
      leg.position.set(x, 0.78, z);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), bellyMat);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(0, -0.7, 0.16);
      leg.add(claw);
      bodyGroup.add(leg);
      dragonLegs.push(leg);
    }
    let gait = 0;
    updateAnimation = (dt, moving) => {
      if (moving) gait += dt * 5;
      dragonLegs.forEach((leg, index) => {
        const diagonal = index === 0 || index === 3 ? 1 : -1;
        const target = moving ? Math.sin(gait) * 0.28 * diagonal : 0;
        leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, target, 8, dt);
      });
    };

    coreWeakPoint = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), heartMat);
    coreWeakPoint.position.set(0, 0.96, 0.8);
    coreWeakPoint.visible = false;

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.25, 5), scaleMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0.78, -1.2);

    for (const z of [-0.7, -0.35, 0, 0.35]) {
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 4), bellyMat);
      spine.position.set(0, 1.55, z);
      spine.rotation.x = -0.3;
      bodyGroup.add(spine);
    }
    bodyGroup.add(torso, neck, head, jaw, eyes, wingGroup, coreWeakPoint, tail, weaponArm);
    root.add(createContactShadow(textures, 3.5));
  } else {
    // boss_cain: The First Betrayer with glowing Crimson Brow Mark & Jawbone Cleaver
    bodyGroup.scale.setScalar(3.5);
    const skinMat = makeMat({ color: 0x94a3b8, roughness: 0.65 });
    const cloakMat = makeMat({ color: 0x1e293b, roughness: 0.72 });
    const markMat = makeMat({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 2.0 });
    flashables.push(skinMat, cloakMat);

    updateAnimation = addBipedLegs(bodyGroup, cloakMat, 0.18, 0.64, 0.14);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.34, 0.88, 6), skinMat);
    chest.position.y = 1.02;
    const ribCage = new THREE.Group();
    for (let rib = 0; rib < 4; rib++) {
      const plate = new THREE.Mesh(new THREE.TorusGeometry(0.31 - rib * 0.018, 0.045, 4, 7, Math.PI * 1.45), skinMat);
      plate.rotation.x = Math.PI / 2;
      plate.rotation.z = -Math.PI * 0.2;
      plate.position.set(0, 0.76 + rib * 0.16, 0.17);
      ribCage.add(plate);
    }
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.2, 0.1), cloakMat);
    cape.position.set(0, 1.0, -0.26);
    cape.rotation.x = 0.14;
    const capeTail = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.08), cloakMat);
    capeTail.position.set(0.14, 0.48, -0.31);
    capeTail.rotation.z = -0.16;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), skinMat);
    head.scale.set(0.88, 1.12, 0.82);
    head.position.set(0, 1.62, 0.04);
    const eyeSockets = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.07), cloakMat);
    eyeSockets.position.set(0, 1.62, 0.25);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.045), markMat);
    eyes.position.set(0, 1.62, 0.29);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.18), skinMat);
    jaw.position.set(0, 1.43, 0.18);
    const teethMat = makeMat({ color: 0xe7e5e4, roughness: 0.92 });
    for (const x of [-0.075, 0.075]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 4), teethMat);
      fang.position.set(x, 1.42, 0.29);
      fang.rotation.x = Math.PI;
      bodyGroup.add(fang);
    }
    for (const sx of [-1, 1]) {
      const brokenHorn = new THREE.Mesh(new THREE.ConeGeometry(0.085, sx < 0 ? 0.5 : 0.32, 4), skinMat);
      brokenHorn.position.set(sx * 0.2, 1.92, -0.01);
      brokenHorn.rotation.z = sx * -0.48;
      const shoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(sx < 0 ? 0.34 : 0.25, 0), cloakMat);
      shoulder.scale.set(1.2, 0.72, 1.1);
      shoulder.position.set(sx * 0.55, 1.42, -0.02);
      bodyGroup.add(brokenHorn, shoulder);
    }

    specialPart = new THREE.Group();
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), markMat);
    mark.position.set(0, 1.78, 0.26);
    const markHalo = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.025, 4, 8), markMat);
    markHalo.position.set(0, 1.77, 0.22);
    specialPart.add(mark, markHalo);

    weaponArm.position.set(0.56, 1.18, 0.1);
    const cleaver = createWeaponMesh('greatsword');
    cleaver.scale.setScalar(1.08);
    weaponArm.add(cleaver);
    bodyGroup.add(chest, ribCage, cape, capeTail, head, eyeSockets, eyes, jaw, specialPart, weaponArm);
    root.add(createContactShadow(textures, 3.15));
  }

  return {
    root,
    bodyGroup,
    weaponArm,
    coreWeakPoint,
    laserLine,
    wingGroup,
    specialPart,
    setHitFlash: (active: boolean, colorHex = 0xffffff) => {
      for (const m of flashables) {
        m.emissive.setHex(active ? colorHex : 0x000000);
        m.emissiveIntensity = active ? 0.9 : 0;
      }
    },
    setPoisonTint: (active: boolean) => {
      for (const m of flashables) {
        if (active && m.emissiveIntensity < 0.5) {
          m.emissive.setHex(0x16a34a);
          m.emissiveIntensity = 0.32;
        } else if (!active && m.emissive.getHex() === 0x16a34a) {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      }
    },
    updateAnimation,
  };
}

export function createPickupPropMesh(kind: PickupKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'potion') {
    const glassMat = makeMat({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.0, roughness: 0.2 });
    const corkMat = makeMat({ color: 0x92400e, roughness: 0.85 });
    const flask = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 0), glassMat);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 6), glassMat);
    neck.position.y = 0.24;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 6), corkMat);
    cork.position.y = 0.35;
    g.add(flask, neck, cork);
  } else if (kind === 'weapon_part') {
    const forgeMat = makeMat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.25, roughness: 0.25, metalness: 0.7 });
    const gear = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.08, 5, 8), forgeMat);
    gear.rotation.x = Math.PI / 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.12), forgeMat);
    g.add(gear, bar);
  } else if (kind === 'soul_shard') {
    const shardMat = makeMat({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 1.4, roughness: 0.18 });
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), shardMat);
    shard.scale.set(0.7, 1.45, 0.7);
    g.add(shard);
  } else if (kind === 'exit_key') {
    const keyMat = makeMat({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 1.35, roughness: 0.2, metalness: 0.85 });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 5, 10), keyMat);
    bow.position.y = 0.26;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.1), keyMat);
    stem.position.y = -0.1;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.1), keyMat);
    tooth.position.set(0.12, -0.26, 0);
    const secondTooth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.1), keyMat);
    secondTooth.position.set(0.1, -0.12, 0);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), keyMat);
    jewel.position.y = 0.26;
    g.add(bow, stem, tooth, secondTooth, jewel);
  } else {
    const colorMap: Record<'boost_speed' | 'boost_rage' | 'boost_shield', number> = {
      boost_speed: 0x38bdf8,
      boost_rage: 0xf97316,
      boost_shield: 0xa855f7,
    };
    const c = colorMap[kind as 'boost_speed' | 'boost_rage' | 'boost_shield'];
    const crystalMat = makeMat({ color: c, emissive: c, emissiveIntensity: 1.1, roughness: 0.2 });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), crystalMat);
    crystal.scale.set(0.85, 1.35, 0.85);
    g.add(crystal);
  }
  return g;
}

function markInterestRing(mesh: THREE.Mesh): void {
  const material = mesh.material;
  if (material instanceof THREE.MeshBasicMaterial) {
    material.depthTest = false;
    material.fog = false;
  }
  mesh.renderOrder = 10;
}

export function createRitualNodeMesh(accentHex: number, isCandle = false): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.02, 12),
    new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  markInterestRing(ring);
  const crystal = new THREE.Mesh(
    isCandle ? new THREE.CylinderGeometry(0.12, 0.16, 0.55, 6) : new THREE.OctahedronGeometry(0.28, 0),
    makeMat({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.45, roughness: 0.25 })
  );
  crystal.position.y = isCandle ? 0.3 : 0.72;
  g.add(ring, crystal);
  return g;
}

export function createCorpsePropMesh(): THREE.Group {
  const g = new THREE.Group();
  const ragMat = makeMat({ color: 0x334155, roughness: 0.9 });
  const glowMat = makeMat({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 1.1 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.95), ragMat);
  body.position.y = 0.12;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.3), ragMat);
  head.position.set(0, 0.16, 0.56);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.92, 12),
    new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  markInterestRing(ring);
  const soul = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat);
  soul.position.y = 0.55;
  g.add(body, head, ring, soul);
  return g;
}

export function createGuardianLanternMesh(): THREE.Group {
  const g = new THREE.Group();
  const ironMat = makeMat({ color: 0x1e293b, roughness: 0.4, metalness: 0.75 });
  const glowMat = makeMat({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 1.9 });
  const cage = makeLanternCage(0.45, 0.95, ironMat);
  cage.position.y = 0.75;
  const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), glowMat);
  flame.position.y = 0.75;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.35, 16),
    new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  markInterestRing(ring);
  g.add(cage, flame, ring);
  return g;
}

export function createSealPylonMesh(): { root: THREE.Group; orb: THREE.Mesh } {
  const root = new THREE.Group();
  const iceMat = makeMat({ color: 0x0f172a, roughness: 0.5, metalness: 0.4 });
  const orbMat = makeMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.6 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.75, 1.5, 6), iceMat);
  base.position.y = 0.75;
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), orbMat);
  orb.position.y = 1.9;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.18, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  markInterestRing(ring);
  root.add(base, orb, ring);
  return { root, orb };
}

export function createPedestalMesh(reward: PedestalRewardItem): {
  root: THREE.Group;
  displayGroup: THREE.Group;
  ring: THREE.Mesh;
} {
  const root = new THREE.Group();
  const stoneMat = makeMat({ color: 0x334155, roughness: 0.82, metalness: 0.18 });
  const accentHex =
    reward.kind === 'weapon'
      ? 0xf59e0b
      : reward.kind === 'wearable'
      ? WEARABLES[reward.wearableId].accentInt
      : 0x38bdf8;
  const glowMat = makeMat({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.25, roughness: 0.25 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 0.35, 8), stoneMat);
  base.position.y = 0.175;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.65, 8), stoneMat);
  pillar.position.y = 0.66;
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.54, 0.14, 8), glowMat);
  topCap.position.y = 1.04;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.2, 16),
    new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  markInterestRing(ring);

  const displayGroup = new THREE.Group();
  displayGroup.position.y = 1.58;
  if (reward.kind === 'weapon') {
    const w = createWeaponMesh(reward.weaponId);
    w.scale.setScalar(0.85);
    w.position.set(0, 0, -0.32);
    displayGroup.add(w);
  } else if (reward.kind === 'wearable') {
    const shape = WEARABLES[reward.wearableId].shape;
    const relic = new THREE.Group();
    addRelicShape(relic, shape, glowMat);
    // Player-space shapes sit around y=0.7-1.9; recentre them above the pedestal.
    const box = new THREE.Box3().setFromObject(relic);
    const center = box.getCenter(new THREE.Vector3());
    relic.position.sub(center);
    relic.scale.setScalar(shape === 'banner' ? 0.5 : 0.9);
    displayGroup.add(relic);
  } else {
    const bookGroup = makeGothicBook(stoneMat, glowMat, glowMat);
    bookGroup.rotation.x = Math.PI / 2;
    bookGroup.scale.set(1.15, 1, 1.7);
    displayGroup.add(bookGroup);
  }

  root.add(base, pillar, topCap, ring, displayGroup);
  return { root, displayGroup, ring };
}

export function createChestMesh(): {
  root: THREE.Group;
  lidGroup: THREE.Group;
} {
  const root = new THREE.Group();
  const woodMat = makeMat({ color: 0x78350f, roughness: 0.82 });
  const ironMat = makeMat({ color: 0x94a3b8, roughness: 0.35, metalness: 0.78 });
  const rubyMat = makeMat({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.4, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 0.76), woodMat);
  body.position.y = 0.28;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.8), ironMat);
  trim.position.y = 0.52;
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.1), rubyMat);
  clasp.position.set(0, 0.52, 0.42);

  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, 0.56, -0.38);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 1.18, 8, 1, false, 0, Math.PI), woodMat);
  lid.rotation.z = Math.PI / 2;
  lid.position.set(0, 0, 0.38);
  const lidUnderside = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.76), woodMat);
  lidUnderside.position.set(0, -0.04, 0.38);
  lidGroup.add(lid, lidUnderside);
  for (const x of [-0.34, 0.34]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.035, 4, 8, Math.PI), ironMat);
    band.rotation.y = Math.PI / 2;
    band.position.set(x, 0.015, 0.38);
    lidGroup.add(band);
  }
  for (const x of [-0.42, 0.42]) {
    const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), ironMat);
    stud.position.set(x, 0.28, 0.4);
    root.add(stud);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.12, 16),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  markInterestRing(ring);

  root.add(body, trim, clasp, lidGroup, ring);
  return { root, lidGroup };
}

export function createShrineMesh(nodeId: UpgradeNodeId): {
  root: THREE.Group;
  crystal: THREE.Mesh;
} {
  const root = new THREE.Group();
  const spec = UPGRADE_TREE[nodeId];
  const colorInt = Number.parseInt(spec.accentHex.replace('#', ''), 16) || 0x38bdf8;
  const stoneMat = makeMat({ color: 0x1e293b, roughness: 0.85, metalness: 0.2 });
  const glowMat = makeMat({ color: colorInt, emissive: colorInt, emissiveIntensity: 1.45, roughness: 0.2 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 1.2), stoneMat);
  plinth.position.y = 0.2;
  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 1.65, 6), stoneMat);
  obelisk.position.y = 1.2;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), glowMat);
  crystal.position.y = 2.45;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.15, 16),
    new THREE.MeshBasicMaterial({ color: colorInt, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  markInterestRing(ring);
  root.add(plinth, obelisk, crystal, ring);
  return { root, crystal };
}

export function createNextWaveRuneMesh(): THREE.Group {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.65, 8),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  );
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = 0.05;
  markInterestRing(outer);
  const inner = new THREE.Mesh(
    new THREE.CircleGeometry(1.25, 8),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.04;
  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    makeMat({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.5, roughness: 0.2 })
  );
  beacon.position.y = 1.15;
  g.add(outer, inner, beacon);
  return g;
}

export function createAcidPoolMesh(radius = 1.85, colorHex = 0x84cc16): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 12);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  const rimMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rim = new THREE.Mesh(new THREE.RingGeometry(radius * 0.82, radius * 0.94, 12), rimMat);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.018;
  rim.renderOrder = 2;
  mesh.add(rim);
  const crackMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.58, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const shard = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.48, 0.018, 0.045), crackMat);
    const angle = (i / 4) * Math.PI + 0.28;
    shard.rotation.set(-Math.PI / 2, 0, angle);
    shard.position.set(Math.cos(angle) * radius * 0.12, 0.024, Math.sin(angle) * radius * 0.12);
    shard.renderOrder = 3;
    mesh.add(shard);
  }
  return mesh;
}

export function createSnareTrapMesh(): THREE.Group {
  const group = new THREE.Group();
  const ironMat = makeMat({ color: 0x334155, roughness: 0.4, metalness: 0.78 });
  const glowMat = makeMat({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.4, roughness: 0.2 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.08, 8), ironMat);
  base.position.y = 0.04;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.82, 16), glowMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.1), ironMat);
  jawL.position.set(0, 0.12, -0.25);
  const jawR = jawL.clone();
  jawR.position.z = 0.25;
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat);
  beacon.position.y = 0.18;
  group.add(base, ring, jawL, jawR, beacon);
  return group;
}

export interface ArenaEnvironment {
  group: THREE.Group;
  bloodGrounds: THREE.Mesh[];
  brazierLights: THREE.PointLight[];
  brazierFlames: THREE.Mesh[];
  swayChains: THREE.Group[];
  swayPlants: THREE.Group[];
  darkEyes: THREE.Mesh[];
  dynamicFlames: THREE.Mesh[];
  portalCore?: THREE.Mesh;
  portalPad?: THREE.Mesh;
  portalRing?: THREE.Mesh;
  lavaPlane?: THREE.Mesh;
  gateMeshes?: Record<string, THREE.Group>;
  ritualPyre?: THREE.Group;
  ritualSaltArcs?: THREE.Mesh[];
  ritualSaltLines?: THREE.Mesh[];
  ritualCandles?: THREE.Group[];
  ritualPyreFlame?: THREE.Group;
  forgeAnvil?: THREE.Group;
  icePillars?: THREE.Group[];
  conduits?: THREE.Group[];
  satanIcePrison?: THREE.Group;
  satanAltars?: THREE.Group[];
  abyssRing?: THREE.Mesh;
}

function createHangingChain(length: number, ironMat: THREE.Material): THREE.Group {
  const chain = new THREE.Group();
  const linkGeo = new THREE.TorusGeometry(0.14, 0.045, 4, 6);
  const links = Math.max(4, Math.floor(length / 0.28));
  for (let i = 0; i < links; i++) {
    const link = new THREE.Mesh(linkGeo, ironMat);
    link.position.y = -0.18 - i * 0.28;
    if (i % 2 === 1) link.rotation.y = Math.PI / 2;
    chain.add(link);
  }
  const hook = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 4), ironMat);
  hook.rotation.x = Math.PI;
  hook.position.y = -0.22 - links * 0.28;
  chain.add(hook);
  return chain;
}

function createTortureCage(ironMat: THREE.Material, boneMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const topChain = createHangingChain(2.4, ironMat);
  topChain.position.y = 2.4;
  const ringTop = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 4, 8), ironMat);
  ringTop.rotation.x = Math.PI / 2;
  const ringBot = ringTop.clone();
  ringBot.position.y = -1.55;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.42, 8), ironMat);
  cap.position.y = 0.22;
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.08, 8), ironMat);
  floor.position.y = -1.55;
  g.add(topChain, ringTop, ringBot, cap, floor);
  const barGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.58, 4);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bar = new THREE.Mesh(barGeo, ironMat);
    bar.position.set(Math.sin(a) * 0.64, -0.78, Math.cos(a) * 0.64);
    g.add(bar);
  }
  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), boneMat);
  skull.position.y = -1.28;
  g.add(skull);
  return g;
}

function createSpikedRailing(length: number, ironMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const rail1 = new THREE.Mesh(new THREE.BoxGeometry(length, 0.08, 0.08), ironMat);
  rail1.position.y = 0.55;
  const rail2 = new THREE.Mesh(new THREE.BoxGeometry(length, 0.08, 0.08), ironMat);
  rail2.position.y = 1.2;
  g.add(rail1, rail2);
  const count = Math.max(3, Math.floor(length / 0.55));
  const picketGeo = new THREE.BoxGeometry(0.08, 1.45, 0.08);
  const spearGeo = new THREE.ConeGeometry(0.09, 0.34, 4);
  for (let i = 0; i < count; i++) {
    const px = -length * 0.46 + (i / Math.max(1, count - 1)) * (length * 0.92);
    const p = new THREE.Mesh(picketGeo, ironMat);
    p.position.set(px, 0.72, 0);
    const tip = new THREE.Mesh(spearGeo, ironMat);
    tip.position.set(px, 1.58, 0);
    g.add(p, tip);
  }
  return g;
}

function createRuneMonolith(
  stoneMat: THREE.Material,
  glowMat: THREE.Material,
  ironMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 2.1), stoneMat);
  plinth.position.y = 0.4;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.6, 1.3), stoneMat);
  shaft.position.y = 3.1;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.32, 1.55), ironMat);
  collar.position.y = 4.6;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.35, 4), stoneMat);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 6.05;
  const runeA = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.2, 0.45), glowMat);
  runeA.position.y = 2.6;
  const runeB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 1.36), glowMat);
  runeB.position.y = 3.5;
  g.add(plinth, shaft, collar, cap, runeA, runeB);
  return g;
}

function createTombstone(stoneMat: THREE.Material, boneMat: THREE.Material, withSkull: boolean): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.24, 0.6), stoneMat);
  base.position.y = 0.12;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 0.22), stoneMat);
  slab.position.y = 0.82;
  slab.rotation.z = 0.06;
  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.2), stoneMat);
  crossArm.position.y = 1.15;
  g.add(base, slab, crossArm);
  if (withSkull) {
    const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), boneMat);
    skull.position.set(0.28, 0.32, 0.26);
    g.add(skull);
  }
  return g;
}

function createHellGrateStrip(
  width: number,
  length: number,
  textures: ProceduralTextures,
  ironMat: THREE.Material,
  glowHex: number,
  emissiveHex: number,
  flamesOut: THREE.Mesh[],
  withFlames = true
): THREE.Group {
  const g = new THREE.Group();
  const grateMap = textures.hellGrate.clone();
  grateMap.needsUpdate = true;
  grateMap.repeat.set(Math.max(1, Math.round(width * 0.9)), Math.max(1, Math.round(length * 0.9)));
  const grateEmissive = textures.hellGrateEmissive.clone();
  grateEmissive.needsUpdate = true;
  grateEmissive.repeat.copy(grateMap.repeat);

  const grateMat = new THREE.MeshStandardMaterial({
    map: grateMap,
    emissiveMap: grateEmissive,
    color: glowHex,
    emissive: emissiveHex,
    emissiveIntensity: 1.55,
    roughness: 0.4,
    metalness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, length), grateMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.022;
  g.add(floor);

  const curbGeo = new THREE.BoxGeometry(0.22, 0.12, length + 0.3);
  const curbL = new THREE.Mesh(curbGeo, ironMat);
  curbL.position.set(-width * 0.5 - 0.1, 0.06, 0);
  const curbR = curbL.clone();
  curbR.position.x = width * 0.5 + 0.1;
  g.add(curbL, curbR);

  if (withFlames) {
    const outerMat = new THREE.MeshBasicMaterial({ color: emissiveHex, transparent: true, opacity: 0.78 });
    const innerMat = new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.92 });
    const count = Math.max(2, Math.floor(length / 4.6));
    for (let i = 0; i < count; i++) {
      const fz = -length * 0.38 + (i / Math.max(1, count - 1)) * (length * 0.76);
      const fx = ((i % 2) * 2 - 1) * width * 0.18;
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 5), outerMat);
      outer.position.set(fx, 0.42, fz);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.68, 4), innerMat);
      inner.position.set(fx + 0.08, 0.34, fz - 0.1);
      inner.rotation.z = -0.18;
      const lick = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 4), outerMat);
      lick.position.set(fx - 0.16, 0.3, fz + 0.14);
      lick.rotation.z = 0.22;
      g.add(outer, inner, lick);
      flamesOut.push(outer, inner, lick);
    }
  }
  return g;
}

function createGlowingEyePair(hex: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: hex });
  const eyeGeo = new THREE.BoxGeometry(0.14, 0.08, 0.06);
  const eL = new THREE.Mesh(eyeGeo, mat);
  eL.position.x = -0.14;
  const eR = new THREE.Mesh(eyeGeo, mat);
  eR.position.x = 0.14;
  g.add(eL, eR);
  return g;
}

export function createMapArena(
  mapId: MapId,
  textures: ProceduralTextures,
  isSoftwareGl: boolean
): ArenaEnvironment {
  const spec = MAPS[mapId];
  const group = new THREE.Group();
  const bloodGrounds: THREE.Mesh[] = [];
  const brazierLights: THREE.PointLight[] = [];
  const brazierFlames: THREE.Mesh[] = [];
  const swayChains: THREE.Group[] = [];
  const swayPlants: THREE.Group[] = [];
  const darkEyes: THREE.Mesh[] = [];
  const dynamicFlames: THREE.Mesh[] = [];
  let portalCore: THREE.Mesh | undefined;
  let portalPad: THREE.Mesh | undefined;
  let portalRing: THREE.Mesh | undefined;
  let lavaPlane: THREE.Mesh | undefined;
  let gateMeshes: Record<string, THREE.Group> | undefined;
  let ritualPyre: THREE.Group | undefined;
  let ritualSaltArcs: THREE.Mesh[] | undefined;
  let ritualSaltLines: THREE.Mesh[] | undefined;
  let ritualCandles: THREE.Group[] | undefined;
  let ritualPyreFlame: THREE.Group | undefined;
  let forgeAnvil: THREE.Group | undefined;
  let icePillars: THREE.Group[] | undefined;
  let conduits: THREE.Group[] | undefined;
  let satanIcePrison: THREE.Group | undefined;
  let satanAltars: THREE.Group[] | undefined;
  let abyssRing: THREE.Mesh | undefined;

  const isIslandMap = mapId === 3 || mapId === 4 || mapId === 5;
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.groundColor,
    bumpMap: textures.groundBump,
    bumpScale: 0.18,
    color: spec.groundTint,
    roughness: mapId === 4 ? 0.25 : 0.92,
    metalness: mapId === 4 ? 0.2 : 0.04,
    envMapIntensity: mapId === 4 ? 0.42 : 0.14,
    flatShading: true,
  });

  if (mapId === 1 || mapId === 2) {
    const stemMat = new THREE.MeshStandardMaterial({ color: mapId === 1 ? 0x40382a : 0x263a38, roughness: 1, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: mapId === 1 ? 0x45502b : 0x315d53, roughness: 1, flatShading: true });
    const stemGeo = new THREE.CylinderGeometry(0.035, 0.08, 0.9, 4);
    const leafGeo = new THREE.ConeGeometry(0.2, 0.68, 4);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + 0.22;
      const radius = 15.5 + (i % 3) * 1.2;
      const plant = new THREE.Group();
      plant.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
      plant.rotation.y = angle;
      for (let branch = 0; branch < 3; branch++) {
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.position.set((branch - 1) * 0.16, 0.38, branch % 2 === 0 ? -0.08 : 0.08);
        stem.rotation.z = (branch - 1) * 0.28;
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.set((branch - 1) * 0.22, 0.86 + (branch % 2) * 0.12, branch % 2 === 0 ? -0.1 : 0.1);
        leaf.rotation.z = (branch - 1) * 0.35;
        plant.add(stem, leaf);
      }
      group.add(plant);
      swayPlants.push(plant);
    }
  }

  if (isIslandMap) {
    const islandGeo = new THREE.CylinderGeometry(22.8, 24.6, 2.4, 28);
    const island = new THREE.Mesh(islandGeo, groundMat);
    island.position.y = -1.2;
    island.receiveShadow = true;
    group.add(island);
    bloodGrounds.push(island);

    const seaColor = mapId === 4 ? 0x082f49 : mapId === 5 ? 0xb91c1c : 0x6b0f13;
    const seaEmissive = mapId === 4 ? 0x0369a1 : mapId === 5 ? 0x991b1b : 0x7f1d1d;
    const lavaGeo = new THREE.PlaneGeometry(140, 140);
    lavaGeo.rotateX(-Math.PI / 2);
    const lavaMat = new THREE.MeshStandardMaterial({
      color: seaColor,
      emissive: seaEmissive,
      emissiveIntensity: mapId === 4 ? 0.55 : 0.98,
      roughness: mapId === 4 ? 0.18 : 0.35,
      metalness: mapId === 4 ? 0.4 : 0.1,
    });
    lavaPlane = new THREE.Mesh(lavaGeo, lavaMat);
    lavaPlane.position.y = -0.68;
    group.add(lavaPlane);
    bloodGrounds.push(lavaPlane);
  } else {
    const groundGeo = new THREE.PlaneGeometry(130, 130, 28, 28);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      // Keep the entire playable area flat, including triangles that straddle its edge.
      if (r > 32) {
        const hill = Math.sin(x * 0.18) * Math.cos(z * 0.18) * 1.15 + (r - 32) * 0.09;
        pos.setY(i, hill);
      }
    }
    groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    group.add(ground);
    bloodGrounds.push(ground);
  }

  const stoneColorHex =
    mapId === 1 ? 0xcfd6e2 : mapId === 2 ? 0x64748b : mapId === 4 ? 0x7dd3fc : 0x5c3737;
  const stoneMat = makeMat({
    map: textures.stoneColor,
    color: stoneColorHex,
    roughness: mapId === 4 ? 0.36 : 0.88,
    metalness: mapId === 4 ? 0.25 : 0.08,
    envMapIntensity: 0.2,
  });
  const tileFloorMat = new THREE.MeshStandardMaterial({
    map: mapId === 4 ? textures.iceFloor : textures.stoneTileFloor,
    bumpMap: textures.groundBump,
    bumpScale: 0.08,
    color: mapId === 2 ? 0x94a3b8 : mapId === 3 ? 0xcbd5e1 : mapId === 5 ? 0xb4a0a0 : 0xd8dee9,
    roughness: mapId === 4 ? 0.22 : 0.84,
    metalness: mapId === 4 ? 0.35 : 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    flatShading: true,
  });
  const ironMat = makeMat({ color: 0x1e222b, roughness: 0.38, metalness: 0.78 });
  const boneMat = makeMat({ color: 0xd6d3d1, roughness: 0.68 });

  // Cracked flagstone or black-ice floor inlay covering the playable arena
  const arenaFloorGeo = new THREE.CircleGeometry(mapId === 1 ? 14.8 : 22.3, 32);
  arenaFloorGeo.rotateX(-Math.PI / 2);
  const arenaFloor = new THREE.Mesh(arenaFloorGeo, tileFloorMat);
  arenaFloor.position.y = 0.015;
  arenaFloor.receiveShadow = true;
  group.add(arenaFloor);
  bloodGrounds.push(arenaFloor);

  // Gothic crenellated battlement stones + iron spikes around playable perimeter
  const markerCount = 32;
  const markerGeo = new THREE.BoxGeometry(1.65, 0.38, 0.85);
  const markers = new THREE.InstancedMesh(markerGeo, stoneMat, markerCount);
  const spikeGeo = new THREE.ConeGeometry(0.14, 0.65, 4);
  const borderSpikes = new THREE.InstancedMesh(spikeGeo, ironMat, markerCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < markerCount; i++) {
    const a = (i / markerCount) * Math.PI * 2;
    const isPortalGap = Math.abs(Math.sin(a)) < 0.22 && Math.cos(a) < -0.6;
    const rad = isPortalGap ? 24.5 : 22.1;
    dummy.position.set(Math.sin(a) * rad, 0.19, Math.cos(a) * rad);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(isPortalGap ? 0.01 : 0.95 + (i % 3) * 0.08, 1, 1);
    dummy.updateMatrix();
    markers.setMatrixAt(i, dummy.matrix);
    dummy.position.set(Math.sin(a) * rad, 0.68, Math.cos(a) * rad);
    dummy.updateMatrix();
    borderSpikes.setMatrixAt(i, dummy.matrix);
  }
  markers.instanceMatrix.needsUpdate = true;
  borderSpikes.instanceMatrix.needsUpdate = true;
  markers.receiveShadow = true;
  group.add(markers, borderSpikes);

  if (mapId === 1) {
    // Map 1: Ritual Grounds — Tiered stone amphitheater rim + gravestones + dark frost pine forest with glowing eyes
    const outerTier1 = new THREE.Mesh(new THREE.RingGeometry(22.2, 23.8, 32), stoneMat);
    outerTier1.rotation.x = -Math.PI / 2;
    outerTier1.position.y = 0.35;
    const outerTier2 = new THREE.Mesh(new THREE.RingGeometry(23.6, 25.4, 32), stoneMat);
    outerTier2.rotation.x = -Math.PI / 2;
    outerTier2.position.y = 0.85;
    const innerRingCurb = new THREE.Mesh(new THREE.RingGeometry(14.5, 15.1, 32), stoneMat);
    innerRingCurb.rotation.x = -Math.PI / 2;
    innerRingCurb.position.y = 0.025;
    group.add(outerTier1, outerTier2, innerRingCurb);

    // Tombstones & skull piles scattered outside ritual circle
    const graveAngles = [0.35, 1.05, 1.72, 2.38, 3.85, 4.55, 5.2, 5.88];
    for (let i = 0; i < graveAngles.length; i++) {
      const a = graveAngles[i];
      const rad = i % 2 === 0 ? 18.8 : 20.6;
      const tomb = createTombstone(stoneMat, boneMat, i % 2 === 0);
      tomb.position.set(Math.sin(a) * rad, 0, Math.cos(a) * rad);
      tomb.rotation.y = a + Math.PI;
      group.add(tomb);
    }

    // Dense towering dark frost-dusted pine forest + eerie glowing eyes in the dark (Image 3 vibe!)
    const treeCount = 76;
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 3.0, 6);
    trunkGeo.translate(0, 1.5, 0);
    const trunkMat = makeMat({ map: textures.barkColor, color: 0xffffff, roughness: 0.95, envMapIntensity: 0.1 });
    const foliageGeo = new THREE.ConeGeometry(2.25, 5.8, 6);
    foliageGeo.translate(0, 4.8, 0);
    const foliageMat = makeMat({ color: 0xffffff, roughness: 0.92, envMapIntensity: 0.12 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const canopies = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
    const col = new THREE.Color();
    for (let i = 0; i < treeCount; i++) {
      const ring = i < 40 ? 24.0 : 31.2;
      let angle = (i / (i < 40 ? 40 : 36)) * Math.PI * 2 + (i % 5) * 0.09;
      if (Math.abs(Math.sin(angle)) < 0.28 && Math.cos(angle) < -0.5) {
        angle += Math.sin(angle) >= 0 ? 0.45 : -0.45;
      }
      const rad = ring + ((i * 7) % 5) * 1.05;
      const s = 0.92 + ((i * 13) % 10) * 0.04;
      dummy.position.set(Math.sin(angle) * rad, 0, Math.cos(angle) * rad);
      dummy.rotation.set(0, angle * 1.7, 0);
      dummy.scale.set(s, s * 1.15, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      canopies.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.48 + (i % 3) * 0.03, 0.28, 0.09 + (i % 3) * 0.025);
      canopies.setColorAt(i, col);
    }
    trunks.instanceMatrix.needsUpdate = true;
    canopies.instanceMatrix.needsUpdate = true;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    group.add(trunks, canopies);

    // Glowing monster/cultist eyes staring from pitch-black forest gaps
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.16;
      if (Math.abs(Math.sin(a)) < 0.28 && Math.cos(a) < -0.5) continue;
      const eyes = createGlowingEyePair(i % 3 === 0 ? 0xfacc15 : 0xe2e8f0);
      const r = 22.8 + (i % 3) * 1.1;
      eyes.position.set(Math.sin(a) * r, 1.55 + (i % 2) * 0.4, Math.cos(a) * r);
      eyes.lookAt(0, 1.2, 0);
      group.add(eyes);
      darkEyes.push(eyes.children[0] as THREE.Mesh, eyes.children[1] as THREE.Mesh);
    }

    // Central Ritual Star Circle & Pyre (salt arcs/lines start hidden and reveal as player drops salt!)
    ritualPyre = new THREE.Group();
    ritualSaltArcs = [];
    ritualSaltLines = [];
    ritualCandles = [];

    const guideRing = new THREE.Mesh(
      new THREE.RingGeometry(5.05, 5.26, 24),
      new THREE.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
    );
    guideRing.rotation.x = -Math.PI / 2;
    guideRing.position.y = 0.05;
    ritualPyre.add(guideRing);

    const saltMat = makeMat({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.85,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const waxMat = makeMat({ color: 0xe2e8f0, roughness: 0.7 });
    const candleFlameMat = makeMat({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.7 });

    for (let i = 0; i < RITUAL_STAR_POINTS.length; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const arcSeg = new THREE.Mesh(
        new THREE.RingGeometry(4.98, 5.38, 10, 1, a - Math.PI / 2 - Math.PI / 5, (Math.PI * 2) / 5),
        saltMat
      );
      arcSeg.rotation.x = -Math.PI / 2;
      arcSeg.position.y = 0.065;
      arcSeg.visible = false;
      ritualSaltArcs.push(arcSeg);
      ritualPyre.add(arcSeg);

      const pA = RITUAL_STAR_POINTS[i];
      const pB = RITUAL_STAR_POINTS[(i + 2) % 5];
      const len = Math.hypot(pB.x - pA.x, pB.z - pA.z);
      const lineSeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, len), saltMat);
      lineSeg.position.set((pA.x + pB.x) * 0.5, 0.065, (pA.z + pB.z) * 0.5);
      lineSeg.rotation.y = Math.atan2(pB.x - pA.x, pB.z - pA.z);
      lineSeg.visible = false;
      ritualSaltLines.push(lineSeg);
      ritualPyre.add(lineSeg);

      const cGroup = new THREE.Group();
      cGroup.position.set(pA.x, 0, pA.z);
      const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.52, 6), waxMat);
      wax.position.y = 0.26;
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), candleFlameMat);
      flame.position.y = 0.62;
      cGroup.add(wax, flame);
      cGroup.visible = false;
      ritualCandles.push(cGroup);
      ritualPyre.add(cGroup);
    }

    ritualPyreFlame = new THREE.Group();
    const pyreLogs = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.15, 0.32, 6),
      makeMat({ color: 0x3b2316, roughness: 0.9 })
    );
    pyreLogs.position.y = 0.16;
    const pyreBlaze = new THREE.Mesh(
      new THREE.ConeGeometry(0.8, 1.75, 6),
      makeMat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.9 })
    );
    pyreBlaze.position.y = 0.98;
    ritualPyreFlame.add(pyreLogs, pyreBlaze);
    ritualPyreFlame.visible = false;
    ritualPyre.add(ritualPyreFlame);
    group.add(ritualPyre);

    // Gothic North Summoning Portal Archway
    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 0, -22.2);
    const pColL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.4, 1.5), stoneMat);
    pColL.position.set(-2.6, 3.2, 0);
    const pColR = pColL.clone();
    pColR.position.x = 2.6;
    const pArch = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.4, 1.7), stoneMat);
    pArch.position.set(0, 6.6, 0);
    for (const sx of [-3.1, 0, 3.1]) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 4), ironMat);
      spire.position.set(sx, 7.9, 0);
      portalGroup.add(spire);
    }
    portalCore = new THREE.Mesh(
      new THREE.CircleGeometry(2.35, 12),
      new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    portalCore.position.set(0, 3.15, 0);
    portalGroup.add(pColL, pColR, pArch, portalCore);
    group.add(portalGroup);

    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(4.4, 12),
      new THREE.MeshBasicMaterial({ color: 0xcbe3ff, fog: false })
    );
    moon.position.set(-22, 34, -44);
    moon.lookAt(0, 0, 0);
    group.add(moon);
  } else if (mapId === 2) {
    // Map 2: Limbo — Stone Catacomb Labyrinth + Glowing Cyan Hell-Grate Hallways + Chains & Cages
    gateMeshes = {};
    const gateIronMat = makeMat({ color: 0x1e293b, roughness: 0.4, metalness: 0.78 });
    const runeMat = makeMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.4 });

    // Glowing cyan catacomb floor grates
    const grateCenter = createHellGrateStrip(2.8, 36, textures, ironMat, 0x38bdf8, 0x0284c7, dynamicFlames, false);
    const grateCross = createHellGrateStrip(2.2, 26, textures, ironMat, 0x38bdf8, 0x0284c7, dynamicFlames, false);
    grateCross.rotation.y = Math.PI / 2;
    group.add(grateCenter, grateCross);

    for (const w of LIMBO_WALLS) {
      const width = w.maxX - w.minX;
      const depth = w.maxZ - w.minZ;
      const height = w.height ?? 3.4;
      const cx = (w.minX + w.maxX) * 0.5;
      const cz = (w.minZ + w.maxZ) * 0.5;

      if (w.gateWave !== undefined) {
        const gGroup = new THREE.Group();
        gGroup.position.set(cx, 0, cz);
        const bars = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), gateIronMat);
        bars.position.y = height * 0.5;
        const rail = createSpikedRailing(Math.max(width, depth), ironMat);
        rail.position.y = height * 0.72;
        if (depth > width) rail.rotation.y = Math.PI / 2;
        const lock = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), runeMat);
        lock.position.set(0, height * 0.55, 0);
        gGroup.add(bars, rail, lock);
        gateMeshes[w.id] = gGroup;
        group.add(gGroup);
      } else {
        const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), stoneMat);
        wallMesh.position.set(cx, height * 0.5, cz);
        wallMesh.castShadow = !isSoftwareGl;
        wallMesh.receiveShadow = true;
        group.add(wallMesh);
        if (Math.max(width, depth) >= 4) {
          const spikeTop = createSpikedRailing(Math.max(width, depth) * 0.9, ironMat);
          spikeTop.position.set(cx, height - 0.1, cz);
          if (depth > width) spikeTop.rotation.y = Math.PI / 2;
          group.add(spikeTop);
        }
      }
    }

    // Swaying chains & gibbets overhead around outer corridors
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const ch = i % 2 === 0 ? createTortureCage(ironMat, boneMat) : createHangingChain(3.6, ironMat);
      ch.position.set(Math.sin(a) * 19.2, 6.2, Math.cos(a) * 19.2);
      group.add(ch);
      swayChains.push(ch);
    }

    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 0, -22.2);
    const pColL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7.0, 1.8), stoneMat);
    pColL.position.set(-3.0, 3.5, 0);
    const pColR = pColL.clone();
    pColR.position.x = 3.0;
    const pTop = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.4, 2.0), stoneMat);
    pTop.position.set(0, 7.1, 0);
    portalCore = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 6.2),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    portalCore.position.set(0, 3.2, 0);
    portalGroup.add(pColL, pColR, pTop, portalCore);
    group.add(portalGroup);
  } else if (mapId === 3) {
    // Map 3: Violence — Diablo Hell-Stone Bridge, Glowing Molten Iron Grates, Hanging Cages & Chains, Blood River
    const emberMat = makeMat({ color: 0xf97316, emissive: 0xdc2626, emissiveIntensity: 1.65 });

    // Glowing molten iron floor grates (Image 1 signature look!)
    const grateMain = createHellGrateStrip(3.2, 34, textures, ironMat, 0xffedd5, 0xea580c, dynamicFlames, true);
    grateMain.position.set(-6.4, 0, 0);
    const grateRight = createHellGrateStrip(2.8, 30, textures, ironMat, 0xffedd5, 0xea580c, dynamicFlames, true);
    grateRight.position.set(7.2, 0, 1.2);
    const grateCross = createHellGrateStrip(2.4, 34, textures, ironMat, 0xffedd5, 0xea580c, dynamicFlames, true);
    grateCross.rotation.y = Math.PI / 2;
    grateCross.position.set(0, 0.04, -7.2);
    group.add(grateMain, grateRight, grateCross);

    // Flowing Crimson Blood River
    const bloodRiver = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 43),
      new THREE.MeshBasicMaterial({ color: 0x7f1d1d, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
    );
    bloodRiver.rotation.x = -Math.PI / 2;
    bloodRiver.rotation.z = 0.28;
    bloodRiver.position.set(1.2, 0.025, 0);
    group.add(bloodRiver);

    // Wrought-iron spike railings & carved rune monoliths framing the hell bridge
    for (const [rx, rz, ry] of [
      [-12.5, -10, 0.5],
      [12.5, -10, -0.5],
      [-13.5, 9, -0.4],
      [13.5, 9, 0.4],
    ]) {
      const rail = createSpikedRailing(6.2, ironMat);
      rail.position.set(rx, 0, rz);
      rail.rotation.y = ry;
      group.add(rail);
    }

    for (const [mx, mz] of [
      [-10.8, -11.5],
      [10.8, -11.5],
      [-11.2, 11.2],
      [11.2, 11.2],
    ]) {
      const mono = createRuneMonolith(stoneMat, emberMat, ironMat);
      mono.position.set(mx, 0, mz);
      group.add(mono);
    }

    // Swaying heavy iron chains & suspended torture cages (Image 1!)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const obj = i % 2 === 0 ? createTortureCage(ironMat, boneMat) : createHangingChain(4.1, ironMat);
      obj.position.set(Math.sin(a) * 18.2, 6.8, Math.cos(a) * 18.2);
      group.add(obj);
      swayChains.push(obj);
    }

    // Detailed Blood Forge Anvil at center-south
    forgeAnvil = new THREE.Group();
    forgeAnvil.position.set(0, 0, 4.5);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.45, 8), stoneMat);
    plinth.position.y = 0.22;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.72, 0.7), ironMat);
    body.position.y = 0.78;
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 4), ironMat);
    horn.rotation.z = Math.PI / 2;
    horn.position.set(-0.82, 0.92, 0);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.38), emberMat);
    glow.position.y = 1.18;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.35, 1.65, 16),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    forgeAnvil.add(plinth, body, horn, glow, ring);
    group.add(forgeAnvil);

    // Gnarled dead blood-trees outside rim
    const trunkMat = makeMat({ color: 0x271312, roughness: 0.92 });
    const leafMat = makeMat({ color: 0x7f1d1d, roughness: 0.88 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      if (Math.abs(Math.sin(a)) < 0.28 && Math.cos(a) < -0.5) continue;
      const tGroup = new THREE.Group();
      tGroup.position.set(Math.sin(a) * 20.8, 0, Math.cos(a) * 20.8);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 2.5, 5), trunkMat);
      t.position.y = 1.25;
      const c = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.8, 5), leafMat);
      c.position.y = 3.1;
      tGroup.add(t, c);
      group.add(tGroup);
    }

    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 0, -22.2);
    const mL = new THREE.Mesh(new THREE.BoxGeometry(1.7, 7.0, 1.7), stoneMat);
    mL.position.set(-2.9, 3.5, 0);
    const mR = mL.clone();
    mR.position.x = 2.9;
    const mTop = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.3, 1.9), stoneMat);
    mTop.position.set(0, 7.1, 0);
    for (const sx of [-2.9, 2.9]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.7, 4), ironMat);
      horn.position.set(sx, 8.5, 0);
      horn.rotation.z = sx < 0 ? 0.35 : -0.35;
      portalGroup.add(horn);
    }
    portalCore = new THREE.Mesh(
      new THREE.CircleGeometry(2.5, 12),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.18, side: THREE.DoubleSide })
    );
    portalCore.position.set(0, 3.3, 0);
    portalGroup.add(mL, mR, mTop, portalCore);
    group.add(portalGroup);
  } else if (mapId === 4) {
    // Map 4: Treachery — Cracked Black-Ice Glacier + Frosted Dead Pine Rim with Glowing Eyes + Central Satan Ice Prison
    const blackIce = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 20.6, 32),
      new THREE.MeshStandardMaterial({
        color: 0x0b1628,
        emissive: 0x0369a1,
        emissiveIntensity: 0.22,
        roughness: 0.1,
        metalness: 0.6,
        transparent: true,
        opacity: 0.55,
        flatShading: true,
      })
    );
    blackIce.rotation.x = -Math.PI / 2;
    blackIce.position.y = 0.022;
    group.add(blackIce);

    // Outer frosted dark pines & glowing cyan eyes peering through winter dark (Image 3 vibe!)
    const frostTrunkMat = makeMat({ map: textures.barkColor, color: 0x94a3b8, roughness: 0.92 });
    const frostCanopyMat = makeMat({ color: 0x0c2438, roughness: 0.85 });
    const treeGeo = new THREE.ConeGeometry(2.1, 5.4, 6);
    treeGeo.translate(0, 4.4, 0);
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 2.6, 6);
    trunkGeo.translate(0, 1.3, 0);
    const frostTrees = new THREE.InstancedMesh(trunkGeo, frostTrunkMat, 44);
    const frostCaps = new THREE.InstancedMesh(treeGeo, frostCanopyMat, 44);
    for (let i = 0; i < 44; i++) {
      let a = (i / 44) * Math.PI * 2 + (i % 3) * 0.08;
      if (Math.abs(Math.sin(a)) < 0.28 && Math.cos(a) < -0.5) a += 0.45;
      const r = 24.4 + (i % 4) * 1.6;
      const s = 0.88 + (i % 5) * 0.07;
      dummy.position.set(Math.sin(a) * r, -0.4, Math.cos(a) * r);
      dummy.rotation.set(0, a * 1.4, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      frostTrees.setMatrixAt(i, dummy.matrix);
      frostCaps.setMatrixAt(i, dummy.matrix);
    }
    frostTrees.instanceMatrix.needsUpdate = true;
    frostCaps.instanceMatrix.needsUpdate = true;
    group.add(frostTrees, frostCaps);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.25;
      if (Math.abs(Math.sin(a)) < 0.28 && Math.cos(a) < -0.5) continue;
      const eyes = createGlowingEyePair(0x67e8f9);
      eyes.position.set(Math.sin(a) * 23.6, 1.5, Math.cos(a) * 23.6);
      eyes.lookAt(0, 1.2, 0);
      group.add(eyes);
      darkEyes.push(eyes.children[0] as THREE.Mesh, eyes.children[1] as THREE.Mesh);
    }

    // 4 Breakable Cover Ice Pillars
    icePillars = [];
    const iceMat = makeMat({ color: 0x67e8f9, emissive: 0x0891b2, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.3 });
    for (const p of TREACHERY_PILLAR_POSITIONS) {
      const pGroup = new THREE.Group();
      pGroup.position.set(p.x, 0, p.z);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.92, 3.3, 6), iceMat);
      col.position.y = 1.65;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.06, 4, 6), ironMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 2.4;
      pGroup.add(col, band);
      icePillars.push(pGroup);
      group.add(pGroup);
    }

    // 2 SaunFRDV Energy Conduits
    conduits = [];
    const conduitMat = makeMat({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 1.5, roughness: 0.2 });
    for (const c of TREACHERY_CONDUIT_POSITIONS) {
      const cGroup = new THREE.Group();
      cGroup.position.set(c.x, 0, c.z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 1.3, 6), stoneMat);
      base.position.y = 0.65;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), conduitMat);
      orb.position.y = 1.95;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.38, 14),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      cGroup.add(base, orb, ring);
      conduits.push(cGroup);
      group.add(cGroup);
    }

    // Central Cosmic Ice Monolith holding Satan (preserve child indices [glacier, silhouette, ring0..ring4]!)
    satanIcePrison = new THREE.Group();
    satanIcePrison.position.set(0, 0, 0);
    const glacier = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 2.2, 6.2, 6),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.62,
        roughness: 0.12,
        flatShading: true,
      })
    );
    glacier.position.y = 3.1;
    const silhouette = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 3.6, 0.9),
      makeMat({ color: 0x450a0a, emissive: 0x991b1b, emissiveIntensity: 0.65 })
    );
    silhouette.position.y = 2.4;
    satanIcePrison.add(glacier, silhouette);
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.08, 5, 14),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e })
      );
      ring.position.y = 1.1 + i * 0.95;
      ring.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.15 : -0.15);
      satanIcePrison.add(ring);
    }
    group.add(satanIcePrison);

    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 0, -22.2);
    const mL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 6.8, 1.6), stoneMat);
    mL.position.set(-2.9, 3.4, 0);
    const mR = mL.clone();
    mR.position.x = 2.9;
    const mTop = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.2, 1.8), stoneMat);
    mTop.position.set(0, 6.9, 0);
    portalCore = new THREE.Mesh(
      new THREE.CircleGeometry(2.5, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18, side: THREE.DoubleSide })
    );
    portalCore.position.set(0, 3.3, 0);
    portalGroup.add(mL, mR, mTop, portalCore);
    group.add(portalGroup);
  } else if (mapId === 5) {
    // Map 5: The Awakening — Tiered Obsidian Colosseum + Glowing Hell Grates + Chains & Cages + Skull Throne
    const tier1 = new THREE.Mesh(new THREE.RingGeometry(22.0, 23.8, 32), stoneMat);
    tier1.rotation.x = -Math.PI / 2;
    tier1.position.y = 0.35;
    const tier2 = new THREE.Mesh(new THREE.RingGeometry(23.6, 25.5, 32), stoneMat);
    tier2.rotation.x = -Math.PI / 2;
    tier2.position.y = 0.85;
    group.add(tier1, tier2);

    const grateA = createHellGrateStrip(2.8, 36, textures, ironMat, 0xfef08a, 0xe11d48, dynamicFlames, true);
    const grateB = createHellGrateStrip(2.8, 36, textures, ironMat, 0xfef08a, 0xe11d48, dynamicFlames, true);
    grateB.rotation.y = Math.PI / 2;
    grateB.position.y = 0.04;
    group.add(grateA, grateB);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe11d48,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pentRing = new THREE.Mesh(new THREE.RingGeometry(11.5, 12.2, 24), ringMat);
    pentRing.rotation.x = -Math.PI / 2;
    pentRing.position.y = 0.032;
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(5.5, 5.9, 5), ringMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.032;
    group.add(pentRing, innerRing);

    const throneMat = makeMat({ color: 0x18181b, roughness: 0.45, metalness: 0.68 });
    const emberMat = makeMat({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.7 });
    const throne = new THREE.Group();
    throne.position.set(0, 0, -20.5);
    const dais = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.2, 4.2), stoneMat);
    dais.position.y = 0.6;
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 7.2, 1.0), throneMat);
    back.position.set(0, 4.4, -1.0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 2.0), throneMat);
    seat.position.set(0, 1.6, 0);
    for (const sx of [-1.8, 1.8]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.2, 5), emberMat);
      horn.position.set(sx, 7.8, -0.9);
      horn.rotation.z = sx < 0 ? 0.35 : -0.35;
      throne.add(horn);
    }
    throne.add(dais, back, seat);
    group.add(throne);

    // Hanging gibbets & swaying iron chains flanking the colosseum
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5;
      const obj = i % 2 === 0 ? createTortureCage(ironMat, boneMat) : createHangingChain(4.0, ironMat);
      obj.position.set(Math.sin(a) * 18.8, 6.8, Math.cos(a) * 18.8);
      group.add(obj);
      swayChains.push(obj);
    }

    // 4 Cover Pillars (used during Part 2 bullet-hell)
    icePillars = [];
    for (const p of TREACHERY_PILLAR_POSITIONS) {
      const pGroup = new THREE.Group();
      pGroup.position.set(p.x, 0, p.z);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 3.6, 6), stoneMat);
      col.position.y = 1.8;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.06, 4, 6), ironMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 2.6;
      pGroup.add(col, band);
      icePillars.push(pGroup);
      group.add(pGroup);
    }

    // 4 Outer Ritual Seal Altars (Part 4 Architect of Sin)
    satanAltars = [];
    const altarGlowMat = makeMat({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 1.4 });
    for (const aPos of SATAN_ALTAR_POSITIONS) {
      const aGroup = new THREE.Group();
      aGroup.position.set(aPos.x, 0, aPos.z);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 1.1, 6), throneMat);
      plinth.position.y = 0.55;
      const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), altarGlowMat);
      seal.position.y = 1.65;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.4, 14),
        new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      aGroup.add(plinth, seal, ring);
      aGroup.visible = false;
      satanAltars.push(aGroup);
      group.add(aGroup);
    }

    // Part 5 Shrinking Fire Hazard Perimeter Ring
    abyssRing = new THREE.Mesh(
      new THREE.RingGeometry(14.0, 22.0, 32),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
    );
    abyssRing.rotation.x = -Math.PI / 2;
    abyssRing.position.y = 0.05;
    abyssRing.visible = false;
    group.add(abyssRing);
  }

  if (mapId <= 4) {
    const padColor = spec.accentHex;
    portalPad = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 16),
      new THREE.MeshBasicMaterial({ color: padColor, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
    );
    portalPad.rotation.x = -Math.PI / 2;
    portalPad.position.set(0, 0.04, -18.6);
    portalRing = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.5, 16),
      new THREE.MeshBasicMaterial({ color: padColor, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
    );
    portalRing.rotation.x = -Math.PI / 2;
    portalRing.position.set(0, 0.045, -18.6);
    group.add(portalPad, portalRing);
  }

  // Carved Rune Monoliths around perimeter
  const obeliskGlowMat = makeMat({
    color: spec.accentHex,
    emissive: spec.accentHex,
    emissiveIntensity: 1.35,
  });
  const obeliskAngles = [0.55, 1.9, 3.55, 5.0];
  for (const a of obeliskAngles) {
    const obGroup = createRuneMonolith(stoneMat, obeliskGlowMat, ironMat);
    obGroup.position.set(Math.sin(a) * 23.2, 0, Math.cos(a) * 23.2);
    obGroup.rotation.y = -a;
    group.add(obGroup);
  }

  // Chained Iron Braziers with map-themed fire color
  const flameColor = mapId === 4 ? 0x38bdf8 : mapId === 1 ? 0xffb74d : mapId === 5 ? 0xf43f5e : mapId === 3 ? 0xef4444 : 0x5eead4;
  const flameEmissive = mapId === 4 ? 0x0284c7 : mapId === 5 ? 0xe11d48 : mapId === 3 ? 0xdc2626 : mapId === 2 ? 0x14b8a6 : 0xff5500;
  const flameMat = makeMat({
    color: flameColor,
    emissive: flameEmissive,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });

  const brazierAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (let i = 0; i < brazierAngles.length; i++) {
    const a = brazierAngles[i];
    const bGroup = new THREE.Group();
    bGroup.position.set(Math.sin(a) * 16.8, 0, Math.cos(a) * 16.8);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.7, 0.56, 6), stoneMat);
    base.position.y = 0.28;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.55, 6), ironMat);
    post.position.y = 1.3;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.26, 0.4, 6), ironMat);
    bowl.position.y = 2.22;
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), flameMat);
    flame.position.y = 2.58;
    brazierFlames.push(flame);

    const light = new THREE.PointLight(flameEmissive, 5.8, 17, 1.55);
    light.position.set(0, 2.9, 0);
    bGroup.add(base, post, bowl, flame, light);
    brazierLights.push(light);
    group.add(bGroup);
  }

  return {
    group,
    bloodGrounds,
    brazierLights,
    brazierFlames,
    swayChains,
    swayPlants,
    darkEyes,
    dynamicFlames,
    portalCore,
    portalPad,
    portalRing,
    lavaPlane,
    gateMeshes,
    ritualPyre,
    ritualSaltArcs,
    ritualSaltLines,
    ritualCandles,
    ritualPyreFlame,
    forgeAnvil,
    icePillars,
    conduits,
    satanIcePrison,
    satanAltars,
    abyssRing,
  };
}
