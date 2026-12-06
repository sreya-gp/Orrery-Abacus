import { Game } from "./game.js";

const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 720;

/**
 * Bootstrap the HTML5 Canvas, DPI scaling, pointer mapping, and requestAnimationFrame loop.
 */
function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("Orrery Abacus: #game-canvas element not found.");
  }

  const ctx = canvas.getContext("2d");

  function syncCanvasResolution() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  syncCanvasResolution();
  window.addEventListener("resize", syncCanvasResolution);

  const game = new Game(canvas);

  function toLogicalCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_WIDTH / rect.width;
    const scaleY = LOGICAL_HEIGHT / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  // Keyboard bindings
  window.addEventListener("keydown", (e) => {
    const preventKeys = [
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "Space",
    ];
    if (preventKeys.includes(e.code)) {
      e.preventDefault();
    }
    game.handleInput({
      type: "keydown",
      code: e.code,
      shiftKey: e.shiftKey,
    });
  });

  window.addEventListener("keyup", (e) => {
    game.handleInput({
      type: "keyup",
      code: e.code,
      shiftKey: e.shiftKey,
    });
  });

  // Pointer bindings
  canvas.addEventListener("pointermove", (e) => {
    const pos = toLogicalCoords(e.clientX, e.clientY);
    game.handleInput({ type: "pointermove", x: pos.x, y: pos.y });
  });

  canvas.addEventListener("pointerdown", (e) => {
    canvas.focus();
    const pos = toLogicalCoords(e.clientX, e.clientY);
    game.handleInput({ type: "pointerdown", x: pos.x, y: pos.y });
  });

  // Fixed-capped requestAnimationFrame loop
  let lastTimestamp = performance.now();

  function frame(now) {
    const rawDt = (now - lastTimestamp) / 1000;
    lastTimestamp = now;
    const dt = Math.min(rawDt, 0.05);

    game.update(dt);
    game.draw();

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

window.addEventListener("DOMContentLoaded", bootstrap);
