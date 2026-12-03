import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GameEngine } from './GameEngine';

function makeEngine(): object {
  const engine: object = Object.create(GameEngine.prototype);
  const scene = new THREE.Scene();
  const arena = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial());
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.015;
  arena.add(floor);
  scene.add(arena);
  scene.updateMatrixWorld(true);
  const particles = Array.from({ length: 320 }, () => ({
    active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    life: 0, maxLife: 1, size: 1, color: new THREE.Color(), decalColor: null,
  }));
  const geometry = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  const material = new THREE.MeshBasicMaterial();
  const fields = {
    scene, arena: { group: arena, bloodGrounds: [floor] }, particles, particleCursor: 0,
    particleInstanced: new THREE.InstancedMesh(geometry, material, 320),
    particleTrails: new THREE.InstancedMesh(geometry, material, 320),
    bloodRaycaster: new THREE.Raycaster(), bloodDecals: [], bloodDecalSerial: 0,
    rainBloodDecals: [], rainBloodSerial: 0, playerX: 0, playerZ: 0,
    textures: { bloodSplatter: new THREE.CanvasTexture() },
    impactLights: [{ light: new THREE.PointLight(), life: 0 }], impactLightCursor: 0,
  };
  for (const [key, value] of Object.entries(fields)) Reflect.set(engine, key, value);
  return engine;
}

function invoke(engine: object, method: string, ...args: unknown[]): void {
  Reflect.apply(Reflect.get(engine, method), engine, args);
}

test('blood droplets leave stains only where they land, tinted while retaining the floor texture', () => {
  const engine = makeEngine();
  invoke(engine, 'spawnBloodSplash', 0, 0, -1, 0, 1, 0x65a30d, 0x4d7c0f);
  const particles = Reflect.get(engine, 'particles');
  const decals: THREE.Mesh[] = Reflect.get(engine, 'bloodDecals');
  assert.equal(decals.length, 0);
  const droplet = particles[0];
  droplet.x = 0;
  droplet.y = 1;
  droplet.z = 0;
  droplet.vx = 1;
  droplet.vy = -2;
  droplet.vz = 0;
  particles[1].active = false;
  invoke(engine, 'updateParticles', 0.1);
  invoke(engine, 'updateParticles', 0.1);
  assert.equal(decals.length, 0);
  invoke(engine, 'updateParticles', 0.1);
  assert.equal(decals.length, 1);
  assert.ok(decals[0].position.x > 0.2 && decals[0].position.x < 0.3);
  assert.ok(decals[0].position.y > 0.015 && decals[0].position.y < 0.05);
  assert.equal(droplet.active, false);
  assert.ok(decals[0].material instanceof THREE.MeshBasicMaterial);
  assert.equal(decals[0].material.color.getHex(), 0x4d7c0f);
  assert.ok(decals[0].material.opacity < 1);
  invoke(engine, 'updateParticles', 0.1);
  assert.equal(decals.length, 1);
});

test('reused non-blood particles do not leave blood stains', () => {
  const engine = makeEngine();
  const particles = Reflect.get(engine, 'particles');
  particles[0].decalColor = 0x991b1b;
  invoke(engine, 'spawnParticles', 0, 0.2, 0, 1, 0xffffff, 1);
  assert.equal(particles[0].decalColor, null);
  particles[0].vy = -4;
  particles[1].active = false;
  invoke(engine, 'updateParticles', 0.1);
  assert.equal(Reflect.get(engine, 'bloodDecals').length, 0);
});

test('blood rain stains the floor near the player and has its own bounded pool', () => {
  const engine = makeEngine();
  const decals: THREE.Mesh[] = Reflect.get(engine, 'rainBloodDecals');
  invoke(engine, 'spawnBloodRainSplat', 25, 0);
  assert.equal(decals.length, 0);
  invoke(engine, 'spawnBloodRainSplat', 1, 2);
  assert.equal(decals.length, 1);
  assert.equal(decals[0].position.x, 1);
  assert.equal(decals[0].position.z, 2);
  assert.ok(decals[0].position.y > 0.015);
  const first = decals[0];
  for (let i = 0; i < 64; i++) invoke(engine, 'spawnBloodRainSplat', 1, 2);
  assert.equal(decals.length, 64);
  assert.equal(first.parent, null);
  assert.equal(Reflect.get(engine, 'bloodDecals').length, 0);
});
