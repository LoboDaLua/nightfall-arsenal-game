import test from 'node:test';
import assert from 'node:assert/strict';
import { SoundEngine } from './audio';

class MockParam {
  value = 0;
  target = 0;
  cancelScheduledValues(): void {}
  setTargetAtTime(value: number): void { this.target = value; }
}

class MockNode {
  connect(): void {}
  disconnect(): void {}
}

class MockSource extends MockNode {
  buffer: unknown;
  loop = false;
  started = false;
  stopped = false;
  onended: (() => void) | null = null;
  start(): void { this.started = true; }
  stop(): void { this.stopped = true; }
}

class MockAudioContext {
  static instances: MockAudioContext[] = [];
  readonly sampleRate = 8000;
  readonly currentTime = 0;
  readonly state = 'running';
  readonly destination = new MockNode();
  readonly sources: MockSource[] = [];
  readonly gains: { gain: MockParam }[] = [];
  constructor() { MockAudioContext.instances.push(this); }
  createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array } {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  createBufferSource(): MockSource {
    const source = new MockSource();
    this.sources.push(source);
    return source;
  }
  createBiquadFilter(): MockNode & { type: string; frequency: MockParam } {
    return Object.assign(new MockNode(), { type: '', frequency: new MockParam() });
  }
  createGain(): MockNode & { gain: MockParam } {
    const gain = Object.assign(new MockNode(), { gain: new MockParam() });
    this.gains.push(gain);
    return gain;
  }
}

test('rain sound loops, changes intensity, mutes and stops without accumulating sources', () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { AudioContext: MockAudioContext } });
  try {
    const sound = new SoundEngine();
    sound.setRain(0);
    assert.equal(MockAudioContext.instances.length, 0);
    sound.setRain(0.5);
    const ctx = MockAudioContext.instances[0];
    assert.equal(ctx.sources.length, 1);
    assert.ok(ctx.sources[0].started && ctx.sources[0].loop);
    assert.equal(ctx.gains[0].gain.target, 0.06);
    sound.setRain(1);
    sound.setRain(1);
    assert.equal(ctx.sources.length, 1);
    assert.equal(ctx.gains[0].gain.target, 0.12);
    sound.toggleMute();
    assert.ok(ctx.sources[0].stopped);
    sound.setRain(0.5);
    assert.equal(ctx.sources.length, 1);
    sound.toggleMute();
    assert.equal(ctx.sources.length, 2);
    assert.equal(ctx.gains[1].gain.target, 0.06);
    sound.setRain(0);
    assert.ok(ctx.sources[1].stopped);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
