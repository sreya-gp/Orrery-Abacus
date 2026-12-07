import { LEVELS, LevelManager } from "./levels.js";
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

const VALID_STATES = new Set(Object.values(GameState));

/**
 * Centralized Game State Manager with state validation and transition listeners.
 */
export class GameStateManager {
  constructor(initialState = GameState.MENU) {
    if (!VALID_STATES.has(initialState)) {
      throw new Error(`Invalid initial game state: ${initialState}`);
    }
    this.current = initialState;
    this.previous = null;
    this.listeners = new Set();
  }

  getState() {
    return this.current;
  }

  getPreviousState() {
    return this.previous;
  }

  is(state) {
    return this.current === state;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setState(nextState) {
    if (!VALID_STATES.has(nextState)) {
      throw new Error(`Invalid game state transition target: ${nextState}`);
    }
    if (this.current === nextState) return;
    this.previous = this.current;
    this.current = nextState;
    for (const listener of this.listeners) {
      listener(this.current, this.previous);
    }
  }
}

/**
 * Centralized Input Manager tracking keyboard state and logical pointer coordinates.
 */
export class InputManager {
  constructor() {
    this.keysDown = new Set();
    this.pointer = { x: 0, y: 0 };
  }

  setKey(code, isDown) {
    if (isDown) this.keysDown.add(code);
    else this.keysDown.delete(code);
  }

  isDown(code) {
    return this.keysDown.has(code);
  }

  setPointer(x, y) {
    this.pointer.x = x;
    this.pointer.y = y;
  }

  clear() {
    this.keysDown.clear();
  }

  getMovementState() {
    return {
      left: this.keysDown.has("KeyA"),
      right: this.keysDown.has("KeyD"),
    };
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
    this.levelManager = new LevelManager(LEVELS);
    this.inputManager = new InputManager();
    this.audio = new AudioEngine();
    this.orrery = new OrrerySystem();
    this.tide = new TideSystem();
    this.abacus = new Abacus();
    this.player = new Player();
    this.ui = new UIManager();

    this.viewport = { width: 1280, height: 720, dpr: 1 };
    this.levelIndex = 0;
    this.alignmentsDone = 0;
    this.score = 0;
    this.displayScore = 0;
    this.levelBaseScore = 0;
    this.adjustmentStreak = 0;
    this.rewardedColumns = [];
    this.prevBalancedFlags = [];
    this.lastLevelBonus = 0;
    this.lastZeroMistakeBonus = 0;
    this.grandPhase = 1;
    this.victorySequenceActive = false;
    this.victorySequenceTimer = 0;
    this.prevRetroMask = "";
    this.prevTideState = null;
    this.prevTimerSec = 999;
    this.armTickTimer = 0;
    this.errorFlash = 0;
    this.retroFlash = 0;
    this.tideFlash = 0;
    this.ambientDust = Array.from({ length: 24 }, () => ({
      x: 34 + Math.random() * 800,
      y: 84 + Math.random() * 610,
      r: 0.9 + Math.random() * 1.6,
      vy: 9 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      tint: Math.random() < 0.55 ? "#ffe58f" : "#7bf5eb",
    }));
    this.wasMatched = false;
    this.levelCompleted = false;
    this.completionTime = 0;
    this.earnedStars = 0;
    this.mistakes = 0;
    this.maxMistakes = null;
    this.clockTime = 0;
    this.timeRemaining = this.levelManager.getLevel(0).timeLimit;
    this.gameOverReason = "ASTRAL CLOCK EXPIRED";
    this.gameOverTitle = "LEDGER INCOMPLETE";

    this.menuScreen = "HOME";
    this.scoresClearedToast = 0;
    this.settings = this._loadSettings();
    this.bestScores = this._loadBestScores();
    this.bestStars = this._loadBestStars();
    this.completedLevels = this._loadCompletedLevels();
    this.unlockedLevel = this._loadUnlockedLevel();
    this.audio.setMuted(this.settings.muted);
    this.audio.setVolume(this.settings.volume);

    this.stateManager.subscribe((next, prev) => {
      if (prev === GameState.PLAYING && next !== GameState.PLAYING) {
        this.inputManager.clear();
        this.abacus.cancelDrag();
      }
    });
    this.stars = this._createStarfield(135);
    this.constellations = this._createConstellations();
    this.decorativeGears = this._createDecorativeGears();
    this.mechPattern = this._createMechanicalTexture();

    this.motes = [];
    this.sparks = [];
    this.particles = [];
    this.sparkTimer = 0;
    this.moteTimer = 0;
    this.floatingPopups = [];
    this.tutorialProgress = {
      selected: false,
      slid: false,
      observed: false,
      firstBalanced: false,
      allBalanced: false,
    };

    this._loadLevel(0, false);
  }

