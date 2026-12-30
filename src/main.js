// Mazeman — Main Entry Point, Three.js WebXR Rig, Dual Perspectives & Input Handling

import * as THREE from '../vendor/three/three.module.min.js';
import {
  DIR,
  DIR_ANGLE,
  GAME_STATE,
  VIEW_MODE,
  TILE_SIZE,
  EYE_HEIGHT,
  TABLETOP_SCALE,
  TABLETOP_DISTANCE,
  TABLETOP_HEIGHT,
  BOT_STATE,
} from './config.js';
import { Maze } from './maze.js';
import { SoundEngine } from './audio.js';
import {
  buildMazeWorld,
  buildPickups,
  buildMazemanMesh,
  buildRobotMesh,
  ParticleSystem,
  FloatingTextManager,
} from './models.js';
import { createWristHud, createTabletopBoard, drawMinimap } from './hud.js';
import { MazemanGame } from './game.js';

// ---------- DOM References ----------
const canvas = document.getElementById('game-canvas');
const hudOverlay = document.getElementById('hud-overlay');
const scoreEl = document.getElementById('hud-score');
const hiScoreEl = document.getElementById('hud-hi');
const levelEl = document.getElementById('hud-level');
const sectorEl = document.getElementById('hud-sector');
const boltsEl = document.getElementById('hud-bolts');
const livesEl = document.getElementById('hud-lives');
const powerBarWrap = document.getElementById('power-bar-wrap');
const powerBarFill = document.getElementById('power-bar-fill');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');
const statusBanner = document.getElementById('status-banner');
const bannerTitle = document.getElementById('banner-title');
const bannerSub = document.getElementById('banner-sub');

const titleOverlay = document.getElementById('title-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const finalScoreEl = document.getElementById('final-score');
const finalLevelEl = document.getElementById('final-level');
const pauseOverlay = document.getElementById('pause-overlay');

const btnPlay = document.getElementById('btn-play');
const btnVr = document.getElementById('btn-vr');
const btnVrTop = document.getElementById('btn-vr-top');
const btnExit = document.getElementById('btn-exit');
const btnView = document.getElementById('btn-view');
const btnRestart = document.getElementById('btn-restart');
const btnGameoverExit = document.getElementById('btn-gameover-exit');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseExit = document.getElementById('btn-pause-exit');
const btnMute = document.getElementById('btn-mute');
const btnComfort = document.getElementById('btn-comfort');
const btnTurn = document.getElementById('btn-turn');
const keyHintsEl = document.getElementById('key-hints');
const vrSupportNote = document.getElementById('vr-support-note');

// ---------- Settings State ----------
const settings = {
  viewMode: VIEW_MODE.FIRST_PERSON,
  comfortVignette: true,
  smoothTurn: false,
  snapAngle: Math.PI / 4, // 45° comfort snap turn in VR
};

// ---------- Three.js Setup ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1322);
scene.fog = new THREE.FogExp2(0x0b1322, 0.017);

// Camera Rig (supports both VR head-tracked space and Desktop fallback)
const cameraRig = new THREE.Group();
scene.add(cameraRig);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.06, 220);
camera.position.set(0, EYE_HEIGHT, 0);
cameraRig.add(camera);

// Lighting (warm overhead foundry lamps + cool blue hemisphere fill)
const hemiLight = new THREE.HemisphereLight(0x67b7f7, 0x1e2538, 1.35);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff1d6, 1.15);
dirLight.position.set(14, 28, 16);
scene.add(dirLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
rimLight.position.set(-18, 14, -18);
scene.add(rimLight);

// Subtle Foundry Horizon Floor outside the maze plinth (grounds the VR space!)
const outerFloor = new THREE.Mesh(
  new THREE.CircleGeometry(110, 48),
  new THREE.MeshStandardMaterial({ color: 0x090f1d, roughness: 0.9, metalness: 0.2 })
);
outerFloor.rotation.x = -Math.PI / 2;
outerFloor.position.y = -1.52;
scene.add(outerFloor);

// Subtle grid ring in the VR room so Tabletop mode feels anchored in a holo-arcade room
const vrRoomGrid = new THREE.GridHelper(24, 24, 0x1e3a5f, 0x111c30);
vrRoomGrid.position.y = 0.005;
vrRoomGrid.visible = false;
scene.add(vrRoomGrid);

// Comfort Vignette Mesh attached to camera (peripheral tunnel fade during FP motion)
function createVignetteMesh() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 62, 128, 128, 128);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0)');
  grad.addColorStop(0.85, 'rgba(0,0,0,0.72)');
  grad.addColorStop(1, 'rgba(0,0,0,0.96)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mat);
  mesh.position.z = -0.3;
  mesh.renderOrder = 999;
  return mesh;
}
const vignetteMesh = createVignetteMesh();
camera.add(vignetteMesh);

