/**
 * Observatory HUD, Top Astronomical Clock, Mathematical Ledger Panel,
 * and state overlay renderer / button hit-tester.
 */
export class UIManager {
  constructor() {
    this.buttons = [];
    this.hoveredId = null;
  }

  _setButtons(list) {
    this.buttons = list;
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
    } = snapshot;

    const isMatched = abacusValue === challenge.targetValue;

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

    // 3. Astronomical Clock at the Top (cx: 344, cy: 38)
    this._drawAstronomicalClock(ctx, 344, 38, 32, clockTime, syzygy);

    // Center Plaque: Conjunction Formula / Lock Status
    const plaqueX = 398;
    const plaqueY = 10;
    const plaqueW = 368;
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
      ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
      ctx.fillText("HARMONY ALIGNED", plaqueX + plaqueW / 2, plaqueY + 17);
      ctx.fillStyle = "#fff5d4";
      ctx.font = "bold 15px Georgia, serif";
      ctx.fillText("STEP ONTO THE GOLDEN LOCK PAD", plaqueX + plaqueW / 2, plaqueY + 37);
    } else {
      ctx.fillStyle = "rgba(240, 211, 148, 0.82)";
      ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
      ctx.fillText("CELESTIAL EQUATION", plaqueX + plaqueW / 2, plaqueY + 15);
      ctx.fillStyle = "#fff4d2";
      ctx.font = "bold 22px Georgia, serif";
      ctx.fillText(`${challenge.promptText} = ?`, plaqueX + plaqueW / 2, plaqueY + 37);
    }

    // Right: Integrity, Tide Status, Score, Mute & Pause
    const intX = 788;
    ctx.textAlign = "left";
    ctx.fillStyle = integrity < 30 ? "#ff7c8b" : "#a9e8ff";
    ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
    ctx.fillText(`INTEGRITY ${Math.ceil(integrity)}%`, intX, 18);

    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.beginPath();
    ctx.roundRect(intX, 25, 134, 10, 4);
    ctx.fill();

    ctx.fillStyle = integrity < 30 ? "#ff5a6e" : "#3de0d0";
    ctx.beginPath();
    ctx.roundRect(intX, 25, (134 * Math.max(0, integrity)) / 100, 10, 4);
    ctx.fill();

    ctx.fillStyle = syzygy > 0.72 ? "#7bf5eb" : "rgba(240, 211, 148, 0.85)";
    ctx.fillText(syzygy > 0.72 ? "SYZYGY SURGE!" : "TIDAL LEVEL", intX, 49);
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.beginPath();
    ctx.roundRect(intX, 56, 134, 7, 3);
    ctx.fill();
    ctx.fillStyle = tideDanger > 0.7 ? "#ff6b7d" : "#2fc7c2";
    ctx.beginPath();
    ctx.roundRect(intX, 56, 134 * tideDanger, 7, 3);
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
      this._drawButton(ctx, btn, this.hoveredId === btn.id, true);
    }

    // 5. Mathematical Ledger Panel (x: 886, y: 84, w: 376, h: 126)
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

  /** Ornate antique brass Astronomical Clock mounted at the top cornice. */
  _drawAstronomicalClock(ctx, cx, cy, r, clockTime, syzygy) {
    ctx.save();

    // Outer brass bezel shadow + metallic ring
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

    // Midnight face dial
    ctx.shadowBlur = 0;
    const faceGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    faceGrad.addColorStop(0, "#1c1744");
    faceGrad.addColorStop(1, "#070b1e");
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Inner zodiac track
    ctx.strokeStyle = "rgba(212, 175, 106, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 7, 0, Math.PI * 2);
    ctx.stroke();

    // 12 hour markers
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

    // Rotating Moon Phase aperture in upper dial
    const moonX = cx + Math.cos(clockTime * 0.4 - Math.PI / 2) * 11;
    const moonY = cy + Math.sin(clockTime * 0.4 - Math.PI / 2) * 11;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = syzygy > 0.72 ? "#7bf5eb" : "#e3ba6b";
    ctx.fill();

    // Brass Hour Hand
    const hAngle = clockTime * 0.08 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(hAngle) * (r * 0.48), cy + Math.sin(hAngle) * (r * 0.48));
    ctx.strokeStyle = "#f2d699";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.stroke();

    // Brass Minute Hand
    const mAngle = clockTime * 0.48 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(mAngle) * (r * 0.72), cy + Math.sin(mAngle) * (r * 0.72));
    ctx.strokeStyle = "#fff1c7";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Copper Escapement Second Needle
    const sAngle = clockTime * 1.8 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(sAngle) * 6, cy - Math.sin(sAngle) * 6);
    ctx.lineTo(cx + Math.cos(sAngle) * (r * 0.82), cy + Math.sin(sAngle) * (r * 0.82));
    ctx.strokeStyle = "#e08454";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Center pin
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe699";
    ctx.fill();

    ctx.restore();
  }

  /** Antique Astronomer's Mathematical Ledger Panel above the Abacus Bay. */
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
    // Subtle ruled ledger lines & left margin rule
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

    // Decorative etched mathematical watermark symbol in left margin
    ctx.fillStyle = "rgba(232, 196, 120, 0.35)";
    ctx.font = "italic 22px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("∑", x + 26, y + 66);

    // Header strip
    ctx.textAlign = "left";
    ctx.fillStyle = "#e8c47a";
    ctx.font = "bold 12px Georgia, serif";
    ctx.fillText("MATHEMATICAL LEDGER", x + 16, y + 18);

    ctx.textAlign = "right";
    ctx.fillStyle = isMatched ? "#79ffc9" : "rgba(212, 175, 106, 0.72)";
    ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
    ctx.fillText(isMatched ? "STATUS: LOCK READY" : "FOLIO IV · ORBITAL SUM", x + w - 16, y + 18);

    // Equation line
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(235, 224, 198, 0.75)";
    ctx.font = "12px 'Trebuchet MS', sans-serif";
    ctx.fillText("Target:", x + 52, y + 48);

    ctx.fillStyle = "#fff5d6";
    ctx.font = "bold 20px Georgia, serif";
    ctx.fillText(`${challenge.promptText} = ${isMatched ? challenge.targetValue : "?"}`, x + 104, y + 48);

    // Planetary operand tags
    const bodyNames = ["Luna", "Hermes", "Kronos"];
    const breakdown = challenge.activeIndices
      .map((bodyIdx, i) => `${bodyNames[bodyIdx]} [${challenge.operands[i]}]`)
      .join("  ·  ");
    ctx.fillStyle = "rgba(123, 245, 235, 0.85)";
    ctx.font = "12px 'Trebuchet MS', sans-serif";
    ctx.fillText(breakdown, x + 52, y + 74);

    // Abacus comparison footer inside ledger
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
    ctx.fillStyle = state === "MENU" ? "rgba(6, 8, 26, 0.66)" : "rgba(6, 8, 26, 0.78)";
    ctx.fillRect(0, 0, 1280, 720);

    if (state === "MENU") {
      this._drawMenu(ctx);
    } else if (state === "PAUSED") {
      this._drawPaused(ctx);
    } else if (state === "LEVEL_COMPLETE") {
      this._drawLevelComplete(ctx, snapshot);
    } else if (state === "GAME_OVER") {
      this._drawGameOver(ctx, snapshot);
    } else if (state === "VICTORY") {
      this._drawVictory(ctx, snapshot);
    }

    ctx.restore();
  }

  _drawPanel(ctx, x, y, w, h, borderColor = "#d4af6a") {
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = 24;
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

    ctx.strokeStyle = "rgba(240, 211, 148, 0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 9, y + 9, w - 18, h - 18, 12);
    ctx.stroke();
  }

  _drawButton(ctx, btn, isHovered, compact = false) {
    ctx.save();
    ctx.fillStyle = isHovered
      ? "rgba(212, 175, 106, 0.34)"
      : btn.primary
        ? "rgba(42, 118, 122, 0.45)"
        : "rgba(255, 255, 255, 0.07)";
    ctx.strokeStyle = isHovered ? "#fff1c7" : btn.primary ? "#6effc8" : "#c79e52";
    ctx.lineWidth = isHovered ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, compact ? 8 : 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff5dc";
    ctx.font = compact
      ? "bold 12px 'Trebuchet MS', sans-serif"
      : "bold 17px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
    ctx.restore();
  }

  _drawMenu(ctx) {
    const px = 290;
    const py = 110;
    const pw = 700;
    const ph = 500;
    this._drawPanel(ctx, px, py, pw, ph);

    ctx.textAlign = "center";
    ctx.fillStyle = "#3de0d0";
    ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
    ctx.fillText("ANCIENT ASTRONOMICAL OBSERVATORY", 640, py + 48);

    ctx.fillStyle = "#f7df9f";
    ctx.font = "bold 52px Georgia, serif";
    ctx.fillText("ORRERY ABACUS", 640, py + 102);

    ctx.fillStyle = "rgba(244, 236, 216, 0.85)";
    ctx.font = "italic 17px Georgia, serif";
    ctx.fillText("Calculate the heavens to tame the rising Astral Sea.", 640, py + 144);

    ctx.fillStyle = "rgba(8, 11, 28, 0.72)";
    ctx.strokeStyle = "rgba(212, 175, 106, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(px + 54, py + 174, pw - 108, 178, 12);
    ctx.fill();
    ctx.stroke();

    const lines = [
      "1. Consult the Mathematical Ledger & Orrery for the target harmony.",
      "2. Slide the Soroban Abacus beads (Heaven = 5, Earth = 1) or press [1][2][3].",
      "3. Once Abacus SUM matches the Ledger, step onto the Golden Lock Pad!",
      "4. Climb observatory catwalks & buoys to stay above the Sight-Glass Tide.",
      "5. Gather Starlight Motes to restore Integrity and calm the waters.",
    ];
    ctx.textAlign = "left";
    ctx.fillStyle = "#efe4c9";
    ctx.font = "14.5px 'Trebuchet MS', sans-serif";
    lines.forEach((line, i) => {
      ctx.fillText(line, px + 76, py + 206 + i * 30);
    });

    const buttons = [
      { id: "menu_start", x: 480, y: py + 382, w: 320, h: 56, label: "BEGIN EXPEDITION  [ENTER]", primary: true },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawButton(ctx, b, this.hoveredId === b.id));

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(212, 175, 106, 0.7)";
    ctx.font = "13px 'Trebuchet MS', sans-serif";
    ctx.fillText("5 Celestial Conjunctions · Desktop Keyboard + Mouse", 640, py + 468);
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
      { id: "pause_menu", x: 495, y: py + 258, w: 290, h: 46, label: "RETURN TO MENU" },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawButton(ctx, b, this.hoveredId === b.id));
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
    ctx.fillText(`Integrity Preserved: ${Math.ceil(snapshot.integrity)}%`, 640, py + 230);

    const buttons = [
      { id: "next_level", x: 485, y: py + 286, w: 310, h: 54, label: "NEXT CONJUNCTION  [ENTER]", primary: true },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawButton(ctx, b, this.hoveredId === b.id));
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
    ctx.fillText("BRASS INTEGRITY DEPLETED", 640, py + 52);

    ctx.fillStyle = "#fff2cf";
    ctx.font = "bold 38px Georgia, serif";
    ctx.fillText("SUBMERGED IN TIDE", 640, py + 98);

    ctx.fillStyle = "rgba(244, 236, 216, 0.84)";
    ctx.font = "16px 'Trebuchet MS', sans-serif";
    ctx.fillText(`Reached Level ${snapshot.level.roman}: ${snapshot.level.name}`, 640, py + 152);
    ctx.fillText(`Final Score: ${snapshot.score}`, 640, py + 184);

    const buttons = [
      { id: "retry_level", x: 495, y: py + 224, w: 290, h: 50, label: "RETRY LEVEL  [ENTER]", primary: true },
      { id: "gameover_menu", x: 495, y: py + 288, w: 290, h: 46, label: "MAIN MENU" },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawButton(ctx, b, this.hoveredId === b.id));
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
    ctx.fillText("ALL FIVE CELESTIAL CONJUNCTIONS HARMONIZED", 640, py + 54);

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
    buttons.forEach((b) => this._drawButton(ctx, b, this.hoveredId === b.id));
  }
}
