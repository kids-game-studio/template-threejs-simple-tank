import test from 'node:test';
import assert from 'node:assert/strict';

import {
  collectRings,
  getMovementVector,
  shouldShowTouchControls,
  stepPlayer,
} from '../src/game-logic.mjs';

test('getMovementVector normalizes diagonal input', () => {
  const movement = getMovementVector({
    up: true,
    right: true,
  });

  assert.ok(Math.abs(movement.x - Math.SQRT1_2) < 1e-9);
  assert.ok(Math.abs(movement.z + Math.SQRT1_2) < 1e-9);
});

test('stepPlayer rotates in place when steering with tank controls', () => {
  const nextPlayer = stepPlayer(
    { x: 0, z: 0, rotationY: 0 },
    { right: true },
    1,
    { speed: 4, turnSpeed: Math.PI / 2, arenaHalfSize: 10 },
  );

  assert.equal(nextPlayer.x, 0);
  assert.equal(nextPlayer.z, 0);
  assert.ok(Math.abs(nextPlayer.rotationY + (Math.PI / 2)) < 1e-9);
});

test('stepPlayer moves forward along the current facing and clamps within arena bounds', () => {
  const nextPlayer = stepPlayer(
    { x: 9, z: 0, rotationY: -Math.PI / 2 },
    { up: true },
    1,
    { speed: 4, turnSpeed: Math.PI / 2, arenaHalfSize: 10 },
  );

  assert.equal(nextPlayer.x, 10);
  assert.ok(Math.abs(nextPlayer.z) < 1e-9);
  assert.ok(Math.abs(nextPlayer.rotationY + (Math.PI / 2)) < 1e-9);
});

test('stepPlayer moves backward relative to the current facing', () => {
  const nextPlayer = stepPlayer(
    { x: 0, z: 0, rotationY: 0 },
    { down: true },
    1,
    { speed: 4, turnSpeed: Math.PI / 2, arenaHalfSize: 10 },
  );

  assert.equal(nextPlayer.x, 0);
  assert.equal(nextPlayer.z, 4);
  assert.equal(nextPlayer.rotationY, 0);
});

test('collectRings marks nearby rings as collected and returns score delta', () => {
  const result = collectRings(
    { x: 0.5, z: 0 },
    [
      { id: 'near', position: { x: 0, z: 0 }, collected: false },
      { id: 'far', position: { x: 5, z: 0 }, collected: false },
    ],
    1.25,
  );

  assert.equal(result.scoreDelta, 1);
  assert.equal(result.rings.find((ring) => ring.id === 'near')?.collected, true);
  assert.equal(result.rings.find((ring) => ring.id === 'far')?.collected, false);
});

test('shouldShowTouchControls detects coarse pointers and touch devices', () => {
  assert.equal(
    shouldShowTouchControls({ coarsePointer: true, maxTouchPoints: 0 }),
    true,
  );
  assert.equal(
    shouldShowTouchControls({ coarsePointer: false, maxTouchPoints: 2 }),
    true,
  );
  assert.equal(
    shouldShowTouchControls({ coarsePointer: false, maxTouchPoints: 0 }),
    false,
  );
});
