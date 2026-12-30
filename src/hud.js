// Mazeman — Diegetic VR Radar Wrist Panel, Tabletop Holo-Scoreboard & Minimap Renderer

import * as THREE from '../vendor/three/three.module.min.js';
import { BOT_STATE, DIR_ANGLE } from './config.js';
import { TILE } from './maze.js';

export function drawMinimap(ctx, w, h, maze, game, time, lookYaw = null) {
  ctx.clearRect(0, 0, w, h);

  // Dark translucent glass background
  ctx.fillStyle = 'rgba(10, 17, 30, 0.88)';
  ctx.fillRect(0, 0, w, h);

  const cellW = w / maze.width;
  const cellH = h / maze.height;

  // Draw walls & Assembly Bay
  for (let z = 0; z < maze.height; z++) {
    for (let x = 0; x < maze.width; x++) {
      const t = maze.getTile(x, z);
      if (t === TILE.WALL) {
        ctx.fillStyle = game.levelParams.theme.accentCss;
        ctx.globalAlpha = 0.42;
        ctx.fillRect(x * cellW + 0.5, z * cellH + 0.5, cellW - 1, cellH - 1);
        ctx.globalAlpha = 1;
      } else if (t === TILE.GATE) {
        ctx.fillStyle = '#ffb703';
        ctx.fillRect(x * cellW, z * cellH + cellH * 0.35, cellW, cellH * 0.3);
      } else if (t === TILE.BAY) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
        ctx.fillRect(x * cellW, z * cellH, cellW, cellH);
      }
    }
  }

  // Draw remaining Energy Bolts & Power Cores
  const pulse = 0.75 + Math.sin(time * 7) * 0.25;
  for (const p of game.pickups.normalPellets) {
    if (p.eaten) continue;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc((p.x + 0.5) * cellW, (p.z + 0.5) * cellH, Math.max(1.3, cellW * 0.14), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const c of game.pickups.powerCores) {
    if (c.eaten) continue;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc((c.x + 0.5) * cellW, (c.z + 0.5) * cellH, Math.max(3, cellW * 0.34 * pulse), 0, Math.PI * 2);
    ctx.fill();
  }

  // Bonus gear
  if (game.bonusActive) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc((maze.bonusSpawn.x + 0.5) * cellW, (maze.bonusSpawn.z + 0.5) * cellH, cellW * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rogue Robots (square mechanical icon — NOT ghosts!)
  for (const bot of game.bots) {
    const bx = (bot.gx + 0.5) * cellW;
    const bz = (bot.gz + 0.5) * cellH;
    const r = Math.max(3.6, cellW * 0.38);

    if (bot.state === BOT_STATE.SCRAPPED) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, bz, r * 0.65, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const flash = bot.state === BOT_STATE.VULNERABLE &&
        game.powerRemaining <= game.levelParams.warningTime &&
        Math.floor(time * 10) % 2 === 0;
      ctx.fillStyle = bot.state === BOT_STATE.VULNERABLE
        ? (flash ? '#ffffff' : '#38bdf8')
        : bot.def.cssColor;
      ctx.fillRect(bx - r, bz - r, r * 2, r * 2);
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx - r, bz - r, r * 2, r * 2);
    }
  }

  // Mazeman directional wedge marker
  const px = (game.player.gx + 0.5) * cellW;
  const pz = (game.player.gz + 0.5) * cellH;
  const pr = Math.max(4.2, cellW * 0.45);

  // Faint camera look-cone when in First-Person so player always sees exact facing direction!
  if (lookYaw !== null) {
    const lookAngle = -Math.PI / 2 - lookYaw;
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(lookAngle);
    const coneLen = cellW * 2.5;
    const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, coneLen);
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.48)');
    grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, coneLen, -0.45, 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const yaw = game.player.facing >= 0 ? DIR_ANGLE[game.player.facing] : 0;
  // Convert Three.js yaw (0=-Z=up, -PI/2=+X=right) to canvas angle (0=right, -PI/2=up)
  const canvasAngle = -Math.PI / 2 - yaw;
  const mouth = 0.45 + Math.sin(time * 12) * 0.2;

  ctx.save();
  ctx.translate(px, pz);
  ctx.rotate(canvasAngle);
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, pr, mouth, Math.PI * 2 - mouth);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Diegetic VR wrist radar (attached to left controller in First-Person VR)
export function createWristHud() {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 410;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.23), mat);

  // Subtle metallic frame behind the wrist panel
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.195, 0.245, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 })
  );
  frame.position.z = -0.008;

  const group = new THREE.Group();
  group.add(frame, mesh);

  return {
    group,
    update(maze, game, time, lookYaw = null) {
      ctx.clearRect(0, 0, 320, 410);
      ctx.fillStyle = 'rgba(8, 14, 26, 0.94)';
      ctx.fillRect(0, 0, 320, 410);
      ctx.strokeStyle = game.levelParams.theme.accentCss;
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 312, 402);

      // Header stats
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SCORE', 16, 26);
      ctx.textAlign = 'right';
      ctx.fillText(`LVL ${game.level}`, 304, 26);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(String(game.score).padStart(6, '0'), 16, 56);

      // Lives pips
      for (let i = 0; i < Math.max(0, game.lives); i++) {
        ctx.fillStyle = '#ffd60a';
        ctx.beginPath();
        ctx.arc(284 - i * 24, 47, 9, 0.45, Math.PI * 2 - 0.45);
        ctx.lineTo(284 - i * 24, 47);
        ctx.fill();
      }

      // Overcharge bar
      if (game.powerRemaining > 0) {
        const frac = Math.max(0, game.powerRemaining / game.levelParams.powerDuration);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.fillRect(16, 68, 288, 12);
        ctx.fillStyle = game.powerRemaining <= game.levelParams.warningTime && Math.floor(time * 10) % 2 === 0
          ? '#ffffff'
          : '#38bdf8';
        ctx.fillRect(16, 68, 288 * frac, 12);
      }

      // Embedded radar minimap with live look cone
      ctx.save();
      ctx.translate(22, 88);
      drawMinimap(ctx, 276, 286, maze, game, time, lookYaw);
      ctx.restore();

      // Quick exit / view footer hint
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('A/Grip: Pause & Exit  •  Y/B: View', 160, 394);
      ctx.textAlign = 'left';

      texture.needsUpdate = true;
    },
  };
}

