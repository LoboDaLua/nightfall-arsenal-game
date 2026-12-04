import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createChestMesh, createCorpsePropMesh, createEnemyRig, createGuardianLanternMesh, createMapArena, createNextWaveRuneMesh, createPedestalMesh, createPlayerRig, createRitualNodeMesh, createSealPylonMesh, createShrineMesh, createWeaponMesh } from './models';
import { ENEMY_ARCHETYPES, WEAPONS } from './rules';
import type { EnemyKind, WeaponId } from './types';
import type { ProceduralTextures } from './textures';

function testTextures(): ProceduralTextures {
  const texture = new THREE.CanvasTexture();
  return {
    groundColor: texture, groundBump: texture, stoneColor: texture, stoneTileFloor: texture,
    hellGrate: texture, hellGrateEmissive: texture, bloodSplatter: texture, iceFloor: texture,
    barkColor: texture, metalHazard: texture, contactShadow: texture, dispose: () => texture.dispose(),
  };
}

test('terrain triangles beneath the playable arena stay flat', () => {
  for (const mapId of [1, 2] as const) {
    const arena = createMapArena(mapId, testTextures(), true);
    const ground = arena.group.children.find(
      (object) => object instanceof THREE.Mesh && object.geometry instanceof THREE.PlaneGeometry &&
        object.geometry.parameters.width === 130
    );
    assert.ok(ground instanceof THREE.Mesh);
    const geometry = ground.geometry;
    const positions = geometry.getAttribute('position');
    const indices = geometry.getIndex();
    assert.ok(indices);
    for (let i = 0; i < indices.count; i += 3) {
      const vertices = [indices.getX(i), indices.getX(i + 1), indices.getX(i + 2)];
      const xs = vertices.map((index) => positions.getX(index));
      const zs = vertices.map((index) => positions.getZ(index));
      const nearestX = Math.max(Math.min(...xs), Math.min(0, Math.max(...xs)));
      const nearestZ = Math.max(Math.min(...zs), Math.min(0, Math.max(...zs)));
      if (Math.hypot(nearestX, nearestZ) <= 23.5) {
        for (const index of vertices) assert.ok(Math.abs(positions.getY(index)) < 1e-6);
      }
    }
  }
});

test('crossing hell grates have separate depths', () => {
  const arena = createMapArena(5, testTextures(), true);
  const grates = arena.group.children.filter((object) =>
    object instanceof THREE.Group && object.children.some((child) =>
      child instanceof THREE.Mesh && child.geometry instanceof THREE.PlaneGeometry &&
      child.geometry.parameters.width === 2.8 && child.geometry.parameters.height === 36
    )
  );
  assert.equal(grates.length, 2);
  assert.ok(Math.abs(grates[0].position.y - grates[1].position.y) >= 0.04);
});

test('all enemies and weapons construct visible procedural geometry without imported rigs', () => {
  for (const kind of Object.keys(ENEMY_ARCHETYPES) as EnemyKind[]) {
    const rig = createEnemyRig(kind, testTextures());
    let meshes = 0;
    rig.bodyGroup.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        assert.equal(object instanceof THREE.SkinnedMesh, false, kind);
        assert.ok(object.geometry.getAttribute('position').count > 0, kind);
        meshes++;
      }
    });
    assert.ok(meshes > 0, kind);
  }
  for (const id of Object.keys(WEAPONS) as WeaponId[]) {
    const weapon = createWeaponMesh(id);
    assert.ok(weapon.children.length > 0, id);
    assert.ok(weapon.children.every((child) => child.visible), id);
  }
});

test('procedural player customization and enemy gaits remain functional', () => {
  const player = createPlayerRig(testTextures());
  player.applyCustomization({ skinColor: '#a66b55', gender: 'female', clothing: 'hunter_coat' });
  assert.equal(player.leftLeg.position.y, 0.6);
  assert.ok(player.cloakTail.geometry instanceof THREE.ExtrudeGeometry);

  for (const kind of [
    'zombie_sword', 'skeleton', 'skeleton_archer', 'boss_skeleton3', 'stone_construct', 'bone_construct', 'scolopendra',
    'spider', 'wolf', 'cinder_hound', 'hell_knight', 'obsidian_sentinel',
    'demon_tyrant', 'demon_suicider', 'boss_golem', 'boss_guardian', 'boss_cain',
    'boss_hellhound', 'boss_dragon', 'boss_satan',
  ] as const) {
    const rig = createEnemyRig(kind, testTextures());
    assert.ok(rig.updateAnimation);
    const before: number[] = [];
    rig.bodyGroup.traverse((object) => before.push(object.rotation.x));
    rig.updateAnimation(0.1, true);
    const after: number[] = [];
    rig.bodyGroup.traverse((object) => after.push(object.rotation.x));
    assert.ok(after.some((angle, index) => angle !== before[index]), kind);
  }
});

