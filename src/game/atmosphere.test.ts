import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Atmosphere, weatherForWave } from './atmosphere';

test('realm effects update without accumulating objects and release their resources', () => {
  const scene = new THREE.Scene();
  const atmosphere = new Atmosphere();
  scene.add(atmosphere.group);
  const particles = atmosphere.group.children.find((child) => child instanceof THREE.Points);
  const shafts = atmosphere.group.children.find((child) => child instanceof THREE.InstancedMesh);
  const mist = atmosphere.group.children.filter((child) => child instanceof THREE.Sprite);
  assert.ok(particles instanceof THREE.Points);
  assert.ok(shafts instanceof THREE.InstancedMesh);
  assert.ok(mist.length > 0);
  const color = particles.material.color.getHex();
  const before = mist[0].position.clone();
  atmosphere.setMap(4);
  atmosphere.update(10);
  assert.notEqual(particles.material.color.getHex(), color);
  assert.ok(!mist[0].position.equals(before));
  const positions = particles.geometry.getAttribute('position');
  const snowHeight = positions.getY(3);
  atmosphere.update(11);
  assert.ok(positions.getY(3) < snowHeight);
  assert.equal(atmosphere.group.children.length, mist.length + 3);
  assert.equal(shafts.material.depthWrite, false);
  assert.equal(mist[0].material.depthWrite, false);
  let geometryDisposed = false;
  let textureDisposed = false;
  particles.geometry.addEventListener('dispose', () => { geometryDisposed = true; });
  mist[0].material.map?.addEventListener('dispose', () => { textureDisposed = true; });
  atmosphere.dispose();
  assert.equal(atmosphere.group.parent, null);
  assert.ok(geometryDisposed);
  assert.ok(textureDisposed);
});

test('first realm weather escalates through fog, rain and blood rain and resets on map changes', () => {
  const stages = [1, 2, 3, 4, 5].map((wave) => weatherForWave(1, wave, 0.026));
  assert.ok(stages[0].fogDensity < 0.026);
  assert.ok(stages[1].fogDensity > stages[0].fogDensity);
  assert.deepEqual(stages.map((stage) => stage.rainCount), [0, 0, 550, 1800, 1800]);
  assert.notEqual(stages[4].rainColor, stages[3].rainColor);
  const atmosphere = new Atmosphere();
  const rain = atmosphere.group.children.find((child) => child instanceof THREE.LineSegments);
  assert.ok(rain instanceof THREE.LineSegments);
  atmosphere.setWave(5, 0.026);
  assert.equal(rain.geometry.drawRange.count, 3600);
  assert.equal(rain.material.color.getHex(), stages[4].rainColor);
  atmosphere.update(1);
  const previous = rain.geometry.getAttribute('position').getY(0);
  atmosphere.update(1.01);
  assert.ok(rain.geometry.getAttribute('position').getY(0) < previous);
  atmosphere.setMap(2);
  assert.equal(atmosphere.setWave(1, 0.029), 0.029);
  assert.equal(rain.geometry.drawRange.count, 0);
  atmosphere.setMap(1);
  atmosphere.setWave(1, 0.026);
  assert.equal(rain.geometry.drawRange.count, 0);
  atmosphere.dispose();
});

test('rain fills the camera area without a repeating grid and follows large camera moves', () => {
  const atmosphere = new Atmosphere();
  atmosphere.setWave(4, 0.026);
  const rain = atmosphere.group.children.find((child) => child instanceof THREE.LineSegments);
  assert.ok(rain instanceof THREE.LineSegments);
  atmosphere.update(20);
  const positions = rain.geometry.getAttribute('position');
  const firstHeights = Array.from({ length: 1800 }, (_, i) => positions.getY(i * 2));
  const columns = new Set<string>();
  const lengths = new Set<number>();
  for (let i = 0; i < 1800; i++) {
    columns.add(`${Math.floor((positions.getX(i * 2) + 32) / 8)},${Math.floor((positions.getZ(i * 2) + 32) / 8)}`);
    lengths.add(Math.round((positions.getY(i * 2 + 1) - positions.getY(i * 2)) * 100));
  }
  assert.equal(columns.size, 64);
  assert.ok(lengths.size > 20);
  atmosphere.update(20 + 12 / 22);
  let changed = 0;
  for (let i = 0; i < 1800; i++) {
    if (Math.abs(positions.getY(i * 2) - firstHeights[i]) > 0.01) changed++;
  }
  assert.ok(changed > 1700);
  atmosphere.update(21, 100, -90);
  const quadrants = new Set<string>();
  for (let i = 0; i < 1800; i++) {
    const x = positions.getX(i * 2) - 100;
    const z = positions.getZ(i * 2) + 90;
    assert.ok(x >= -32 && x <= 32 && z >= -32 && z <= 32);
    quadrants.add(`${x >= 0},${z >= 0}`);
  }
  assert.equal(quadrants.size, 4);
  atmosphere.dispose();
});

test('only blood rain reports occasional ground crossings without replaying skipped time', () => {
  const atmosphere = new Atmosphere();
  const impacts: [number, number][] = [];
  const onImpact = (x: number, z: number) => impacts.push([x, z]);
  atmosphere.setWave(4, 0.026);
  for (let frame = 0; frame < 60; frame++) atmosphere.update(frame / 60, 10, -5, onImpact);
  assert.equal(impacts.length, 0);
  atmosphere.setWave(5, 0.026);
  atmosphere.update(1, 10, -5, onImpact);
  assert.equal(impacts.length, 0);
  for (let frame = 1; frame <= 180; frame++) atmosphere.update(1 + frame / 60, 10, -5, onImpact);
  assert.ok(impacts.length > 10 && impacts.length < 200);
  assert.ok(impacts.every(([x, z]) => Math.abs(x - 10) <= 32 && Math.abs(z + 5) <= 32));
  const count = impacts.length;
  atmosphere.update(100, 10, -5, onImpact);
  assert.equal(impacts.length, count);
  atmosphere.setMap(2);
  atmosphere.setWave(1, 0.029);
  atmosphere.update(100.01, 10, -5, onImpact);
  assert.equal(impacts.length, count);
  atmosphere.dispose();
});