// ---------- Game World Container ----------
const worldGroup = new THREE.Group();
scene.add(worldGroup);

const maze = new Maze();
const audio = new SoundEngine();
const mazeWorld = buildMazeWorld(maze, { wallTrim: 0x22d3ee, floorGrid: 0x1e3a5f });
worldGroup.add(mazeWorld.group);

const pickups = buildPickups(maze);
worldGroup.add(pickups.group);

const mazemanMesh = buildMazemanMesh();
worldGroup.add(mazemanMesh.root);

// Soft golden headlamp/aura attached to worldGroup following Mazeman
const playerLight = new THREE.PointLight(0xffd166, 2.2, 14, 1.4);
playerLight.position.set(0, 1.6, 0);
worldGroup.add(playerLight);

const particles = new ParticleSystem(worldGroup, 160);
const popups = new FloatingTextManager(worldGroup);

// Build Diegetic VR Scoreboard (attached to scene so it stays crisp 1.2m wide above the Tabletop diorama!)
const tabletopBoard = createTabletopBoard();
tabletopBoard.mesh.position.set(0, TABLETOP_HEIGHT + 0.46, -TABLETOP_DISTANCE - 0.85);
tabletopBoard.mesh.rotation.x = 0.2;
tabletopBoard.mesh.visible = false;
scene.add(tabletopBoard.mesh);

// Build floating in-VR status banner for Title / Game Over / Countdown
function createVrBanner() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.506), mat);
  mesh.renderOrder = 30;
  mesh.visible = false;
  let lastKey = '';

  return {
    mesh,
    setText(title, sub, accent = '#22d3ee') {
      const key = `${title}|${sub}|${accent}`;
      if (key === lastKey) return;
      lastKey = key;
      ctx.clearRect(0, 0, 512, 192);
      ctx.fillStyle = 'rgba(8, 15, 28, 0.9)';
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      ctx.strokeRect(5, 5, 502, 182);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 54px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(title, 256, 86);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(sub, 256, 142);
      tex.needsUpdate = true;
    },
  };
}
const vrBanner = createVrBanner();
scene.add(vrBanner.mesh);

// Diegetic VR Wrist Radar
const wristHud = createWristHud();
wristHud.group.visible = false;

// ---------- Haptics Helper ----------
function pulseHaptics(intensity = 0.3, durationMs = 60) {
  const session = renderer.xr.getSession();
  if (!session) return;
  for (const src of session.inputSources) {
    const act = src.gamepad?.hapticActuators?.[0];
    if (act && act.pulse) {
      act.pulse(Math.min(1, intensity), durationMs).catch(() => {});
    }
  }
}

// ---------- Core Game Instance ----------
const game = new MazemanGame(maze, pickups, audio, {
  onBurst: (x, y, z, col, count, speed) => particles.burst(x, y, z, col, count, speed),
  onPopup: (text, x, y, z, color) => popups.spawn(text, x, y, z, color),
  onHaptic: pulseHaptics,
  onTheme: (theme) => {
    mazeWorld.applyTheme(theme);
    scene.background.setHex(theme.fog);
    scene.fog.color.setHex(theme.fog);
    hemiLight.color.setHex(theme.hemiSky);
    hemiLight.groundColor.setHex(theme.hemiGround);
  },
  onStateChange: (state) => {
    syncOverlays(state);
    if (state === GAME_STATE.PLAYING || state === GAME_STATE.COUNTDOWN) {
      popups.clear();
    }
    if (state === GAME_STATE.COUNTDOWN) {
      rigYaw = -Math.PI / 2; // Face straight down the open East corridor from spawn
      targetRigYaw = -Math.PI / 2;
      desktopPitch = 0;
    }
    if (state === GAME_STATE.TITLE) {
      popups.clear();
      desktopPitch = 0;
      desktopTableYaw = 0;
    }
  },
});

const botMeshes = game.bots.map((b) => {
  const m = buildRobotMesh(b.def);
  worldGroup.add(m.root);
  return m;
});

// Apply initial theme
mazeWorld.applyTheme(game.levelParams.theme);

// ---------- WebXR Controllers (Meta Quest 3S) ----------
const xrControllers = [renderer.xr.getController(0), renderer.xr.getController(1)];
const xrInputState = {
  leftSource: null,
  rightSource: null,
  leftCtrl: null,
  rightCtrl: null,
  snapCooldown: 0,
  prevButtons: { a: false, b: false, x: false, y: false, grip: false },
};

