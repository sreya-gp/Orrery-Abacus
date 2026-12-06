import { LEVELS } from "./levels.js";
import { Player } from "./player.js";
import { Abacus } from "./abacus.js";
import { OrrerySystem } from "./orrery.js";
import { TideSystem } from "./tide.js";
import { UIManager } from "./ui.js";
import { AudioEngine } from "./audio.js";

export const GameState = Object.freeze({
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  GAME_OVER: "GAME_OVER",
  VICTORY: "VICTORY",
});

export class GameStateManager {
  constructor(initialState = GameState.MENU) {
    this.current = initialState;
    this.previous = null;
  }

  getState() {
    return this.current;
  }

  is(state) {
    return this.current === state;
  }

  setState(nextState) {
    if (this.current === nextState) return;
    this.previous = this.current;
    this.current = nextState;
  }
}

/**
 * Core Orrery Abacus game coordinator and Astronomical Observatory environment renderer.
 */
export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 1280;
    this.height = 720;

    this.stateManager = new GameStateManager(GameState.MENU);
    this.audio = new AudioEngine();
    this.orrery = new OrrerySystem();
    this.tide = new TideSystem();
    this.abacus = new Abacus();
    this.player = new Player();
    this.ui = new UIManager();

    this.levelIndex = 0;
    this.alignmentsDone = 0;
    this.score = 0;
    this.lastLevelBonus = 0;
    this.wasMatched = false;
    this.clockTime = 0;

    this.input = { left: false, right: false };
    this.stars = this._createStarfield(110);
    this.constellations = this._createConstellations();
    this.decorativeGears = this._createDecorativeGears();
    this.mechPattern = this._createMechanicalTexture();

    this.motes = [];
    this.sparks = [];
    this.particles = [];
    this.sparkTimer = 0;
    this.moteTimer = 0;
    this.floatingPopups = [];

    this._loadLevel(0, false);
  }

  _createStarfield(count) {
    return Array.from({ length: count }, (_, i) => ({
      x: 28 + Math.random() * 810,
      y: 78 + Math.random() * 540,
      r: i % 9 === 0 ? 2.2 : 0.7 + Math.random() * 1.4,
      flare: i % 11 === 0,
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.7,
      tint: i % 5 === 0 ? "#8efcf1" : i % 7 === 0 ? "#e6c3ff" : "#fff1cf",
    }));
  }

  _createConstellations() {
    return [
      {
        name: "Triangulum",
        points: [
          [78, 138],
          [142, 108],
          [176, 168],
          [112, 196],
          [78, 138],
        ],
      },
      {
        name: "Corona",
        points: [
          [682, 114],
          [724, 96],
          [774, 116],
          [802, 158],
          [758, 188],
        ],
      },
      {
        name: "Hydra-Arc",
        points: [
          [66, 428],
          [116, 404],
          [158, 434],
          [194, 412],
        ],
      },
    ];
  }

  _createDecorativeGears() {
    return [
      { x: 56, y: 108, r: 46, teeth: 14, speed: 0.14, style: "brass" },
      { x: 112, y: 92, r: 24, teeth: 9, speed: -0.27, style: "copper" },
      { x: 792, y: 114, r: 50, teeth: 16, speed: -0.12, style: "brass" },
      { x: 734, y: 94, r: 26, teeth: 10, speed: 0.23, style: "copper" },
      { x: 56, y: 652, r: 34, teeth: 12, speed: 0.18, style: "copper" },
      { x: 808, y: 652, r: 34, teeth: 12, speed: -0.18, style: "brass" },
    ];
  }

  /** Subtle offscreen crosshatch & metallic grain texture for observatory surfaces. */
  _createMechanicalTexture() {
    if (typeof document === "undefined") return null;
    const tile = document.createElement("canvas");
    tile.width = 48;
    tile.height = 48;
    const tctx = tile.getContext("2d");
    if (!tctx) return null;

    tctx.strokeStyle = "rgba(212, 175, 106, 0.045)";
    tctx.lineWidth = 1;
    tctx.beginPath();
    tctx.moveTo(0, 0);
    tctx.lineTo(48, 48);
    tctx.moveTo(48, 0);
    tctx.lineTo(0, 48);
    tctx.stroke();

    tctx.fillStyle = "rgba(255, 255, 255, 0.02)";
    tctx.fillRect(0, 0, 2, 2);
    tctx.fillRect(24, 24, 2, 2);

    return this.ctx.createPattern ? this.ctx.createPattern(tile, "repeat") : null;
  }

  getCurrentLevel() {
    return LEVELS[this.levelIndex];
  }

  startNewGame() {
    this.score = 0;
    this._loadLevel(0, true);
    this.stateManager.setState(GameState.PLAYING);
  }

  _loadLevel(index, spawnMotes = true) {
    this.levelIndex = index;
    const level = this.getCurrentLevel();
    this.alignmentsDone = 0;
    this.wasMatched = false;
    this.sparkTimer = 2.0;
    this.moteTimer = 1.5;
    this.sparks = [];
    this.particles = [];
    this.floatingPopups = [];

    this.orrery.configure(level);
    this.orrery.setChallenge(level.generateChallenge(0));
    this.tide.reset(level);
    this.abacus.reset();
    this.player.reset(level.spawn.x, level.spawn.y);

    this.motes = [];
    if (spawnMotes) {
      this._spawnMote();
      this._spawnMote();
    }
  }

  _spawnMote() {
    const level = this.getCurrentLevel();
    const plats = level.platforms;
    if (!plats.length || this.motes.length >= 3) return;
    const p = plats[Math.floor(Math.random() * plats.length)];
    this.motes.push({
      x: p.x + 24 + Math.random() * Math.max(20, p.w - 48),
      y: p.y - 22,
      r: 9,
      phase: Math.random() * Math.PI * 2,
    });
  }

  _spawnSpark() {
    const x = 70 + Math.random() * 720;
    this.sparks.push({
      x,
      y: 78,
      vy: 125 + Math.random() * 55,
      r: 9,
      phase: Math.random() * Math.PI * 2,
    });
  }

  _emitBurst(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 70 + Math.random() * 145;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        life: 0.5 + Math.random() * 0.35,
        maxLife: 0.85,
        color,
        r: 2.5 + Math.random() * 2.5,
      });
    }
  }

  _addPopup(x, y, text, color = "#fff2cf") {
    this.floatingPopups.push({ x, y, text, color, life: 1.15 });
  }

  handleInput(event) {
    this.audio.unlock();

    if (event.type === "keydown") {
      this._handleKeyDown(event.code, event.shiftKey);
    } else if (event.type === "keyup") {
      this._handleKeyUp(event.code);
    } else if (event.type === "pointermove") {
      this._handlePointerMove(event.x, event.y);
    } else if (event.type === "pointerdown") {
      this._handlePointerDown(event.x, event.y);
    }
  }

  _handleKeyDown(code, shiftKey) {
    const state = this.stateManager.getState();

    if (code === "KeyM") {
      this.audio.toggleMute();
      return;
    }

    if (code === "Escape" || code === "KeyP") {
      if (state === GameState.PLAYING) {
        this.audio.playButton();
        this.stateManager.setState(GameState.PAUSED);
        return;
      }
      if (state === GameState.PAUSED) {
        this.audio.playButton();
        this.stateManager.setState(GameState.PLAYING);
        return;
      }
    }

    if (state === GameState.MENU) {
      if (code === "Enter" || code === "Space") {
        this.audio.playButton();
        this.startNewGame();
      }
      return;
    }

    if (state === GameState.LEVEL_COMPLETE) {
      if (code === "Enter" || code === "Space") {
        this.audio.playButton();
        this._advanceToNextLevel();
      }
      return;
    }

    if (state === GameState.GAME_OVER) {
      if (code === "Enter" || code === "Space" || code === "KeyR") {
        this.audio.playButton();
        this._loadLevel(this.levelIndex, true);
        this.stateManager.setState(GameState.PLAYING);
      }
      return;
    }

    if (state === GameState.VICTORY) {
      if (code === "Enter" || code === "Space") {
        this.audio.playButton();
        this.startNewGame();
      }
      return;
    }

    if (state !== GameState.PLAYING) return;

    if (code === "KeyA" || code === "ArrowLeft") this.input.left = true;
    if (code === "KeyD" || code === "ArrowRight") this.input.right = true;
    if (code === "KeyW" || code === "ArrowUp" || code === "Space") {
      this.player.queueJump();
    }
    if (code === "KeyS" || code === "ArrowDown") {
      this.player.requestDropThrough();
    }

    const rodKeyMap = { Digit1: 0, Digit2: 1, Digit3: 2 };
    if (code in rodKeyMap) {
      const rodIndex = rodKeyMap[code];
      const delta = shiftKey ? -1 : 1;
      if (this.abacus.stepRod(rodIndex, delta)) {
        this.audio.playBeadClack(1 + (2 - rodIndex) * 0.12);
        this.player.triggerStaffBeam(955 + rodIndex * 105, 390);
      }
    } else if (code === "KeyR") {
      if (this.abacus.getValue() !== 0) {
        this.abacus.reset();
        this.audio.playBeadClack(0.85);
      }
    }
  }

  _handleKeyUp(code) {
    if (code === "KeyA" || code === "ArrowLeft") this.input.left = false;
    if (code === "KeyD" || code === "ArrowRight") this.input.right = false;
  }

  _handlePointerMove(x, y) {
    const state = this.stateManager.getState();
    const uiHover = this.ui.handlePointerMove(x, y);
    let abacusHover = false;
    if (state === GameState.PLAYING) {
      abacusHover = this.abacus.handlePointerMove(x, y);
    }
    this.canvas.style.cursor = uiHover || abacusHover ? "pointer" : "default";
  }

  _handlePointerDown(x, y) {
    const state = this.stateManager.getState();
    const clickedBtn = this.ui.handlePointerDown(x, y);

    if (clickedBtn) {
      this.audio.playButton();
      this._triggerUIAction(clickedBtn);
      return;
    }

    if (state === GameState.PLAYING) {
      const res = this.abacus.handlePointerDown(x, y);
      if (res.changed) {
        const pitch = res.rodIndex !== null ? 1 + (2 - res.rodIndex) * 0.12 : 1;
        this.audio.playBeadClack(pitch);
        this.player.triggerStaffBeam(x, y);
      }
    }
  }

  _triggerUIAction(actionId) {
    switch (actionId) {
      case "hud_mute":
        this.audio.toggleMute();
        break;
      case "hud_pause":
        if (this.stateManager.is(GameState.PLAYING)) {
          this.stateManager.setState(GameState.PAUSED);
        } else if (this.stateManager.is(GameState.PAUSED)) {
          this.stateManager.setState(GameState.PLAYING);
        }
        break;
      case "menu_start":
        this.startNewGame();
        break;
      case "pause_resume":
        this.stateManager.setState(GameState.PLAYING);
        break;
      case "pause_restart":
        this._loadLevel(this.levelIndex, true);
        this.stateManager.setState(GameState.PLAYING);
        break;
      case "pause_menu":
      case "gameover_menu":
      case "victory_menu":
        this._loadLevel(0, false);
        this.stateManager.setState(GameState.MENU);
        break;
      case "next_level":
        this._advanceToNextLevel();
        break;
      case "retry_level":
        this._loadLevel(this.levelIndex, true);
        this.stateManager.setState(GameState.PLAYING);
        break;
      case "victory_replay":
        this.startNewGame();
        break;
      default:
        break;
    }
  }

  _advanceToNextLevel() {
    if (this.levelIndex + 1 < LEVELS.length) {
      this._loadLevel(this.levelIndex + 1, true);
      this.stateManager.setState(GameState.PLAYING);
    } else {
      this.stateManager.setState(GameState.VICTORY);
    }
  }

  update(dt) {
    this.clockTime += dt;
    for (const star of this.stars) {
      star.phase += star.speed * dt;
    }

    const state = this.stateManager.getState();
    if (state === GameState.MENU) {
      this.orrery.update(dt * 0.65);
      this.tide.update(dt * 0.35, 0.2);
      return;
    }

    if (state !== GameState.PLAYING) return;

    const level = this.getCurrentLevel();
    const isMatched = this.abacus.getValue() === this.orrery.challenge.targetValue;

    if (isMatched && !this.wasMatched) {
      this.audio.playLockReady();
    }
    this.wasMatched = isMatched;

    this.orrery.update(dt);
    this.tide.update(dt, this.orrery.syzygy);
    this.abacus.update(dt, isMatched);

    const allPlatforms = [...level.platforms, ...this.tide.getBuoyPlatforms()];
    this.player.update(dt, this.input, allPlatforms, this.tide, this.audio);

    if (isMatched && this._rectsOverlap(this.player.getRect(), this._getLockTriggerRect(level.lockPad))) {
      this._lockCurrentAlignment();
    }

    this.moteTimer -= dt;
    if (this.moteTimer <= 0) {
      this._spawnMote();
      this.moteTimer = 5.5;
    }
    this._updateMotes(dt);

    if (level.sparkInterval > 0) {
      this.sparkTimer -= dt;
      if (this.sparkTimer <= 0) {
        this._spawnSpark();
        this.sparkTimer = level.sparkInterval;
      }
    }
    this._updateSparks(dt);
    this._updateEffects(dt);

    if (this.player.integrity <= 0) {
      this.audio.playGameOver();
      this.stateManager.setState(GameState.GAME_OVER);
    }
  }

  _getLockTriggerRect(pad) {
    return { x: pad.x, y: pad.y - 38, w: pad.w, h: pad.h + 40 };
  }

  _lockCurrentAlignment() {
    const level = this.getCurrentLevel();
    this.alignmentsDone += 1;
    this.wasMatched = false;

    const chimeScore = 350 + Math.round(this.player.integrity * 2);
    this.score += chimeScore;
    this.audio.playOrreryChime();
    this.orrery.triggerChimeBurst();
    this.tide.recede(125);
    this.player.heal(15);
    this.abacus.reset();

    const cx = level.lockPad.x + level.lockPad.w / 2;
    const cy = level.lockPad.y - 20;
    this._emitBurst(cx, cy, "#ffe58f", 24);
    this._addPopup(cx, cy - 20, `ALIGNED! +${chimeScore}`, "#8effd4");

    if (this.alignmentsDone >= level.alignmentsRequired) {
      const levelBonus = 500 + Math.round(this.player.integrity * 4);
      this.lastLevelBonus = levelBonus;
      this.score += levelBonus;

      if (this.levelIndex + 1 >= LEVELS.length) {
        this.audio.playVictory();
        this.stateManager.setState(GameState.VICTORY);
      } else {
        this.audio.playLevelComplete();
        this.stateManager.setState(GameState.LEVEL_COMPLETE);
      }
    } else {
      this.orrery.setChallenge(level.generateChallenge(this.alignmentsDone));
    }
  }

  _updateMotes(dt) {
    const pRect = this.player.getRect();
    for (let i = this.motes.length - 1; i >= 0; i--) {
      const m = this.motes[i];
      m.phase += dt * 3.5;
      const mRect = { x: m.x - m.r, y: m.y - m.r, w: m.r * 2, h: m.r * 2 };
      if (this._rectsOverlap(pRect, mRect)) {
        this.motes.splice(i, 1);
        this.score += 150;
        this.player.heal(14);
        this.tide.recede(32);
        this.audio.playMote();
        this._emitBurst(m.x, m.y, "#7bf5eb", 12);
        this._addPopup(m.x, m.y - 12, "+150 · TIDE CALMED", "#7bf5eb");
      }
    }
  }

  _updateSparks(dt) {
    const pRect = this.player.getRect();
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.y += s.vy * dt;
      s.phase += dt * 8;
      const sRect = { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 };

      if (this._rectsOverlap(pRect, sRect)) {
        if (this.player.damage(20)) {
          this.audio.playDamage();
          this._emitBurst(s.x, s.y, "#ff6b7d", 14);
          this._addPopup(s.x, s.y - 10, "-20 INTEGRITY", "#ff7c8b");
        }
        this.sparks.splice(i, 1);
        continue;
      }

      if (s.y > this.tide.getSurfaceYAt(s.x) || s.y > this.height) {
        this.sparks.splice(i, 1);
      }
    }
  }

  _updateEffects(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 280 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingPopups.length - 1; i >= 0; i--) {
      const pop = this.floatingPopups[i];
      pop.y -= 34 * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.floatingPopups.splice(i, 1);
    }
  }

  _rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  draw() {
    const ctx = this.ctx;
    const level = this.getCurrentLevel();
    const state = this.stateManager.getState();
    const isMatched = this.abacus.getValue() === this.orrery.challenge.targetValue;

    // 1. Dark Navy & Midnight Purple Observatory Sky + Dome Lighting
    this._drawObservatoryBackdrop(ctx);

    // 2. Glowing Stars, Constellations & Ancient Astronomical Diagrams
    this._drawCelestialDiagrams(ctx);

    // 3. Decorative Rotating Brass/Copper Gears & Dome Arches
    this._drawObservatoryArchitecture(ctx);

    // 4. Grand Central Celestial Orrery with Copper Arms & Planetary Tracks
    this.orrery.draw(ctx, isMatched);

    // 5. Observatory Platforms & Astrolabe Lock Pad
    this._drawArena(ctx, level, isMatched);

    // 6. Starlight Motes & Orbital Sparks
    this._drawMotesAndSparks(ctx);

    // 7. Clockwork Astronomer Player
    this.player.draw(ctx);

    // 8. Astral Tide inside Chamber + Brass Sight-Glass Tide Indicator
    this.tide.draw(ctx, 24, 840, this.height);
    this.tide.drawTideGauge(ctx, 848, 84, 28, 618, this.orrery.syzygy);

    // 9. Dedicated Abacus Bay
    this.abacus.draw(ctx, this.orrery.challenge.targetValue);

    // 10. Particle Bursts & Floating Popups
    this._drawEffects(ctx);

    // 11. Top Astronomical Clock, HUD, Mathematical Ledger & Overlays
    const snapshot = {
      level,
      alignmentsDone: this.alignmentsDone,
      alignmentsRequired: level.alignmentsRequired,
      challenge: this.orrery.challenge,
      abacusValue: this.abacus.getValue(),
      integrity: this.player.integrity,
      tideDanger: this.tide.getDangerRatio(),
      syzygy: this.orrery.syzygy,
      score: this.score,
      lastLevelBonus: this.lastLevelBonus,
      muted: this.audio.isMuted(),
      clockTime: this.clockTime,
    };

    if (state !== GameState.MENU) {
      this.ui.drawHUD(ctx, snapshot);
    }
    this.ui.drawStateOverlay(ctx, state, snapshot);
  }

  _drawObservatoryBackdrop(ctx) {
    // Deep navy to midnight purple vertical gradient
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, "#05081a");
    sky.addColorStop(0.42, "#11133a");
    sky.addColorStop(0.78, "#221442");
    sky.addColorStop(1, "#0d1636");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    // Midnight purple celestial skylight glow over the Orrery
    const nebula = ctx.createRadialGradient(432, 260, 20, 432, 260, 420);
    nebula.addColorStop(0, "rgba(104, 58, 168, 0.24)");
    nebula.addColorStop(0.55, "rgba(38, 34, 98, 0.16)");
    nebula.addColorStop(1, "rgba(6, 9, 26, 0)");
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, 860, this.height);

    // Right console slate backing with subtle mechanical texture
    ctx.fillStyle = "rgba(8, 10, 26, 0.85)";
    ctx.fillRect(840, 72, 440, 648);
    if (this.mechPattern) {
      ctx.fillStyle = this.mechPattern;
      ctx.fillRect(0, 72, this.width, 648);
    }
  }

  _drawCelestialDiagrams(ctx) {
    ctx.save();

    // Ancient Astronomical Diagrams: stereographic projection arcs & horizon tangent lines
    ctx.strokeStyle = "rgba(212, 175, 106, 0.1)";
    ctx.lineWidth = 1.1;

    ctx.beginPath();
    ctx.arc(432, 296, 305, Math.PI * 0.96, Math.PI * 2.04);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(432, 420, 355, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Subtle astrolabe latitude curves across observatory dome
    ctx.beginPath();
    ctx.ellipse(432, 296, 340, 118, -0.18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(432, 296, 340, 118, 0.18, 0, Math.PI * 2);
    ctx.stroke();

    // Engraved mathematical annotations tucked unobtrusively near diagram intersections
    ctx.fillStyle = "rgba(232, 198, 128, 0.18)";
    ctx.font = "italic 14px Georgia, serif";
    ctx.textAlign = "center";
    const diagramSymbols = [
      ["π ≈ 3.1416", 136, 250],
      ["φ = 1.618", 732, 252],
      ["Δθ / Δt", 162, 514],
      ["∑ ω·r²", 704, 512],
    ];
    for (const [label, x, y] of diagramSymbols) {
      ctx.fillText(label, x, y);
    }

    // Glowing Constellations
    for (const c of this.constellations) {
      ctx.beginPath();
      c.points.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = "rgba(123, 245, 235, 0.22)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      for (const [px, py] of c.points) {
        ctx.beginPath();
        ctx.arc(px, py, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 238, 190, 0.78)";
        ctx.fill();
      }
    }

    // Twinkling stars & 4-point star flares
    for (const star of this.stars) {
      const pulse = Math.sin(star.phase) * 0.5 + 0.5;
      const alpha = 0.28 + pulse * 0.68;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = star.tint;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();

      if (star.flare) {
        const len = 5 + pulse * 4;
        ctx.strokeStyle = star.tint;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(star.x - len, star.y);
        ctx.lineTo(star.x + len, star.y);
        ctx.moveTo(star.x, star.y - len);
        ctx.lineTo(star.x, star.y + len);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  _drawObservatoryArchitecture(ctx) {
    ctx.save();

    // Decorative rotating meshed brass & copper gears in dome corners
    for (const gear of this.decorativeGears) {
      this._drawGear(ctx, gear.x, gear.y, gear.r, gear.teeth, this.clockTime * gear.speed, gear.style);
    }

    // Dome rib arches framing the chamber
    ctx.strokeStyle = "rgba(199, 155, 75, 0.32)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, 210);
    ctx.quadraticCurveTo(432, 18, 840, 210);
    ctx.stroke();

    // Brass bulkhead piers flanking the Observatory Chamber
    const pierGrad = ctx.createLinearGradient(0, 72, 24, 72);
    pierGrad.addColorStop(0, "#1c1738");
    pierGrad.addColorStop(0.7, "#3a2d4c");
    pierGrad.addColorStop(1, "#a67c37");

    ctx.fillStyle = pierGrad;
    ctx.fillRect(0, 72, 24, 648);
    ctx.fillRect(838, 72, 10, 648);

    // Antique brass chamber border with corner brackets
    ctx.strokeStyle = "#b88c42";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(24, 72, 816, 646);

    // Floor stone & gilded brass threshold
    const floorGrad = ctx.createLinearGradient(0, 678, 0, 720);
    floorGrad.addColorStop(0, "#24244f");
    floorGrad.addColorStop(1, "#0d112b");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(24, 678, 816, 42);

    const trimGrad = ctx.createLinearGradient(24, 678, 840, 678);
    trimGrad.addColorStop(0, "#7f5b22");
    trimGrad.addColorStop(0.5, "#f0d394");
    trimGrad.addColorStop(1, "#7f5b22");
    ctx.fillStyle = trimGrad;
    ctx.fillRect(24, 678, 816, 4);

    ctx.restore();
  }

  _drawGear(ctx, cx, cy, radius, teeth, angle, style) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.42;

    const fill = style === "copper" ? "#9e5330" : "#9c7834";
    const stroke = style === "copper" ? "#e8986d" : "#ebd092";
    const innerR = radius * 0.78;
    const outerR = radius;

    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.25) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.55) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.8) / teeth) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Inner hub & spokes
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = "#0b0f26";
    ctx.fill();
    ctx.stroke();

    for (let s = 0; s < 4; s++) {
      const sa = (s * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sa) * radius * 0.52, Math.sin(sa) * radius * 0.52);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = stroke;
    ctx.fill();

    ctx.restore();
  }

  _drawArena(ctx, level, isMatched) {
    ctx.save();
    for (const p of level.platforms) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;

      const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      grad.addColorStop(0, "#273168");
      grad.addColorStop(1, "#121738");
      ctx.fillStyle = grad;
      ctx.strokeStyle = "#c99e52";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Burnished brass top rail & rivets
      ctx.fillStyle = "#f0d394";
      ctx.fillRect(p.x + 4, p.y, p.w - 8, 3);
      ctx.fillStyle = "#8a6224";
      ctx.fillRect(p.x + 8, p.y + 7, 4, 4);
      ctx.fillRect(p.x + p.w - 12, p.y + 7, 4, 4);
    }

    // Astrolabe Lock Pad Pedestal
    const pad = level.lockPad;
    if (isMatched) {
      const beamGrad = ctx.createLinearGradient(0, pad.y - 145, 0, pad.y);
      beamGrad.addColorStop(0, "rgba(110, 255, 200, 0)");
      beamGrad.addColorStop(1, "rgba(110, 255, 200, 0.5)");
      ctx.fillStyle = beamGrad;
      ctx.fillRect(pad.x + 8, pad.y - 145, pad.w - 16, 145);
    }

    ctx.fillStyle = isMatched ? "#6effc8" : "#9c7030";
    ctx.strokeStyle = isMatched ? "#ffffff" : "#f2d699";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(pad.x, pad.y, pad.w, pad.h, 5);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = isMatched ? "#98ffda" : "rgba(240, 211, 148, 0.78)";
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText(isMatched ? "TOUCH TO LOCK!" : "LOCK PAD", pad.x + pad.w / 2, pad.y - 10);
    ctx.restore();
  }

  _drawMotesAndSparks(ctx) {
    ctx.save();
    for (const m of this.motes) {
      const bobY = m.y + Math.sin(m.phase) * 4;
      ctx.beginPath();
      ctx.arc(m.x, bobY, m.r + 7, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(61, 224, 208, 0.25)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(m.x, bobY, m.r, 0, Math.PI * 2);
      ctx.fillStyle = "#8efcf1";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    for (const s of this.sparks) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r + 7, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 90, 110, 0.28)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = "#ff5a6e";
      ctx.fill();
      ctx.strokeStyle = "#ffd6dc";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawEffects(ctx) {
    ctx.save();
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "center";
    ctx.font = "bold 15px Georgia, serif";
    for (const pop of this.floatingPopups) {
      ctx.globalAlpha = Math.min(1, pop.life);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }
}
