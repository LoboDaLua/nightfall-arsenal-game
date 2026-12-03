import test from 'node:test';
import assert from 'node:assert/strict';
import { gamepadStick } from './gamepad';

test('gamepad sticks ignore drift and clamp diagonal input', () => {
  assert.deepEqual(gamepadStick(0.1, -0.1), { x: 0, y: 0 });
  const diagonal = gamepadStick(1, 1);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.y) - 1) < 1e-10);
  assert.ok(diagonal.x > 0 && diagonal.y > 0);
  const half = gamepadStick(0.61, 0);
  assert.ok(Math.abs(half.x - 0.5) < 1e-10);
});
