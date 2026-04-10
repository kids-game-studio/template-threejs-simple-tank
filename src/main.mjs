import * as THREE from 'three';

import { collectRings, shouldShowTouchControls, stepPlayer } from './game-logic.mjs';

const GAME_CONFIG = {
  arenaHalfSize: 18,
  pickupRadius: 1.2,
  playerSpeed: 7.5,
  playerTurnSpeed: 2.6,
  ringHeight: 1.35,
};

const RING_LAYOUT = [
  { x: -12, z: -8 },
  { x: -5, z: -11 },
  { x: 3, z: -9 },
  { x: 11, z: -10 },
  { x: 13, z: -1 },
  { x: 9, z: 8 },
  { x: 1, z: 12 },
  { x: -7, z: 10 },
  { x: -12, z: 3 },
  { x: -1, z: 2 },
];

const CAMERA_OFFSET = new THREE.Vector3(0, 5.6, 8.4);
const CAMERA_LOOK_OFFSET = new THREE.Vector3(0, 1.6, 0);
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const WORKING_CAMERA_POSITION = new THREE.Vector3();
const WORKING_LOOK_TARGET = new THREE.Vector3();
const CURRENT_LOOK_TARGET = new THREE.Vector3(0, 1.6, 0);
const PLAYER_WORLD_POSITION = new THREE.Vector3();

const inputState = {
  up: false,
  down: false,
  left: false,
  right: false,
};

const keyMap = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

const root = document.querySelector('#game-root');
const scoreElement = document.querySelector('#score');
const hintElement = document.querySelector('#hint');
const touchControls = document.querySelector('#touch-controls');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb8e0ff);
scene.fog = new THREE.Fog(0xb8e0ff, 28, 56);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 6.5, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
root.append(renderer.domElement);

const clock = new THREE.Clock();

let playerState = {
  x: 0,
  z: 0,
  rotationY: 0,
};

let score = 0;

const player = createPlayer();
scene.add(player);

createLights(scene);
createGround(scene);
createScenery(scene);

let rings = createRings(scene);
updateScore();

window.addEventListener('keydown', (event) => {
  const control = keyMap[event.code];

  if (!control) {
    return;
  }

  event.preventDefault();
  inputState[control] = true;
});

window.addEventListener('keyup', (event) => {
  const control = keyMap[event.code];

  if (!control) {
    return;
  }

  event.preventDefault();
  inputState[control] = false;
});

window.addEventListener('blur', resetInputState);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    resetInputState();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

setupTouchControls();
renderer.setAnimationLoop(renderFrame);

function renderFrame() {
  const deltaSeconds = Math.min(clock.getDelta(), 0.05);

  playerState = stepPlayer(
    playerState,
    inputState,
    deltaSeconds,
    {
      speed: GAME_CONFIG.playerSpeed,
      turnSpeed: GAME_CONFIG.playerTurnSpeed,
      arenaHalfSize: GAME_CONFIG.arenaHalfSize,
    },
  );

  player.position.set(playerState.x, 0, playerState.z);
  player.rotation.y = playerState.rotationY;

  const collectionResult = collectRings(
    { x: playerState.x, z: playerState.z },
    rings,
    GAME_CONFIG.pickupRadius,
  );

  if (collectionResult.scoreDelta > 0) {
    rings = collectionResult.rings;
    score += collectionResult.scoreDelta;
    syncCollectedRings();
    updateScore();
  }

  animateRings(clock.elapsedTime, deltaSeconds);
  updateCamera(deltaSeconds);
  renderer.render(scene, camera);
}

function createLights(targetScene) {
  const hemisphereLight = new THREE.HemisphereLight(0xf6fcff, 0x45604d, 1.45);
  targetScene.add(hemisphereLight);

  const sunlight = new THREE.DirectionalLight(0xfff7d6, 2.1);
  sunlight.position.set(12, 20, 8);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -26;
  sunlight.shadow.camera.right = 26;
  sunlight.shadow.camera.top = 26;
  sunlight.shadow.camera.bottom = -26;
  sunlight.shadow.camera.near = 0.5;
  sunlight.shadow.camera.far = 60;
  targetScene.add(sunlight);
}

function createGround(targetScene) {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(GAME_CONFIG.arenaHalfSize + 8, 64),
    new THREE.MeshStandardMaterial({
      color: 0x78b96f,
      roughness: 1,
      metalness: 0,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  targetScene.add(ground);

  const innerField = new THREE.Mesh(
    new THREE.CircleGeometry(GAME_CONFIG.arenaHalfSize + 1, 48),
    new THREE.MeshStandardMaterial({
      color: 0x94d67f,
      roughness: 1,
      metalness: 0,
    }),
  );
  innerField.rotation.x = -Math.PI / 2;
  innerField.position.y = 0.02;
  innerField.receiveShadow = true;
  targetScene.add(innerField);

  const grid = new THREE.GridHelper((GAME_CONFIG.arenaHalfSize + 2) * 2, 20, 0xa5d7a1, 0x6b9f72);
  grid.position.y = 0.04;
  targetScene.add(grid);
}

function createScenery(targetScene) {
  const boulderMaterial = new THREE.MeshStandardMaterial({
    color: 0xf4f1e0,
    roughness: 1,
    metalness: 0,
  });
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x6e4d2d, roughness: 1 });
  const leavesMaterial = new THREE.MeshStandardMaterial({ color: 0x3c8f55, roughness: 0.9 });

  const markerPositions = [
    [-17, -17],
    [17, -17],
    [17, 17],
    [-17, 17],
    [0, -18],
    [18, 0],
    [0, 18],
    [-18, 0],
  ];

  markerPositions.forEach(([x, z], index) => {
    const rock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.3, 1.2 + (index % 3) * 0.4, 7),
      boulderMaterial,
    );
    rock.position.set(x, rock.geometry.parameters.height / 2, z);
    rock.rotation.y = index * 0.6;
    rock.castShadow = true;
    rock.receiveShadow = true;
    targetScene.add(rock);
  });

  const treePositions = [
    [-20, -6],
    [-15, 12],
    [21, 5],
    [14, -20],
  ];

  treePositions.forEach(([x, z], index) => {
    const tree = new THREE.Group();

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 2.3, 8),
      trunkMaterial,
    );
    trunk.position.y = 1.15;
    trunk.castShadow = true;
    tree.add(trunk);

    const leaves = new THREE.Mesh(
      new THREE.ConeGeometry(1.3, 2.7, 10),
      leavesMaterial,
    );
    leaves.position.y = 3.1;
    leaves.castShadow = true;
    tree.add(leaves);

    tree.position.set(x, 0, z);
    tree.rotation.y = index * 0.85;
    targetScene.add(tree);
  });
}