xrControllers.forEach((ctrl, idx) => {
  cameraRig.add(ctrl);
  ctrl.addEventListener('connected', (event) => {
    const hand = event.data?.handedness;
    if (hand === 'left') {
      xrInputState.leftSource = event.data;
      xrInputState.leftCtrl = ctrl;
      // Attach Wrist Radar to left controller angled nicely for quick glances!
      wristHud.group.position.set(0.06, 0.09, -0.02);
      wristHud.group.rotation.set(-0.55, 0.25, 0);
      ctrl.add(wristHud.group);
    } else if (hand === 'right') {
      xrInputState.rightSource = event.data;
      xrInputState.rightCtrl = ctrl;
      ctrl.add(menuRay);
    }
  });
  ctrl.addEventListener('disconnected', (event) => {
    if (event.data === xrInputState.leftSource) {
      xrInputState.leftSource = null;
      xrInputState.leftCtrl = null;
      wristHud.group.removeFromParent();
    }
    if (event.data === xrInputState.rightSource) {
      xrInputState.rightSource = null;
      xrInputState.rightCtrl = null;
      menuRay.removeFromParent();
    }
  });
  ctrl.addEventListener('selectstart', () => {
    audio.unlock();
    if (game.state === GAME_STATE.TITLE || game.state === GAME_STATE.GAME_OVER) {
      game.startNewGame();
    }
  });
});

// Subtle laser ray only visible on right controller when on menus
const rayGeo = new THREE.CylinderGeometry(0.004, 0.004, 2.2, 6);
rayGeo.rotateX(Math.PI / 2);
rayGeo.translate(0, 0, -1.1);
const rayMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 });
const menuRay = new THREE.Mesh(rayGeo, rayMat);
menuRay.visible = false;

// ---------- WebXR Session Button Support ----------
let currentXrSession = null;
async function toggleVrSession() {
  audio.unlock();
  if (!navigator.xr) {
    vrSupportNote.textContent = 'WebXR not detected in this browser. Open on Meta Quest 3S Browser via HTTPS (see README).';
    return;
  }
  if (currentXrSession) {
    await currentXrSession.end();
    return;
  }
  try {
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
    });
    currentXrSession = session;
    session.addEventListener('end', () => {
      currentXrSession = null;
      btnVr.textContent = 'ENTER VR (QUEST 3S)';
      btnVrTop.textContent = 'VR';
      wristHud.group.visible = false;
      vrBanner.mesh.visible = false;
      vrRoomGrid.visible = false;
      hudOverlay.classList.remove('xr-hidden');
      applyDesktopCameraLayout();
    });
    await renderer.xr.setSession(session);
    btnVr.textContent = 'EXIT VR';
    btnVrTop.textContent = 'EXIT VR';
    hudOverlay.classList.add('xr-hidden');
    if (game.state === GAME_STATE.TITLE) {
      // Keep title ready in VR so user sees the glowing diorama table immediately!
      vrBanner.setText('MAZEMAN', 'PRESS TRIGGER TO PLAY', game.levelParams.theme.accentCss);
    }
  } catch (err) {
    vrSupportNote.textContent = `Could not start VR session: ${err.message || err}`;
  }
}

if (navigator.xr) {
  navigator.xr.isSessionSupported('immersive-vr').then((supported) => {
    if (supported) {
      vrSupportNote.textContent = 'Meta Quest / WebXR headset ready!';
      vrSupportNote.style.color = '#34d399';
    } else {
      vrSupportNote.textContent = 'Desktop mode ready. Open on Meta Quest 3S Browser via HTTPS for VR.';
    }
  }).catch(() => {
    vrSupportNote.textContent = 'Desktop mode ready (WebXR unavailable on this origin).';
  });
} else {
  vrSupportNote.textContent = 'Desktop mode ready. On Quest 3S, use HTTPS (run python serve.py).';
}

// ---------- Perspective & Comfort Controls ----------
let rigYaw = -Math.PI / 2;       // Current smoothed yaw
let targetRigYaw = -Math.PI / 2; // Target yaw (smoothly turns on A/D/Q/E & snap turns)
let desktopPitch = 0;            // Desktop gentle vertical look
let desktopTableYaw = 0;
let desktopTablePitch = 0.88;
let vignetteAlpha = 0;
let tableBlend = 0;              // 0 = First Person, 1 = Tabletop Diorama

function updateKeyHints() {
  if (!keyHintsEl) return;
  if (settings.viewMode === VIEW_MODE.FIRST_PERSON) {
    keyHintsEl.textContent = 'W/S or ↑/↓: Fwd/Back • A/D or ←/→: Turn & Go • Q/E or Drag: Look • V: View • P/Esc: Pause • Exit';
  } else {
    keyHintsEl.textContent = 'WASD / Arrows: Move (Matches View) • Drag: Orbit Table • V: View • P/Esc: Pause • Exit';
  }
}