  _loadSettings() {
    try {
      const raw = globalThis.localStorage?.getItem("orrery_abacus_settings");
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          muted: Boolean(parsed.muted),
          volume: typeof parsed.volume === "number" ? parsed.volume : 0.8,
          starDrift: parsed.starDrift !== false,
        };
      }
    } catch {
      // Ignore storage errors in restricted environments.
    }
    return { muted: false, volume: 0.8, starDrift: true };
  }

  _saveSettings() {
    try {
      globalThis.localStorage?.setItem(
        "orrery_abacus_settings",
        JSON.stringify(this.settings)
      );
    } catch {
      // Ignore storage errors.
    }
  }

  _loadUnlockedLevel() {
    try {
      const raw = globalThis.localStorage?.getItem("orrery_abacus_unlocked_level");
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
    } catch {
      return 1;
    }
  }

  _saveUnlockedLevel(levelNum) {
    this.unlockedLevel = Math.max(this.unlockedLevel, levelNum);
    try {
      globalThis.localStorage?.setItem(
        "orrery_abacus_unlocked_level",
        String(this.unlockedLevel)
      );
    } catch {
      // Ignore storage errors.
    }
  }

  _loadBestScores() {
    try {
      const raw = globalThis.localStorage?.getItem("orrery_abacus_best_scores");
      if (raw) return JSON.parse(raw) || {};
    } catch {
      // Ignore storage errors.
    }
    return {};
  }

  _loadBestStars() {
    try {
      const raw = globalThis.localStorage?.getItem("orrery_abacus_best_stars");
      if (raw) return JSON.parse(raw) || {};
    } catch {
      // Ignore storage errors.
    }
    return {};
  }

  _loadCompletedLevels() {
    try {
      const raw = globalThis.localStorage?.getItem("orrery_abacus_completed_levels");
      if (raw) return JSON.parse(raw) || {};
    } catch {
      // Ignore storage errors.
    }
    return {};
  }

  _markLevelCompleted(levelId) {
    if (!this.completedLevels[levelId]) {
      this.completedLevels[levelId] = true;
      try {
        globalThis.localStorage?.setItem(
          "orrery_abacus_completed_levels",
          JSON.stringify(this.completedLevels)
        );
      } catch {
        // Ignore storage errors.
      }
    }
  }

  _recordBestScore(levelId, score, stars = 0) {
    const prev = this.bestScores[levelId] || 0;
    if (score > prev) {
      this.bestScores[levelId] = score;
      try {
        globalThis.localStorage?.setItem(
          "orrery_abacus_best_scores",
          JSON.stringify(this.bestScores)
        );
      } catch {
        // Ignore storage errors.
      }
    }
    const prevStars = this.bestStars[levelId] || 0;
    if (stars > prevStars) {
      this.bestStars[levelId] = stars;
      try {
        globalThis.localStorage?.setItem(
          "orrery_abacus_best_stars",
          JSON.stringify(this.bestStars)
        );
      } catch {
        // Ignore storage errors.
      }
    }
  }

  _createStarfield(count) {
    return Array.from({ length: count }, (_, i) => ({
      x: Math.random() * this.width,
      y: 12 + Math.random() * (this.height - 40),
      r: i % 9 === 0 ? 2.2 : 0.7 + Math.random() * 1.4,
      vx: 3 + Math.random() * 11,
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
    return this.levelManager.getLevel(this.levelIndex);
  }

  handleResize(viewportWidth, viewportHeight, dpr = 1) {
    this.viewport.width = viewportWidth;
    this.viewport.height = viewportHeight;
    this.viewport.dpr = dpr;
  }

  startNewGame() {
    this.startLevel(0);
  }

  startLevel(index) {
    this.levelBaseScore = 0;
    this.score = 0;
    this.displayScore = 0;
    this._loadLevel(index, true);
    this.ui.triggerTransition();
    this.stateManager.setState(GameState.PLAYING);
  }

  _setMenuScreen(screen) {
    if (this.menuScreen === screen) return;
    this.menuScreen = screen;
    this.ui.triggerTransition();
  }

  _loadLevel(index, spawnMotes = true) {
    this.levelIndex = index;
    const level = this.getCurrentLevel();
    this.score = this.levelBaseScore;
    this.displayScore = this.score;
    this.adjustmentStreak = 0;
    this.rewardedColumns = new Array(level.columnCount).fill(false);
    this.prevBalancedFlags = new Array(level.columnCount).fill(false);
    this.lastLevelBonus = 0;
    this.lastZeroMistakeBonus = 0;
    this.grandPhase = 1;
    this.victorySequenceActive = false;
    this.victorySequenceTimer = 0;
    this.armTickTimer = 0;
    this.errorFlash = 0;
    this.retroFlash = 0;
    this.tideFlash = 0;
    this.prevRetroMask = "";
    this.prevTideState = null;
    this.prevTimerSec = Math.ceil(level.timeLimit ?? 120);
    this.alignmentsDone = 0;
    this.wasMatched = false;
    this.levelCompleted = false;
    this.completionTime = 0;
    this.earnedStars = 0;
    this.mistakes = 0;
    this.maxMistakes = level.maxMistakes ?? null;
    this.timeRemaining = level.timeLimit ?? 120;
    this.gameOverReason = "ASTRAL CLOCK EXPIRED";
    this.gameOverTitle = "LEDGER INCOMPLETE";
    this.sparkTimer = 2.0;
    this.moteTimer = 1.5;
    this.sparks = [];
    this.particles = [];
    this.floatingPopups = [];

    const challenge = this.levelManager.createChallenge(index, 0);
    this.orrery.configure(level);
    this.orrery.setChallenge(challenge);
    this.tide.reset(level);
    this.abacus.configure({
      columnCount: level.columnCount,
      heavenBeadsPerColumn: level.heavenBeadsPerColumn,
      earthBeadsPerColumn: level.earthBeadsPerColumn,
    });
    this.abacus.reset();
    this.abacus.syncTargets(challenge.columnTargets ?? challenge.targetValue);
    this.abacus.setRestrictions({ restricted: [], warned: [], resistance: null });
    this.prevRetroMask = this.orrery
      .getRetrogradeStatus()
      .arms.map((a) => (a.isRetrograde ? "1" : "0"))
      .join("");
    this.prevTideState = this.tide.tideState;
    this.player.reset(level.spawn.x, level.spawn.y);

    this.motes = [];
    this.tutorialProgress = {
      selected: false,
      slid: false,
      observed: false,
      firstBalanced: false,
      allBalanced: false,
    };
    if (spawnMotes && !level.disableTide) {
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
      this.inputManager.setKey(event.code, true);
      this._handleKeyDown(event.code, event.shiftKey);
    } else if (event.type === "keyup") {
      this.inputManager.setKey(event.code, false);
    } else if (event.type === "pointermove") {
      this.inputManager.setPointer(event.x, event.y);
      this._handlePointerMove(event.x, event.y);
    } else if (event.type === "pointerdown") {
      this.inputManager.setPointer(event.x, event.y);
      this._handlePointerDown(event.x, event.y);
    } else if (event.type === "pointerup") {
      this.inputManager.setPointer(event.x, event.y);
      this._handlePointerUp(event.x, event.y);
    } else if (event.type === "pointercancel" || event.type === "blur") {
      this.inputManager.clear();
      this.abacus.cancelDrag();
    } else if (event.type === "ui_action" && event.actionId) {
      this.audio.playButton();
      this._triggerUIAction(event.actionId);
    }
  }

  _handleKeyDown(code, shiftKey) {
    const state = this.stateManager.getState();

    if (code === "KeyM") {
      this.settings.muted = this.audio.toggleMute();
      this._saveSettings();
      return;
    }

    if (this.victorySequenceActive) return;

    if (code === "Escape" || code === "KeyP") {
      if (state === GameState.MENU && this.menuScreen !== "HOME") {
        this.audio.playButton();
        this._setMenuScreen("HOME");
        return;
      }
      if (state === GameState.PLAYING) {
        this.audio.playButton();
        this.ui.triggerTransition();
        this.stateManager.setState(GameState.PAUSED);
        return;
      }
      if (state === GameState.PAUSED) {
        this.audio.playButton();
        this.stateManager.setState(GameState.PLAYING);
        return;
      }
    }

    if (state === GameState.PAUSED) {
      if (code === "KeyR") {
        this.audio.playButton();
        this._loadLevel(this.levelIndex, true);
        this.stateManager.setState(GameState.PLAYING);
      }
      return;
    }

    if (state === GameState.MENU) {
      if ((code === "Enter" || code === "Space") && this.menuScreen === "HOME") {
        this.audio.playButton();
        this.startLevel(0);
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

    // Strict pause/overlay guard: block all gameplay input unless PLAYING
    if (state === GameState.LEVEL_COMPLETE || state === GameState.VICTORY) {
      this._updateEffects(dt);
      return;
    }

    if (this.victorySequenceActive) {
      if (state !== GameState.PLAYING) return;
      this.victorySequenceTimer = Math.max(0, this.victorySequenceTimer - dt);
      const progress = 1 - this.victorySequenceTimer / 1.9;
      this.orrery.alignForVictory(progress);
      this.tide.recede(dt * 95);
      this.abacus.setRestrictions({ restricted: [], warned: [], resistance: null });
      this.abacus.update(dt, true);
      if (Math.random() < 0.35) {
        this._emitBurst(
          432 + (Math.random() - 0.5) * 160,
          296 + (Math.random() - 0.5) * 140,
          Math.random() < 0.5 ? "#ffe58f" : "#6effc8",
          6
        );
      }
      this._updateEffects(dt);
      if (this.victorySequenceTimer <= 0) {
        this.victorySequenceActive = false;
        this.audio.playVictory();
        this.ui.triggerTransition();
        this.stateManager.setState(GameState.VICTORY);
      }
      return;
    }

    if (state !== GameState.PLAYING || this.levelCompleted) return;

    // Player movement (W = Jump, S = Drop, A/D handled via InputManager)
    if (code === "KeyW") {
      this.player.queueJump();
    } else if (code === "KeyS") {
      this.player.requestDropThrough();
    }

    // Arrow keys: navigate selectable Abacus beads
    if (code === "ArrowLeft") {
      this.abacus.moveSelection(-1, 0);
      this.tutorialProgress.selected = true;
      this.audio.playButton();
      return;
    }
    if (code === "ArrowRight") {
      this.abacus.moveSelection(1, 0);
      this.tutorialProgress.selected = true;
      this.audio.playButton();
      return;
    }
    if (code === "ArrowUp") {
      this.abacus.moveSelection(0, -1);
      this.tutorialProgress.selected = true;
      this.audio.playButton();
      return;
    }
    if (code === "ArrowDown") {
      this.abacus.moveSelection(0, 1);
      this.tutorialProgress.selected = true;
      this.audio.playButton();
      return;
    }

    // Space: select/toggle currently highlighted bead
    if (code === "Space") {
      this.tutorialProgress.selected = true;
      const res = this.abacus.toggleSelectedBead();
      if (res.blocked) {
        this._registerMistake("RAIL LOCKED!");
        return;
      }
      this.tutorialProgress.slid = true;
      this.audio.playBeadClack(1 + (this.abacus.columnCount - res.rodIndex) * 0.08);
      this.player.triggerStaffBeam(res.center.x, res.center.y);
      return;
    }

    // Enter: confirm current Abacus selection
    if (code === "Enter") {
      const conf = this.abacus.confirmSelection();
      const summary = this.abacus.getBalanceSummary();
      const matched = summary.allBalanced;
      if (matched) {
        this.audio.playLockReady();
      } else {
        this.audio.playButton();
      }
      this.player.triggerStaffBeam(conf.center.x, conf.center.y);
      const statusText = matched
        ? `ALL ${summary.columns.length} COLUMNS BALANCED`
        : `${summary.balancedCount} / ${summary.columns.length} COLUMNS BALANCED`;
      this._addPopup(
        this.abacus.bounds.x + this.abacus.bounds.w / 2,
        this.abacus.bounds.y + 12,
        statusText,
        matched ? "#8effd4" : "#ffe59e"
      );
      return;
    }

    // R: restart current level
    if (code === "KeyR") {
      this.audio.playButton();
      this._loadLevel(this.levelIndex, true);
      return;
    }

    // C: clear Abacus beads
    if (code === "KeyC") {
      if (this.abacus.getValue() !== 0) {
        this.abacus.reset();
        this.audio.playBeadClack(0.85);
      }
      return;
    }

    const rodKeyMap = {
      Digit1: 0,
      Digit2: 1,
      Digit3: 2,
      Digit4: 3,
      Digit5: 4,
      Digit6: 5,
      Digit7: 6,
      Digit8: 7,
    };
    if (code in rodKeyMap) {
      const rodIndex = rodKeyMap[code];
      if (rodIndex >= this.abacus.columnCount) return;
      if (this.abacus.isColumnRestricted(rodIndex)) {
        this._registerMistake("RAIL LOCKED!");
        return;
      }
      const delta = shiftKey ? -1 : 1;
      if (this.abacus.stepRod(rodIndex, delta)) {
        this.tutorialProgress.selected = true;
        this.tutorialProgress.slid = true;
        this.audio.playBeadClack(1 + (this.abacus.columnCount - rodIndex) * 0.08);
        this.player.triggerStaffBeam(940 + rodIndex * 38, 390);
      }
    }
  }

  _registerMistake(label = "MISTAKE!") {
    this.mistakes += 1;
    this.adjustmentStreak = 0;
    this.score = Math.max(this.levelBaseScore, this.score - 50);
    this.errorFlash = 1.0;
    this.audio.playIncorrectAdjustment();
    this._emitBurst(
      this.abacus.bounds.x + this.abacus.bounds.w / 2,
      this.abacus.bounds.y + 110,
      "#ff5a6e",
      12
    );
    this._addPopup(
      this.abacus.bounds.x + this.abacus.bounds.w / 2,
      this.abacus.bounds.y + 18,
      this.maxMistakes !== null
        ? `${label} (${this.mistakes}/${this.maxMistakes})`
        : label,
      "#ff7c8b"
    );
  }

  _handlePointerMove(x, y) {
    const state = this.stateManager.getState();

    if (state === GameState.PLAYING && this.abacus.isDragging()) {
      const dragRes = this.abacus.handlePointerMove(x, y);
      const pitch = dragRes.rodIndex !== null ? 1 + (2 - dragRes.rodIndex) * 0.12 : 1;
      if (dragRes.changed) {
        this.tutorialProgress.slid = true;
        this.audio.playBeadSnap(pitch);
        this.player.triggerStaffBeam(x, y);
      } else if (dragRes.dragging) {
        this.audio.playBeadSlide(pitch);
      }
      this.canvas.style.cursor = "grabbing";
      return;
    }

    const uiHover = this.ui.handlePointerMove(x, y);
    let abacusHover = false;
    if (state === GameState.PLAYING) {
      const res = this.abacus.handlePointerMove(x, y);
      abacusHover = res.hover;
    }
    this.canvas.style.cursor = uiHover || abacusHover ? "pointer" : "default";
  }

  _handlePointerDown(x, y) {
    if (this.victorySequenceActive) return;
    const state = this.stateManager.getState();
    const clickedBtn = this.ui.handlePointerDown(x, y);

    if (clickedBtn) {
      this.audio.playButton();
      this._triggerUIAction(clickedBtn);
      return;
    }

    if (state === GameState.PLAYING) {
      const res = this.abacus.handlePointerDown(x, y);
      if (res.blocked) {
        this._registerMistake("RAIL LOCKED!");
        return;
      }
      if (res.startedDrag) {
        this.tutorialProgress.selected = true;
        this.canvas.style.cursor = "grabbing";
      }
      if (res.changed) {
        this.tutorialProgress.slid = true;
        const pitch = res.rodIndex !== null ? 1 + (this.abacus.columnCount - res.rodIndex) * 0.08 : 1;
        this.audio.playBeadClack(pitch);
        this.player.triggerStaffBeam(x, y);
      }
    }
  }

  _handlePointerUp(x, y) {
    const state = this.stateManager.getState();
    if (state !== GameState.PLAYING) {
      this.abacus.cancelDrag();
      return;
    }

    const res = this.abacus.handlePointerUp(x, y);
    if (res.changed) {
      this.tutorialProgress.slid = true;
      const pitch = res.rodIndex !== null ? 1 + (2 - res.rodIndex) * 0.12 : 1;
      this.audio.playBeadClack(pitch);
      this.player.triggerStaffBeam(x, y);
    }
    if (res.released) {
      const hoverRes = this.abacus.handlePointerMove(x, y);
      this.canvas.style.cursor = hoverRes.hover ? "pointer" : "default";
    }
  }

  _triggerUIAction(actionId) {
    if (actionId.startsWith("select_level_")) {
      const idx = Number(actionId.replace("select_level_", ""));
      const targetLvl = this.levelManager.getLevel(idx);
      if (!Number.isNaN(idx) && targetLvl && targetLvl.id <= this.unlockedLevel) {
        this.startLevel(idx);
      } else {
        this.audio.playDamage();
      }
      return;
    }

    switch (actionId) {
      case "hud_mute":
      case "set_mute":
        this.settings.muted = this.audio.toggleMute();
        this._saveSettings();
        break;
      case "set_vol_down":
        this.settings.volume = Math.max(0, Math.round((this.settings.volume - 0.1) * 10) / 10);
        this.audio.setVolume(this.settings.volume);
        this._saveSettings();
        break;
      case "set_vol_up":
        this.settings.volume = Math.min(1, Math.round((this.settings.volume + 0.1) * 10) / 10);
        this.audio.setVolume(this.settings.volume);
        this._saveSettings();
        break;
      case "set_stars":
        this.settings.starDrift = !this.settings.starDrift;
        this._saveSettings();
        break;
      case "set_reset_scores":
        this.bestScores = {};
        this.bestStars = {};
        this.scoresClearedToast = 2.0;
        try {
          globalThis.localStorage?.removeItem("orrery_abacus_best_scores");
          globalThis.localStorage?.removeItem("orrery_abacus_best_stars");
        } catch {
          // Ignore storage errors.
        }
        break;
      case "hud_pause":
        if (this.stateManager.is(GameState.PLAYING)) {
          this.ui.triggerTransition();
          this.stateManager.setState(GameState.PAUSED);
        } else if (this.stateManager.is(GameState.PAUSED)) {
          this.stateManager.setState(GameState.PLAYING);
        }
        break;
      case "hud_restart":
        this._loadLevel(this.levelIndex, true);
        this.stateManager.setState(GameState.PLAYING);
        break;
      case "menu_play":
      case "menu_start":
      case "howto_play_l1":
        this.startLevel(0);
        break;
      case "menu_levels":
        this._setMenuScreen("LEVEL_SELECT");
        break;
      case "menu_howto":
        this._setMenuScreen("HOW_TO_PLAY");
        break;
      case "menu_settings":
        this._setMenuScreen("SETTINGS");
        break;
      case "menu_credits":
        this._setMenuScreen("CREDITS");
        break;
      case "sub_back":
        this._setMenuScreen("HOME");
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
        this.levelBaseScore = 0;
        this.score = 0;
        this.displayScore = 0;
        this._loadLevel(0, false);
        this.menuScreen = "HOME";
        this.ui.triggerTransition();
        this.stateManager.setState(GameState.MENU);
        break;
      case "next_level":
        this._advanceToNextLevel();
        break;
      case "retry_level":
      case "replay_level":
        this._loadLevel(this.levelIndex, true);
        this.stateManager.setState(GameState.PLAYING);
        break;
      case "victory_replay":
        this.startLevel(0);
        break;
      default:
        break;
    }
  }

  _advanceToNextLevel() {
    if (this.levelManager.hasNext(this.levelIndex)) {
      this.levelBaseScore = this.score;
      this._loadLevel(this.levelIndex + 1, true);
      this.stateManager.setState(GameState.PLAYING);
    } else {
      this.stateManager.setState(GameState.VICTORY);
    }
  }

  update(dt) {
    this.clockTime += dt;
    this.ui.update(dt);
    if (this.displayScore !== this.score) {
      const diff = this.score - this.displayScore;
      this.displayScore = Math.abs(diff) < 1 ? this.score : this.displayScore + diff * Math.min(1, dt * 12);
    }
    if (this.scoresClearedToast > 0) {
      this.scoresClearedToast = Math.max(0, this.scoresClearedToast - dt);
    }

    const driftScale = this.settings.starDrift ? 1 : 0.15;
    for (const star of this.stars) {
      star.phase += star.speed * dt;
      star.x += star.vx * driftScale * dt;
      if (star.x > this.width + 8) {
        star.x = -8;
      }
    }

    const state = this.stateManager.getState();
    const musicMode =
      state === GameState.MENU
        ? "MENU"
        : state === GameState.VICTORY || this.victorySequenceActive
          ? "VICTORY"
          : state === GameState.PLAYING && !this.levelCompleted
            ? this.getCurrentLevel().id === 5
              ? "LEVEL5"
              : "GAMEPLAY"
            : "SILENT";
    this.audio.updateMusic(dt, musicMode);

    if (state === GameState.MENU) {
      // Showcase all three planetary rings slowly rotating on the opening screen
      this.orrery.bodies[2].active = true;
      this.orrery.update(dt * 0.45);
      this.tide.update(dt * 0.3, 0.2);
      return;
    }

    if (state === GameState.LEVEL_COMPLETE || state === GameState.VICTORY) {
      this._updateEffects(dt);
      return;
    }

    if (this.victorySequenceActive) {
      if (state !== GameState.PLAYING) return;
      this.victorySequenceTimer = Math.max(0, this.victorySequenceTimer - dt);
      const progress = 1 - this.victorySequenceTimer / 1.9;
      this.orrery.alignForVictory(progress);
      this.tide.recede(dt * 95);
      this.abacus.setRestrictions({ restricted: [], warned: [], resistance: null });
      this.abacus.update(dt, true);
      if (Math.random() < 0.35) {
        this._emitBurst(
          432 + (Math.random() - 0.5) * 160,
          296 + (Math.random() - 0.5) * 140,
          Math.random() < 0.5 ? "#ffe58f" : "#6effc8",
          6
        );
      }
      this._updateEffects(dt);
      if (this.victorySequenceTimer <= 0) {
        this.victorySequenceActive = false;
        this.audio.playVictory();
        this.ui.triggerTransition();
        this.stateManager.setState(GameState.VICTORY);
      }
      return;
    }

    if (state !== GameState.PLAYING || this.levelCompleted) return;

    const level = this.getCurrentLevel();
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    const balanceSummary = this.abacus.getBalanceSummary();
    const isMatched = balanceSummary.allBalanced;

    // Incremental arcade column-balance rewards & accuracy streaks
    balanceSummary.columns.forEach((col, idx) => {
      const wasBal = Boolean(this.prevBalancedFlags[idx]);
      if (col.balanced && !wasBal) {
        this.audio.playColumnAligned(this.adjustmentStreak + 1);
        const colX =
          this.abacus.bounds.x +
          38 +
          ((idx + 0.5) / Math.max(1, balanceSummary.columns.length)) *
            (this.abacus.bounds.w - 76);
        this._emitBurst(colX, this.abacus.bounds.y + 195, "#ffe58f", 14);
        if (!this.rewardedColumns[idx]) {
          this.rewardedColumns[idx] = true;
          this.adjustmentStreak += 1;
          const streakBonus = Math.min(4, Math.max(0, this.adjustmentStreak - 1)) * 35;
          const pts = 150 + streakBonus;
          this.score += pts;
          const label = this.adjustmentStreak > 1 ? `+${pts} STREAK ×${this.adjustmentStreak}` : `+${pts} BALANCED`;
          this._addPopup(colX, this.abacus.bounds.y + 44, label, "#8effd4");
        }
      } else if (!col.balanced && wasBal) {
        this.adjustmentStreak = 0;
      }
      this.prevBalancedFlags[idx] = col.balanced;
    });

    // Timer warning ticks under 15 seconds
    const curTimerSec = Math.ceil(this.timeRemaining);
    if (curTimerSec > 0 && curTimerSec <= 15 && curTimerSec < this.prevTimerSec) {
      this.audio.playTimerWarning();
    }
    this.prevTimerSec = curTimerSec;

    // Update tutorial milestones
    if (this.tutorialProgress.slid && this.abacus.getValue() > 0) {
      this.tutorialProgress.observed = true;
    }
    if (balanceSummary.balancedCount >= 1) {
      this.tutorialProgress.firstBalanced = true;
    }
    if (balanceSummary.allBalanced) {
      this.tutorialProgress.allBalanced = true;
    }

    if (isMatched && !this.wasMatched) {
      this.audio.playLockReady();
    }
    this.wasMatched = isMatched;

    // Level 5: 3 escalating phases (Celestial Alignment -> Tidal Collapse -> Final Ledger)
    if (level.isFinalGrandOrrery && Array.isArray(level.phases)) {
      const targetPhase =
        balanceSummary.balancedCount >= 6 ? 3 : balanceSummary.balancedCount >= 3 ? 2 : 1;
      if (targetPhase > this.grandPhase) {
        this.grandPhase = targetPhase;
        const phaseCfg = level.phases.find((p) => p.phase === targetPhase);
        if (phaseCfg) {
          this.orrery.setSpeedMultiplier(phaseCfg.speedMult);
          this.tide.setCycleMultiplier(phaseCfg.tideMult);
          this._emitBurst(432, 296, "#ffe58f", 24);
          this._addPopup(432, 168, phaseCfg.title.toUpperCase(), "#ffe58f");
        }
      }
    }

    this.orrery.update(dt);
    this.tide.update(dt, this.orrery.syzygy);

    // Subtle planetary arm tick & retrograde / tide reversal SFX cues
    if (!level.stationaryOrrery) {
      this.armTickTimer += dt;
      if (this.armTickTimer >= 1.1) {
        this.armTickTimer = 0;
        this.audio.playArmTick(level.orrerySpeed ?? 1);
      }
      const retroMask = this.orrery
        .getRetrogradeStatus()
        .arms.map((a) => (a.isRetrograde ? "1" : "0"))
        .join("");
      if (this.prevRetroMask && retroMask !== this.prevRetroMask) {
        this.audio.playRetrogradeReversal();
        this.retroFlash = 1.0;
        this._emitBurst(432, 296, "#c084fc", 16);
      }
      this.prevRetroMask = retroMask;
    }

    if (!level.disableTide && this.tide.tideState && this.tide.tideState !== this.prevTideState) {
      if (this.prevTideState) {
        this.audio.playTideReversal(this.tide.tideState);
        this.tideFlash = 1.0;
        this._emitBurst(
          432,
          Math.min(660, this.tide.currentY),
          this.tide.tideState === "EBB" ? "#60a5fa" : "#2dd4bf",
          18
        );
      }
      this.prevTideState = this.tide.tideState;
    }
    const restriction = this.orrery.getRestrictionStatus();
    this.abacus.setRestrictions({
      restricted: restriction.restrictedColumns,
      warned: restriction.warnedColumns,
      resistance: this.tide.getBeadResistance(this.abacus.columnCount),
    });

    this.abacus.update(dt, isMatched);

    const allPlatforms = [...level.platforms, ...this.tide.getBuoyPlatforms()];
    this.player.update(
      dt,
      this.inputManager.getMovementState(),
      allPlatforms,
      this.tide,
      this.audio
    );

    if (level.winOnAllColumnsBalanced) {
      if (isMatched) {
        this._lockCurrentAlignment();
      }
    } else if (
      isMatched &&
      this._rectsOverlap(this.player.getRect(), this._getLockTriggerRect(level.lockPad))
    ) {
      this._lockCurrentAlignment();
    }

    if (!level.disableTide) {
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
    } else {
      this.player.integrity = 100;
    }

    this._updateEffects(dt);

    if (this.maxMistakes !== null && this.mistakes > this.maxMistakes) {
      this.gameOverReason = `TOO MANY MISTAKES (${this.mistakes}/${this.maxMistakes})`;
      this.gameOverTitle = "LEDGER LOCKED";
      this.audio.playGameOver();
      this.ui.triggerTransition();
      this.stateManager.setState(GameState.GAME_OVER);
    } else if (this.player.integrity <= 0) {
      this.gameOverReason = "BRASS INTEGRITY DEPLETED";
      this.gameOverTitle = "SUBMERGED IN TIDE";
      this.audio.playGameOver();
      this.ui.triggerTransition();
      this.stateManager.setState(GameState.GAME_OVER);
    } else if (this.timeRemaining <= 0) {
      this.gameOverReason = "ASTRAL CLOCK EXPIRED";
      this.gameOverTitle = "LEDGER INCOMPLETE";
      this.audio.playGameOver();
      this.ui.triggerTransition();
      this.stateManager.setState(GameState.GAME_OVER);
    }
  }

  _getLockTriggerRect(pad) {
    return { x: pad.x, y: pad.y - 38, w: pad.w, h: pad.h + 40 };
  }

  _lockCurrentAlignment() {
    if (this.levelCompleted || !this.stateManager.is(GameState.PLAYING)) return;
    const level = this.getCurrentLevel();
    this.alignmentsDone += 1;
    this.wasMatched = false;

    const chimeScore = 350 + Math.round(this.player.integrity * 2);
    this.score += chimeScore;
    this.audio.playOrreryChime();
    this.orrery.triggerChimeBurst();
    this.tide.recede(125);
    this.player.heal(15);
    if (this.alignmentsDone < level.alignmentsRequired) {
      this.abacus.reset();
    }

    const cx = level.isTutorialAlignment ? 432 : level.lockPad.x + level.lockPad.w / 2;
    const cy = level.isTutorialAlignment ? 256 : level.lockPad.y - 20;
    this._emitBurst(cx, cy, "#ffe58f", 28);
    this._addPopup(cx, cy - 20, `ALIGNED! +${chimeScore}`, "#8effd4");

    if (this.alignmentsDone >= level.alignmentsRequired) {
      this.levelCompleted = true;
      const totalLimit = level.timeLimit ?? 120;
      this.completionTime = Math.max(0, totalLimit - this.timeRemaining);
      const threeThreshold = level.threeStarTime ?? totalLimit * 0.45;
      const twoThreshold = level.twoStarTime ?? totalLimit * 0.72;
      if (this.completionTime <= threeThreshold && this.mistakes <= 1) {
        this.earnedStars = 3;
      } else if (this.completionTime <= twoThreshold) {
        this.earnedStars = 2;
      } else {
        this.earnedStars = 1;
      }

      const timeBonus = Math.round(this.timeRemaining * 8);
      const noMistakeBonus = this.mistakes === 0 ? 500 : 0;
      const levelBonus = 400 + Math.round(this.player.integrity * 2) + timeBonus + noMistakeBonus;
      this.lastZeroMistakeBonus = noMistakeBonus;
      this.lastLevelBonus = levelBonus;
      this.score += levelBonus;
      this._recordBestScore(level.id, this.score, this.earnedStars);
      this._markLevelCompleted(level.id);
      this._saveUnlockedLevel(Math.min(this.levelManager.getCount(), level.id + 1));

      if (!this.levelManager.hasNext(this.levelIndex)) {
        this.victorySequenceActive = true;
        this.victorySequenceTimer = 1.9;
        this.audio.playOrreryChime();
        this.orrery.triggerChimeBurst();
        this._emitBurst(432, 296, "#ffe58f", 42);
      } else {
        this.ui.triggerTransition();
        this.audio.playLevelComplete();
        this.stateManager.setState(GameState.LEVEL_COMPLETE);
      }
    } else {
      const nextChallenge = this.levelManager.createChallenge(
        this.levelIndex,
        this.alignmentsDone
      );
      this.orrery.setChallenge(nextChallenge);
      this.abacus.syncTargets(nextChallenge.columnTargets ?? nextChallenge.targetValue);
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
    if (this.errorFlash > 0) this.errorFlash = Math.max(0, this.errorFlash - dt * 3.2);
    if (this.retroFlash > 0) this.retroFlash = Math.max(0, this.retroFlash - dt * 1.4);
    if (this.tideFlash > 0) this.tideFlash = Math.max(0, this.tideFlash - dt * 1.5);

    if (Array.isArray(this.ambientDust)) {
      for (const d of this.ambientDust) {
        d.phase += dt * 1.8;
        d.y -= d.vy * dt;
        d.x += Math.sin(d.phase) * 7 * dt;
        if (d.y < 80) {
          d.y = 685;
          d.x = 34 + Math.random() * 800;
        }
      }
    }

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
    this.render();
  }

  getBalancedColumns() {
    this.abacus.syncTargets(
      this.orrery.challenge.columnTargets ?? this.orrery.challenge.targetValue
    );
    const summary = this.abacus.getBalanceSummary();
    return {
      count: summary.balancedCount,
      flags: summary.columns.map((c) => c.balanced),
      currentDigits: summary.columns.map((c) => c.current),
      targetDigits: summary.columns.map((c) => c.target),
    };
  }

  /** Separate full-frame render pipeline. */
  render() {
    const ctx = this.ctx;
    const level = this.getCurrentLevel();
    const state = this.stateManager.getState();

    const snapshot = {
      state,
      level,
      levels: this.levelManager.getAll(),
      alignmentsDone: this.alignmentsDone,
      alignmentsRequired: level.alignmentsRequired,
      challenge: this.orrery.challenge,
      abacusValue: this.abacus.getValue(),
      balancedColumns: this.getBalancedColumns(),
      integrity: this.player.integrity,
      tideDanger: this.tide.getDangerRatio(),
      tideStatus: this.tide.getTideStatus(),
      syzygy: this.orrery.syzygy,
      score: this.score,
      displayScore: Math.round(this.displayScore),
      adjustmentStreak: this.adjustmentStreak,
      lastLevelBonus: this.lastLevelBonus,
      lastZeroMistakeBonus: this.lastZeroMistakeBonus,
      completionTime: this.completionTime,
      earnedStars: this.earnedStars,
      mistakes: this.mistakes,
      maxMistakes: this.maxMistakes,
      unlockedLevel: this.unlockedLevel,
      restrictionStatus: this.orrery.getRestrictionStatus(),
      retrogradeStatus: this.orrery.getRetrogradeStatus(),
      muted: this.audio.isMuted(),
      volume: this.audio.getVolume(),
      clockTime: this.clockTime,
      timeRemaining: this.timeRemaining,
      menuScreen: this.menuScreen,
      settings: this.settings,
      bestScores: this.bestScores,
      bestStars: this.bestStars,
      completedLevels: this.completedLevels,
      grandPhase: this.grandPhase,
      victorySequenceActive: this.victorySequenceActive,
      scoresClearedToast: this.scoresClearedToast > 0,
      gameOverReason: this.gameOverReason,
      gameOverTitle: this.gameOverTitle,
      tutorialProgress: this.tutorialProgress,
    };

    this.ui.syncDOMHUD(state, snapshot);

    if (state === GameState.MENU) {
      this._drawMenuScene(ctx);
      this.ui.drawStateOverlay(ctx, state, snapshot);
      return;
    }

    const isMatched = this.abacus.getBalanceSummary().allBalanced;

    // 1. Dark Navy & Midnight Purple Observatory Sky + Dome Lighting
    this._drawObservatoryBackdrop(ctx);

    // 2. Glowing Stars, Constellations & Ancient Astronomical Diagrams
    this._drawCelestialDiagrams(ctx, true);

    // 3. Decorative Rotating Brass/Copper Gears & Dome Arches
    this._drawObservatoryArchitecture(ctx);

    // 4. Grand Central Celestial Orrery with Copper Arms & Planetary Tracks
    if (level.isTutorialAlignment) {
      this.orrery.draw(ctx, isMatched, {
        centerX: 432,
        centerY: 256,
        scale: 0.84,
        showBadges: true,
      });
    } else {
      this.orrery.draw(ctx, isMatched);
    }

    // 5. Observatory Platforms & Astrolabe Lock Pad (or Tutorial Story Panel on Level 1)
    this._drawArena(ctx, level, isMatched);

    // 6. Starlight Motes & Orbital Sparks
    this._drawMotesAndSparks(ctx);

    // 7. Clockwork Astronomer Player
    this.player.draw(ctx);

    // 8. Astral Tide inside Chamber + Brass Sight-Glass Tide Indicator
    this.tide.draw(ctx, 24, 840, this.height);
    this.tide.drawTideGauge(ctx, 848, 84, 28, 618, this.orrery.syzygy);

    // 9. Dedicated Abacus Bay with per-column target values
    this.abacus.draw(
      ctx,
      this.orrery.challenge.columnTargets ?? this.orrery.challenge.targetValue,
      this.tide.tideState
    );

    // 10. Particle Bursts & Floating Popups
    this._drawEffects(ctx);

    // 11. Top Astronomical Clock, HUD, Mathematical Ledger & Overlays
    this.ui.drawHUD(ctx, snapshot);
    this.ui.drawStateOverlay(ctx, state, snapshot);
  }

  _drawMenuScene(ctx) {
    // Full-screen cosmic dark navy to midnight purple sky
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, "#05081a");
    sky.addColorStop(0.45, "#11133a");
    sky.addColorStop(0.8, "#231444");
    sky.addColorStop(1, "#0d1636");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    const nebula = ctx.createRadialGradient(375, 360, 20, 375, 360, 460);
    nebula.addColorStop(0, "rgba(116, 62, 180, 0.28)");
    nebula.addColorStop(0.55, "rgba(42, 34, 102, 0.16)");
    nebula.addColorStop(1, "rgba(6, 9, 26, 0)");
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, this.width, this.height);

    if (this.mechPattern) {
      ctx.fillStyle = this.mechPattern;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Moving stars & constellations across full menu sky
    this._drawCelestialDiagrams(ctx, false);

    // Decorative brass mechanical circles & corner brass/copper gears
    this._drawMechanicalCircle(ctx, 375, 360, 326, this.clockTime * 0.02, 60);
    this._drawMechanicalCircle(ctx, 375, 360, 352, -this.clockTime * 0.015, 72);
    this._drawGear(ctx, 64, 68, 52, 16, this.clockTime * 0.14, "brass");
    this._drawGear(ctx, 128, 54, 26, 10, -this.clockTime * 0.28, "copper");
    this._drawGear(ctx, 68, 656, 44, 14, -this.clockTime * 0.16, "copper");
    this._drawGear(ctx, 1216, 66, 48, 15, -this.clockTime * 0.15, "brass");
    this._drawGear(ctx, 1212, 654, 42, 14, this.clockTime * 0.18, "copper");

    // Large Animated Celestial Orrery showcase on the left/center-left
    this.orrery.draw(ctx, false, {
      centerX: 375,
      centerY: 360,
      scale: 1.26,
      showBadges: false,
    });

    // Subtle shimmering Astral Tide along bottom horizon
    ctx.save();
    const waveGrad = ctx.createLinearGradient(0, 668, 0, 720);
    waveGrad.addColorStop(0, "rgba(61, 224, 208, 0.28)");
    waveGrad.addColorStop(1, "rgba(8, 14, 38, 0.9)");
    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    ctx.moveTo(0, 720);
    for (let x = 0; x <= this.width; x += 24) {
      const y = 684 + Math.sin(x * 0.014 + this.clockTime * 1.8) * 5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(this.width, 720);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawObservatoryBackdrop(ctx) {
    // Layer 1: Deep dark-navy and midnight-purple observatory sky
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, "#040717");
    sky.addColorStop(0.38, "#101238");
    sky.addColorStop(0.76, "#231242");
    sky.addColorStop(1, "#0b1433");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    // Midnight-purple celestial dome nebula behind the Orrery
    const nebula = ctx.createRadialGradient(432, 268, 22, 432, 268, 435);
    nebula.addColorStop(0, "rgba(116, 58, 178, 0.25)");
    nebula.addColorStop(0.55, "rgba(42, 32, 98, 0.16)");
    nebula.addColorStop(1, "rgba(6, 9, 26, 0)");
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, 860, this.height);

    // Subtle golden volumetric light shafts slanting from the dome zenith
    ctx.save();
    const beamLeft = ctx.createLinearGradient(310, 72, 210, 620);
    beamLeft.addColorStop(0, "rgba(248, 212, 128, 0.075)");
    beamLeft.addColorStop(0.6, "rgba(248, 212, 128, 0.022)");
    beamLeft.addColorStop(1, "rgba(248, 212, 128, 0)");
    ctx.fillStyle = beamLeft;
    ctx.beginPath();
    ctx.moveTo(320, 72);
    ctx.lineTo(420, 72);
    ctx.lineTo(295, 650);
    ctx.lineTo(135, 650);
    ctx.closePath();
    ctx.fill();

    const beamRight = ctx.createLinearGradient(460, 72, 620, 620);
    beamRight.addColorStop(0, "rgba(248, 212, 128, 0.065)");
    beamRight.addColorStop(0.6, "rgba(248, 212, 128, 0.018)");
    beamRight.addColorStop(1, "rgba(248, 212, 128, 0)");
    ctx.fillStyle = beamRight;
    ctx.beginPath();
    ctx.moveTo(455, 72);
    ctx.lineTo(550, 72);
    ctx.lineTo(725, 650);
    ctx.lineTo(565, 650);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Right instrument console slate + subtle golden sanctuary halo behind the Abacus
    ctx.fillStyle = "rgba(8, 10, 26, 0.88)";
    ctx.fillRect(840, 72, 440, 648);

    const abacusHalo = ctx.createRadialGradient(1074, 425, 24, 1074, 425, 250);
    abacusHalo.addColorStop(0, "rgba(232, 184, 92, 0.11)");
    abacusHalo.addColorStop(0.55, "rgba(68, 42, 124, 0.12)");
    abacusHalo.addColorStop(1, "rgba(8, 10, 26, 0)");
    ctx.fillStyle = abacusHalo;
    ctx.fillRect(840, 72, 440, 648);

    if (this.mechPattern) {
      ctx.fillStyle = this.mechPattern;
      ctx.fillRect(0, 72, this.width, 648);
    }
  }

  _drawCelestialDiagrams(ctx, clipToChamber = true) {
    ctx.save();
    if (clipToChamber) {
      ctx.beginPath();
      ctx.rect(24, 72, 816, 610);
      ctx.clip();
    }

    // Layer 2: Circular celestial diagrams & stereographic projection arcs
    ctx.strokeStyle = "rgba(212, 175, 106, 0.12)";
    ctx.lineWidth = 1.1;

    ctx.beginPath();
    ctx.arc(432, 296, 305, Math.PI * 0.96, Math.PI * 2.04);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(432, 420, 355, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Epicycle tangent circles & ecliptic latitude ellipses
    ctx.beginPath();
    ctx.ellipse(432, 296, 340, 118, -0.18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(432, 296, 340, 118, 0.18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(146, 206, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(718, 206, 54, 0, Math.PI * 2);
    ctx.stroke();

    // Mini lunar phase calibration dials inside upper spandrel circles
    for (const [dx, dy] of [
      [146, 206],
      [718, 206],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 38, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(212, 175, 106, 0.14)";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(dx, dy, 12, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(238, 204, 132, 0.12)";
      ctx.fill();
    }

    // Ancient astronomical markings & engraved mathematical annotations
    ctx.fillStyle = "rgba(232, 198, 128, 0.22)";
    ctx.font = "italic 13px Georgia, serif";
    ctx.textAlign = "center";
    const diagramSymbols = [
      ["☉  SOLSTICE", 146, 144],
      ["☽  SYZYGY", 718, 144],
      ["π ≈ 3.1416", 136, 274],
      ["φ = 1.618", 732, 274],
      ["Δθ / Δt", 162, 514],
      ["∑ ω·r²", 704, 512],
      ["♈ · ☉ · ♎", 432, 96],
    ];
    for (const [label, x, y] of diagramSymbols) {
      ctx.fillText(label, x, y);
    }

    // Animated Glowing Constellations with traveling shimmer pulse
    this.constellations.forEach((c, cIdx) => {
      const shimmer = 0.18 + (Math.sin(this.clockTime * 1.4 + cIdx * 1.7) * 0.5 + 0.5) * 0.18;
      ctx.beginPath();
      c.points.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = `rgba(123, 245, 235, ${shimmer})`;
      ctx.lineWidth = 1.15;
      ctx.stroke();

      c.points.forEach(([px, py], pIdx) => {
        const starPulse = Math.sin(this.clockTime * 2.2 + pIdx + cIdx) * 0.5 + 0.5;
        ctx.beginPath();
        ctx.arc(px, py, 4.5 + starPulse * 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(245, 218, 148, ${0.08 + starPulse * 0.12})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 238, 190, 0.85)";
        ctx.fill();
      });
    });

    // Moving twinkling stars & 4-point star flares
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

    // Layer 3: Decorative brass mechanical circles & rotating gears behind the Abacus Sanctuary
    ctx.save();
    ctx.beginPath();
    ctx.rect(880, 72, 400, 648);
    ctx.clip();
    this._drawMechanicalCircle(ctx, 1074, 425, 224, this.clockTime * 0.04, 36);
    this._drawMechanicalCircle(ctx, 1074, 425, 198, -this.clockTime * 0.06, 24);
    this._drawGear(ctx, 904, 242, 42, 14, this.clockTime * 0.12, "brass");
    this._drawGear(ctx, 1244, 608, 44, 14, -this.clockTime * 0.11, "copper");
    ctx.restore();

    // Decorative brass mechanical circles framing the Observatory Dome
    this._drawMechanicalCircle(ctx, 432, 296, 264, this.clockTime * 0.025, 48);

    // Decorative rotating meshed brass & copper gears in chamber corners
    for (const gear of this.decorativeGears) {
      this._drawGear(ctx, gear.x, gear.y, gear.r, gear.teeth, this.clockTime * gear.speed, gear.style);
    }

    // Double dome rib arches framing the chamber
    ctx.strokeStyle = "rgba(199, 155, 75, 0.34)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, 210);
    ctx.quadraticCurveTo(432, 18, 840, 210);
    ctx.stroke();

    ctx.strokeStyle = "rgba(184, 108, 62, 0.24)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(24, 224);
    ctx.quadraticCurveTo(432, 34, 840, 224);
    ctx.stroke();

    // Subtle golden sconce glows on chamber piers
    for (const [sx, sy] of [
      [30, 320],
      [834, 320],
    ]) {
      const sconce = ctx.createRadialGradient(sx, sy, 2, sx, sy, 58);
      sconce.addColorStop(0, "rgba(255, 214, 122, 0.22)");
      sconce.addColorStop(1, "rgba(255, 214, 122, 0)");
      ctx.fillStyle = sconce;
      ctx.beginPath();
      ctx.arc(sx, sy, 58, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brass bulkhead piers flanking the Observatory Chamber
    const pierGrad = ctx.createLinearGradient(0, 72, 24, 72);
    pierGrad.addColorStop(0, "#1c1738");
    pierGrad.addColorStop(0.7, "#3a2d4c");
    pierGrad.addColorStop(1, "#a67c37");

    ctx.fillStyle = pierGrad;
    ctx.fillRect(0, 72, 24, 648);
    ctx.fillRect(838, 72, 10, 648);

    // Antique brass chamber border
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

  _drawMechanicalCircle(ctx, cx, cy, radius, angle, ticks = 36) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = "rgba(212, 175, 106, 0.22)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(184, 108, 62, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 8, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2;
      const len = i % 3 === 0 ? 9 : 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (radius - len), Math.sin(a) * (radius - len));
      ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      ctx.strokeStyle = i % 3 === 0 ? "rgba(240, 211, 148, 0.3)" : "rgba(212, 175, 106, 0.15)";
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawGear(ctx, cx, cy, radius, teeth, angle, style) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.44;
    ctx.shadowColor = style === "copper" ? "rgba(232, 152, 109, 0.32)" : "rgba(248, 212, 128, 0.35)";
    ctx.shadowBlur = 8;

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

    if (level.isTutorialAlignment) {
      this._drawTutorialScroll(ctx, level);
      ctx.restore();
      return;
    }

    if (level.platforms.length === 0) {
      this._drawLevelBriefing(ctx, level);
      ctx.restore();
      return;
    }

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

  _drawLevelBriefing(ctx, level) {
    const x = 68;
    const y = 516;
    const w = 728;
    const h = 142;
    const restrict = this.orrery.getRestrictionStatus();
    const retro = this.orrery.getRetrogradeStatus();

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 14;
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, "rgba(18, 19, 50, 0.92)");
    bg.addColorStop(1, "rgba(9, 12, 32, 0.95)");
    ctx.fillStyle = bg;
    ctx.strokeStyle = restrict.activeLabels.length
      ? "#ff6b7d"
      : restrict.warningLabels.length
        ? "#ffcf5c"
        : retro.warningActive
          ? "#c084fc"
          : "#cfa252";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#3de0d0";
    ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
    ctx.fillText(
      level.isFinalGrandOrrery
        ? `LEVEL ${level.roman} · ${level.name.toUpperCase()} · PHASE ${this.grandPhase}/3`
        : `LEVEL ${level.roman} · ${level.name.toUpperCase()} (${level.difficulty.toUpperCase()})`,
      x + 22,
      y + 22
    );

    ctx.fillStyle = "#f2d699";
    ctx.font = "italic 13px Georgia, serif";
    ctx.fillText(level.story, x + 22, y + 46);

    ctx.fillStyle = "#fff4d2";
    ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
    ctx.fillText(`OBJECTIVE: ${level.objective}`, x + 22, y + 72);

    const statusLine =
      restrict.activeLabels.length > 0
        ? `RESTRICTION ACTIVE: ${restrict.activeLabels.join(" · ")}`
        : restrict.warningLabels.length > 0
          ? `WARNING: ${restrict.warningLabels.join(" · ")}`
          : "All bead rails clear — watch planetary restriction arcs!";

    ctx.fillStyle =
      restrict.activeLabels.length > 0
        ? "#ff8a98"
        : restrict.warningLabels.length > 0
          ? "#ffdf78"
          : "#8effd4";
    ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
    ctx.fillText(statusLine, x + 22, y + 100);

    if (retro.arms.length > 0 && !this.tide.getTideStatus().enabled) {
      const armSummary = retro.arms
        .map((a) => `${a.name} ${a.direction}${a.isRetrograde ? "(R)" : ""}`)
        .join(" · ");
      const retroLine = retro.warningActive
        ? `RETROGRADE REVERSAL IMMINENT (${retro.minCountdown.toFixed(1)}s) · ${armSummary}`
        : retro.anyRetrograde
          ? `RETROGRADE ACTIVE · ${armSummary}`
          : `ORBIT DIRECTIONS: ${armSummary}`;
      ctx.fillStyle = retro.warningActive
        ? "#e9d5ff"
        : retro.anyRetrograde
          ? "#c084fc"
          : "rgba(216, 200, 168, 0.85)";
      ctx.font = "bold 11.5px 'Trebuchet MS', sans-serif";
      ctx.fillText(retroLine, x + 22, y + 124);
    } else if (this.tide.getTideStatus().enabled) {
      const ts = this.tide.getTideStatus();
      const isEbb = ts.state === "EBB";
      // Visual Tide Timeline strip inside briefing panel
      const barX = x + 22;
      const barY = y + 116;
      const barW = 240;
      const barH = 14;
      ctx.fillStyle = "rgba(8, 12, 32, 0.9)";
      ctx.strokeStyle = "rgba(207, 162, 82, 0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isEbb ? "rgba(59, 130, 246, 0.55)" : "rgba(59, 130, 246, 0.2)";
      ctx.fillRect(barX + 1, barY + 1, barW / 2 - 1, barH - 2);
      ctx.fillStyle = !isEbb ? "rgba(45, 212, 191, 0.55)" : "rgba(45, 212, 191, 0.2)";
      ctx.fillRect(barX + barW / 2, barY + 1, barW / 2 - 1, barH - 2);

      const markerX = barX + (isEbb ? ts.progress * 0.5 : 0.5 + ts.progress * 0.5) * barW;
      ctx.fillStyle = "#fff3c4";
      ctx.fillRect(markerX - 1.5, barY - 1, 3, barH + 2);

      ctx.font = "bold 9.5px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isEbb ? "#eff6ff" : "rgba(216, 232, 255, 0.6)";
      ctx.fillText("EBB →", barX + barW * 0.25, barY + 7);
      ctx.fillStyle = !isEbb ? "#f0fdfa" : "rgba(204, 251, 241, 0.6)";
      ctx.fillText("← FLOOD", barX + barW * 0.75, barY + 7);

      ctx.textAlign = "left";
      ctx.fillStyle = ts.warningActive ? "#fde047" : isEbb ? "#93c5fd" : "#5eead4";
      ctx.font = "bold 11.5px 'Trebuchet MS', sans-serif";
      const tideMsg = ts.warningActive
        ? `REVERSAL TO ${ts.nextState} IN ${ts.countdown.toFixed(1)}s`
        : `${ts.state} CURRENT · NEXT IN ${ts.countdown.toFixed(1)}s`;
      ctx.fillText(tideMsg, barX + barW + 14, barY + 7);
    }

    if (this.maxMistakes !== null) {
      ctx.textAlign = "right";
      ctx.fillStyle = this.mistakes >= this.maxMistakes ? "#ff7c8b" : "#f0d394";
      ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
      ctx.fillText(`MISTAKES: ${this.mistakes} / ${this.maxMistakes}`, x + w - 22, y + 22);
    }
    ctx.restore();
  }

  _drawTutorialScroll(ctx, level) {
    const x = 68;
    const y = 438;
    const w = 728;
    const h = 186;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 16;
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, "rgba(18, 19, 50, 0.94)");
    bg.addColorStop(1, "rgba(9, 12, 32, 0.96)");
    ctx.fillStyle = bg;
    ctx.strokeStyle = "#cfa252";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#3de0d0";
    ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
    ctx.fillText(`LEVEL I · ${level.name.toUpperCase()}  (${level.difficulty.toUpperCase()})`, x + 22, y + 20);

    ctx.fillStyle = "#f2d699";
    ctx.font = "italic 13px Georgia, serif";
    ctx.fillText(level.story, x + 22, y + 40);

    ctx.fillStyle = "#fff4d2";
    ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
    ctx.fillText(`OBJECTIVE: ${level.objective}`, x + 22, y + 61);

    // Divider line
    ctx.strokeStyle = "rgba(212, 175, 106, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 76);
    ctx.lineTo(x + w - 22, y + 76);
    ctx.stroke();

    // 5-Step Tutorial Sequence
    const steps = [
      { key: "selected", text: "1. Select a bead (Click, or Arrow keys)." },
      { key: "slid", text: "2. Slide the bead (Drag bead, or press Space)." },
      { key: "observed", text: "3. Observe the numerical value update above each rod." },
      { key: "firstBalanced", text: "4. Balance the first column to match its target." },
      { key: "allBalanced", text: "5. Balance all remaining columns before time runs out!" },
    ];

    let activeFound = false;
    steps.forEach((step, idx) => {
      const done = Boolean(this.tutorialProgress[step.key]);
      const isCurrent = !done && !activeFound;
      if (isCurrent) activeFound = true;

      const sy = y + 95 + idx * 19;
      const badge = done ? "✓" : isCurrent ? "▶" : "○";
      ctx.fillStyle = done ? "#6effc8" : isCurrent ? "#ffe59e" : "rgba(212, 175, 106, 0.55)";
      ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
      ctx.fillText(badge, x + 24, sy);

      ctx.fillStyle = done
        ? "#98ffda"
        : isCurrent
          ? "#ffffff"
          : "rgba(235, 224, 198, 0.68)";
      ctx.font = isCurrent ? "bold 13px 'Trebuchet MS', sans-serif" : "13px 'Trebuchet MS', sans-serif";
      ctx.fillText(step.text, x + 44, sy);
    });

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
    // Subtle celestial observatory ambient stardust
    if (Array.isArray(this.ambientDust)) {
      for (const d of this.ambientDust) {
        ctx.globalAlpha = 0.16 + 0.14 * Math.sin(d.phase);
        ctx.fillStyle = d.tint;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Retrograde reversal shimmering orbital wave
    if (this.retroFlash > 0) {
      const r = 65 + (1 - this.retroFlash) * 195;
      ctx.globalAlpha = this.retroFlash * 0.65;
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(432, 296, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Tide reversal crest glow wave
    if (this.tideFlash > 0) {
      ctx.globalAlpha = this.tideFlash * 0.5;
      ctx.strokeStyle = this.tide.tideState === "EBB" ? "#60a5fa" : "#2dd4bf";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(24, this.tide.currentY);
      ctx.lineTo(840, this.tide.currentY);
      ctx.stroke();
    }

    // Red warning glow around Abacus Bay on incorrect action
    if (this.errorFlash > 0) {
      const b = this.abacus.bounds;
      ctx.globalAlpha = this.errorFlash * 0.48;
      ctx.strokeStyle = "#ff5a6e";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4, 14);
      ctx.stroke();
    }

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
