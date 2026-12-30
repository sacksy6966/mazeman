// Mazeman — Symmetric 19x21 Industrial Maze Layout & Pathfinding
// Legend:
// '#' = Solid industrial wall
// '.' = Energy Bolt (pellet)
// 'o' = Power Core (Overcharge Capacitor)
// ' ' = Open corridor (no pellet)
// '=' = Assembly Bay laser gate (bots pass, Mazeman blocked)
// 'B' = Inside Robot Assembly Bay
// 'T' = Warp Tunnel edge portal (row 9)
// 'P' = Mazeman spawn tile
// 'R' = Rivet outside-bay start tile
// 'F' = Bonus Turbo Gear spawn tile

import { DIR, DIR_VEC, OPPOSITE_DIR } from './config.js';

const RAW_LAYOUT = [
  '###################', // 0
  '#........#........#', // 1
  '#o##.###.#.###.##o#', // 2
  '#.................#', // 3
  '#.##.#.#####.#.##.#', // 4
  '#....#...#...#....#', // 5
  '####.### # ###.####', // 6
  '   #.#   R   #.#   ', // 7
  '####.# ##=## #.####', // 8
  'T   .  #BBB#  .   T', // 9
  '####.# ##### #.####', // 10
  '   #.#   F   #.#   ', // 11
  '####.# ##### #.####', // 12
  '#........#........#', // 13
  '#.##.###.#.###.##.#', // 14
  '#o.#.....P.....#.o#', // 15
  '##.#.#.#####.#.#.##', // 16
  '#....#...#...#....#', // 17
  '#.######.#.######.#', // 18
  '#.................#', // 19
  '###################', // 20
];

// Wait: let's double-check row 7/8/9/10 symmetry and Assembly Bay door alignment:
// Cols: 0123456789012345678  (19 cols, center is col 9)
// Row 8: '####.# ##=## #.####' -> cols 7,8='#', col 9='=', cols 10,11='#'
// Row 9: 'T   .  #BBB#  .   T' -> col 7='#', cols 8,9,10='B', col 11='#'
// Row 10:'####.# ##### #.####' -> cols 7..11='#'
// Row 7: '   #.#   R   #.#   ' -> col 9='R' (right outside the gate!)
// Row 15:'#o.#.....P.....#.o#' -> col 9='P' (facing east/west corridor!)
// Notice col 0..3 and 15..18 outside rows 7, 11 are ' ' (decorative exteriorvoid).

export const TILE = {
  VOID: 0,
  WALL: 1,
  FLOOR: 2,
  GATE: 3,
  BAY: 4,
  TUNNEL: 5,
};

export class Maze {
  constructor() {
    this.width = RAW_LAYOUT[0].length;
    this.height = RAW_LAYOUT.length;
    this.grid = [];
    this.pellets = [];      // initial pellet coordinates { x, z, isPower }
    this.playerSpawn = { x: 9, z: 15 };
    this.bonusSpawn = { x: 9, z: 11 };
    this.bayExit = { x: 9, z: 7 };
    this.bayGate = { x: 9, z: 8 };
    this.bayCenter = { x: 9, z: 9 };
    this.tunnelRow = 9;
    this.tunnelLeft = { x: 0, z: 9 };
    this.tunnelRight = { x: 18, z: 9 };

    this._parse();
  }

