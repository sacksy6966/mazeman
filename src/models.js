// Mazeman — Procedural 3D Models, PBR Canvas Textures & Particle System
// Designed for crisp retro-industrial visuals and high frame rates on Meta Quest 3S.

import * as THREE from '../vendor/three/three.module.min.js';
import { TILE_SIZE, WALL_HEIGHT, BOT_STATE } from './config.js';
import { TILE } from './maze.js';

// ---------- Procedural Canvas Textures ----------

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createWallTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');

  // Brushed slate-gunmetal base
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3b4a64');
  grad.addColorStop(0.14, '#2a3549');
  grad.addColorStop(0.84, '#20293a');
  grad.addColorStop(1, '#171f2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal brushed metal streaks
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, 256, 1);
  }

  // Outer recessed bevel frame
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 16, 232, 200);
  ctx.strokeStyle = 'rgba(180,210,255,0.12)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 22, 220, 188);

  // Inner horizontal seam
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(14, 118, 228, 4);
  ctx.fillStyle = 'rgba(200,225,255,0.1)';
  ctx.fillRect(14, 122, 228, 2);

  // Recessed vent louvers in upper panel
  for (let i = 0; i < 4; i++) {
    const y = 46 + i * 16;
    ctx.fillStyle = '#0e1522';
    ctx.fillRect(46, y, 164, 7);
    ctx.fillStyle = 'rgba(120,165,220,0.12)';
    ctx.fillRect(46, y + 7, 164, 2);
  }

  // Corner rivets
  const rivets = [
    [28, 32], [228, 32], [28, 108], [228, 108],
    [28, 134], [228, 134], [28, 200], [228, 200],
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#111827';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rx - 1, ry - 1, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#586985';
    ctx.fill();
  }

  // Bottom caution kickplate stripe
  ctx.fillStyle = '#1a2230';
  ctx.fillRect(0, 222, 256, 34);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 228, 256, 22);
  ctx.clip();
  ctx.fillStyle = '#e5a910';
  ctx.fillRect(0, 228, 256, 22);
  ctx.fillStyle = '#161d29';
  for (let x = -40; x < 300; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 250);
    ctx.lineTo(x + 16, 250);
    ctx.lineTo(x + 30, 228);
    ctx.lineTo(x + 14, 228);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createFloorTexture(gridHex = 0x1e3a5f) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const gridCol = '#' + gridHex.toString(16).padStart(6, '0');

  ctx.fillStyle = '#121926';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle tile inner plate
  ctx.fillStyle = '#182132';
  ctx.fillRect(10, 10, 236, 236);

  // Crisp glowing recess border
  ctx.strokeStyle = gridCol;
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 248, 248);

  // Cross industrial diamond grating pattern
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 3;
  for (let y = 28; y < 236; y += 32) {
    for (let x = 28; x < 236; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x - 7, y);
      ctx.lineTo(x + 7, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 16, y - 7);
      ctx.lineTo(x + 16, y + 7);
      ctx.stroke();
    }
  }

  // Faint center bolt-lane markers
  ctx.fillStyle = 'rgba(180,220,255,0.06)';
  ctx.fillRect(124, 18, 8, 220);
  ctx.fillRect(18, 124, 220, 8);

  // Corner bolts
  for (const [bx, by] of [[22, 22], [234, 22], [22, 234], [234, 234]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0f18';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function createTreadTexture() {
  const c = makeCanvas(64, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = '#333b4a';
    ctx.fillRect(4, y + 2, 56, 9);
    ctx.fillStyle = '#0d1016';
    ctx.fillRect(4, y + 11, 56, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createHazardTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#111827';
  for (let i = -128; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 128);
    ctx.lineTo(i + 16, 128);
    ctx.lineTo(i + 144, 0);
    ctx.lineTo(i + 128, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ---------- Maze World Builder ----------

export function buildMazeWorld(maze, theme) {
  const group = new THREE.Group();
  const wallTex = createWallTexture();
  const floorTex = createFloorTexture(theme.floorGrid);
  const hazardTex = createHazardTexture();

  // Floor tiles using InstancedMesh
  const floorPositions = [];
  const bayPositions = [];
  const wallPositions = [];

  for (let z = 0; z < maze.height; z++) {
    for (let x = 0; x < maze.width; x++) {
      const t = maze.getTile(x, z);
      const wp = maze.gridToWorld(x, z, TILE_SIZE);
      if (t === TILE.WALL) {
        wallPositions.push(wp);
      } else if (t === TILE.FLOOR || t === TILE.TUNNEL || t === TILE.GATE) {
        floorPositions.push(wp);
      } else if (t === TILE.BAY) {
        bayPositions.push(wp);
      }
    }
  }

  // Floor geometry
  const floorGeo = new THREE.BoxGeometry(TILE_SIZE, 0.2, TILE_SIZE);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.62,
    metalness: 0.35,
  });
  const floorMesh = new THREE.InstancedMesh(floorGeo, floorMat, floorPositions.length);
  const dummy = new THREE.Object3D();
  floorPositions.forEach((wp, i) => {
    dummy.position.set(wp.x, -0.1, wp.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    floorMesh.setMatrixAt(i, dummy.matrix);
  });
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Assembly Bay floor (glowing hazard plate)
  const bayFloorMat = new THREE.MeshStandardMaterial({
    color: 0x2b1f14,
    emissive: 0x451a03,
    emissiveIntensity: 0.55,
    map: hazardTex,
    roughness: 0.5,
    metalness: 0.5,
  });
  const bayFloorMesh = new THREE.InstancedMesh(floorGeo, bayFloorMat, bayPositions.length);
  bayPositions.forEach((wp, i) => {
    dummy.position.set(wp.x, -0.09, wp.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bayFloorMesh.setMatrixAt(i, dummy.matrix);
  });
  group.add(bayFloorMesh);

  // Solid base plinth beneath the maze (looks awesome in Tabletop Diorama view!)
  const mazeWorldW = maze.width * TILE_SIZE;
  const mazeWorldD = maze.height * TILE_SIZE;
  const plinthGeo = new THREE.BoxGeometry(mazeWorldW + 1.4, 1.3, mazeWorldD + 1.4);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x101725,
    roughness: 0.55,
    metalness: 0.65,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.set(0, -0.86, 0);
  group.add(plinth);

  // Glowing perimeter trim frame around plinth (tabletop holo-cabinet look)
  const frameMat = new THREE.MeshStandardMaterial({
    color: theme.wallTrim,
    emissive: theme.wallTrim,
    emissiveIntensity: 1.0,
    roughness: 0.3,
    metalness: 0.2,
  });
  const railH = 0.24;
  const railT = 0.35;
  const railFBGeo = new THREE.BoxGeometry(mazeWorldW + 1.9, railH, railT);
  const railLRGeo = new THREE.BoxGeometry(railT, railH, mazeWorldD + 1.9);
  const rNorth = new THREE.Mesh(railFBGeo, frameMat);
  rNorth.position.set(0, -0.35, -(mazeWorldD + 1.4) / 2);
  const rSouth = new THREE.Mesh(railFBGeo, frameMat);
  rSouth.position.set(0, -0.35, (mazeWorldD + 1.4) / 2);
  const rWest = new THREE.Mesh(railLRGeo, frameMat);
  rWest.position.set(-(mazeWorldW + 1.4) / 2, -0.35, 0);
  const rEast = new THREE.Mesh(railLRGeo, frameMat);
  rEast.position.set((mazeWorldW + 1.4) / 2, -0.35, 0);
  group.add(rNorth, rSouth, rWest, rEast);

  // Wall blocks (InstancedMesh)
  const wallGeo = new THREE.BoxGeometry(TILE_SIZE * 0.99, WALL_HEIGHT, TILE_SIZE * 0.99);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.5,
    metalness: 0.55,
  });
  const wallMesh = new THREE.InstancedMesh(wallGeo, wallMat, wallPositions.length);
  wallPositions.forEach((wp, i) => {
    dummy.position.set(wp.x, WALL_HEIGHT / 2, wp.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wallMesh.setMatrixAt(i, dummy.matrix);
  });
  wallMesh.castShadow = false;
  wallMesh.receiveShadow = true;
  group.add(wallMesh);

  // Neon top cap trim on every wall block for unmistakable silhouette in VR & Tabletop
  const capGeo = new THREE.BoxGeometry(TILE_SIZE * 1.01, 0.14, TILE_SIZE * 1.01);
  const capMat = new THREE.MeshStandardMaterial({
    color: theme.wallTrim,
    emissive: theme.wallTrim,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.3,
  });
  const capMesh = new THREE.InstancedMesh(capGeo, capMat, wallPositions.length);
  wallPositions.forEach((wp, i) => {
    dummy.position.set(wp.x, WALL_HEIGHT + 0.04, wp.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    capMesh.setMatrixAt(i, dummy.matrix);
  });
  group.add(capMesh);

  // Assembly Bay laser barrier gate
  const gateWp = maze.gridToWorld(maze.bayGate.x, maze.bayGate.z, TILE_SIZE);
  const gateGroup = new THREE.Group();
  gateGroup.position.set(gateWp.x, 0, gateWp.z);
  const gateBarGeo = new THREE.CylinderGeometry(0.08, 0.08, TILE_SIZE * 0.98, 12);
  gateBarGeo.rotateZ(Math.PI / 2);
  const gateBarMat = new THREE.MeshStandardMaterial({
    color: 0xffb703,
    emissive: 0xff9f1c,
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0.85,
  });
  const gateBars = [];
  for (let i = 0; i < 3; i++) {
    const bar = new THREE.Mesh(gateBarGeo, gateBarMat);
    bar.position.y = 0.55 + i * 0.68;
    gateGroup.add(bar);
    gateBars.push(bar);
  }
  const gatePanelGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.95, WALL_HEIGHT * 0.85);
  const gatePanelMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const gatePanel = new THREE.Mesh(gatePanelGeo, gatePanelMat);
  gatePanel.position.y = WALL_HEIGHT * 0.44;
  gateGroup.add(gatePanel);
  group.add(gateGroup);

  // Overhead industrial gantry arches spanning across the foundry (high & airy so zero claustrophobia)
  const archMat = new THREE.MeshStandardMaterial({
    color: 0x263246,
    roughness: 0.6,
    metalness: 0.7,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffd166,
    emissiveIntensity: 1.3,
  });
  const archZs = [-18, -6, 6, 18];
  for (const az of archZs) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(mazeWorldW + 4, 0.55, 0.7), archMat);
    beam.position.set(0, WALL_HEIGHT + 5.8, az);
    group.add(beam);

    // Side pillars outside the walls
    const pillarGeo = new THREE.BoxGeometry(0.9, WALL_HEIGHT + 6.5, 0.9);
    const pLeft = new THREE.Mesh(pillarGeo, archMat);
    pLeft.position.set(-(mazeWorldW / 2 + 1.8), (WALL_HEIGHT + 6.5) / 2 - 0.5, az);
    const pRight = new THREE.Mesh(pillarGeo, archMat);
    pRight.position.set(mazeWorldW / 2 + 1.8, (WALL_HEIGHT + 6.5) / 2 - 0.5, az);
    group.add(pLeft, pRight);

    // Warm industrial strip lamps underneath
    for (const lx of [-13, 0, 13]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 0.4), lampMat);
      strip.position.set(lx, WALL_HEIGHT + 5.45, az);
      group.add(strip);
    }
  }

  // Animated Warp Tunnel Portal Rings on both ends of row 9
  const tunnelPortals = [];
  const portalGeo = new THREE.TorusGeometry(TILE_SIZE * 0.46, 0.14, 12, 28);
  portalGeo.rotateY(Math.PI / 2);
  const portalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const portalInnerGeo = new THREE.CircleGeometry(TILE_SIZE * 0.42, 24);
  portalInnerGeo.rotateY(Math.PI / 2);
  const portalInnerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  for (const side of [-1, 1]) {
    const gx = side === -1 ? -0.45 : maze.width - 0.55;
    const wp = maze.gridToWorld(gx, maze.tunnelRow, TILE_SIZE);
    const pGroup = new THREE.Group();
    pGroup.position.set(wp.x, 1.35, wp.z);
    const ring = new THREE.Mesh(portalGeo, portalMat);
    const disc = new THREE.Mesh(portalInnerGeo, portalInnerMat);
    pGroup.add(ring, disc);
    group.add(pGroup);
    tunnelPortals.push({ group: pGroup, ring, disc });
  }

  return {
    group,
    capMat,
    frameMat,
    gateBars,
    gatePanel,
    tunnelPortals,
    wallTex,
    floorTex,
    hazardTex,
    applyTheme(newTheme) {
      capMat.color.setHex(newTheme.wallTrim);
      capMat.emissive.setHex(newTheme.wallTrim);
      frameMat.color.setHex(newTheme.wallTrim);
      frameMat.emissive.setHex(newTheme.wallTrim);
      const newFloorTex = createFloorTexture(newTheme.floorGrid);
      floorMat.map?.dispose();
      floorMat.map = newFloorTex;
      floorMat.needsUpdate = true;
    },
  };
}

