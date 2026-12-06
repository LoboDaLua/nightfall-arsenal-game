import * as THREE from 'three';
import { applyPS1VertexSnap } from './ps1Shaders';
import type { MapId } from './types';

const COLORS: Record<MapId, { mist: number; particles: number; shaft: number }> = {
  // Ritual Grounds: restrained sickly green around the corrupted growth.
  1: { mist: 0x64765a, particles: 0xa3b879, shaft: 0xb2c47a },
  // Limbo: violet-black supernatural haze with pale spectral highlights.
  2: { mist: 0x625b86, particles: 0xb8a8df, shaft: 0x8b7bd1 },
  // Violence: blood-red ambient influence and ember accents.
  3: { mist: 0x743b42, particles: 0xe16a57, shaft: 0xff6548 },
  // Treachery: cold blue ambient light and icy cyan reflections.
  4: { mist: 0x557b98, particles: 0xb8dced, shaft: 0x80ceff },
  // The Awakening: deep purple shadows, edged with restrained infernal rose.
  5: { mist: 0x483a69, particles: 0xa78bca, shaft: 0xe87991 },
};

const MAX_RAIN_DROPS = 1800;
const RAIN_WIDTH = 64;
const RAIN_HEIGHT = 24;

function rainRandom(index: number, cycle: number, salt: number): number {
  let value = (Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(cycle, 0x85ebca6b) ^ salt) | 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return ((value ^ (value >>> 16)) >>> 0) / 0x100000000;
}

function wrapAround(value: number, center: number, width: number): number {
  return center + ((((value - center + width / 2) % width) + width) % width) - width / 2;
}

export function weatherForWave(mapId: MapId, wave: number, baseFogDensity: number): {
  fogDensity: number; rainCount: number; rainColor: number; rainSpeed: number;
} {
  if (mapId !== 1) return { fogDensity: baseFogDensity, rainCount: 0, rainColor: 0xb9d7e8, rainSpeed: 0 };
  const stage = Math.max(1, Math.min(5, Math.floor(wave)));
  return {
    fogDensity: baseFogDensity * [0.45, 1.15, 1.3, 1.45, 1.55][stage - 1],
    rainCount: [0, 0, 550, MAX_RAIN_DROPS, MAX_RAIN_DROPS][stage - 1],
    rainColor: stage === 5 ? 0xb41428 : 0xb9d7e8,
    rainSpeed: stage === 3 ? 14 : 22,
  };
}