function setViewMode(mode) {
  if (settings.viewMode === mode) return;
  settings.viewMode = mode;
  audio.playViewSwitch();
  btnView.textContent = mode === VIEW_MODE.FIRST_PERSON ? 'VIEW: 1ST PERSON (V)' : 'VIEW: TABLETOP (V)';
  updateKeyHints();
}

function toggleViewMode() {
  setViewMode(
    settings.viewMode === VIEW_MODE.FIRST_PERSON ? VIEW_MODE.TABLETOP : VIEW_MODE.FIRST_PERSON
  );
}

function toggleComfort() {
  settings.comfortVignette = !settings.comfortVignette;
  btnComfort.textContent = `VIGNETTE: ${settings.comfortVignette ? 'ON' : 'OFF'} (C)`;
  audio.playUiClick();
}

function toggleTurnMode() {
  settings.smoothTurn = !settings.smoothTurn;
  btnTurn.textContent = `TURN: ${settings.smoothTurn ? 'SMOOTH' : 'SNAP'} (T)`;
  audio.playUiClick();
}

function toggleMute() {
  const m = audio.toggleMute();
  btnMute.textContent = m ? 'AUDIO: OFF (M)' : 'AUDIO: ON (M)';
}

// ---------- Desktop Input Handling ----------
const keys = new Set();
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }
  const isRepeat = e.repeat;
  keys.add(code);

  if (code === 'KeyV') toggleViewMode();
  else if (code === 'KeyC') toggleComfort();
  else if (code === 'KeyT') toggleTurnMode();
  else if (code === 'KeyM') toggleMute();
  else if (code === 'KeyP') {
    if (game.state === GAME_STATE.PLAYING || game.state === GAME_STATE.PAUSED) {
      game.togglePause();
    }
  } else if (code === 'Escape') {
    if (game.state === GAME_STATE.PLAYING) {
      game.togglePause();
    } else if (game.state === GAME_STATE.PAUSED || game.state === GAME_STATE.GAME_OVER || game.state === GAME_STATE.COUNTDOWN) {
      game.exitToTitle();
    }
  } else if (code === 'Enter' || code === 'Space') {
    if (game.state === GAME_STATE.TITLE || game.state === GAME_STATE.GAME_OVER) {
      game.startNewGame();
    } else if (game.state === GAME_STATE.PAUSED) {
      game.togglePause();
    }
  } else if (!isRepeat && settings.viewMode === VIEW_MODE.FIRST_PERSON && game.state === GAME_STATE.PLAYING) {
    // Facing-relative turning in First-Person:
    // A/← turns 90° left AND steers left if moving (or sets new forward heading!)
    // D/→ turns 90° right AND steers right if moving (or sets new forward heading!)
    // Q/E peeks left/right 90° without steering Mazeman.
    if (code === 'KeyA' || code === 'ArrowLeft') {
      targetRigYaw = snapToCardinalYaw(targetRigYaw) + Math.PI / 2;
      const newDir = yawToCardinalInput(1, 0, targetRigYaw);
      if (newDir !== DIR.NONE && game.player.dir !== DIR.NONE) {
        game.setDesiredDirection(newDir);
      }
    } else if (code === 'KeyD' || code === 'ArrowRight') {
      targetRigYaw = snapToCardinalYaw(targetRigYaw) - Math.PI / 2;
      const newDir = yawToCardinalInput(1, 0, targetRigYaw);
      if (newDir !== DIR.NONE && game.player.dir !== DIR.NONE) {
        game.setDesiredDirection(newDir);
      }
    } else if (code === 'KeyQ') {
      targetRigYaw = snapToCardinalYaw(targetRigYaw) + Math.PI / 2;
    } else if (code === 'KeyE') {
      targetRigYaw = snapToCardinalYaw(targetRigYaw) - Math.PI / 2;
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  isDragging = true;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});
window.addEventListener('pointerup', () => { isDragging = false; });
window.addEventListener('pointermove', (e) => {
  if (!isDragging || currentXrSession) return;
  const dx = e.clientX - lastMouseX;
  const dy = e.clientY - lastMouseY;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
  if (settings.viewMode === VIEW_MODE.FIRST_PERSON) {
    targetRigYaw -= dx * 0.0055;
    rigYaw = targetRigYaw;
    desktopPitch = Math.max(-0.55, Math.min(0.55, desktopPitch - dy * 0.0035));
  } else {
    desktopTableYaw -= dx * 0.0055;
    desktopTablePitch = Math.max(0.45, Math.min(1.28, desktopTablePitch + dy * 0.0045));
  }
});