// ---------- Pellets & Power Cores ----------

export function buildPickups(maze) {
  const group = new THREE.Group();
  const pelletMap = new Map();
  const normalPellets = [];
  const powerCores = [];

  const boltGeo = new THREE.OctahedronGeometry(0.24, 1);
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: 0xffb703,
    emissiveIntensity: 1.05,
    roughness: 0.22,
    metalness: 0.45,
  });

  const coreGeo = new THREE.IcosahedronGeometry(0.46, 1);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.15,
    metalness: 0.3,
  });
  const coreRingGeo = new THREE.TorusGeometry(0.64, 0.06, 8, 24);
  const coreRingMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.2,
  });

  const dummy = new THREE.Object3D();

  // Separate normal bolts (InstancedMesh) and Power Cores (individual animated groups)
  const normalList = maze.pellets.filter((p) => !p.isPower);
  const powerList = maze.pellets.filter((p) => p.isPower);

  const boltInst = new THREE.InstancedMesh(boltGeo, boltMat, normalList.length);
  normalList.forEach((p, i) => {
    const wp = maze.gridToWorld(p.x, p.z, TILE_SIZE);
    dummy.position.set(wp.x, 0.95, wp.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    boltInst.setMatrixAt(i, dummy.matrix);
    const key = `${p.x},${p.z}`;
    const entry = { x: p.x, z: p.z, wx: wp.x, wz: wp.z, isPower: false, index: i, eaten: false };
    normalPellets.push(entry);
    pelletMap.set(key, entry);
  });
  group.add(boltInst);

  powerList.forEach((p) => {
    const wp = maze.gridToWorld(p.x, p.z, TILE_SIZE);
    const cg = new THREE.Group();
    cg.position.set(wp.x, 1.15, wp.z);
    const core = new THREE.Mesh(coreGeo, coreMat);
    const ring1 = new THREE.Mesh(coreRingGeo, coreRingMat);
    const ring2 = new THREE.Mesh(coreRingGeo, coreRingMat);
    ring2.rotation.x = Math.PI / 2;
    cg.add(core, ring1, ring2);
    group.add(cg);

    const key = `${p.x},${p.z}`;
    const entry = {
      x: p.x, z: p.z, wx: wp.x, wz: wp.z, isPower: true, eaten: false,
      group: cg, core, ring1, ring2,
    };
    powerCores.push(entry);
    pelletMap.set(key, entry);
  });

  // Bonus Turbo Gear (hidden until threshold)
  const bonusGroup = buildBonusGearMesh();
  const bwp = maze.gridToWorld(maze.bonusSpawn.x, maze.bonusSpawn.z, TILE_SIZE);
  bonusGroup.position.set(bwp.x, 1.1, bwp.z);
  bonusGroup.visible = false;
  group.add(bonusGroup);

  return {
    group,
    pelletMap,
    normalPellets,
    powerCores,
    boltInst,
    bonusGroup,
    resetAll() {
      normalPellets.forEach((p) => {
        p.eaten = false;
        dummy.position.set(p.wx, 0.95, p.wz);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        boltInst.setMatrixAt(p.index, dummy.matrix);
      });
      boltInst.instanceMatrix.needsUpdate = true;

      powerCores.forEach((p) => {
        p.eaten = false;
        p.group.visible = true;
      });
      bonusGroup.visible = false;
    },
    consume(entry) {
      if (!entry || entry.eaten) return false;
      entry.eaten = true;
      if (entry.isPower) {
        entry.group.visible = false;
      } else {
        dummy.position.set(entry.wx, -50, entry.wz);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        boltInst.setMatrixAt(entry.index, dummy.matrix);
        boltInst.instanceMatrix.needsUpdate = true;
      }
      return true;
    },
    update(time) {
      const bob = Math.sin(time * 3.2) * 0.1;
      for (let i = 0; i < normalPellets.length; i++) {
        const p = normalPellets[i];
        if (p.eaten) continue;
        dummy.position.set(p.wx, 0.95 + Math.sin(time * 3 + i * 0.35) * 0.08, p.wz);
        dummy.rotation.set(0, time * 1.8 + i * 0.25, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        boltInst.setMatrixAt(p.index, dummy.matrix);
      }
      boltInst.instanceMatrix.needsUpdate = true;

      for (const c of powerCores) {
        if (c.eaten) continue;
        c.group.position.y = 1.18 + bob * 1.4;
        const pulse = 1 + Math.sin(time * 7.5) * 0.12;
        c.core.scale.setScalar(pulse);
        c.ring1.rotation.y = time * 2.6;
        c.ring1.rotation.z = time * 1.2;
        c.ring2.rotation.x = Math.PI / 2 + time * 1.9;
        c.ring2.rotation.y = -time * 2.2;
      }

      if (bonusGroup.visible) {
        bonusGroup.position.y = 1.15 + Math.sin(time * 4.5) * 0.16;
        bonusGroup.rotation.y = time * 2.2;
      }
    },
  };
}

function buildBonusGearMesh() {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.85,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 10, 16), goldMat);
  g.add(ring);
  const toothGeo = new THREE.BoxGeometry(0.18, 0.22, 0.24);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const t = new THREE.Mesh(toothGeo, goldMat);
    t.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0);
    t.rotation.z = a;
    g.add(t);
  }
  const center = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), coreMat);
  g.add(center);
  return g;
}

