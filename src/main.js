import { Game, GameState } from "./game.js";

const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 720;
const FIXED_DT = 1 / 60;
const MAX_FRAME_DT = 0.1;

let isBootstrapped = false;
let listenerController = null;

/**
 * Bootstrap the HTML5 Canvas, responsive DPI/resize handling,
 * single-bound centralized input listeners, and fixed-timestep requestAnimationFrame loop.
 */
function bootstrap() {
  if (isBootstrapped) return;
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("Orrery Abacus: #game-canvas element not found.");
  }

  isBootstrapped = true;
  const ctx = canvas.getContext("2d");
  const game = new Game(canvas);

  function syncCanvasResolution() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rect = canvas.getBoundingClientRect();
    game.handleResize(rect.width || LOGICAL_WIDTH, rect.height || LOGICAL_HEIGHT, dpr);
    render();
  }

  function toLogicalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const safeW = rect.width || LOGICAL_WIDTH;
    const safeH = rect.height || LOGICAL_HEIGHT;
    return {
      x: ((clientX - rect.left) * LOGICAL_WIDTH) / safeW,
      y: ((clientY - rect.top) * LOGICAL_HEIGHT) / safeH,
    };
  }

  function bindInputListeners() {
    if (listenerController) {
      listenerController.abort();
    }
    listenerController = new AbortController();
    const { signal } = listenerController;

    const preventKeys = new Set([
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "Space",
      "PageUp",
      "PageDown",
    ]);

    let activePointerId = null;

    window.addEventListener(
      "keydown",
      (e) => {
        if (preventKeys.has(e.code)) {
          e.preventDefault();
        }
        game.handleInput({
          type: "keydown",
          code: e.code,
          shiftKey: e.shiftKey,
        });
      },
      { signal }
    );

    window.addEventListener(
      "keyup",
      (e) => {
        game.handleInput({
          type: "keyup",
          code: e.code,
          shiftKey: e.shiftKey,
        });
      },
      { signal }
    );

    canvas.addEventListener(
      "pointerdown",
      (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        canvas.focus();
        activePointerId = e.pointerId;
        if (typeof canvas.setPointerCapture === "function") {
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture errors on synthetic events.
          }
        }
        const pos = toLogicalCoords(e.clientX, e.clientY);
        game.handleInput({ type: "pointerdown", x: pos.x, y: pos.y });
      },
      { signal }
    );

    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.target !== canvas && activePointerId !== e.pointerId) return;
        const pos = toLogicalCoords(e.clientX, e.clientY);
        game.handleInput({ type: "pointermove", x: pos.x, y: pos.y });
      },
      { signal }
    );

    window.addEventListener(
      "pointerup",
      (e) => {
        if (activePointerId !== e.pointerId && e.target !== canvas) return;
        if (
          activePointerId === e.pointerId &&
          typeof canvas.releasePointerCapture === "function"
        ) {
          try {
            if (canvas.hasPointerCapture?.(e.pointerId)) {
              canvas.releasePointerCapture(e.pointerId);
            }
          } catch {
            // Ignore release errors.
          }
        }
        activePointerId = null;
        const pos = toLogicalCoords(e.clientX, e.clientY);
        game.handleInput({ type: "pointerup", x: pos.x, y: pos.y });
      },
      { signal }
    );

    window.addEventListener(
      "pointercancel",
      () => {
        activePointerId = null;
        game.handleInput({ type: "pointercancel" });
      },
      { signal }
    );

    window.addEventListener(
      "blur",
      () => {
        activePointerId = null;
        game.handleInput({ type: "blur" });
      },
      { signal }
    );

    const muteBtn = document.getElementById("hud-btn-mute");
    if (muteBtn) {
      muteBtn.addEventListener(
        "click",
        () => {
          game.handleInput({ type: "ui_action", actionId: "hud_mute" });
          canvas.focus();
        },
        { signal }
      );
    }

    const pauseBtn = document.getElementById("hud-btn-pause");
    if (pauseBtn) {
      pauseBtn.addEventListener(
        "click",
        () => {
          game.handleInput({ type: "ui_action", actionId: "hud_pause" });
          canvas.focus();
        },
        { signal }
      );
    }

    const restartBtn = document.getElementById("hud-btn-restart");
    if (restartBtn) {
      restartBtn.addEventListener(
        "click",
        () => {
          game.handleInput({ type: "ui_action", actionId: "hud_restart" });
          canvas.focus();
        },
        { signal }
      );
    }

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) {
          activePointerId = null;
          game.handleInput({ type: "blur" });
          if (game.stateManager.is(GameState.PLAYING)) {
            game.stateManager.setState(GameState.PAUSED);
          }
        } else {
          lastTimestamp = performance.now();
          accumulator = 0;
        }
      },
      { signal }
    );

    window.addEventListener("resize", syncCanvasResolution, { signal });
  }

  /** Separate simulation update step. */
  function update(dt) {
    game.update(dt);
  }

  /** Separate full-frame render step. */
  function render() {
    game.render();
  }

  let lastTimestamp = performance.now();
  let accumulator = 0;

  function gameLoop(now) {
    const frameDt = Math.min(Math.max(0, (now - lastTimestamp) / 1000), MAX_FRAME_DT);
    lastTimestamp = now;
    accumulator += frameDt;

    while (accumulator >= FIXED_DT) {
      update(FIXED_DT);
      accumulator -= FIXED_DT;
    }

    render();
    requestAnimationFrame(gameLoop);
  }

  if (typeof ResizeObserver !== "undefined") {
    const frame = document.getElementById("canvas-frame") || canvas;
    const ro = new ResizeObserver(() => syncCanvasResolution());
    ro.observe(frame);
  }
  bindInputListeners();
  syncCanvasResolution();
  requestAnimationFrame(gameLoop);
}

window.addEventListener("DOMContentLoaded", bootstrap, { once: true });