  _parse() {
    // Identify exterior void spaces (rows 7, 11 outer margins)
    this.grid = Array.from({ length: this.height }, (_, z) => {
      const rowStr = RAW_LAYOUT[z];
      return Array.from({ length: this.width }, (_, x) => {
        const ch = rowStr[x] ?? ' ';
        if (ch === '#') return TILE.WALL;
        if (ch === '=') {
          this.bayGate = { x, z };
          return TILE.GATE;
        }
        if (ch === 'B') return TILE.BAY;
        if (ch === 'T') return TILE.TUNNEL;
        if (ch === '.') {
          this.pellets.push({ x, z, isPower: false });
          return TILE.FLOOR;
        }
        if (ch === 'o') {
          this.pellets.push({ x, z, isPower: true });
          return TILE.FLOOR;
        }
        if (ch === 'P') {
          this.playerSpawn = { x, z };
          return TILE.FLOOR;
        }
        if (ch === 'R') {
          this.bayExit = { x, z };
          return TILE.FLOOR;
        }
        if (ch === 'F') {
          this.bonusSpawn = { x, z };
          return TILE.FLOOR;
        }
        // Check if outside the main outer wall columns (exterior empty space)
        if ((z === 7 || z === 11) && (x < 3 || x > 15)) {
          return TILE.VOID;
        }
        return TILE.FLOOR;
      });
    });

    // Fix tunnelRow detection
    this.tunnelRow = 9;
    this.bayCenter = { x: 9, z: 9 };

    // Put a couple more clean pellets in the horizontal tunnel approaches? No, raw layout already looks clean!
  }

  getTile(gx, gz) {
    if (gz < 0 || gz >= this.height) return TILE.WALL;
    if (gx < 0 || gx >= this.width) {
      if (gz === this.tunnelRow) return TILE.TUNNEL;
      return TILE.WALL;
    }
    return this.grid[gz][gx];
  }

  isWall(gx, gz) {
    const t = this.getTile(gx, gz);
    return t === TILE.WALL || t === TILE.VOID;
  }

  isWalkableForPlayer(gx, gz) {
    const t = this.getTile(gx, gz);
    return t === TILE.FLOOR || t === TILE.TUNNEL;
  }

  isWalkableForBot(gx, gz, canUseBay = false) {
    const t = this.getTile(gx, gz);
    if (t === TILE.FLOOR || t === TILE.TUNNEL) return true;
    if (canUseBay && (t === TILE.GATE || t === TILE.BAY)) return true;
    return false;
  }

  isTunnelTile(gx, gz) {
    return gz === this.tunnelRow && (gx <= 2 || gx >= this.width - 3);
  }

  gridToWorld(gx, gz, tileSize) {
    const offsetX = (this.width - 1) / 2;
    const offsetZ = (this.height - 1) / 2;
    return {
      x: (gx - offsetX) * tileSize,
      z: (gz - offsetZ) * tileSize,
    };
  }

  worldToGrid(wx, wz, tileSize) {
    const offsetX = (this.width - 1) / 2;
    const offsetZ = (this.height - 1) / 2;
    return {
      x: Math.round(wx / tileSize + offsetX),
      z: Math.round(wz / tileSize + offsetZ),
    };
  }

  worldToGridFloat(wx, wz, tileSize) {
    const offsetX = (this.width - 1) / 2;
    const offsetZ = (this.height - 1) / 2;
    return {
      x: wx / tileSize + offsetX,
      z: wz / tileSize + offsetZ,
    };
  }

  wrapTunnelX(gx) {
    if (gx < -0.5) return this.width - 0.5;
    if (gx > this.width - 0.5) return -0.5;
    return gx;
  }

  // Returns valid directions from tile (gx, gz) excluding immediate reverse unless no other option
  getBotChoices(gx, gz, currentDir, allowReverse = false, canUseBay = false) {
    const choices = [];
    for (let d = 0; d < 4; d++) {
      if (!allowReverse && currentDir !== DIR.NONE && d === OPPOSITE_DIR[currentDir]) {
        continue;
      }
      const nx = gx + DIR_VEC[d].x;
      const nz = gz + DIR_VEC[d].z;
      if (this.isWalkableForBot(nx, nz, canUseBay)) {
        choices.push(d);
      }
    }
    if (choices.length === 0 && currentDir !== DIR.NONE) {
      const opp = OPPOSITE_DIR[currentDir];
      const nx = gx + DIR_VEC[opp].x;
      const nz = gz + DIR_VEC[opp].z;
      if (this.isWalkableForBot(nx, nz, canUseBay)) {
        choices.push(opp);
      }
    }
    return choices;
  }

