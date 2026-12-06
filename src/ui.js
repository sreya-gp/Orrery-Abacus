/**
 * Observatory HUD, Top Astronomical Clock, Mathematical Ledger Panel,
 * Professional Main Menu (Play, Level Select, How To Play, Settings, Credits),
 * and smooth screen transition manager.
 */
export class UIManager {
  constructor() {
    this.buttons = [];
    this.hoveredId = null;
    this.hoverWeights = new Map();
    this.menuTime = 0;
    this.transitionAlpha = 1;
    this.transitionSlide = 0;
  }

  _setButtons(list) {
    this.buttons = list;
  }

  /** Trigger a smooth fade/glide transition when changing menu screens or states. */
  triggerTransition() {
    this.transitionAlpha = 0;
    this.transitionSlide = 18;
  }

  update(dt) {
    this.menuTime += dt;
    if (this.transitionAlpha < 1) {
      this.transitionAlpha = Math.min(1, this.transitionAlpha + dt * 4.5);
    }
    if (this.transitionSlide > 0) {
      this.transitionSlide = Math.max(0, this.transitionSlide - dt * 90);
    }

    const activeIds = new Set(this.buttons.map((b) => b.id));
    for (const btn of this.buttons) {
      const target = this.hoveredId === btn.id ? 1 : 0;
      const prev = this.hoverWeights.get(btn.id) ?? 0;
      const next = prev + (target - prev) * Math.min(1, dt * 13);
      this.hoverWeights.set(btn.id, next);
    }
    for (const key of this.hoverWeights.keys()) {
      if (!activeIds.has(key)) this.hoverWeights.delete(key);
    }
  }

  handlePointerMove(px, py) {
    this.hoveredId = null;
    for (const btn of this.buttons) {
      if (this._contains(btn, px, py)) {
        this.hoveredId = btn.id;
        return true;
      }
    }
    return false;
  }

  handlePointerDown(px, py) {
    for (const btn of this.buttons) {
      if (this._contains(btn, px, py)) {
        return btn.id;
      }
    }
    return null;
  }

  _contains(rect, px, py) {
    return (
      px >= rect.x &&
      px <= rect.x + rect.w &&
      py >= rect.y &&
      py <= rect.y + rect.h
    );
  }

  _formatTime(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  drawHUD(ctx, snapshot) {
    const {
      level,
      alignmentsDone,
      alignmentsRequired,
      challenge,
      abacusValue,
      integrity,
      tideDanger,
      syzygy,
      score,
      muted,
      clockTime = 0,
      timeRemaining = 150,
    } = snapshot;

    const isMatched = abacusValue === challenge.targetValue;
    const lowTime = timeRemaining <= 25;

    ctx.save();

    // Top Observatory Brass Cornice Bar
    const barGrad = ctx.createLinearGradient(0, 0, 0, 72);
    barGrad.addColorStop(0, "rgba(7, 10, 28, 0.96)");
    barGrad.addColorStop(1, "rgba(18, 16, 46, 0.92)");
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, 1280, 72);

    ctx.strokeStyle = "#c99e52";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 72);
    ctx.lineTo(1280, 72);
    ctx.stroke();

    // Left: Level Title + Alignment Jewels
    ctx.fillStyle = "#f4d794";
    ctx.font = "bold 14px Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`LEVEL ${level.roman} · ${level.name.toUpperCase()}`, 22, 24);

    ctx.fillStyle = "rgba(235, 222, 192, 0.72)";
    ctx.font = "11px 'Trebuchet MS', sans-serif";
    ctx.fillText("CONJUNCTIONS:", 22, 49);