// UI Button Bindings
btnPlay.addEventListener('click', () => game.startNewGame());
btnRestart.addEventListener('click', () => game.startNewGame());
btnPauseRestart.addEventListener('click', () => game.startNewGame());
btnResume.addEventListener('click', () => game.togglePause());
btnExit.addEventListener('click', () => game.exitToTitle());
btnPauseExit.addEventListener('click', () => game.exitToTitle());
btnGameoverExit.addEventListener('click', () => game.exitToTitle());
btnVr.addEventListener('click', toggleVrSession);
btnVrTop.addEventListener('click', toggleVrSession);
btnView.addEventListener('click', toggleViewMode);
btnComfort.addEventListener('click', toggleComfort);
btnTurn.addEventListener('click', toggleTurnMode);
btnMute.addEventListener('click', toggleMute);
updateKeyHints();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Helper: Map Desired Move Vector (XZ) to Nearest Cardinal DIR ----------
function vectorToCardinalDir(dx, dz) {
  if (Math.hypot(dx, dz) < 0.25) return DIR.NONE;
  if (Math.abs(dx) > Math.abs(dz)) {
    return dx > 0 ? DIR.EAST : DIR.WEST;
  }
  return dz > 0 ? DIR.SOUTH : DIR.NORTH;
}

function yawToCardinalInput(forwardInput, strafeInput, refYaw) {
  if (Math.abs(forwardInput) < 0.22 && Math.abs(strafeInput) < 0.22) return DIR.NONE;
  // In Three.js with yaw 0 facing -Z:
  // forward = (-sin(yaw), -cos(yaw)), right = (cos(yaw), -sin(yaw))
  const fx = -Math.sin(refYaw);
  const fz = -Math.cos(refYaw);
  const rx = Math.cos(refYaw);
  const rz = -Math.sin(refYaw);
  return vectorToCardinalDir(fx * forwardInput + rx * strafeInput, fz * forwardInput + rz * strafeInput);
}

function snapToCardinalYaw(yaw) {
  const step = Math.PI / 2;
  return Math.round(yaw / step) * step;
}

// Read live HMD world yaw projected onto XZ ground plane (immune to pitch/roll & ArrayCamera quirks!)
const tmpQuat = new THREE.Quaternion();
const tmpFwd = new THREE.Vector3();

function getHeadYaw() {
  if (currentXrSession) {
    const xrCam = renderer.xr.getCamera();
    xrCam.getWorldQuaternion(tmpQuat);
    tmpFwd.set(0, 0, -1).applyQuaternion(tmpQuat);
    if (Math.hypot(tmpFwd.x, tmpFwd.z) > 0.001) {
      return Math.atan2(-tmpFwd.x, -tmpFwd.z);
    }
    return rigYaw;
  }
  return rigYaw;
}