function createPlayer() {
  const capsule = new THREE.Group();

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0xff845c,
    roughness: 0.78,
    metalness: 0.08,
  });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: 0x0d2b34,
    roughness: 0.55,
    metalness: 0.2,
  });

  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 1.2, 20),
    bodyMaterial,
  );
  cylinder.position.y = 1.05;
  cylinder.castShadow = true;
  capsule.add(cylinder);

  const topSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 20, 20),
    bodyMaterial,
  );
  topSphere.position.y = 1.65;
  topSphere.castShadow = true;
  capsule.add(topSphere);

  const bottomSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 20, 20),
    bodyMaterial,
  );
  bottomSphere.position.y = 0.45;
  bottomSphere.castShadow = true;
  capsule.add(bottomSphere);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.22, 0.09),
    accentMaterial,
  );
  visor.position.set(0, 1.4, -0.42);
  visor.castShadow = true;
  capsule.add(visor);

  return capsule;
}

function createRings(targetScene) {
  const ringMaterial = new THREE.MeshStandardMaterial({
    color: 0xf7b500,
    emissive: 0x7f4b00,
    roughness: 0.25,
    metalness: 0.95,
  });

  return RING_LAYOUT.map((position, index) => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.16, 12, 28),
      ringMaterial.clone(),
    );
    mesh.position.set(position.x, GAME_CONFIG.ringHeight, position.z);
    mesh.castShadow = true;
    targetScene.add(mesh);

    return {
      id: `ring-${index + 1}`,
      position,
      collected: false,
      mesh,
      baseY: GAME_CONFIG.ringHeight,
      phase: index * 0.55,
      spin: 1.3 + index * 0.09,
    };
  });
}

function animateRings(elapsedTime, deltaSeconds) {
  rings.forEach((ring) => {
    if (ring.collected) {
      return;
    }

    ring.mesh.rotation.y += deltaSeconds * ring.spin;
    ring.mesh.position.y = ring.baseY + Math.sin((elapsedTime * 2.5) + ring.phase) * 0.14;
  });
}

function syncCollectedRings() {
  rings.forEach((ring) => {
    ring.mesh.visible = !ring.collected;
  });
}

function updateScore() {
  scoreElement.textContent = `Rings ${score} / ${RING_LAYOUT.length}`;

  if (score === RING_LAYOUT.length) {
    hintElement.textContent = 'All rings collected. Refresh to run it again.';
    return;
  }

  if (touchControls.hidden) {
    hintElement.textContent = 'Use W/S or up/down to move, and A/D or left/right to steer.';
    return;
  }

  hintElement.textContent = 'Use the on-screen arrows to drive, reverse, and steer.';
}

function updateCamera(deltaSeconds) {
  PLAYER_WORLD_POSITION.set(playerState.x, 0, playerState.z);
  WORKING_CAMERA_POSITION.copy(CAMERA_OFFSET)
    .applyAxisAngle(UP_AXIS, playerState.rotationY)
    .add(PLAYER_WORLD_POSITION);
  WORKING_LOOK_TARGET.copy(CAMERA_LOOK_OFFSET).add(PLAYER_WORLD_POSITION);

  const smoothing = 1 - Math.exp(-deltaSeconds * 7.5);
  camera.position.lerp(WORKING_CAMERA_POSITION, smoothing);
  CURRENT_LOOK_TARGET.lerp(WORKING_LOOK_TARGET, smoothing);
  camera.lookAt(CURRENT_LOOK_TARGET);
}

function setupTouchControls() {
  const showTouchControls = shouldShowTouchControls({
    coarsePointer: window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
  });

  if (!showTouchControls) {
    return;
  }

  touchControls.hidden = false;
  updateScore();

  touchControls.querySelectorAll('[data-control]').forEach((button) => {
    const control = button.getAttribute('data-control');

    const setActive = (isActive) => {
      inputState[control] = isActive;
      button.classList.toggle('is-active', isActive);
    };

    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      setActive(true);
    });

    const clear = (event) => {
      event.preventDefault();
      setActive(false);
    };

    button.addEventListener('pointerup', clear);
    button.addEventListener('pointercancel', clear);
    button.addEventListener('lostpointercapture', clear);
  });
}

function resetInputState() {
  Object.keys(inputState).forEach((key) => {
    inputState[key] = false;
  });

  touchControls.querySelectorAll('[data-control]').forEach((button) => {
    button.classList.remove('is-active');
  });
}
