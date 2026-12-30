// Mazeman — Core Simulation Engine
// Handles player movement with corridor-assist & turn buffering, Rogue Robot AI,
// Overcharge power cycles, scoring, combos, warp tunnels, bonus gear & levels.

import {
  DIR,
  DIR_VEC,
  OPPOSITE_DIR,
  GAME_STATE,
  BOT_STATE,
  BOT_DEFS,
  SCORE,
  TIMING,
  MODE_SCHEDULE,
  TILE_SIZE,
  getLevelParams,
} from './config.js';

const STORAGE_HI_KEY = 'mazeman_high_score_v1';

export class MazemanGame {
  constructor(maze, pickups, audio, callbacks = {}) {
    this.maze = maze;
    this.pickups = pickups;
    this.audio = audio;
    this.cb = callbacks; // onBurst, onPopup, onHaptic, onTheme, onStateChange, onHud

    this.state = GAME_STATE.TITLE;
    this.level = 1;
    this.levelParams = getLevelParams(1);
    this.score = 0;
    this.highScore = this._loadHighScore();
    this.lives = 3;
    this.extraLifeAwarded = false;

    this.time = 0;
    this.stateTimer = 0;
    this.hitstopTimer = 0;
    this.lastCountdownSec = 4;

    this.modeScheduleIndex = 0;
    this.modeTimer = MODE_SCHEDULE[0].duration;
    this.globalMode = MODE_SCHEDULE[0].mode;

    this.powerRemaining = 0;
    this.scrapCombo = 0;
    this.chompStreak = 0;
    this.streakDecay = 0;

    this.pelletsTotal = maze.pellets.length;
    this.pelletsEaten = 0;
    this.pelletsRemaining = this.pelletsTotal;
    this.bonusActive = false;
    this.bonusTimer = 0;
    this.bonusSpawnsDone = 0;

    this.player = {
      gx: maze.playerSpawn.x,
      gz: maze.playerSpawn.z,
      dir: DIR.NONE,
      facing: DIR.EAST,
      desiredDir: DIR.NONE,
      moving: false,
      lastWarpTime: -10,
      dyingProgress: 0,
    };

    this.bots = BOT_DEFS.map((def) => ({
      def,
      gx: def.baySlot.x,
      gz: def.baySlot.z,
      dir: DIR.WEST,
      state: def.startsOutside ? BOT_STATE.SCATTER : BOT_STATE.IN_BAY,
      exitTimer: def.exitDelay,
      lastDecisionTile: '',
      lastWarpTime: -10,
      bobPhase: Math.random() * Math.PI * 2,
    }));

    this.bannerText = '';
    this.bannerSub = '';
  }

  _loadHighScore() {
    try {
      const v = parseInt(localStorage.getItem(STORAGE_HI_KEY) || '0', 10);
      return Number.isFinite(v) ? v : 0;
    } catch {
      return 0;
    }
  }

  _saveHighScore() {
    try {
      localStorage.setItem(STORAGE_HI_KEY, String(this.highScore));
    } catch {
      // Ignore storage restrictions
    }
  }