// ---------- Poll Input (VR Controllers + Desktop Keyboard) ----------
function processInput(dt) {
  // 1) WebXR Controllers
  if (currentXrSession) {
    const leftGp = xrInputState.leftSource?.gamepad;
    const rightGp = xrInputState.rightSource?.gamepad;

    // Button edge detection
    const btnA = Boolean(rightGp?.buttons?.[4]?.pressed);
    const btnB = Boolean(rightGp?.buttons?.[5]?.pressed);
    const btnX = Boolean(leftGp?.buttons?.[4]?.pressed);
    const btnY = Boolean(leftGp?.buttons?.[5]?.pressed);
    const btnGrip = Boolean(leftGp?.buttons?.[1]?.pressed || rightGp?.buttons?.[1]?.pressed);

    if (btnY && !xrInputState.prevButtons.y) toggleViewMode();
    if (btnB && !xrInputState.prevButtons.b) toggleViewMode();
    if (btnX && !xrInputState.prevButtons.x) toggleComfort();
    if (btnA && !xrInputState.prevButtons.a) {
      if (game.state === GAME_STATE.TITLE || game.state === GAME_STATE.GAME_OVER) {
        game.startNewGame();
      } else if (game.state === GAME_STATE.PLAYING || game.state === GAME_STATE.PAUSED) {
        game.togglePause();
      }
    }
    // Grip exits cleanly from anywhere: Playing -> Pause -> Title -> Exit VR
    if (btnGrip && !xrInputState.prevButtons.grip) {
      if (game.state === GAME_STATE.PLAYING) {
        game.togglePause();
      } else if (game.state === GAME_STATE.PAUSED || game.state === GAME_STATE.GAME_OVER || game.state === GAME_STATE.COUNTDOWN) {
        game.exitToTitle();
      } else if (game.state === GAME_STATE.TITLE) {
        toggleVrSession();
      }
    }
    xrInputState.prevButtons.a = btnA;
    xrInputState.prevButtons.b = btnB;
    xrInputState.prevButtons.x = btnX;
    xrInputState.prevButtons.y = btnY;
    xrInputState.prevButtons.grip = btnGrip;

    // Left Thumbstick: Move Mazeman (strictly aligned with where you are facing!)
    if (leftGp && leftGp.axes.length >= 4 && game.state === GAME_STATE.PLAYING) {
      const ax = leftGp.axes[2];
      const ay = leftGp.axes[3];
      if (settings.viewMode === VIEW_MODE.FIRST_PERSON) {
        const d = yawToCardinalInput(-ay, ax, getHeadYaw());
        if (d !== DIR.NONE) game.setDesiredDirection(d);
      } else {
        // Tabletop: account for current table rotation so stick directions always match your view!
        const d = yawToCardinalInput(-ay, ax, -desktopTableYaw);
        if (d !== DIR.NONE) game.setDesiredDirection(d);
      }
    }

    // Right Thumbstick X: Snap Turn / Smooth Turn
    if (xrInputState.snapCooldown > 0) xrInputState.snapCooldown -= dt;
    if (rightGp && rightGp.axes.length >= 4) {
      const rx = rightGp.axes[2];
      if (settings.viewMode === VIEW_MODE.FIRST_PERSON) {
        if (settings.smoothTurn) {
          if (Math.abs(rx) > 0.15) {
            targetRigYaw -= rx * 2.1 * dt;
            rigYaw = targetRigYaw;
          }
        } else {
          if (Math.abs(rx) > 0.65 && xrInputState.snapCooldown <= 0) {
            targetRigYaw -= Math.sign(rx) * settings.snapAngle;
            rigYaw = targetRigYaw;
            xrInputState.snapCooldown = 0.28;
          }
        }
      } else {
        // Rotate diorama table gently in VR tabletop mode
        if (Math.abs(rx) > 0.2) desktopTableYaw -= rx * 1.4 * dt;
      }
    }
  }

  // 2) Desktop Keyboard Fallback
  if (game.state === GAME_STATE.PLAYING) {
    if (settings.viewMode === VIEW_MODE.FIRST_PERSON) {
      // Smoothly move forward / backward strictly along the direction you are facing!
      let fwd = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
      if (fwd !== 0) {
        const d = yawToCardinalInput(fwd, 0, targetRigYaw);
        if (d !== DIR.NONE) game.setDesiredDirection(d);
      }
    } else {
      // Tabletop: steer relative to desktop table camera angle
      let fwd = 0;
      let str = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) str += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) str -= 1;
      if (fwd !== 0 || str !== 0) {
        const d = yawToCardinalInput(fwd, str, desktopTableYaw);
        if (d !== DIR.NONE) game.setDesiredDirection(d);
      }
    }
  }

  // Smoothly interpolate rigYaw toward targetRigYaw for comfortable turning
  let yawDiff = targetRigYaw - rigYaw;
  while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
  while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
  rigYaw += yawDiff * Math.min(1, dt * 14);
}

// ---------- UI Overlay Sync ----------
function syncOverlays(state) {
  titleOverlay.classList.toggle('hidden', state !== GAME_STATE.TITLE);
  gameoverOverlay.classList.toggle('hidden', state !== GAME_STATE.GAME_OVER);
  pauseOverlay.classList.toggle('hidden', state !== GAME_STATE.PAUSED);

  if (state === GAME_STATE.GAME_OVER) {
    finalScoreEl.textContent = String(game.score).padStart(6, '0');
    finalLevelEl.textContent = `SECTOR ${game.level} • ${game.levelParams.theme.name}`;
  }
}

function updateDomHud(time) {
  scoreEl.textContent = String(game.score).padStart(6, '0');
  hiScoreEl.textContent = String(game.highScore).padStart(6, '0');
  levelEl.textContent = String(game.level);
  sectorEl.textContent = game.levelParams.theme.name;
  boltsEl.textContent = String(game.pelletsRemaining);

  // Lives pips
  let pips = '';
  for (let i = 0; i < Math.max(0, game.lives); i++) {
    pips += '<span class="life-pip"></span>';
  }
  livesEl.innerHTML = pips || '<span class="muted">0</span>';

  // Overcharge bar
  if (game.powerRemaining > 0) {
    powerBarWrap.classList.remove('hidden');
    const frac = Math.max(0, game.powerRemaining / game.levelParams.powerDuration);
    powerBarFill.style.width = `${(frac * 100).toFixed(1)}%`;
    const flash = game.powerRemaining <= game.levelParams.warningTime && Math.floor(time * 10) % 2 === 0;
    powerBarFill.style.background = flash ? '#ffffff' : '#38bdf8';
  } else {
    powerBarWrap.classList.add('hidden');
  }

  // Center banner
  if (game.bannerText && (game.state === GAME_STATE.COUNTDOWN || game.state === GAME_STATE.LEVEL_CLEAR || game.state === GAME_STATE.DYING)) {
    statusBanner.classList.remove('hidden');
    bannerTitle.textContent = game.bannerText;
    bannerSub.textContent = game.bannerSub;
  } else {
    statusBanner.classList.add('hidden');
  }

  // Minimap with live facing look-cone in First-Person
  const lookYaw = settings.viewMode === VIEW_MODE.FIRST_PERSON ? getHeadYaw() : null;
  drawMinimap(minimapCtx, minimapCanvas.width, minimapCanvas.height, maze, game, time, lookYaw);
}