  // Choose next direction that minimizes squared distance to target tile (classic arcade tie-break N, W, S, E)
  chooseBestDir(gx, gz, currentDir, targetX, targetZ, canUseBay = false) {
    const choices = this.getBotChoices(gx, gz, currentDir, false, canUseBay);
    if (choices.length === 0) return DIR.NONE;
    if (choices.length === 1) return choices[0];

    const priority = [DIR.NORTH, DIR.WEST, DIR.SOUTH, DIR.EAST];
    let bestDir = choices[0];
    let bestDist = Infinity;

    for (const d of priority) {
      if (!choices.includes(d)) continue;
      let nx = gx + DIR_VEC[d].x;
      const nz = gz + DIR_VEC[d].z;
      if (nz === this.tunnelRow) {
        if (nx < 0) nx = this.width - 1;
        else if (nx >= this.width) nx = 0;
      }
      const dx = nx - targetX;
      const dz = nz - targetZ;
      const dist = dx * dx + dz * dz;
      if (dist < bestDist) {
        bestDist = dist;
        bestDir = d;
      }
    }
    return bestDir;
  }

  // BFS exact shortest-path first step (used by scrapped core drones returning to the bay)
  chooseShortestPathDir(startX, startZ, targetX, targetZ, canUseBay = true) {
    if (startX === targetX && startZ === targetZ) return DIR.NONE;
    const key = (x, z) => `${x},${z}`;
    const visited = new Set([key(startX, startZ)]);
    const queue = [];

    for (let d = 0; d < 4; d++) {
      let nx = startX + DIR_VEC[d].x;
      const nz = startZ + DIR_VEC[d].z;
      if (nz === this.tunnelRow) {
        if (nx < 0) nx = this.width - 1;
        else if (nx >= this.width) nx = 0;
      }
      if (!this.isWalkableForBot(nx, nz, canUseBay)) continue;
      const k = key(nx, nz);
      if (visited.has(k)) continue;
      visited.add(k);
      if (nx === targetX && nz === targetZ) return d;
      queue.push({ x: nx, z: nz, firstDir: d });
    }

    while (queue.length > 0) {
      const cur = queue.shift();
      for (let d = 0; d < 4; d++) {
        let nx = cur.x + DIR_VEC[d].x;
        const nz = cur.z + DIR_VEC[d].z;
        if (nz === this.tunnelRow) {
          if (nx < 0) nx = this.width - 1;
          else if (nx >= this.width) nx = 0;
        }
        if (!this.isWalkableForBot(nx, nz, canUseBay)) continue;
        const k = key(nx, nz);
        if (visited.has(k)) continue;
        if (nx === targetX && nz === targetZ) return cur.firstDir;
        visited.add(k);
        queue.push({ x: nx, z: nz, firstDir: cur.firstDir });
      }
    }
    return DIR.NONE;
  }

  // Verify every pellet is reachable from playerSpawn (used in verification test)
  countReachablePellets() {
    const visited = new Set();
    const queue = [{ x: this.playerSpawn.x, z: this.playerSpawn.z }];
    visited.add(`${this.playerSpawn.x},${this.playerSpawn.z}`);
    while (queue.length > 0) {
      const cur = queue.shift();
      for (let d = 0; d < 4; d++) {
        let nx = cur.x + DIR_VEC[d].x;
        const nz = cur.z + DIR_VEC[d].z;
        if (nz === this.tunnelRow) {
          if (nx < 0) nx = this.width - 1;
          else if (nx >= this.width) nx = 0;
        }
        if (!this.isWalkableForPlayer(nx, nz)) continue;
        const k = `${nx},${nz}`;
        if (visited.has(k)) continue;
        visited.add(k);
        queue.push({ x: nx, z: nz });
      }
    }
    let reachable = 0;
    const unreachable = [];
    for (const p of this.pellets) {
      if (visited.has(`${p.x},${p.z}`)) reachable++;
      else unreachable.push(p);
    }
    return { total: this.pellets.length, reachable, unreachable };
  }
}