// ---------- Mazeman Player Avatar ----------

export function buildMazemanMesh() {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffd60a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.45,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    metalness: 0.3,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    roughness: 0.15,
    metalness: 0.4,
  });
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.85,
  });

  const radius = 0.72;

  // Upper jaw hemisphere (opens upward around X axis)
  const upperGroup = new THREE.Group();
  const upperGeo = new THREE.SphereGeometry(radius, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const upperShell = new THREE.Mesh(upperGeo, bodyMat);
  upperGroup.add(upperShell);

  const upperCap = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.98, 22), innerMat);
  upperCap.rotation.x = Math.PI / 2;
  upperCap.position.y = -0.05;
  upperGroup.add(upperCap);

  // Armored headlamp visor across front (-Z in local space!)
  const visorGeo = new THREE.BoxGeometry(radius * 0.96, 0.22, 0.22);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.36, -radius * 0.78);
  upperGroup.add(visor);

  // Cute brow ridge
  const brow = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.1, 0.08, 0.26), boltMat);
  brow.position.set(0, 0.5, -radius * 0.76);
  upperGroup.add(brow);

  // Side ear hinge bolts
  const earGeo = new THREE.CylinderGeometry(0.18, 0.18, radius * 2.16, 12);
  earGeo.rotateZ(Math.PI / 2);
  const ears = new THREE.Mesh(earGeo, boltMat);
  root.add(ears);

  // Lower jaw hemisphere
  const lowerGroup = new THREE.Group();
  const lowerGeo = new THREE.SphereGeometry(radius, 22, 14, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54);
  const lowerShell = new THREE.Mesh(lowerGeo, bodyMat);
  lowerGroup.add(lowerShell);

  const lowerCap = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.98, 22), innerMat);
  lowerCap.rotation.x = -Math.PI / 2;
  lowerCap.position.y = 0.05;
  lowerGroup.add(lowerCap);

  root.add(upperGroup, lowerGroup);

  // Glowing ground beacon halo (makes Mazeman pop in Tabletop view!)
  const haloGeo = new THREE.RingGeometry(0.76, 0.96, 28);
  haloGeo.rotateX(-Math.PI / 2);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.position.y = -0.78;
  root.add(halo);

  // Soft golden aura light (disabled/low cost on Quest)
  root.position.y = 0.88;

  return {
    root,
    upperGroup,
    lowerGroup,
    visorMat,
    bodyMat,
    halo,
    update(time, moving, powered, dyingProgress = 0) {
      if (dyingProgress > 0) {
        // Dramatic jaw-open spin shutdown
        upperGroup.rotation.x = -Math.min(1.45, dyingProgress * 2.2);
        lowerGroup.rotation.x = Math.min(1.45, dyingProgress * 2.2);
        const s = Math.max(0.01, 1 - Math.max(0, (dyingProgress - 0.35) / 0.65));
        root.scale.setScalar(s);
        root.position.y = 0.88 + Math.sin(dyingProgress * Math.PI) * 0.4;
        return;
      }
      root.scale.setScalar(1);
      const chomp = moving ? (Math.sin(time * 15) * 0.5 + 0.5) * 0.52 : 0.14;
      upperGroup.rotation.x = -chomp;
      lowerGroup.rotation.x = chomp;
      root.position.y = 0.88 + (moving ? Math.abs(Math.sin(time * 15)) * 0.08 : Math.sin(time * 3) * 0.04);

      if (powered) {
        visorMat.color.setHex(0xffffff);
        visorMat.emissive.setHex(0x38bdf8);
        visorMat.emissiveIntensity = 2.0 + Math.sin(time * 18) * 0.6;
        halo.material.color.setHex(0x38bdf8);
      } else {
        visorMat.color.setHex(0x38bdf8);
        visorMat.emissive.setHex(0x0ea5e9);
        visorMat.emissiveIntensity = 1.3;
        halo.material.color.setHex(0xfacc15);
      }
    },
  };
}

