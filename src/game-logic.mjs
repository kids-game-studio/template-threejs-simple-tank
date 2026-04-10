function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function getMovementVector(input = {}) {
  let x = 0;
  let z = 0;

  if (input.left) {
    x -= 1;
  }

  if (input.right) {
    x += 1;
  }

  if (input.up) {
    z -= 1;
  }

  if (input.down) {
    z += 1;
  }

  const length = Math.hypot(x, z);

  if (length === 0) {
    return { x: 0, z: 0 };
  }

  return {
    x: x / length,
    z: z / length,
  };
}

export function stepPlayer(player, input, deltaSeconds, config) {
  const throttle = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  const steering = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const distance = (config.speed ?? 0) * throttle * deltaSeconds;
  const arenaHalfSize = config.arenaHalfSize ?? Infinity;
  const rotationY = player.rotationY + ((config.turnSpeed ?? 0) * steering * deltaSeconds);
  const forwardX = -Math.sin(rotationY);
  const forwardZ = -Math.cos(rotationY);

  const nextPlayer = {
    x: clamp(player.x + forwardX * distance, -arenaHalfSize, arenaHalfSize),
    z: clamp(player.z + forwardZ * distance, -arenaHalfSize, arenaHalfSize),
    rotationY,
  };

  return nextPlayer;
}

export function collectRings(playerPosition, rings, pickupRadius) {
  const pickupRadiusSquared = pickupRadius * pickupRadius;
  let scoreDelta = 0;

  const nextRings = rings.map((ring) => {
    if (ring.collected) {
      return ring;
    }

    const dx = ring.position.x - playerPosition.x;
    const dz = ring.position.z - playerPosition.z;
    const withinRange = (dx * dx) + (dz * dz) <= pickupRadiusSquared;

    if (!withinRange) {
      return ring;
    }

    scoreDelta += 1;

    return {
      ...ring,
      collected: true,
    };
  });

  return {
    rings: nextRings,
    scoreDelta,
  };
}

export function shouldShowTouchControls(environment) {
  return Boolean(environment.coarsePointer || environment.maxTouchPoints > 0);
}