    for (let i = 0; i < alignmentsRequired; i++) {
      const px = 122 + i * 20;
      const py = 49;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      if (i < alignmentsDone) {
        ctx.fillStyle = "#6effc8";
      } else if (i === alignmentsDone && isMatched) {
        ctx.fillStyle = "#ffe58f";
      } else {
        ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
      }
      ctx.fill();
      ctx.strokeStyle = "#d4af6a";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Astronomical Clock at the Top (cx: 332, cy: 38)
    this._drawAstronomicalClock(ctx, 332, 38, 30, clockTime, syzygy);

    // Timer Badge beside Astronomical Clock
    ctx.textAlign = "left";
    ctx.fillStyle = lowTime ? "#ff8a98" : "rgba(240, 211, 148, 0.78)";
    ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
    ctx.fillText("LEDGER TIMER", 374, 21);
    ctx.fillStyle = lowTime ? "#ff5a6e" : "#fff2cf";
    ctx.font = "bold 20px Georgia, serif";
    ctx.fillText(this._formatTime(timeRemaining), 374, 45);

    // Center Plaque: Conjunction Formula / Lock Status
    const plaqueX = 468;
    const plaqueY = 10;
    const plaqueW = 304;
    const plaqueH = 52;
    ctx.fillStyle = isMatched ? "rgba(18, 62, 56, 0.92)" : "rgba(14, 18, 46, 0.95)";
    ctx.strokeStyle = isMatched ? "#6effc8" : "#d4a957";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(plaqueX, plaqueY, plaqueW, plaqueH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    if (isMatched) {
      ctx.fillStyle = "#98ffda";
      ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
      ctx.fillText("HARMONY ALIGNED", plaqueX + plaqueW / 2, plaqueY + 17);
      ctx.fillStyle = "#fff5d4";
      ctx.font = "bold 14px Georgia, serif";
      ctx.fillText("REACH GOLDEN LOCK PAD", plaqueX + plaqueW / 2, plaqueY + 37);
    } else {
      ctx.fillStyle = "rgba(240, 211, 148, 0.82)";
      ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
      ctx.fillText("CELESTIAL EQUATION", plaqueX + plaqueW / 2, plaqueY + 15);
      ctx.fillStyle = "#fff4d2";
      ctx.font = "bold 21px Georgia, serif";
      ctx.fillText(`${challenge.promptText} = ?`, plaqueX + plaqueW / 2, plaqueY + 37);
    }

    // Right: Integrity, Tide Status, Score, Mute & Pause
    const intX = 792;
    ctx.textAlign = "left";
    ctx.fillStyle = integrity < 30 ? "#ff7c8b" : "#a9e8ff";
    ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
    ctx.fillText(`INTEGRITY ${Math.ceil(integrity)}%`, intX, 18);

    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.beginPath();
    ctx.roundRect(intX, 25, 130, 10, 4);
    ctx.fill();

    ctx.fillStyle = integrity < 30 ? "#ff5a6e" : "#3de0d0";
    ctx.beginPath();
    ctx.roundRect(intX, 25, (130 * Math.max(0, integrity)) / 100, 10, 4);
    ctx.fill();

    ctx.fillStyle = syzygy > 0.72 ? "#7bf5eb" : "rgba(240, 211, 148, 0.85)";
    ctx.fillText(syzygy > 0.72 ? "SYZYGY SURGE!" : "TIDAL LEVEL", intX, 49);
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.beginPath();
    ctx.roundRect(intX, 56, 130, 7, 3);
    ctx.fill();
    ctx.fillStyle = tideDanger > 0.7 ? "#ff6b7d" : "#2fc7c2";
    ctx.beginPath();
    ctx.roundRect(intX, 56, 130 * tideDanger, 7, 3);
    ctx.fill();

    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(240, 211, 148, 0.75)";
    ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
    ctx.fillText("SCORE", 1126, 20);
    ctx.fillStyle = "#fff2cf";
    ctx.font = "bold 22px Georgia, serif";
    ctx.fillText(String(score).padStart(5, "0"), 1126, 44);

    const hudBtns = [
      { id: "hud_mute", x: 1144, y: 18, w: 54, h: 36, label: muted ? "MUTE" : "SFX" },
      { id: "hud_pause", x: 1206, y: 18, w: 54, h: 36, label: "II" },
    ];
    this._setButtons(hudBtns);
    for (const btn of hudBtns) {
      this._drawBrassButton(ctx, btn, true);
    }

    this._drawMathLedger(ctx, snapshot, isMatched);

    // Compact engraved controls plaque below the Abacus Bay
    const card = { x: 886, y: 638, w: 376, h: 64 };
    ctx.fillStyle = "rgba(11, 14, 38, 0.9)";
    ctx.strokeStyle = "rgba(212, 175, 106, 0.42)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#f2d699";
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText("INSTRUMENT CONTROLS", card.x + 14, card.y + 16);

    ctx.fillStyle = "rgba(244, 236, 216, 0.84)";
    ctx.font = "11.5px 'Trebuchet MS', sans-serif";
    ctx.fillText("Move: A/D or Arrows  ·  Jump: W / Space  ·  Drop: S", card.x + 14, card.y + 35);
    ctx.fillText("Abacus: Click Beads or [1][2][3]  ·  Clear: [R]  ·  Pause: [P]", card.x + 14, card.y + 52);

    ctx.restore();
  }

  _drawAstronomicalClock(ctx, cx, cy, r, clockTime, syzygy) {
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
    ctx.shadowBlur = 10;
    const bezelGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    bezelGrad.addColorStop(0, "#f5da9a");
    bezelGrad.addColorStop(0.5, "#b78534");
    bezelGrad.addColorStop(1, "#6b4a18");
    ctx.fillStyle = bezelGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    const faceGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    faceGrad.addColorStop(0, "#1c1744");
    faceGrad.addColorStop(1, "#070b1e");
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(212, 175, 106, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const r1 = i % 3 === 0 ? r - 7 : r - 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1));
      ctx.strokeStyle = i % 3 === 0 ? "#ffe59e" : "rgba(212, 175, 106, 0.65)";
      ctx.lineWidth = i % 3 === 0 ? 1.8 : 1;
      ctx.stroke();
    }