// ---------- Rogue Robot Builders (DISTINCTLY NOT GHOSTS!) ----------

let sharedTreadTex = null;

export function buildRobotMesh(def) {
  if (!sharedTreadTex) sharedTreadTex = createTreadTexture();

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group(); // Hidden when SCRAPPED
  root.add(bodyGroup);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: def.color,
    emissive: def.color,
    emissiveIntensity: 0.22,
    roughness: 0.36,
    metalness: 0.62,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2534,
    roughness: 0.55,
    metalness: 0.78,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.35,
    metalness: 0.85,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: def.visor,
    emissive: def.visor,
    emissiveIntensity: 1.85,
    roughness: 0.12,
  });
  const treadMat = new THREE.MeshStandardMaterial({
    map: sharedTreadTex,
    roughness: 0.88,
    metalness: 0.15,
  });

  // --- Dual Tank Treads (Unmistakably mechanical!) ---
  const treadGeo = new THREE.BoxGeometry(0.32, 0.44, 1.18);
  const leftTread = new THREE.Mesh(treadGeo, treadMat);
  leftTread.position.set(-0.56, 0.24, 0);
  const rightTread = new THREE.Mesh(treadGeo, treadMat);
  rightTread.position.set(0.56, 0.24, 0);
  bodyGroup.add(leftTread, rightTread);

  // Brass axle wheels protruding on sides of treads
  const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.38, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const sx of [-0.56, 0.56]) {
    for (const wz of [-0.36, 0, 0.36]) {
      const w = new THREE.Mesh(wheelGeo, steelMat);
      w.position.set(sx, 0.22, wz);
      bodyGroup.add(w);
    }
  }

  // Chassis base axle plate
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.86), darkMetalMat);
  chassis.position.set(0, 0.34, 0);
  bodyGroup.add(chassis);

  // --- Armored Torso ---
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.84, 0.82), primaryMat);
  torso.position.set(0, 0.9, 0);
  bodyGroup.add(torso);

  // Chest vent grille & glowing power bar
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.32, 0.1), darkMetalMat);
  grille.position.set(0, 0.78, -0.4);
  const chestBar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.12), visorMat);
  chestBar.position.set(0, 0.82, -0.41);
  bodyGroup.add(grille, chestBar);

  // Shoulder pauldrons
  const pauldronGeo = new THREE.BoxGeometry(0.32, 0.3, 0.66);
  const pLeft = new THREE.Mesh(pauldronGeo, steelMat);
  pLeft.position.set(-0.66, 1.18, 0);
  const pRight = new THREE.Mesh(pauldronGeo, steelMat);
  pRight.position.set(0.66, 1.18, 0);
  bodyGroup.add(pLeft, pRight);

  // --- Articulated Mechanical Arms ---
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.72, 1.05, 0);
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.72, 1.05, 0);

  const armUpperGeo = new THREE.BoxGeometry(0.2, 0.56, 0.22);
  const clawGeo = new THREE.BoxGeometry(0.26, 0.18, 0.34);
  const lArm = new THREE.Mesh(armUpperGeo, darkMetalMat);
  lArm.position.set(0, -0.22, -0.14);
  lArm.rotation.x = 0.5;
  const lClaw = new THREE.Mesh(clawGeo, steelMat);
  lClaw.position.set(0, -0.36, -0.38);
  leftArmPivot.add(lArm, lClaw);

  const rArm = new THREE.Mesh(armUpperGeo, darkMetalMat);
  rArm.position.set(0, -0.22, -0.14);
  rArm.rotation.x = 0.5;
  const rClaw = new THREE.Mesh(clawGeo, steelMat);
  rClaw.position.set(0, -0.36, -0.38);
  rightArmPivot.add(rArm, rClaw);
  bodyGroup.add(leftArmPivot, rightArmPivot);

  // --- Distinct Head & Visor per Robot ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54, 0);
  bodyGroup.add(headGroup);

  const spinners = []; // Animated spinning beacons/gears/dishes

  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.48, 0.68), primaryMat);
  headGroup.add(headBox);

  // Dark recessed visor housing on front (-Z)
  const visorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.24, 0.12), darkMetalMat);
  visorHousing.position.set(0, 0.02, -0.32);
  headGroup.add(visorHousing);

  if (def.bodyStyle === 'tank') {
    // RIVET: Angry twin angled visor slits + twin shoulder exhaust stacks
    const slitGeo = new THREE.BoxGeometry(0.26, 0.1, 0.12);
    const lSlit = new THREE.Mesh(slitGeo, visorMat);
    lSlit.position.set(-0.17, 0.03, -0.36);
    lSlit.rotation.z = -0.22;
    const rSlit = new THREE.Mesh(slitGeo, visorMat);
    rSlit.position.set(0.17, 0.03, -0.36);
    rSlit.rotation.z = 0.22;
    headGroup.add(lSlit, rSlit);

    const pipeGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.62, 8);
    const p1 = new THREE.Mesh(pipeGeo, steelMat);
    p1.position.set(-0.36, 1.62, 0.34);
    const p2 = new THREE.Mesh(pipeGeo, steelMat);
    p2.position.set(0.36, 1.62, 0.34);
    bodyGroup.add(p1, p2);

    // Armored brow plate
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.24), steelMat);
    brow.position.set(0, 0.24, -0.28);
    headGroup.add(brow);
  } else if (def.bodyStyle === 'loader') {
    // CLANK: Rotating amber warning beacon dome + wide scanner visor
    const wideVisor = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.12), visorMat);
    wideVisor.position.set(0, 0.02, -0.36);
    headGroup.add(wideVisor);

    const beaconPivot = new THREE.Group();
    beaconPivot.position.set(0, 0.36, 0);
    const dome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.24, 12),
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xff9f1c,
        emissiveIntensity: 1.6,
        transparent: true,
        opacity: 0.9,
      })
    );
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.08), steelMat);
    bar.position.y = 0.12;
    beaconPivot.add(dome, bar);
    headGroup.add(beaconPivot);
    spinners.push({ obj: beaconPivot, speed: 6.5, axis: 'y' });
  } else if (def.bodyStyle === 'relay') {
    // SPARK: Twin spinning dish antennae + twin bright oval eyes
    const eyeGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.12, 12);
    eyeGeo.rotateX(Math.PI / 2);
    const lEye = new THREE.Mesh(eyeGeo, visorMat);
    lEye.position.set(-0.18, 0.02, -0.36);
    const rEye = new THREE.Mesh(eyeGeo, visorMat);
    rEye.position.set(0.18, 0.02, -0.36);
    headGroup.add(lEye, rEye);

    const stalkGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.42, 6);
    const dishGeo = new THREE.TorusGeometry(0.14, 0.04, 6, 12);
    for (const sx of [-0.28, 0.28]) {
      const ant = new THREE.Group();
      ant.position.set(sx, 0.38, 0);
      const stalk = new THREE.Mesh(stalkGeo, steelMat);
      const dish = new THREE.Mesh(dishGeo, visorMat);
      dish.position.y = 0.24;
      ant.add(stalk, dish);
      headGroup.add(ant);
      spinners.push({ obj: ant, speed: sx < 0 ? 5.2 : -5.2, axis: 'y' });
    }
  } else {
    // SPROCKET: Spinning toothed cog collar + single cyclops iris lens
    const irisOuter = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.04, 8, 16),
      steelMat
    );
    irisOuter.position.set(0, 0.02, -0.39);
    const irisCore = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), visorMat);
    irisCore.position.set(0, 0.02, -0.38);
    headGroup.add(irisOuter, irisCore);

    const cogGroup = new THREE.Group();
    cogGroup.position.set(0, -0.26, 0);
    const cogRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.06, 6, 14),
      steelMat
    );
    cogRing.rotation.x = Math.PI / 2;
    cogGroup.add(cogRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.16), primaryMat);
      tooth.position.set(Math.cos(a) * 0.64, 0, Math.sin(a) * 0.64);
      tooth.rotation.y = -a;
      cogGroup.add(tooth);
    }
    headGroup.add(cogGroup);
    spinners.push({ obj: cogGroup, speed: 3.4, axis: 'y' });
  }

  // --- Scrapped State: Hovering Core Drone (NO ghost sheet!) ---
  const droneGroup = new THREE.Group();
  droneGroup.visible = false;
  droneGroup.position.y = 1.2;
  const droneCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.3, 1),
    new THREE.MeshStandardMaterial({
      color: def.visor,
      emissive: def.visor,
      emissiveIntensity: 2.0,
      roughness: 0.15,
    })
  );
  const droneRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.055, 8, 18),
    steelMat
  );
  droneRing.rotation.x = Math.PI / 2;
  const rotorPivot = new THREE.Group();
  rotorPivot.position.y = 0.36;
  const bladeGeo = new THREE.BoxGeometry(1.15, 0.03, 0.12);
  const b1 = new THREE.Mesh(bladeGeo, darkMetalMat);
  const b2 = new THREE.Mesh(bladeGeo, darkMetalMat);
  b2.rotation.y = Math.PI / 2;
  rotorPivot.add(b1, b2);
  droneGroup.add(droneCore, droneRing, rotorPivot);
  root.add(droneGroup);

  // Subtle colored base shadow-ring for high Tabletop visibility
  const baseRingMat = new THREE.MeshBasicMaterial({
    color: def.color,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.94, 24), baseRingMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.05;
  root.add(baseRing);

  return {
    root,
    bodyGroup,
    headGroup,
    droneGroup,
    rotorPivot,
    leftArmPivot,
    rightArmPivot,
    primaryMat,
    visorMat,
    baseRingMat,
    def,
    spinners,
    update(time, state, isFlashing, moving) {
      if (state === BOT_STATE.SCRAPPED) {
        bodyGroup.visible = false;
        droneGroup.visible = true;
        droneGroup.position.y = 1.25 + Math.sin(time * 12) * 0.14;
        rotorPivot.rotation.y = time * 26;
        droneCore.rotation.y = time * 5;
        baseRingMat.color.setHex(0xffffff);
        baseRingMat.opacity = 0.25;
        return;
      }

      bodyGroup.visible = true;
      droneGroup.visible = false;

      // Spinners always rotate
      for (const s of spinners) {
        s.obj.rotation[s.axis] = time * s.speed * (state === BOT_STATE.VULNERABLE ? 2.4 : 1);
      }

      if (state === BOT_STATE.VULNERABLE) {
        // Short-circuited flashing ice-blue / white hazard look!
        const flashWhite = isFlashing && Math.floor(time * 10) % 2 === 0;
        const c = flashWhite ? 0xffffff : 0x38bdf8;
        primaryMat.color.setHex(c);
        primaryMat.emissive.setHex(flashWhite ? 0x93c5fd : 0x0284c7);
        primaryMat.emissiveIntensity = flashWhite ? 1.15 : 0.72;
        visorMat.color.setHex(flashWhite ? 0xef4444 : 0xe0f2fe);
        visorMat.emissive.setHex(flashWhite ? 0xef4444 : 0x38bdf8);
        baseRingMat.color.setHex(c);
        baseRingMat.opacity = 0.6;

        // Panic tilt & jitter wobble
        bodyGroup.rotation.z = Math.sin(time * 24) * 0.08;
        bodyGroup.rotation.x = -0.14;
        bodyGroup.position.y = Math.abs(Math.sin(time * 14)) * 0.07;
        leftArmPivot.rotation.x = -0.8 + Math.sin(time * 22) * 0.25;
        rightArmPivot.rotation.x = -0.8 - Math.sin(time * 22) * 0.25;
      } else {
        // Restore signature industrial robot paint
        primaryMat.color.setHex(def.color);
        primaryMat.emissive.setHex(def.color);
        primaryMat.emissiveIntensity = 0.22;
        visorMat.color.setHex(def.visor);
        visorMat.emissive.setHex(def.visor);
        baseRingMat.color.setHex(def.color);
        baseRingMat.opacity = 0.45;

        bodyGroup.rotation.z = moving ? Math.sin(time * 9) * 0.035 : 0;
        bodyGroup.rotation.x = moving ? 0.05 : 0;
        bodyGroup.position.y = moving ? Math.abs(Math.sin(time * 11)) * 0.055 : 0;
        const armSwing = moving ? Math.sin(time * 11) * 0.35 : 0;
        leftArmPivot.rotation.x = armSwing;
        rightArmPivot.rotation.x = -armSwing;
      }
    },
  };
}