test('winged enemies keep their animated wings and boss weak point', () => {
  for (const kind of ['imp', 'tempter', 'high_demon', 'boss_dragon', 'boss_satan'] as const) {
    const rig = createEnemyRig(kind, testTextures());
    assert.ok(rig.wingGroup, kind);
    let membranes = 0;
    rig.wingGroup.traverse((object) => {
      if (object instanceof THREE.Mesh && object.geometry instanceof THREE.ExtrudeGeometry) membranes++;
    });
    assert.equal(membranes, 2, kind);
    if (kind === 'boss_dragon') assert.ok(rig.coreWeakPoint);
  }
});

test('procedural chest lid pivots independently and pedestal books remain visible', () => {
  const chest = createChestMesh();
  const lid = chest.lidGroup.children[0];
  chest.root.updateMatrixWorld(true);
  const before = lid.getWorldPosition(new THREE.Vector3());
  chest.lidGroup.rotation.x = -1.25;
  chest.root.updateMatrixWorld(true);
  const after = lid.getWorldPosition(new THREE.Vector3());
  assert.ok(after.distanceTo(before) > 0.1);
  assert.ok(after.y > before.y);
  assert.equal(chest.lidGroup.parent, chest.root);
  const undersideOrigin = chest.lidGroup.localToWorld(new THREE.Vector3(0, -1, 0.38));
  const undersideDirection = new THREE.Vector3(0, 1, 0).transformDirection(chest.lidGroup.matrixWorld);
  const undersideRay = new THREE.Raycaster(undersideOrigin, undersideDirection);
  assert.ok(undersideRay.intersectObjects(chest.lidGroup.children).length > 0);

  const pedestal = createPedestalMesh({ kind: 'upgrade', upgradeId: 'w_twin_arc' });
  let visibleMeshes = 0;
  pedestal.displayGroup.traverse((object) => {
    if (object instanceof THREE.Mesh && object.visible) visibleMeshes++;
  });
  assert.ok(visibleMeshes >= 4);
});

test('Scolopendra has a segmented body, articulated legs, moving antennae and animated gait', () => {
  const rig = createEnemyRig('scolopendra', testTextures());
  assert.ok(rig.updateAnimation);

  const segments: THREE.Object3D[] = [];
  const legs: THREE.Object3D[] = [];
  const antennae: THREE.Object3D[] = [];
  rig.bodyGroup.traverse((object) => {
    if (object.name.startsWith('scolopendra-segment-')) segments.push(object);
    if (/^scolopendra-leg-(left|right)-/.test(object.name)) legs.push(object);
    if (object.name.startsWith('scolopendra-antenna-')) antennae.push(object);
  });
  assert.equal(segments.length, 13);
  assert.equal(legs.length, 26);
  assert.equal(antennae.length, 2);

  const before = [...segments, ...legs, ...antennae].map((object) => object.rotation.y);
  rig.updateAnimation(0.12, true);
  const after = [...segments, ...legs, ...antennae].map((object) => object.rotation.y);
  assert.ok(after.some((angle, index) => angle !== before[index]));
});

test('boss and construct weak points remain attached to their body rigs', () => {
  for (const kind of ['boss_golem', 'boss_dragon', 'stone_construct', 'robot_sniper'] as const) {
    const rig = createEnemyRig(kind, testTextures());
    assert.ok(rig.coreWeakPoint, kind);
    assert.equal(rig.coreWeakPoint.parent, rig.bodyGroup, kind);
  }
});

test('lantern flames are visible through the cage bars', () => {
  const lanterns = [
    { root: createGuardianLanternMesh(), height: 0.75 },
    { root: createEnemyRig('wisp_lantern', testTextures()).bodyGroup, height: 1.25 },
  ];
  for (const { root, height } of lanterns) {
    root.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0.1, height, 2), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObjects(root.children, true)[0]?.object;
    assert.ok(hit instanceof THREE.Mesh);
    assert.ok(hit.geometry instanceof THREE.OctahedronGeometry);
  }
});

test('interest rings render over depth occluders from either side of the player', () => {
  const roots = [
    createChestMesh().root, createCorpsePropMesh(), createGuardianLanternMesh(),
    createNextWaveRuneMesh(), createPedestalMesh({ kind: 'upgrade', upgradeId: 'w_twin_arc' }).root,
    createRitualNodeMesh(0xffffff), createSealPylonMesh().root, createShrineMesh('w_twin_arc').root,
  ];
  for (const root of roots) {
    const ring = root.children.find((object) => object instanceof THREE.Mesh && object.geometry instanceof THREE.RingGeometry);
    assert.ok(ring instanceof THREE.Mesh);
    assert.ok(ring.material instanceof THREE.MeshBasicMaterial);
    assert.equal(ring.material.depthTest, false);
    assert.ok(ring.renderOrder > 0);
  }
});