export class Atmosphere {
  readonly group = new THREE.Group();
  private readonly shaftGeometry = new THREE.CylinderGeometry(1.3, 0.12, 4.8, 6, 1, true);
  private readonly shaftMaterial = applyPS1VertexSnap(new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, fog: true,
  }));
  private readonly shafts = new THREE.InstancedMesh(this.shaftGeometry, this.shaftMaterial, 4);
  private readonly mistTexture: THREE.DataTexture;
  private readonly mistMaterial: THREE.SpriteMaterial;
  private readonly mist: THREE.Sprite[] = [];
  private readonly particleGeometry = new THREE.BufferGeometry();
  private readonly particleMaterial = new THREE.PointsMaterial({
    size: 0.15, transparent: true, opacity: 0.5, depthWrite: false, sizeAttenuation: true, fog: true,
  });
  private readonly particles: THREE.Points;
  private readonly rainGeometry = new THREE.BufferGeometry();
  private readonly rainMaterial = new THREE.LineBasicMaterial({
    color: 0xb9d7e8, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, fog: true,
  });
  private readonly rain: THREE.LineSegments;
  private readonly rainPhases = new Float32Array(MAX_RAIN_DROPS);
  private readonly rainSpeeds = new Float32Array(MAX_RAIN_DROPS);
  private readonly rainLengths = new Float32Array(MAX_RAIN_DROPS);
  private readonly rainCycles = new Int32Array(MAX_RAIN_DROPS);
  private readonly rainX = new Float32Array(MAX_RAIN_DROPS);
  private readonly rainZ = new Float32Array(MAX_RAIN_DROPS);
  private rainSpeed = 0;
  private weatherWave = 0;
  private lastRainTime: number | null = null;
  private mapId: MapId = 1;

  constructor() {
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 4; i++) {
      const angle = Math.PI * (0.25 + i * 0.5);
      dummy.position.set(Math.sin(angle) * 16.8, 5, Math.cos(angle) * 16.8);
      dummy.updateMatrix();
      this.shafts.setMatrixAt(i, dummy.matrix);
    }
    this.shafts.instanceMatrix.needsUpdate = true;
    this.group.add(this.shafts);

    const size = 32;
    const pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot((x + 0.5 - size / 2) / (size / 2), (y + 0.5 - size / 2) / (size / 2));
        const i = (y * size + x) * 4;
        pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
        pixels[i + 3] = Math.round(Math.max(0, 1 - d) ** 2 * 255);
      }
    }
    this.mistTexture = new THREE.DataTexture(pixels, size, size);
    this.mistTexture.magFilter = THREE.NearestFilter;
    this.mistTexture.minFilter = THREE.NearestFilter;
    this.mistTexture.needsUpdate = true;
    this.mistMaterial = new THREE.SpriteMaterial({
      map: this.mistTexture, transparent: true, opacity: 0.18, depthWrite: false, fog: true,
    });
    for (let i = 0; i < 6; i++) {
      const sprite = new THREE.Sprite(this.mistMaterial);
      sprite.scale.set(8, 2.4, 1);
      this.mist.push(sprite);
      this.group.add(sprite);
    }

    const positions = new Float32Array(72 * 3);
    for (let i = 0; i < 72; i++) {
      const angle = i * 2.399963;
      const radius = 4 + (i * 13 % 180) / 10;
      positions[i * 3] = Math.sin(angle) * radius;
      positions[i * 3 + 1] = 0.5 + (i * 17 % 70) / 10;
      positions[i * 3 + 2] = Math.cos(angle) * radius;
    }
    this.particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particles = new THREE.Points(this.particleGeometry, this.particleMaterial);
    this.group.add(this.particles);
    const rainPositions = new Float32Array(MAX_RAIN_DROPS * 6);
    const rainColors = new Float32Array(MAX_RAIN_DROPS * 6);
    for (let i = 0; i < MAX_RAIN_DROPS; i++) {
      this.rainPhases[i] = rainRandom(i, 0, 13) * RAIN_HEIGHT;
      this.rainSpeeds[i] = 0.72 + rainRandom(i, 0, 37) * 0.56;
      this.rainLengths[i] = 0.4 + rainRandom(i, 0, 53) * 0.75;
      this.rainCycles[i] = 0x7fffffff;
      const brightness = 0.55 + rainRandom(i, 0, 73) * 0.45;
      for (let channel = 0; channel < 3; channel++) {
        rainColors[i * 6 + channel] = brightness;
        rainColors[i * 6 + 3 + channel] = brightness * 0.4;
      }
    }
    this.rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    this.rainGeometry.setAttribute('color', new THREE.BufferAttribute(rainColors, 3));
    this.rainGeometry.setDrawRange(0, 0);
    this.rain = new THREE.LineSegments(this.rainGeometry, this.rainMaterial);
    this.rain.frustumCulled = false;
    this.group.add(this.rain);
    this.setMap(1);
  }

  setMap(mapId: MapId): void {
    this.mapId = mapId;
    this.weatherWave = 0;
    const colors = COLORS[mapId];
    this.mistMaterial.color.setHex(colors.mist);
    this.particleMaterial.color.setHex(colors.particles);
    this.shaftMaterial.color.setHex(colors.shaft);
    this.particleMaterial.size = mapId === 4 ? 0.21 : 0.15;
  }

  setWave(wave: number, baseFogDensity: number): number {
    const weather = weatherForWave(this.mapId, wave, baseFogDensity);
    if (wave !== this.weatherWave) {
      this.weatherWave = wave;
      this.lastRainTime = null;
      this.rainCycles.fill(0x7fffffff);
      this.rainGeometry.setDrawRange(0, weather.rainCount * 2);
      this.rainMaterial.color.setHex(weather.rainColor);
      this.rainSpeed = weather.rainSpeed;
      this.mistMaterial.opacity = this.mapId === 1 ? 0.10 + Math.min(5, wave) * 0.035 : 0.18;
    }
    return weather.fogDensity;
  }

  update(time: number, rainCenterX = 0, rainCenterZ = 0, onBloodDrop?: (x: number, z: number) => void): void {
    for (let i = 0; i < this.mist.length; i++) {
      const angle = i * Math.PI / 3 + time * 0.015;
      this.mist[i].position.set(Math.sin(angle) * 20, 1.1 + Math.sin(time * 0.3 + i) * 0.25, Math.cos(angle) * 20);
    }
    this.particles.rotation.y = time * 0.012;
    const positions = this.particleGeometry.getAttribute('position');
    const speed = this.mapId === 4 ? -0.32 : 0.23;
    for (let i = 0; i < positions.count; i++) {
      const height = (i * 17 % 70) / 10 + time * speed;
      positions.setY(i, 0.5 + ((height % 7) + 7) % 7);
    }
    positions.needsUpdate = true;
    const rainPositions = this.rainGeometry.getAttribute('position');
    const count = this.rainGeometry.drawRange.count / 2;
    const previousTime = this.lastRainTime;
    let impacts = 0;
    for (let i = 0; i < count; i++) {
      const fall = this.rainPhases[i] - time * this.rainSpeed * this.rainSpeeds[i];
      const cycle = Math.floor(fall / RAIN_HEIGHT);
      if (cycle !== this.rainCycles[i]) {
        const previousCycle = this.rainCycles[i];
        if (onBloodDrop && this.mapId === 1 && this.weatherWave >= 5 &&
            previousTime !== null && time > previousTime && time - previousTime <= 0.25 &&
            cycle === previousCycle - 1 && impacts < 4 && rainRandom(i, previousCycle, 331) < 0.02) {
          const impactTime = (this.rainPhases[i] - previousCycle * RAIN_HEIGHT) /
            (this.rainSpeed * this.rainSpeeds[i]);
          onBloodDrop(
            wrapAround(this.rainX[i] + impactTime * 0.8, rainCenterX, RAIN_WIDTH),
            wrapAround(this.rainZ[i] + impactTime * 0.25, rainCenterZ, RAIN_WIDTH),
          );
          impacts++;
        }
        this.rainCycles[i] = cycle;
        this.rainX[i] = (rainRandom(i, cycle, 101) - 0.5) * RAIN_WIDTH;
        this.rainZ[i] = (rainRandom(i, cycle, 197) - 0.5) * RAIN_WIDTH;
      }
      const x = wrapAround(this.rainX[i] + time * 0.8, rainCenterX, RAIN_WIDTH);
      const z = wrapAround(this.rainZ[i] + time * 0.25, rainCenterZ, RAIN_WIDTH);
      const height = fall - cycle * RAIN_HEIGHT;
      const length = this.rainLengths[i];
      rainPositions.setXYZ(i * 2, x, height, z);
      rainPositions.setXYZ(i * 2 + 1, x - length * 0.12, height + length, z - length * 0.04);
    }
    rainPositions.needsUpdate = true;
    this.lastRainTime = time;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.shaftGeometry.dispose();
    this.shaftMaterial.dispose();
    this.mistMaterial.dispose();
    this.mistTexture.dispose();
    this.particleGeometry.dispose();
    this.particleMaterial.dispose();
    this.rainGeometry.dispose();
    this.rainMaterial.dispose();
    this.shafts.dispose();
  }
}