// ---------- Spark & Debris Particle Burst System ----------

export class ParticleSystem {
  constructor(parentGroup, maxParticles = 140) {
    this.max = maxParticles;
    this.particles = [];
    const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.inst = new THREE.InstancedMesh(geo, mat, maxParticles);
    this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();

    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({ alive: false, life: 0, maxLife: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, s: 1 });
      this.dummy.position.set(0, -50, 0);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.inst.setMatrixAt(i, this.dummy.matrix);
      this.inst.setColorAt(i, this.color.setHex(0xffffff));
    }
    this.inst.instanceMatrix.needsUpdate = true;
    parentGroup.add(this.inst);
  }

  burst(wx, wy, wz, hexColor, count = 18, speed = 5.5) {
    let spawned = 0;
    for (let i = 0; i < this.max && spawned < count; i++) {
      const p = this.particles[i];
      if (p.alive) continue;
      p.alive = true;
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.42;
      p.x = wx;
      p.y = wy;
      p.z = wz;
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.9) * speed;
      p.vx = Math.cos(a) * sp;
      p.vy = 2.0 + Math.random() * speed * 0.9;
      p.vz = Math.sin(a) * sp;
      p.s = 0.7 + Math.random() * 1.1;
      this.inst.setColorAt(i, this.color.setHex(hexColor));
      spawned++;
    }
    if (this.inst.instanceColor) this.inst.instanceColor.needsUpdate = true;
  }

  update(dt) {
    let anyChanged = false;
    for (let i = 0; i < this.max; i++) {
      const p = this.particles[i];
      if (!p.alive) continue;
      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.alive = false;
        this.dummy.position.set(0, -50, 0);
        this.dummy.scale.set(0.001, 0.001, 0.001);
        this.dummy.updateMatrix();
        this.inst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vy -= 12.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy = Math.abs(p.vy) * 0.4;
      }
      const k = 1 - p.life / p.maxLife;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.life * 8, p.life * 6, 0);
      this.dummy.scale.setScalar(Math.max(0.01, p.s * k));
      this.dummy.updateMatrix();
      this.inst.setMatrixAt(i, this.dummy.matrix);
    }
    if (anyChanged) this.inst.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Floating 3D Score Popups ----------

export class FloatingTextManager {
  constructor(parentGroup) {
    this.parent = parentGroup;
    this.items = [];
  }

  spawn(text, wx, wy, wz, color = '#facc15') {
    const c = makeCanvas(256, 96);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 96);
    ctx.font = 'bold 54px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(text, 128, 48);
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 48);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(wx, wy, wz);
    sprite.scale.set(2.4, 0.9, 1);
    sprite.renderOrder = 20;
    this.parent.add(sprite);
    this.items.push({ sprite, tex, mat, life: 0, maxLife: 1.05 });
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life += dt;
      it.sprite.position.y += dt * 1.9;
      it.mat.opacity = Math.max(0, 1 - Math.pow(it.life / it.maxLife, 1.8));
      if (it.life >= it.maxLife) {
        this.parent.remove(it.sprite);
        it.tex.dispose();
        it.mat.dispose();
        this.items.splice(i, 1);
      }
    }
  }

  clear() {
    for (const it of this.items) {
      this.parent.remove(it.sprite);
      it.tex.dispose();
      it.mat.dispose();
    }
    this.items = [];
  }
}