    const moonX = cx + Math.cos(clockTime * 0.4 - Math.PI / 2) * 10;
    const moonY = cy + Math.sin(clockTime * 0.4 - Math.PI / 2) * 10;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 4, 0, Math.PI * 2);
    ctx.fillStyle = syzygy > 0.72 ? "#7bf5eb" : "#e3ba6b";
    ctx.fill();

    const hAngle = clockTime * 0.08 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(hAngle) * (r * 0.48), cy + Math.sin(hAngle) * (r * 0.48));
    ctx.strokeStyle = "#f2d699";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.stroke();

    const mAngle = clockTime * 0.48 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(mAngle) * (r * 0.72), cy + Math.sin(mAngle) * (r * 0.72));
    ctx.strokeStyle = "#fff1c7";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const sAngle = clockTime * 1.8 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(sAngle) * 5, cy - Math.sin(sAngle) * 5);
    ctx.lineTo(cx + Math.cos(sAngle) * (r * 0.82), cy + Math.sin(sAngle) * (r * 0.82));
    ctx.strokeStyle = "#e08454";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe699";
    ctx.fill();
    ctx.restore();
  }

  _drawMathLedger(ctx, snapshot, isMatched) {
    const { challenge, abacusValue } = snapshot;
    const x = 886;
    const y = 84;
    const w = 376;
    const h = 126;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = 14;

    const ledgerGrad = ctx.createLinearGradient(x, y, x, y + h);
    ledgerGrad.addColorStop(0, "rgba(22, 20, 52, 0.96)");
    ledgerGrad.addColorStop(1, "rgba(12, 15, 38, 0.97)");
    ctx.fillStyle = ledgerGrad;
    ctx.strokeStyle = isMatched ? "#6effc8" : "#cfa252";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(212, 175, 106, 0.1)";
    ctx.lineWidth = 1;
    for (let ly = y + 38; ly < y + h - 12; ly += 22) {
      ctx.beginPath();
      ctx.moveTo(x + 14, ly);
      ctx.lineTo(x + w - 14, ly);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(x + 42, y + 30);
    ctx.lineTo(x + 42, y + h - 10);
    ctx.strokeStyle = "rgba(209, 114, 82, 0.25)";
    ctx.stroke();

    ctx.fillStyle = "rgba(232, 196, 120, 0.35)";
    ctx.font = "italic 22px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("∑", x + 26, y + 66);

    ctx.textAlign = "left";
    ctx.fillStyle = "#e8c47a";
    ctx.font = "bold 12px Georgia, serif";
    ctx.fillText("MATHEMATICAL LEDGER", x + 16, y + 18);

    ctx.textAlign = "right";
    ctx.fillStyle = isMatched ? "#79ffc9" : "rgba(212, 175, 106, 0.72)";
    ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
    ctx.fillText(isMatched ? "STATUS: LOCK READY" : "FOLIO IV · ORBITAL SUM", x + w - 16, y + 18);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(235, 224, 198, 0.75)";
    ctx.font = "12px 'Trebuchet MS', sans-serif";
    ctx.fillText("Target:", x + 52, y + 48);

    ctx.fillStyle = "#fff5d6";
    ctx.font = "bold 20px Georgia, serif";
    ctx.fillText(`${challenge.promptText} = ${isMatched ? challenge.targetValue : "?"}`, x + 104, y + 48);

    const bodyNames = ["Luna", "Hermes", "Kronos"];
    const breakdown = challenge.activeIndices
      .map((bodyIdx, i) => `${bodyNames[bodyIdx]} [${challenge.operands[i]}]`)
      .join("  ·  ");
    ctx.fillStyle = "rgba(123, 245, 235, 0.85)";
    ctx.font = "12px 'Trebuchet MS', sans-serif";
    ctx.fillText(breakdown, x + 52, y + 74);

    const diff = challenge.targetValue - abacusValue;
    const hint = isMatched
      ? "Matched! Touch Golden Lock Pad."
      : diff > 0
        ? `Add +${diff} on Abacus`
        : `Reduce by ${Math.abs(diff)} on Abacus`;

    ctx.fillStyle = isMatched ? "#79ffc9" : "#f0d394";
    ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
    ctx.fillText(
      `Abacus: ${String(abacusValue).padStart(3, "0")}   (${hint})`,
      x + 52,
      y + 102
    );
    ctx.restore();
  }

  drawStateOverlay(ctx, state, snapshot) {
    if (state === "PLAYING") return;

    ctx.save();
    if (state === "MENU") {
      this._drawMenuScreens(ctx, snapshot);
    } else {
      ctx.fillStyle = "rgba(6, 8, 26, 0.78)";
      ctx.fillRect(0, 0, 1280, 720);
      ctx.globalAlpha = this.transitionAlpha;
      ctx.translate(0, this.transitionSlide * 0.4);

      if (state === "PAUSED") {
        this._drawPaused(ctx);
      } else if (state === "LEVEL_COMPLETE") {
        this._drawLevelComplete(ctx, snapshot);
      } else if (state === "GAME_OVER") {
        this._drawGameOver(ctx, snapshot);
      } else if (state === "VICTORY") {
        this._drawVictory(ctx, snapshot);
      }
    }
    ctx.restore();
  }

  _drawMenuScreens(ctx, snapshot) {
    const screen = snapshot.menuScreen || "HOME";
    ctx.save();
    ctx.globalAlpha = this.transitionAlpha;

    if (screen === "HOME") {
      this._drawHomeMenu(ctx, snapshot);
    } else {
      // Subtle translucent scrim over animated orrery when viewing sub-screens
      ctx.fillStyle = "rgba(6, 8, 26, 0.64)";
      ctx.fillRect(0, 0, 1280, 720);
      ctx.translate(0, this.transitionSlide * 0.45);

      if (screen === "LEVEL_SELECT") {
        this._drawLevelSelect(ctx, snapshot);
      } else if (screen === "HOW_TO_PLAY") {
        this._drawHowToPlay(ctx);
      } else if (screen === "SETTINGS") {
        this._drawSettings(ctx, snapshot);
      } else if (screen === "CREDITS") {
        this._drawCredits(ctx);
      }
    }

    ctx.restore();
  }

  _drawHomeMenu(ctx, snapshot) {
    // Subtle dark gradient vignette on the right side so the animated Orrery shines on the left
    const vig = ctx.createLinearGradient(520, 0, 1280, 0);
    vig.addColorStop(0, "rgba(6, 8, 26, 0)");
    vig.addColorStop(0.45, "rgba(8, 10, 30, 0.72)");
    vig.addColorStop(1, "rgba(7, 9, 26, 0.94)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 1280, 720);

    const panelX = 724;
    const panelY = 74;
    const panelW = 486;
    const panelH = 572;

    // Ornate brass-framed menu plinth
    this._drawPanel(ctx, panelX, panelY, panelW, panelH, "#cfa252");

    // Decorative corner emblem above title
    ctx.textAlign = "center";
    ctx.fillStyle = "#3de0d0";
    ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
    ctx.fillText("CELESTIAL OBSERVATORY CHRONOMETER", panelX + panelW / 2, panelY + 46);

    // Main Title with golden gradient glow
    ctx.save();
    ctx.shadowColor = "rgba(245, 200, 100, 0.35)";
    ctx.shadowBlur = 18;
    const titleGrad = ctx.createLinearGradient(0, panelY + 68, 0, panelY + 122);
    titleGrad.addColorStop(0, "#fff8dc");
    titleGrad.addColorStop(0.55, "#f3cf7a");
    titleGrad.addColorStop(1, "#b88230");
    ctx.fillStyle = titleGrad;
    ctx.font = "bold 46px Georgia, serif";
    ctx.fillText("ORRERY ABACUS", panelX + panelW / 2, panelY + 96);
    ctx.restore();

    // Subtitle
    ctx.fillStyle = "rgba(244, 236, 216, 0.88)";
    ctx.font = "italic 16px Georgia, serif";
    ctx.fillText('"Balance the heavens before time runs out."', panelX + panelW / 2, panelY + 136);

    // Ornamental divider line
    ctx.strokeStyle = "rgba(212, 175, 106, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(panelX + 58, panelY + 162);
    ctx.lineTo(panelX + panelW - 58, panelY + 162);
    ctx.stroke();

    ctx.fillStyle = "#e8c47a";
    ctx.beginPath();
    ctx.arc(panelX + panelW / 2, panelY + 162, 4, 0, Math.PI * 2);
    ctx.fill();

    // 5 Glowing Brass Menu Buttons
    const bx = panelX + 68;
    const bw = panelW - 136;
    const bh = 54;
    const gap = 14;
    const startY = panelY + 190;

    const buttons = [
      { id: "menu_play", x: bx, y: startY, w: bw, h: bh, label: "PLAY", primary: true },
      { id: "menu_levels", x: bx, y: startY + (bh + gap), w: bw, h: bh, label: "LEVEL SELECT" },
      { id: "menu_howto", x: bx, y: startY + (bh + gap) * 2, w: bw, h: bh, label: "HOW TO PLAY" },
      { id: "menu_settings", x: bx, y: startY + (bh + gap) * 3, w: bw, h: bh, label: "SETTINGS" },
      { id: "menu_credits", x: bx, y: startY + (bh + gap) * 4, w: bw, h: bh, label: "CREDITS" },
    ];
    this._setButtons(buttons);

    for (const btn of buttons) {
      this._drawBrassButton(ctx, btn, false);
    }

    // Footer hint
    ctx.fillStyle = "rgba(212, 175, 106, 0.65)";
    ctx.font = "12px 'Trebuchet MS', sans-serif";
    ctx.fillText(
      `Six Celestial Trials · Audio ${snapshot.muted ? "Muted" : "Active"} [M]`,
      panelX + panelW / 2,
      panelY + panelH - 22
    );
  }

  _drawLevelSelect(ctx, snapshot) {
    const px = 160;
    const py = 74;
    const pw = 960;
    const ph = 572;
    this._drawPanel(ctx, px, py, pw, ph);

    ctx.textAlign = "center";
    ctx.fillStyle = "#3de0d0";
    ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
    ctx.fillText("CELESTIAL EXPEDITIONS", 640, py + 40);

    ctx.fillStyle = "#f7df9f";
    ctx.font = "bold 36px Georgia, serif";
    ctx.fillText("SELECT AN ALIGNMENT", 640, py + 78);

    const levels = snapshot.levels || [];
    const bestScores = snapshot.bestScores || {};
    const cols = 3;
    const cardW = 274;
    const cardH = 152;
    const gapX = 24;
    const gapY = 22;
    const gridX = px + (pw - (cardW * cols + gapX * (cols - 1))) / 2;
    const gridY = py + 118;

    const buttons = [];
    levels.forEach((lvl, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = gridX + col * (cardW + gapX);
      const y = gridY + row * (cardH + gapY);
      buttons.push({
        id: `select_level_${idx}`,
        x,
        y,
        w: cardW,
        h: cardH,
        level: lvl,
        bestScore: bestScores[lvl.id] || 0,
      });
    });

    const backBtn = {
      id: "sub_back",
      x: 500,
      y: py + ph - 74,
      w: 280,
      h: 48,
      label: "BACK TO MENU  [ESC]",
    };
    buttons.push(backBtn);
    this._setButtons(buttons);

    for (const btn of buttons) {
      if (btn.id === "sub_back") {
        this._drawBrassButton(ctx, btn, false);
      } else {
        this._drawLevelCard(ctx, btn);
      }
    }
  }

  _drawLevelCard(ctx, card) {
    const w = this.hoverWeights.get(card.id) ?? 0;
    const lift = w * 3;
    const x = card.x;
    const y = card.y - lift;
    const { w: cw, h: ch, level, bestScore } = card;

    ctx.save();
    ctx.shadowColor = w > 0.05 ? `rgba(243, 200, 100, ${0.38 * w})` : "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 10 + w * 14;

    const grad = ctx.createLinearGradient(x, y, x, y + ch);
    grad.addColorStop(0, w > 0.2 ? "rgba(42, 34, 86, 0.96)" : "rgba(20, 21, 54, 0.94)");
    grad.addColorStop(1, "rgba(9, 13, 34, 0.97)");
    ctx.fillStyle = grad;
    ctx.strokeStyle = w > 0.35 ? "#fff0be" : "#c79e52";
    ctx.lineWidth = 1.8 + w * 1.1;
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    // Roman numeral medallion
    ctx.fillStyle = "rgba(212, 175, 106, 0.16)";
    ctx.strokeStyle = "#d4af6a";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x + 34, y + 36, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffe59e";
    ctx.font = "bold 15px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(level.roman, x + 34, y + 37);

    // Level name & difficulty
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff3cf";
    ctx.font = "bold 17px Georgia, serif";
    ctx.fillText(level.name, x + 62, y + 29);

    ctx.fillStyle = "#7bf5eb";
    ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
    ctx.fillText(
      `${level.difficulty.toUpperCase()}  ·  ${level.alignmentsRequired} LOCKS  ·  ${this._formatTime(level.timeLimit)}`,
      x + 62,
      y + 49
    );

    // Subtitle wrapped cleanly
    ctx.fillStyle = "rgba(238, 228, 204, 0.8)";
    ctx.font = "12.5px 'Trebuchet MS', sans-serif";
    this._drawWrappedText(ctx, level.subtitle, x + 18, y + 82, cw - 36, 17);

    // Footer best score & launch cue
    ctx.fillStyle = bestScore > 0 ? "#8effd4" : "rgba(212, 175, 106, 0.65)";
    ctx.font = "bold 11.5px 'Trebuchet MS', sans-serif";
    ctx.fillText(bestScore > 0 ? `BEST: ${bestScore}` : "UNRECORDED", x + 18, y + ch - 18);

    ctx.textAlign = "right";
    ctx.fillStyle = w > 0.2 ? "#fff5d6" : "#d4af6a";
    ctx.fillText("LAUNCH →", x + cw - 18, y + ch - 18);
    ctx.restore();
  }

  _drawHowToPlay(ctx) {
    const px = 190;
    const py = 74;
    const pw = 900;
    const ph = 572;
    this._drawPanel(ctx, px, py, pw, ph);

    ctx.textAlign = "center";
    ctx.fillStyle = "#3de0d0";
    ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
    ctx.fillText("OBSERVATORY MANUAL", 640, py + 40);

    ctx.fillStyle = "#f7df9f";
    ctx.font = "bold 36px Georgia, serif";
    ctx.fillText("HOW TO PLAY", 640, py + 78);

    const cards = [
      {
        glyph: "∑",
        title: "SLIDE THE ABACUS BEADS",
        desc: "Slide the abacus beads to balance column sums. Upper copper beads equal 5; lower brass beads equal 1. Click beads directly or press [1], [2], [3] ([R] to clear).",
      },
      {
        glyph: "☉",
        title: "OBSERVE THE PLANETARY ARMS",
        desc: "Observe the planetary arms rotating around the central sun. Active planets display orbital operands that form the current harmonic equation in the Mathematical Ledger.",
      },
      {
        glyph: "≈",
        title: "WATCH THE TIDE INDICATOR",
        desc: "Watch the ebb and flood tide indicator beside the chamber. Lunar alignments trigger Syzygy Surges—ride floating buoys, gather Starlight Motes, and stay above water.",
      },
      {
        glyph: "⧖",
        title: "BEAT THE LEDGER TIMER",
        desc: "Complete the ledger before the timer expires. Once your Abacus SUM matches the Ledger target, move onto the glowing Golden Lock Pad to chime the Orrery and push back the sea.",
      },
    ];

    const cw = 394;
    const ch = 158;
    const gapX = 28;
    const gapY = 22;
    const startX = px + (pw - (cw * 2 + gapX)) / 2;
    const startY = py + 114;

    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = startX + col * (cw + gapX);
      const cy = startY + row * (ch + gapY);

      ctx.fillStyle = "rgba(10, 14, 38, 0.85)";
      ctx.strokeStyle = "rgba(212, 175, 106, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, ch, 12);
      ctx.fill();
      ctx.stroke();

      // Emblem circle
      ctx.fillStyle = "rgba(212, 175, 106, 0.16)";
      ctx.strokeStyle = "#d4af6a";
      ctx.beginPath();
      ctx.arc(cx + 32, cy + 34, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffe59e";
      ctx.font = "bold 18px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.glyph, cx + 32, cy + 35);

      ctx.textAlign = "left";
      ctx.fillStyle = "#f4d794";
      ctx.font = "bold 14px Georgia, serif";
      ctx.fillText(c.title, cx + 60, cy + 35);

      ctx.fillStyle = "rgba(244, 236, 216, 0.86)";
      ctx.font = "13px 'Trebuchet MS', sans-serif";
      this._drawWrappedText(ctx, c.desc, cx + 20, cy + 68, cw - 40, 19);
    });

    const buttons = [
      { id: "howto_play_l1", x: 340, y: py + ph - 74, w: 280, h: 48, label: "PLAY LEVEL 1", primary: true },
      { id: "sub_back", x: 660, y: py + ph - 74, w: 280, h: 48, label: "BACK TO MENU  [ESC]" },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawBrassButton(ctx, b, false));
  }

  _drawSettings(ctx, snapshot) {
    const px = 310;
    const py = 104;
    const pw = 660;
    const ph = 512;
    this._drawPanel(ctx, px, py, pw, ph);

    ctx.textAlign = "center";
    ctx.fillStyle = "#3de0d0";
    ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
    ctx.fillText("OBSERVATORY CALIBRATION", 640, py + 40);

    ctx.fillStyle = "#f7df9f";
    ctx.font = "bold 36px Georgia, serif";
    ctx.fillText("SETTINGS", 640, py + 78);

    const settings = snapshot.settings || { starDrift: true };
    const volPct = Math.round((snapshot.volume ?? 0.8) * 100);

    // Setting Rows
    const rows = [
      { label: "MASTER AUDIO", y: py + 148 },
      { label: "SOUND VOLUME", y: py + 216 },
      { label: "MOVING STARFIELD", y: py + 284 },
      { label: "HIGH SCORE ARCHIVE", y: py + 352 },
    ];

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (const row of rows) {
      ctx.fillStyle = "rgba(244, 236, 216, 0.9)";
      ctx.font = "bold 15px Georgia, serif";
      ctx.fillText(row.label, px + 68, row.y);

      ctx.strokeStyle = "rgba(212, 175, 106, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + 68, row.y + 32);
      ctx.lineTo(px + pw - 68, row.y + 32);
      ctx.stroke();
    }

    const buttons = [
      {
        id: "set_mute",
        x: px + pw - 230,
        y: py + 126,
        w: 162,
        h: 42,
        label: snapshot.muted ? "MUTED" : "ENABLED",
        primary: !snapshot.muted,
      },
      { id: "set_vol_down", x: px + pw - 230, y: py + 194, w: 46, h: 42, label: "−" },
      { id: "set_vol_up", x: px + pw - 114, y: py + 194, w: 46, h: 42, label: "+" },
      {
        id: "set_stars",
        x: px + pw - 230,
        y: py + 262,
        w: 162,
        h: 42,
        label: settings.starDrift ? "DYNAMIC" : "MINIMAL",
        primary: settings.starDrift,
      },
      {
        id: "set_reset_scores",
        x: px + pw - 230,
        y: py + 330,
        w: 162,
        h: 42,
        label: snapshot.scoresClearedToast ? "CLEARED!" : "RESET SCORES",
      },
      { id: "sub_back", x: 500, y: py + ph - 74, w: 280, h: 48, label: "BACK TO MENU  [ESC]" },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawBrassButton(ctx, b, false));

    // Volume numeric readout between - and +
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff2cf";
    ctx.font = "bold 16px Georgia, serif";
    ctx.fillText(`${volPct}%`, px + pw - 149, py + 216);
  }

  _drawCredits(ctx) {
    const px = 310;
    const py = 104;
    const pw = 660;
    const ph = 512;
    this._drawPanel(ctx, px, py, pw, ph);

    ctx.textAlign = "center";
    ctx.fillStyle = "#3de0d0";
    ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
    ctx.fillText("HONOR ROLL OF THE OBSERVATORY", 640, py + 42);

    ctx.fillStyle = "#f7df9f";
    ctx.font = "bold 36px Georgia, serif";
    ctx.fillText("CREDITS", 640, py + 82);

    const entries = [
      ["GAME DESIGN & CELESTIAL MECHANICS", "Orrery Abacus Studio"],
      ["OBSERVATORY ART & PROCEDURAL RENDERING", "HTML5 Canvas 2D Graphics Engine"],
      ["WEB AUDIO SYNTHESIS & FOLEY", "Procedural Brass & Soroban Soundscape"],
      ["ARCHITECTURE", "Modular ES6 JavaScript · Zero External Engines"],
    ];

    entries.forEach(([role, credit], i) => {
      const y = py + 152 + i * 64;
      ctx.fillStyle = "#d4af6a";
      ctx.font = "bold 11.5px 'Trebuchet MS', sans-serif";
      ctx.fillText(role, 640, y);

      ctx.fillStyle = "#fff4d8";
      ctx.font = "18px Georgia, serif";
      ctx.fillText(credit, 640, y + 24);
    });

    const buttons = [
      { id: "sub_back", x: 500, y: py + ph - 74, w: 280, h: 48, label: "BACK TO MENU  [ESC]" },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawBrassButton(ctx, b, false));
  }

  _drawPaused(ctx) {
    const px = 420;
    const py = 185;
    const pw = 440;
    const ph = 350;
    this._drawPanel(ctx, px, py, pw, ph);

    ctx.textAlign = "center";
    ctx.fillStyle = "#f7df9f";
    ctx.font = "bold 34px Georgia, serif";
    ctx.fillText("OBSERVATORY PAUSED", 640, py + 62);

    ctx.fillStyle = "rgba(244, 236, 216, 0.78)";
    ctx.font = "15px 'Trebuchet MS', sans-serif";
    ctx.fillText("Time is suspended across the celestial rings.", 640, py + 100);

    const buttons = [
      { id: "pause_resume", x: 495, y: py + 136, w: 290, h: 48, label: "RESUME  [P / ESC]", primary: true },
      { id: "pause_restart", x: 495, y: py + 198, w: 290, h: 46, label: "RESTART LEVEL" },
      { id: "pause_menu", x: 495, y: py + 258, w: 290, h: 46, label: "MAIN MENU" },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawBrassButton(ctx, b, false));
  }

  _drawLevelComplete(ctx, snapshot) {
    const px = 380;
    const py = 165;
    const pw = 520;
    const ph = 390;
    this._drawPanel(ctx, px, py, pw, ph, "#6effc8");

    ctx.textAlign = "center";
    ctx.fillStyle = "#6effc8";
    ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
    ctx.fillText(`CONJUNCTION ${snapshot.level.roman} COMPLETE`, 640, py + 52);

    ctx.fillStyle = "#fff2cf";
    ctx.font = "bold 36px Georgia, serif";
    ctx.fillText(snapshot.level.name, 640, py + 96);

    ctx.fillStyle = "rgba(244, 236, 216, 0.88)";
    ctx.font = "17px 'Trebuchet MS', sans-serif";
    ctx.fillText(`Level Bonus: +${snapshot.lastLevelBonus} pts`, 640, py + 158);
    ctx.fillText(`Total Score: ${snapshot.score}`, 640, py + 194);
    ctx.fillText(`Time Remaining: ${this._formatTime(snapshot.timeRemaining)}`, 640, py + 230);

    const buttons = [
      { id: "next_level", x: 485, y: py + 286, w: 310, h: 54, label: "NEXT CONJUNCTION  [ENTER]", primary: true },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawBrassButton(ctx, b, false));
  }

  _drawGameOver(ctx, snapshot) {
    const px = 390;
    const py = 175;
    const pw = 500;
    const ph = 370;
    this._drawPanel(ctx, px, py, pw, ph, "#ff6b7d");

    ctx.textAlign = "center";
    ctx.fillStyle = "#ff7c8b";
    ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
    ctx.fillText(snapshot.gameOverReason || "BRASS INTEGRITY DEPLETED", 640, py + 52);

    ctx.fillStyle = "#fff2cf";
    ctx.font = "bold 38px Georgia, serif";
    ctx.fillText(snapshot.gameOverTitle || "SUBMERGED IN TIDE", 640, py + 98);

    ctx.fillStyle = "rgba(244, 236, 216, 0.84)";
    ctx.font = "16px 'Trebuchet MS', sans-serif";
    ctx.fillText(`Reached Level ${snapshot.level.roman}: ${snapshot.level.name}`, 640, py + 152);
    ctx.fillText(`Final Score: ${snapshot.score}`, 640, py + 184);

    const buttons = [
      { id: "retry_level", x: 495, y: py + 224, w: 290, h: 50, label: "RETRY LEVEL  [ENTER]", primary: true },
      { id: "gameover_menu", x: 495, y: py + 288, w: 290, h: 46, label: "MAIN MENU" },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawBrassButton(ctx, b, false));
  }

  _drawVictory(ctx, snapshot) {
    const px = 340;
    const py = 145;
    const pw = 600;
    const ph = 430;
    this._drawPanel(ctx, px, py, pw, ph, "#ffe58f");

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe58f";
    ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
    ctx.fillText("ALL SIX CELESTIAL CONJUNCTIONS HARMONIZED", 640, py + 54);

    ctx.fillStyle = "#fff6d8";
    ctx.font = "bold 42px Georgia, serif";
    ctx.fillText("GRAND ORRERY MASTERED", 640, py + 106);

    ctx.fillStyle = "#8effd4";
    ctx.font = "18px 'Trebuchet MS', sans-serif";
    ctx.fillText("The Astral Sea recedes beneath the golden astrolabe.", 640, py + 154);

    ctx.fillStyle = "#f2d699";
    ctx.font = "bold 28px Georgia, serif";
    ctx.fillText(`FINAL SCORE: ${snapshot.score}`, 640, py + 216);

    const buttons = [
      { id: "victory_replay", x: 485, y: py + 276, w: 310, h: 52, label: "NEW EXPEDITION  [ENTER]", primary: true },
      { id: "victory_menu", x: 485, y: py + 342, w: 310, h: 46, label: "MAIN MENU" },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawBrassButton(ctx, b, false));
  }

  _drawPanel(ctx, x, y, w, h, borderColor = "#d4af6a") {
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
    ctx.shadowBlur = 26;
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, "rgba(18, 17, 48, 0.96)");
    grad.addColorStop(1, "rgba(8, 12, 32, 0.97)");
    ctx.fillStyle = grad;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(240, 211, 148, 0.24)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 9, y + 9, w - 18, h - 18, 12);
    ctx.stroke();

    // Decorative corner brass rivets
    for (const [rx, ry] of [
      [x + 18, y + 18],
      [x + w - 18, y + 18],
      [x + 18, y + h - 18],
      [x + w - 18, y + h - 18],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#e3ba6b";
      ctx.fill();
    }
    ctx.restore();
  }

  /** Glowing antique brass button with smooth hover glow, scale, and shimmer. */
  _drawBrassButton(ctx, btn, compact = false) {
    const hover = this.hoverWeights.get(btn.id) ?? 0;
    const scale = compact ? 1 + hover * 0.03 : 1 + hover * 0.024;
    const cx = btn.x + btn.w / 2;
    const cy = btn.y + btn.h / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);

    // Outer brass glow
    ctx.shadowColor = btn.primary
      ? `rgba(110, 255, 200, ${0.28 + hover * 0.45})`
      : `rgba(242, 198, 109, ${0.18 + hover * 0.48})`;
    ctx.shadowBlur = 10 + hover * 16;

    const grad = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
    if (btn.primary) {
      grad.addColorStop(0, hover > 0.2 ? "#327a78" : "#22595e");
      grad.addColorStop(0.5, hover > 0.2 ? "#215a5e" : "#153d44");
      grad.addColorStop(1, "#0d252e");
    } else {
      grad.addColorStop(0, hover > 0.2 ? "#59411b" : "#302419");
      grad.addColorStop(0.5, hover > 0.2 ? "#3d2c16" : "#1d1828");
      grad.addColorStop(1, "#121124");
    }

    ctx.fillStyle = grad;
    ctx.strokeStyle = hover > 0.35 ? "#fff4cf" : btn.primary ? "#6effc8" : "#cfa252";
    ctx.lineWidth = (compact ? 1.5 : 1.8) + hover * 0.9;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, compact ? 8 : 11);
    ctx.fill();
    ctx.stroke();

    // Inner filigree highlight + shimmer sweep on hover
    ctx.shadowBlur = 0;
    ctx.strokeStyle = `rgba(255, 240, 196, ${0.14 + hover * 0.28})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(btn.x + 3, btn.y + 3, btn.w - 6, btn.h - 6, compact ? 6 : 8);
    ctx.stroke();

    if (hover > 0.05 && !compact) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 11);
      ctx.clip();
      const sweepX = btn.x + ((this.menuTime * 190) % (btn.w + 120)) - 60;
      const sheen = ctx.createLinearGradient(sweepX - 35, 0, sweepX + 35, 0);
      sheen.addColorStop(0, "rgba(255, 245, 200, 0)");
      sheen.addColorStop(0.5, `rgba(255, 245, 200, ${0.16 * hover})`);
      sheen.addColorStop(1, "rgba(255, 245, 200, 0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
      ctx.restore();
    }

    // Ornamental pips on full-size buttons
    if (!compact && btn.w > 180) {
      const pipAlpha = 0.35 + hover * 0.65;
      ctx.fillStyle = btn.primary
        ? `rgba(110, 255, 200, ${pipAlpha})`
        : `rgba(244, 214, 154, ${pipAlpha})`;
      for (const px of [btn.x + 18, btn.x + btn.w - 18]) {
        ctx.beginPath();
        ctx.moveTo(px, cy - 4);
        ctx.lineTo(px + 4, cy);
        ctx.lineTo(px, cy + 4);
        ctx.lineTo(px - 4, cy);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.fillStyle = hover > 0.3 ? "#ffffff" : "#fff4d8";
    ctx.font = compact
      ? "bold 12px 'Trebuchet MS', sans-serif"
      : "bold 16px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(btn.label, cx, cy + 1);
    ctx.restore();
  }

  _drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(" ");
    let line = "";
    let curY = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = word;
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, curY);
  }
}