// Floating holo-scoreboard positioned behind the Tabletop Diorama in VR
export function createTabletopBoard() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.295), mat);

  return {
    mesh,
    update(game, time) {
      ctx.clearRect(0, 0, 640, 160);
      ctx.fillStyle = 'rgba(8, 15, 28, 0.9)';
      ctx.fillRect(0, 0, 640, 160);
      ctx.strokeStyle = game.levelParams.theme.accentCss;
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, 632, 152);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('MAZEMAN', 24, 34);

      ctx.fillStyle = game.levelParams.theme.accentCss;
      ctx.textAlign = 'center';
      ctx.fillText(`SECTOR ${game.level}: ${game.levelParams.theme.name}`, 320, 34);

      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'right';
      ctx.fillText(`HI ${String(game.highScore).padStart(6, '0')}`, 616, 34);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 54px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(String(game.score).padStart(6, '0'), 24, 102);

      // Pellets counter
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`BOLTS ${game.pelletsRemaining}`, 360, 96);

      // Lives icons
      for (let i = 0; i < Math.max(0, game.lives); i++) {
        ctx.fillStyle = '#ffd60a';
        ctx.beginPath();
        ctx.arc(592 - i * 36, 86, 13, 0.45, Math.PI * 2 - 0.45);
        ctx.lineTo(592 - i * 36, 86);
        ctx.fill();
      }

      // Status / Overcharge strip
      if (game.powerRemaining > 0) {
        const frac = Math.max(0, game.powerRemaining / game.levelParams.powerDuration);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.fillRect(24, 122, 592, 18);
        const flash = game.powerRemaining <= game.levelParams.warningTime && Math.floor(time * 10) % 2 === 0;
        ctx.fillStyle = flash ? '#ffffff' : '#38bdf8';
        ctx.fillRect(24, 122, 592 * frac, 18);
      } else if (game.state === 'COUNTDOWN') {
        ctx.fillStyle = '#facc15';
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('SYSTEMS ONLINE — GET READY!', 320, 140);
      } else if (game.state === 'LEVEL_CLEAR') {
        ctx.fillStyle = '#34d399';
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('SECTOR CLEARED!', 320, 140);
      } else if (game.state === 'GAME_OVER') {
        ctx.fillStyle = '#ef4444';
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('SYSTEM SHUTDOWN — PRESS TRIGGER / ENTER', 320, 140);
      } else {
        ctx.fillStyle = '#64748b';
        ctx.textAlign = 'center';
        ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('Y/B or V: Switch View  •  4 Rogue Robots Active', 320, 140);
      }

      texture.needsUpdate = true;
    },
  };
}