function applyDesktopCameraLayout() {
  camera.position.set(0, EYE_HEIGHT, 0);
  camera.rotation.set(0, 0, 0);
}

// ---------- Main Animation Loop ----------
let lastTime = performance.now();
let hudAccum = 0;

renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  processInput(dt);
  game.update(dt);

  const t = game.time;
  const pwp = maze.gridToWorld(game.player.gx, game.player.gz, TILE_SIZE);

  // Animate pickups, portal rings, gate laser shimmer, particles, popups
  pickups.update(t);
  particles.update(dt);
  popups.update(dt);

  for (const tp of mazeWorld.tunnelPortals) {
    tp.ring.rotation.x = t * 1.9;
    tp.disc.material.opacity = 0.16 + Math.sin(t * 5) * 0.08;
  }
  mazeWorld.gateBars.forEach((b, i) => {
    b.material.emissiveIntensity = 1.2 + Math.sin(t * 8 + i) * 0.4;
  });

  // Update Mazeman mesh & headlamp
  mazemanMesh.root.position.x = pwp.x;
  mazemanMesh.root.position.z = pwp.z;
  mazemanMesh.root.rotation.y = game.player.facing >= 0 ? DIR_ANGLE[game.player.facing] : 0;
  mazemanMesh.update(t, game.player.moving, game.powerRemaining > 0, game.player.dyingProgress);

  playerLight.position.set(pwp.x, 2.0, pwp.z);
  playerLight.color.setHex(game.powerRemaining > 0 ? 0x38bdf8 : 0xffd166);
  playerLight.intensity = game.powerRemaining > 0 ? 3.2 : 2.1;

  // Update Rogue Robot meshes
  const isFlashing = game.powerRemaining > 0 && game.powerRemaining <= game.levelParams.warningTime;
  for (let i = 0; i < game.bots.length; i++) {
    const bot = game.bots[i];
    const m = botMeshes[i];
    const bwp = maze.gridToWorld(bot.gx, bot.gz, TILE_SIZE);
    m.root.position.set(bwp.x, 0, bwp.z);
    if (bot.dir >= 0) {
      const targetYaw = DIR_ANGLE[bot.dir];
      // Shortest angle lerp for smooth mechanical turning
      let diff = targetYaw - m.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      m.root.rotation.y += diff * Math.min(1, dt * 14);
    }
    const moving = bot.state !== BOT_STATE.IN_BAY && game.state === GAME_STATE.PLAYING;
    m.update(t, bot.state, isFlashing, moving);
  }

  // ---------- Dual Perspective Rigging ----------
  const isTitle = game.state === GAME_STATE.TITLE;
  const wantTable = isTitle || settings.viewMode === VIEW_MODE.TABLETOP;
  tableBlend += ((wantTable ? 1 : 0) - tableBlend) * Math.min(1, dt * 6);

  if (currentXrSession) {
    // --- META QUEST 3S VR MODE ---
    if (wantTable) {
      worldGroup.scale.setScalar(TABLETOP_SCALE);
      worldGroup.position.set(0, TABLETOP_HEIGHT, -TABLETOP_DISTANCE);
      worldGroup.rotation.set(0, isTitle ? Math.sin(t * 0.25) * 0.28 : desktopTableYaw, 0);

      cameraRig.position.set(0, 0, 0);
      cameraRig.rotation.set(0, 0, 0);
      mazemanMesh.root.visible = true;
      tabletopBoard.mesh.visible = true;
      wristHud.group.visible = false;
      vrRoomGrid.visible = true;
      menuRay.visible = game.state === GAME_STATE.TITLE || game.state === GAME_STATE.GAME_OVER;
    } else {
      worldGroup.scale.setScalar(1);
      worldGroup.position.set(0, 0, 0);
      worldGroup.rotation.set(0, 0, 0);

      cameraRig.position.set(pwp.x, 0, pwp.z);
      cameraRig.rotation.set(0, rigYaw, 0);
      mazemanMesh.root.visible = false;
      tabletopBoard.mesh.visible = false;
      wristHud.group.visible = Boolean(xrInputState.leftCtrl);
      vrRoomGrid.visible = false;
      menuRay.visible = false;
    }

    // Floating VR menu banner when needed
    if (isTitle) {
      vrBanner.mesh.visible = true;
      vrBanner.setText('MAZEMAN', 'TRIGGER: PLAY  •  GRIP: EXIT VR', game.levelParams.theme.accentCss);
      vrBanner.mesh.position.set(0, 1.48, -1.05);
      vrBanner.mesh.rotation.set(-0.08, 0, 0);
    } else if (game.state === GAME_STATE.PAUSED) {
      vrBanner.mesh.visible = true;
      vrBanner.setText('PAUSED', 'A: RESUME  •  GRIP: EXIT TO TITLE', '#facc15');
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(tmpQuat));
      const basePos = camera.getWorldPosition(new THREE.Vector3());
      vrBanner.mesh.position.copy(basePos).addScaledVector(forward, wantTable ? 1.15 : 2.3);
      vrBanner.mesh.lookAt(basePos);
    } else if (game.state === GAME_STATE.GAME_OVER) {
      vrBanner.mesh.visible = true;
      vrBanner.setText('GAME OVER', `TRIGGER: RETRY  •  GRIP: EXIT`, '#ef4444');
      vrBanner.mesh.position.set(0, 1.45, -1.05);
      vrBanner.mesh.rotation.set(-0.08, 0, 0);
    } else if (game.state === GAME_STATE.COUNTDOWN || game.state === GAME_STATE.LEVEL_CLEAR) {
      vrBanner.mesh.visible = true;
      vrBanner.setText(game.bannerText || 'READY', game.bannerSub || '', game.levelParams.theme.accentCss);
      // Place banner in front of player
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(tmpQuat));
      const basePos = camera.getWorldPosition(new THREE.Vector3());
      vrBanner.mesh.position.copy(basePos).addScaledVector(forward, wantTable ? 1.15 : 2.6);
      vrBanner.mesh.lookAt(basePos);
    } else {
      vrBanner.mesh.visible = false;
    }
  } else {
    // --- DESKTOP BROWSER MODE ---
    vrBanner.mesh.visible = false;
    wristHud.group.visible = false;
    vrRoomGrid.visible = false;
    menuRay.visible = false;
    worldGroup.scale.setScalar(1);
    worldGroup.position.set(0, 0, 0);
    worldGroup.rotation.set(0, 0, 0);

    if (isTitle) {
      // Dramatic slow-orbit showcase of the Foundry Maze & Rogue Robots
      const angle = t * 0.18;
      const dist = 34;
      cameraRig.position.set(0, 0, 0);
      cameraRig.rotation.set(0, 0, 0);
      camera.position.set(Math.sin(angle) * dist, 22, Math.cos(angle) * dist);
      camera.lookAt(0, 0.5, 2);
      mazemanMesh.root.visible = true;
      tabletopBoard.mesh.visible = false;
    } else if (settings.viewMode === VIEW_MODE.TABLETOP) {
      const dist = 42;
      const horiz = Math.cos(desktopTablePitch) * dist;
      const vert = Math.sin(desktopTablePitch) * dist;
      cameraRig.position.set(0, 0, 0);
      cameraRig.rotation.set(0, 0, 0);
      camera.position.set(Math.sin(desktopTableYaw) * horiz, vert, Math.cos(desktopTableYaw) * horiz);
      camera.lookAt(0, 0, 0.8);
      mazemanMesh.root.visible = true;
      tabletopBoard.mesh.visible = false;
    } else {
      cameraRig.position.set(pwp.x, 0, pwp.z);
      cameraRig.rotation.set(0, rigYaw, 0);
      camera.position.set(0, EYE_HEIGHT, 0);
      camera.rotation.set(desktopPitch, 0, 0);
      mazemanMesh.root.visible = false;
      tabletopBoard.mesh.visible = false;
    }
  }

  // Smooth Comfort Vignette fade when moving in First-Person
  const targetVig =
    settings.comfortVignette &&
    settings.viewMode === VIEW_MODE.FIRST_PERSON &&
    game.state === GAME_STATE.PLAYING &&
    game.player.moving
      ? 0.52
      : 0;
  vignetteAlpha += (targetVig - vignetteAlpha) * Math.min(1, dt * 8);
  vignetteMesh.material.opacity = vignetteAlpha;
  vignetteMesh.visible = vignetteAlpha > 0.01;

  // Throttle 2D Canvas HUD/Radar redraws to ~15 Hz for rock-solid Quest 3S framerate
  hudAccum += dt;
  if (hudAccum >= 0.065) {
    hudAccum = 0;
    if (currentXrSession) {
      const lookYaw = settings.viewMode === VIEW_MODE.FIRST_PERSON ? getHeadYaw() : null;
      if (wristHud.group.visible) wristHud.update(maze, game, t, lookYaw);
      if (tabletopBoard.mesh.visible) tabletopBoard.update(game, t);
    } else {
      updateDomHud(t);
    }
  }

  renderer.render(scene, camera);
});