  _addScore(pts) {
    this.score += pts;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this._saveHighScore();
    }
    if (!this.extraLifeAwarded && this.score >= SCORE.EXTRA_LIFE_AT) {
      this.extraLifeAwarded = true;
      this.lives++;
      this.audio.playExtraLife();
      this._popup('1UP!', this.player.gx, this.player.gz, '#34d399', 2.6);
      this.cb.onHaptic?.(0.8, 180);
    }
  }

  _popup(text, gx, gz, color = '#facc15', y = 2.0) {
    const wp = this.maze.gridToWorld(gx, gz, TILE_SIZE);
    this.cb.onPopup?.(text, wp.x, y, wp.z, color);
  }

  _burst(gx, gz, hexColor, count = 18, speed = 5.5, y = 1.1) {
    const wp = this.maze.gridToWorld(gx, gz, TILE_SIZE);
    this.cb.onBurst?.(wp.x, y, wp.z, hexColor, count, speed);
  }

  setState(next) {
    this.state = next;
    this.cb.onStateChange?.(next);
  }

  startNewGame() {
    this.audio.unlock();
    this.audio.playUiClick();
    this.level = 1;
    this.levelParams = getLevelParams(this.level);
    this.score = 0;
    this.lives = 3;
    this.extraLifeAwarded = false;
    this.pickups.resetAll();
    this.pelletsEaten = 0;
    this.pelletsRemaining = this.pelletsTotal;
    this.bonusActive = false;
    this.bonusSpawnsDone = 0;
    this.cb.onTheme?.(this.levelParams.theme);
    this._resetEntities();
    this._beginCountdown();
  }

  togglePause() {
    if (this.state === GAME_STATE.PLAYING) {
      this.setState(GAME_STATE.PAUSED);
      this.audio.playUiClick();
    } else if (this.state === GAME_STATE.PAUSED) {
      this.setState(GAME_STATE.PLAYING);
      this.audio.playUiClick();
    }
  }

  exitToTitle() {
    this.audio.unlock();
    this.audio.playUiClick();
    this.level = 1;
    this.levelParams = getLevelParams(this.level);
    this.powerRemaining = 0;
    this.bonusActive = false;
    this.bannerText = '';
    this.bannerSub = '';
    this.hitstopTimer = 0;
    this.pickups.resetAll();
    this.pelletsEaten = 0;
    this.pelletsRemaining = this.pelletsTotal;
    this.bonusSpawnsDone = 0;
    this.cb.onTheme?.(this.levelParams.theme);
    this._resetEntities();
    this.setState(GAME_STATE.TITLE);
  }

  setDesiredDirection(dir) {
    if (dir === DIR.NONE) return;
    this.player.desiredDir = dir;
  }

  _beginCountdown() {
    this.stateTimer = TIMING.COUNTDOWN;
    this.lastCountdownSec = 4;
    this.bannerText = `SECTOR ${this.level}`;
    this.bannerSub = this.levelParams.theme.name;
    this.setState(GAME_STATE.COUNTDOWN);
  }

  _resetEntities() {
    this.player.gx = this.maze.playerSpawn.x;
    this.player.gz = this.maze.playerSpawn.z;
    this.player.dir = DIR.NONE;
    this.player.facing = DIR.EAST;
    this.player.desiredDir = DIR.NONE;
    this.player.moving = false;
    this.player.dyingProgress = 0;
    this.player.lastWarpTime = -10;

    this.powerRemaining = 0;
    this.scrapCombo = 0;
    this.modeScheduleIndex = 0;
    this.modeTimer = MODE_SCHEDULE[0].duration;
    this.globalMode = MODE_SCHEDULE[0].mode;

    this.bots.forEach((bot) => {
      bot.gx = bot.def.baySlot.x;
      bot.gz = bot.def.baySlot.z;
      bot.dir = bot.def.startsOutside ? DIR.WEST : DIR.NORTH;
      bot.state = bot.def.startsOutside ? BOT_STATE.SCATTER : BOT_STATE.IN_BAY;
      bot.exitTimer = bot.def.exitDelay * this.levelParams.exitSpeedFactor;
      bot.lastDecisionTile = '';
      bot.lastWarpTime = -10;
    });
  }

  _advanceLevel() {
    this.level++;
    this.levelParams = getLevelParams(this.level);
    this.pickups.resetAll();
    this.pelletsEaten = 0;
    this.pelletsRemaining = this.pelletsTotal;
    this.bonusActive = false;
    this.bonusSpawnsDone = 0;
    this.cb.onTheme?.(this.levelParams.theme);
    this._resetEntities();
    this._beginCountdown();
  }

  update(rawDt) {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    this.time += dt;

    if (this.state === GAME_STATE.PAUSED) return;

    // Gentle idle animation on title screen
    if (this.state === GAME_STATE.TITLE) {
      this._updateIdleBots(dt);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.state === GAME_STATE.COUNTDOWN) {
      this.stateTimer -= dt;
      const sec = Math.ceil(this.stateTimer);
      if (sec < this.lastCountdownSec && sec > 0) {
        this.lastCountdownSec = sec;
        this.bannerText = String(sec);
        this.bannerSub = `SECTOR ${this.level} • ${this.levelParams.theme.name}`;
        this.audio.playCountdownBeep(false);
      }
      if (this.stateTimer <= 0) {
        this.audio.playCountdownBeep(true);
        this.bannerText = '';
        this.bannerSub = '';
        this.setState(GAME_STATE.PLAYING);
      }
      return;
    }

    if (this.state === GAME_STATE.DYING) {
      this.stateTimer -= dt;
      this.player.dyingProgress = Math.min(1, 1 - this.stateTimer / TIMING.DEATH_ANIM);
      if (this.stateTimer <= 0) {
        this.lives--;
        if (this.lives < 0) {
          this.lives = 0;
          this.audio.playGameOver();
          this.setState(GAME_STATE.GAME_OVER);
        } else {
          this._resetEntities();
          this._beginCountdown();
        }
      }
      return;
    }

    if (this.state === GAME_STATE.LEVEL_CLEAR) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this._advanceLevel();
      }
      return;
    }

    if (this.state !== GAME_STATE.PLAYING) return;

    // --- Active Gameplay ---
    if (this.streakDecay > 0) {
      this.streakDecay -= dt;
      if (this.streakDecay <= 0) this.chompStreak = 0;
    }

    this._updateModes(dt);
    this._updateBonus(dt);
    this._updatePlayer(dt);
    this._updateBots(dt);
    this._checkCollisions();
  }

  _updateIdleBots(dt) {
    // Gentle hover/bob in bay and patrol feel on title screen
    this.bots.forEach((bot) => {
      bot.bobPhase += dt * 2.5;
    });
  }

  _updateModes(dt) {
    if (this.powerRemaining > 0) {
      this.powerRemaining -= dt;
      this.audio.tickPowerPulse(dt, this.powerRemaining, this.levelParams.warningTime);
      if (this.powerRemaining <= 0) {
        this.powerRemaining = 0;
        this.scrapCombo = 0;
        for (const bot of this.bots) {
          if (bot.state === BOT_STATE.VULNERABLE) {
            bot.state = this.globalMode;
            bot.lastDecisionTile = '';
          }
        }
      }
    } else {
      this.modeTimer -= dt;
      if (this.modeTimer <= 0 && this.modeScheduleIndex < MODE_SCHEDULE.length - 1) {
        this.modeScheduleIndex++;
        this.globalMode = MODE_SCHEDULE[this.modeScheduleIndex].mode;
        this.modeTimer = MODE_SCHEDULE[this.modeScheduleIndex].duration;
        for (const bot of this.bots) {
          if (bot.state === BOT_STATE.SCATTER || bot.state === BOT_STATE.CHASE) {
            bot.state = this.globalMode;
            if (bot.dir !== DIR.NONE) {
              bot.dir = OPPOSITE_DIR[bot.dir];
            }
            bot.lastDecisionTile = '';
          }
        }
      }
    }
  }

  _updateBonus(dt) {
    if (this.bonusActive) {
      this.bonusTimer -= dt;
      if (this.bonusTimer <= 0) {
        this.bonusActive = false;
        this.pickups.bonusGroup.visible = false;
      }
    }
  }

  _updatePlayer(dt) {
    const p = this.player;
    const speed = this.levelParams.playerSpeed;
    const tileX = Math.round(p.gx);
    const tileZ = Math.round(p.gz);
    const distToCenter = Math.hypot(p.gx - tileX, p.gz - tileZ);

    // Instant reverse anytime
    if (p.desiredDir !== DIR.NONE && p.dir !== DIR.NONE && p.desiredDir === OPPOSITE_DIR[p.dir]) {
      p.dir = p.desiredDir;
      p.facing = p.desiredDir;
    }

    // Attempt buffered turn when close to a tile center (super forgiving corridor-assist!)
    if (p.desiredDir !== DIR.NONE && p.desiredDir !== p.dir) {
      const canTurnHere = p.dir === DIR.NONE || distToCenter < 0.38;
      if (canTurnHere) {
        const nx = tileX + DIR_VEC[p.desiredDir].x;
        const nz = tileZ + DIR_VEC[p.desiredDir].z;
        if (this.maze.isWalkableForPlayer(nx, nz)) {
          // Snap perpendicular axis cleanly onto corridor center line
          if (p.desiredDir === DIR.EAST || p.desiredDir === DIR.WEST) {
            p.gz = tileZ;
          } else {
            p.gx = tileX;
          }
          p.dir = p.desiredDir;
          p.facing = p.desiredDir;
        }
      }
    }

    if (p.dir === DIR.NONE) {
      p.moving = false;
      return;
    }

    const v = DIR_VEC[p.dir];
    const step = speed * dt;
    let nextX = p.gx + v.x * step;
    let nextZ = p.gz + v.z * step;

    // Gentle auto-centering on perpendicular axis
    if (v.x !== 0) {
      nextZ += (Math.round(nextZ) - nextZ) * Math.min(1, dt * 16);
    } else {
      nextX += (Math.round(nextX) - nextX) * Math.min(1, dt * 16);
    }

    // Warp tunnel check
    if (Math.round(p.gz) === this.maze.tunnelRow) {
      if (nextX < -0.52) {
        nextX = this.maze.width - 0.52;
        if (this.time - p.lastWarpTime > 0.5) {
          p.lastWarpTime = this.time;
          this.audio.playWarp();
          this.cb.onHaptic?.(0.35, 90);
        }
      } else if (nextX > this.maze.width - 0.52) {
        nextX = -0.52;
        if (this.time - p.lastWarpTime > 0.5) {
          p.lastWarpTime = this.time;
          this.audio.playWarp();
          this.cb.onHaptic?.(0.35, 90);
        }
      }
    }

    // Check forward wall collision relative to tile center
    const curTileX = Math.round(p.gx);
    const curTileZ = Math.round(p.gz);
    const aheadX = curTileX + v.x;
    const aheadZ = curTileZ + v.z;

    if (!this.maze.isWalkableForPlayer(aheadX, aheadZ)) {
      const crossedCenter =
        (v.x > 0 && nextX >= curTileX) ||
        (v.x < 0 && nextX <= curTileX) ||
        (v.z > 0 && nextZ >= curTileZ) ||
        (v.z < 0 && nextZ <= curTileZ);
      if (crossedCenter) {
        p.gx = curTileX;
        p.gz = curTileZ;
        p.moving = false;
        return;
      }
    }

    p.gx = nextX;
    p.gz = nextZ;
    p.moving = true;

    // Collect pellet / Power Core
    const px = Math.round(p.gx);
    const pz = Math.round(p.gz);
    const pellet = this.pickups.pelletMap.get(`${px},${pz}`);
    if (pellet && !pellet.eaten && Math.hypot(p.gx - px, p.gz - pz) < 0.45) {
      this.pickups.consume(pellet);
      this.pelletsEaten++;
      this.pelletsRemaining = Math.max(0, this.pelletsTotal - this.pelletsEaten);

      if (pellet.isPower) {
        this._addScore(SCORE.POWER_CORE);
        this.powerRemaining = this.levelParams.powerDuration;
        this.scrapCombo = 0;
        this.audio.playPowerCore();
        this._burst(px, pz, 0x38bdf8, 22, 6.2, 1.2);
        this._popup('OVERCHARGE!', px, pz, '#38bdf8', 2.4);
        this.cb.onHaptic?.(0.65, 160);

        for (const bot of this.bots) {
          if (bot.state === BOT_STATE.SCATTER || bot.state === BOT_STATE.CHASE) {
            bot.state = BOT_STATE.VULNERABLE;
            if (bot.dir !== DIR.NONE) bot.dir = OPPOSITE_DIR[bot.dir];
            bot.lastDecisionTile = '';
          } else if (bot.state === BOT_STATE.VULNERABLE) {
            // Reset timer extended automatically via this.powerRemaining
          }
        }
      } else {
        this._addScore(SCORE.PELLET);
        this.audio.playChomp(this.chompStreak);
        this.chompStreak = Math.min(20, this.chompStreak + 1);
        this.streakDecay = 0.6;
        this._burst(px, pz, 0xfacc15, 6, 3.0, 0.95);
        this.cb.onHaptic?.(0.14, 28);
      }

      // Bonus Turbo Gear spawns at ~35% and ~72% eaten
      const ratio = this.pelletsEaten / this.pelletsTotal;
      if ((this.bonusSpawnsDone === 0 && ratio >= 0.35) || (this.bonusSpawnsDone === 1 && ratio >= 0.72)) {
        this.bonusSpawnsDone++;
        this.bonusActive = true;
        this.bonusTimer = TIMING.BONUS_DURATION;
        this.pickups.bonusGroup.visible = true;
        this._popup('TURBO GEAR!', this.maze.bonusSpawn.x, this.maze.bonusSpawn.z, '#facc15', 2.4);
      }

      // Level complete check
      if (this.pelletsRemaining <= 0) {
        this.audio.playLevelClear();
        this.bonusActive = false;
        this.pickups.bonusGroup.visible = false;
        this.bannerText = 'SECTOR CLEAR!';
        this.bannerSub = `BONUS +${200 * this.level}`;
        this._addScore(200 * this.level);
        this.stateTimer = TIMING.LEVEL_CLEAR;
        this.setState(GAME_STATE.LEVEL_CLEAR);
      }
    }

    // Collect Bonus Turbo Gear
    if (this.bonusActive) {
      const dist = Math.hypot(p.gx - this.maze.bonusSpawn.x, p.gz - this.maze.bonusSpawn.z);
      if (dist < 0.65) {
        this.bonusActive = false;
        this.pickups.bonusGroup.visible = false;
        const pts = this.levelParams.bonusPoints;
        this._addScore(pts);
        this.audio.playBonus();
        this._burst(this.maze.bonusSpawn.x, this.maze.bonusSpawn.z, 0xfacc15, 24, 6.5, 1.2);
        this._popup(`+${pts}`, this.maze.bonusSpawn.x, this.maze.bonusSpawn.z, '#facc15', 2.3);
        this.cb.onHaptic?.(0.5, 120);
      }
    }
  }

  _getBotTarget(bot) {
    if (bot.state === BOT_STATE.SCATTER) {
      return bot.def.scatterTarget;
    }
    const px = Math.round(this.player.gx);
    const pz = Math.round(this.player.gz);
    const pv = DIR_VEC[this.player.facing >= 0 ? this.player.facing : DIR.EAST];

    if (bot.def.role === 'chaser') {
      return { x: px, z: pz };
    }
    if (bot.def.role === 'ambusher') {
      return { x: px + pv.x * 4, z: pz + pv.z * 4 };
    }
    if (bot.def.role === 'flanker') {
      const aheadX = px + pv.x * 2;
      const aheadZ = pz + pv.z * 2;
      const rivet = this.bots[0];
      return {
        x: Math.round(aheadX + (aheadX - rivet.gx)),
        z: Math.round(aheadZ + (aheadZ - rivet.gz)),
      };
    }
    // Patroller (Sprocket): chases when far, retreats to corner when close
    const dist = Math.hypot(bot.gx - px, bot.gz - pz);
    if (dist > 6.5) return { x: px, z: pz };
    return bot.def.scatterTarget;
  }

  _updateBots(dt) {
    const bayCenter = this.maze.bayCenter;
    const bayExit = this.maze.bayExit;

    for (const bot of this.bots) {
      // Waiting inside Assembly Bay
      if (bot.state === BOT_STATE.IN_BAY) {
        bot.bobPhase += dt * 4;
        bot.gz = bot.def.baySlot.z + Math.sin(bot.bobPhase) * 0.14;
        bot.dir = DIR.NORTH;
        bot.exitTimer -= dt;
        if (bot.exitTimer <= 0) {
          bot.state = BOT_STATE.EXITING_BAY;
        }
        continue;
      }

      // Leaving Assembly Bay cleanly straight through gate to bayExit
      if (bot.state === BOT_STATE.EXITING_BAY) {
        const sp = 3.2 * dt;
        const dx = bayExit.x - bot.gx;
        const dz = bayExit.z - bot.gz;
        if (Math.abs(dx) > 0.08) {
          bot.gx += Math.sign(dx) * Math.min(Math.abs(dx), sp);
          bot.dir = dx > 0 ? DIR.EAST : DIR.WEST;
        } else {
          bot.gx = bayExit.x;
          bot.gz += Math.sign(dz) * Math.min(Math.abs(dz), sp);
          bot.dir = DIR.NORTH;
          if (Math.hypot(bot.gx - bayExit.x, bot.gz - bayExit.z) < 0.08) {
            bot.gx = bayExit.x;
            bot.gz = bayExit.z;
            bot.state = this.powerRemaining > 0 ? BOT_STATE.VULNERABLE : this.globalMode;
            bot.dir = Math.random() < 0.5 ? DIR.WEST : DIR.EAST;
            bot.lastDecisionTile = `${bayExit.x},${bayExit.z}`;
          }
        }
        continue;
      }

      // Determine speed based on state & tunnel
      let speed = this.levelParams.botSpeed;
      const inTunnel = this.maze.isTunnelTile(Math.round(bot.gx), Math.round(bot.gz));
      if (bot.state === BOT_STATE.SCRAPPED) speed = this.levelParams.botScrappedSpeed;
      else if (bot.state === BOT_STATE.VULNERABLE) speed = this.levelParams.botVulnerableSpeed;
      else if (inTunnel) speed = this.levelParams.botTunnelSpeed;

      // Move toward next tile center, decide direction cleanly at each tile center
      const tx = Math.round(bot.gx);
      const tz = Math.round(bot.gz);
      const v = DIR_VEC[bot.dir >= 0 ? bot.dir : DIR.WEST];
      const step = speed * dt;

      const distToCenter = Math.hypot(bot.gx - tx, bot.gz - tz);
      const tileKey = `${tx},${tz}`;

      if (distToCenter <= Math.max(0.16, step * 1.1) && bot.lastDecisionTile !== tileKey) {
        bot.gx = tx;
        bot.gz = tz;
        bot.lastDecisionTile = tileKey;

        // If scrapped core drone arrived back inside Assembly Bay, rebuild!
        if (bot.state === BOT_STATE.SCRAPPED && tx === bayCenter.x && tz === bayCenter.z) {
          bot.state = BOT_STATE.EXITING_BAY;
          bot.dir = DIR.NORTH;
          this._burst(tx, tz, bot.def.color, 12, 4.0, 1.0);
          continue;
        }

        if (bot.state === BOT_STATE.SCRAPPED) {
          const next = this.maze.chooseShortestPathDir(tx, tz, bayCenter.x, bayCenter.z, true);
          if (next !== DIR.NONE) bot.dir = next;
        } else if (bot.state === BOT_STATE.VULNERABLE) {
          const choices = this.maze.getBotChoices(tx, tz, bot.dir, false, false);
          if (choices.length > 0) {
            bot.dir = choices[Math.floor(Math.random() * choices.length)];
          }
        } else {
          const target = this._getBotTarget(bot);
          const next = this.maze.chooseBestDir(tx, tz, bot.dir, target.x, target.z, false);
          if (next !== DIR.NONE) bot.dir = next;
        }
      }

      const mv = DIR_VEC[bot.dir >= 0 ? bot.dir : DIR.WEST];
      bot.gx += mv.x * step;
      bot.gz += mv.z * step;

      // Snap off-axis drift gently
      if (mv.x !== 0) bot.gz += (Math.round(bot.gz) - bot.gz) * Math.min(1, dt * 18);
      else bot.gx += (Math.round(bot.gx) - bot.gx) * Math.min(1, dt * 18);

      // Tunnel wrap
      if (Math.round(bot.gz) === this.maze.tunnelRow) {
        if (bot.gx < -0.52) bot.gx = this.maze.width - 0.52;
        else if (bot.gx > this.maze.width - 0.52) bot.gx = -0.52;
      }
    }
  }

  _checkCollisions() {
    const px = this.player.gx;
    const pz = this.player.gz;

    for (const bot of this.bots) {
      if (bot.state === BOT_STATE.IN_BAY || bot.state === BOT_STATE.SCRAPPED) continue;
      const dist = Math.hypot(bot.gx - px, bot.gz - pz);
      if (dist > 0.68) continue;

      if (bot.state === BOT_STATE.VULNERABLE) {
        // Scrap the Rogue Robot!
        const pts = SCORE.SCRAP_BASE * Math.pow(2, this.scrapCombo);
        this.scrapCombo = Math.min(3, this.scrapCombo + 1);
        this._addScore(pts);
        bot.state = BOT_STATE.SCRAPPED;
        bot.lastDecisionTile = '';
        this.hitstopTimer = TIMING.HITSTOP;
        this.audio.playScrapBot(this.scrapCombo - 1);
        this._burst(bot.gx, bot.gz, bot.def.color, 26, 7.2, 1.15);
        this._burst(bot.gx, bot.gz, 0x38bdf8, 16, 6.0, 1.25);
        this._popup(`+${pts}`, bot.gx, bot.gz, '#7dd3fc', 2.45);
        this.cb.onHaptic?.(0.9, 175);
      } else {
        // Player hit by active Rogue Robot!
        this.audio.playDeath();
        this._burst(px, pz, 0xfacc15, 32, 7.0, 1.1);
        this._burst(px, pz, bot.def.color, 18, 5.5, 1.2);
        this.stateTimer = TIMING.DEATH_ANIM;
        this.player.dyingProgress = 0;
        this.bannerText = 'SHORT-CIRCUITED!';
        this.bannerSub = `STOPPED BY ${bot.def.name}`;
        this.setState(GAME_STATE.DYING);
        this.cb.onHaptic?.(1.0, 320);
        return;
      }
    }
  }
}
