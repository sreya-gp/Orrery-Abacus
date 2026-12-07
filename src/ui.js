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
    this._dom = null;
  }

  _getDOMRefs() {
    if (typeof document === "undefined") return null;
    if (this._dom) return this._dom;
    const shell = document.getElementById("hud-shell");
    if (!shell) return null;
    this._dom = {
      level: document.getElementById("hud-level"),
      timer: document.getElementById("hud-timer"),
      timerPill: document.querySelector(".hud-pill-timer"),
      score: document.getElementById("hud-score"),
      balancedCols: document.getElementById("hud-balanced-cols"),
      balancedWrap: document.querySelector(".hud-big-readout"),
      mistakesBadge: document.getElementById("hud-mistakes-badge"),
      colPipsContainer: document.getElementById("hud-col-pips"),
      colPips: [],
      targetVal: document.getElementById("hud-target-value"),
      targetExpr: document.getElementById("hud-target-expr"),
      currentVal: document.getElementById("hud-current-value"),
      currentCols: document.getElementById("hud-current-cols"),
      tideBadge: document.getElementById("hud-tide-badge"),
      tideTimeline: document.getElementById("hud-tide-timeline"),
      tideMarker: document.getElementById("hud-tide-marker"),
      tideFill: document.getElementById("hud-tide-fill"),
      tideNote: document.getElementById("hud-tide-note"),
      retroBadge: document.getElementById("hud-retro-badge"),
      retroArms: document.getElementById("hud-retro-arms"),
      progressText: document.getElementById("hud-progress-text"),
      progressFill: document.getElementById("hud-progress-fill"),
      progressTrack: document.querySelector(".hud-progress-track"),
      muteBtn: document.getElementById("hud-btn-mute"),
      pauseBtn: document.getElementById("hud-btn-pause"),
    };
    return this._dom;
  }

  /** Sync responsive outer brass HUD elements without overlapping the Canvas area. */
  syncDOMHUD(state, snapshot) {
    if (typeof document === "undefined") return;
    const isMenu = state === "MENU";
    document.body.classList.toggle("hud-active", !isMenu);
    if (isMenu) return;

    const dom = this._getDOMRefs();
    if (!dom) return;

    const {
      level,
      alignmentsDone,
      alignmentsRequired,
      challenge,
      abacusValue,
      balancedColumns,
      tideDanger,
      syzygy,
      score,
      timeRemaining = 150,
    } = snapshot;

    const isMatched = balancedColumns
      ? balancedColumns.count === balancedColumns.currentDigits.length
      : abacusValue === challenge.targetValue;
    const lowTime = timeRemaining <= 20;

    if (dom.level) dom.level.textContent = `LEVEL ${level.roman} · ${level.name.toUpperCase()}`;
    if (dom.timer) dom.timer.textContent = this._formatTime(timeRemaining);
    if (dom.timerPill) dom.timerPill.classList.toggle("is-low", lowTime);
    if (dom.score) dom.score.textContent = String(snapshot.displayScore ?? score).padStart(5, "0");

    if (balancedColumns) {
      const totalCols = balancedColumns.currentDigits.length;
      if (dom.balancedCols) dom.balancedCols.textContent = `${balancedColumns.count} / ${totalCols}`;
      if (dom.balancedWrap) dom.balancedWrap.classList.toggle("is-all-balanced", balancedColumns.count === totalCols);

      if (dom.mistakesBadge) {
        dom.mistakesBadge.textContent =
          snapshot.maxMistakes !== null && snapshot.maxMistakes !== undefined
            ? `Mistakes: ${snapshot.mistakes ?? 0} / ${snapshot.maxMistakes}`
            : `Mistakes: ${snapshot.mistakes ?? 0}`;
      }

      // Rebuild column pips cleanly if column count changed
      if (dom.colPipsContainer && dom.colPips.length !== totalCols) {
        dom.colPipsContainer.innerHTML = "";
        dom.colPipsContainer.className = `hud-column-pips cols-${totalCols}`;
        const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
        const labels = totalCols === 3 ? ["C", "X", "I"] : roman.slice(0, totalCols);
        dom.colPips = labels.map((lbl, idx) => {
          const el = document.createElement("div");
          el.className = "hud-col-pip";
          el.dataset.col = String(idx);
          el.innerHTML = `<span>${lbl}</span><small>×</small>`;
          dom.colPipsContainer.appendChild(el);
          return el;
        });
      }

      const restrictedSet = new Set(snapshot.restrictionStatus?.restrictedColumns || []);
      const warnedSet = new Set(snapshot.restrictionStatus?.warnedColumns || []);
      dom.colPips.forEach((pip, i) => {
        const ok = Boolean(balancedColumns.flags[i]);
        const locked = restrictedSet.has(i);
        const warned = !locked && warnedSet.has(i);
        pip.classList.toggle("is-balanced", ok && !locked);
        pip.classList.toggle("is-restricted", locked);
        pip.classList.toggle("is-warned", warned);
        const mark = pip.querySelector("small");
        if (mark) mark.textContent = locked ? "L" : warned ? "!" : ok ? "✓" : "×";
      });

      if (dom.currentCols) {
        dom.currentCols.textContent = balancedColumns.currentDigits.join(" · ");
      }
    }

    if (dom.targetVal) {
      dom.targetVal.textContent =
        level.columnCount > 3
          ? `${balancedColumns?.count ?? 0}/${level.columnCount}`
          : String(challenge.targetValue).padStart(3, "0");
      dom.targetVal.classList.toggle("is-matched", isMatched);
    }
    if (dom.targetExpr) dom.targetExpr.textContent = challenge.promptText;
    if (dom.currentVal) {
      dom.currentVal.textContent =
        level.columnCount > 3
          ? balancedColumns?.currentDigits.join("|") || "0"
          : String(abacusValue).padStart(3, "0");
      dom.currentVal.classList.toggle("is-matched", isMatched);
    }

    // Tide Status Indicator (EBB blue / FLOOD turquoise + reversal countdown & warning)
    if (dom.tideBadge && dom.tideFill && dom.tideNote) {
      const ts = snapshot.tideStatus;
      if (level.id === 1) {
        dom.tideBadge.textContent = "RESERVED FOR LATER LEVELS";
        dom.tideBadge.className = "hud-tide-badge is-reserved";
        if (dom.tideTimeline) dom.tideTimeline.className = "hud-tide-timeline";
        if (dom.tideMarker) dom.tideMarker.style.left = "0%";
        dom.tideFill.style.width = "12%";
        dom.tideFill.style.background = "";
        dom.tideNote.textContent = "Tidal mechanics activate in advanced levels.";
      } else if (!ts || !ts.enabled) {
        dom.tideBadge.textContent = "OBSERVATORY CALM";
        dom.tideBadge.className = "hud-tide-badge is-active";
        if (dom.tideTimeline) dom.tideTimeline.className = "hud-tide-timeline";
        if (dom.tideMarker) dom.tideMarker.style.left = "0%";
        dom.tideFill.style.width = "18%";
        dom.tideFill.style.background = "";
        dom.tideNote.textContent = "Focus on planetary arms and rail timing.";
      } else {
        const isEbb = ts.state === "EBB";
        const arrow = isEbb ? "→" : "←";
        const pctCycle = Math.round(ts.progress * 100);
        const timelinePct = Math.round((isEbb ? ts.progress * 50 : 50 + ts.progress * 50));
        if (dom.tideTimeline) {
          dom.tideTimeline.className = `hud-tide-timeline ${isEbb ? "is-ebb" : "is-flood"}`;
        }
        if (dom.tideMarker) {
          dom.tideMarker.style.left = `${Math.min(98, timelinePct)}%`;
        }
        if (ts.warningActive) {
          dom.tideBadge.textContent = `${ts.state} ${arrow} REVERSING (${ts.countdown.toFixed(1)}s)`;
          dom.tideBadge.className = "hud-tide-badge is-tide-warn";
          dom.tideNote.textContent = `Reversing to ${ts.nextState} shortly — prepare alternating rails.`;
        } else {
          dom.tideBadge.textContent = `${ts.state} ${arrow} · NEXT ${ts.countdown.toFixed(1)}s`;
          dom.tideBadge.className = `hud-tide-badge ${isEbb ? "is-ebb" : "is-flood"}`;
          dom.tideNote.textContent = isEbb
            ? "Blue current → adds gentle resistance on odd columns I, III, V..."
            : "Turquoise current ← adds gentle resistance on columns II, IV, VI...";
        }
        dom.tideFill.style.width = `${pctCycle}%`;
        dom.tideFill.style.background = isEbb
          ? "linear-gradient(90deg, #1d4ed8, #60a5fa)"
          : "linear-gradient(90deg, #0f766e, #2dd4bf)";
      }
    }

    // Retrograde Indicator (arm directions & reversal warnings)
    if (dom.retroBadge && dom.retroArms) {
      const retro = snapshot.retrogradeStatus;
      if (!retro || retro.arms.length === 0) {
        dom.retroBadge.textContent = "STATIONARY";
        dom.retroBadge.className = "hud-retro-badge is-nominal";
        dom.retroArms.textContent = "Planetary arms held stationary for calibration.";
      } else if (retro.warningActive) {
        dom.retroBadge.textContent = `REVERSAL IN ${retro.minCountdown.toFixed(1)}s`;
        dom.retroBadge.className = "hud-retro-badge is-warning";
        dom.retroArms.textContent = retro.arms
          .map((a) => `${a.name} ${a.direction}${a.isRetrograde ? "(R)" : ""}`)
          .join(" · ");
      } else if (retro.anyRetrograde) {
        dom.retroBadge.textContent = "RETROGRADE ACTIVE";
        dom.retroBadge.className = "hud-retro-badge is-retrograde";
        dom.retroArms.textContent = retro.arms
          .map((a) => `${a.name} ${a.direction}${a.isRetrograde ? "(R)" : ""}`)
          .join(" · ");
      } else {
        dom.retroBadge.textContent = "ORBITS PROGRADE / CCW";
        dom.retroBadge.className = "hud-retro-badge is-nominal";
        dom.retroArms.textContent = retro.arms
          .map((a) => `${a.name} ${a.direction}`)
          .join(" · ");
      }
    }

    const pct = alignmentsRequired > 0
      ? Math.round((alignmentsDone / alignmentsRequired) * 100)
      : 0;
    if (dom.progressText) {
      dom.progressText.textContent = `${alignmentsDone} / ${alignmentsRequired} CONJUNCTIONS (${pct}%)`;
    }
    if (dom.progressFill) dom.progressFill.style.width = `${pct}%`;
    if (dom.progressTrack) dom.progressTrack.setAttribute("aria-valuenow", String(pct));

    if (dom.muteBtn) {
      dom.muteBtn.textContent = snapshot.muted ? "MUTED [M]" : "SFX: ON [M]";
    }
    if (dom.pauseBtn) {
      dom.pauseBtn.textContent = state === "PAUSED" ? "RESUME [P]" : "PAUSE [P]";
    }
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
      alignmentsDone,
      alignmentsRequired,
      challenge,
      abacusValue,
      balancedColumns,
      integrity,
      tideDanger,
      syzygy,
      muted,
      clockTime = 0,
    } = snapshot;

    const isMatched = balancedColumns
      ? balancedColumns.count === balancedColumns.currentDigits.length
      : abacusValue === challenge.targetValue;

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

    // Astronomical Clock at the Top-Left of the Observatory Chamber (cx: 56, cy: 36)
    this._drawAstronomicalClock(ctx, 56, 36, 28, clockTime, syzygy);

    // Left: Conjunction Pips inside Observatory Cornice
    ctx.fillStyle = "rgba(235, 222, 192, 0.8)";
    ctx.font = "bold 11px Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("CONJUNCTIONS", 104, 24);

    for (let i = 0; i < alignmentsRequired; i++) {
      const px = 112 + i * 22;
      const py = 46;
      ctx.beginPath();
      ctx.arc(px, py, 6.5, 0, Math.PI * 2);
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

    // Center Plaque: Conjunction Formula / Lock Status
    const plaqueX = 330;
    const plaqueY = 10;
    const plaqueW = 360;
    const plaqueH = 52;
    ctx.fillStyle = isMatched ? "rgba(18, 62, 56, 0.92)" : "rgba(14, 18, 46, 0.95)";
    ctx.strokeStyle = isMatched ? "#6effc8" : "#d4a957";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(plaqueX, plaqueY, plaqueW, plaqueH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    if (snapshot.level?.winOnAllColumnsBalanced) {
      const cols = snapshot.level.columnCount || 3;
      ctx.fillStyle = isMatched ? "#98ffda" : "rgba(240, 211, 148, 0.85)";
      ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
      ctx.fillText(
        isMatched ? "ALL COLUMNS BALANCED!" : `BALANCE ALL ${cols} COLUMNS`,
        plaqueX + plaqueW / 2,
        plaqueY + 15
      );
      ctx.fillStyle = "#fff4d2";
      ctx.font = cols >= 8 ? "bold 15px Georgia, serif" : "bold 18px Georgia, serif";
      ctx.fillText(challenge.promptText, plaqueX + plaqueW / 2, plaqueY + 37);
    } else if (isMatched) {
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

    // Right-Center: Integrity, Tide Gauge Summary & Audio Toggle
    const intX = 760;
    ctx.textAlign = "left";
    ctx.fillStyle = integrity < 30 ? "#ff7c8b" : "#a9e8ff";
    ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
    ctx.fillText(`INTEGRITY ${Math.ceil(integrity)}%`, intX, 18);

    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.beginPath();
    ctx.roundRect(intX, 25, 160, 10, 4);
    ctx.fill();

    ctx.fillStyle = integrity < 30 ? "#ff5a6e" : "#3de0d0";
    ctx.beginPath();
    ctx.roundRect(intX, 25, (160 * Math.max(0, integrity)) / 100, 10, 4);
    ctx.fill();

    ctx.fillStyle = syzygy > 0.72 ? "#7bf5eb" : "rgba(240, 211, 148, 0.85)";
    ctx.fillText(syzygy > 0.72 ? "SYZYGY SURGE!" : "TIDAL LEVEL", intX, 49);
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.beginPath();
    ctx.roundRect(intX, 56, 160, 7, 3);
    ctx.fill();
    ctx.fillStyle = tideDanger > 0.7 ? "#ff6b7d" : "#2fc7c2";
    ctx.beginPath();
    ctx.roundRect(intX, 56, 160 * tideDanger, 7, 3);
    ctx.fill();

    const hudBtns = [
      { id: "hud_mute", x: 1134, y: 18, w: 62, h: 36, label: muted ? "MUTE" : "SFX" },
      { id: "hud_pause", x: 1204, y: 18, w: 56, h: 36, label: "II" },
    ];
    this._setButtons(hudBtns);
    for (const btn of hudBtns) {
      this._drawBrassButton(ctx, btn, true);
    }

    this._drawMathLedger(ctx, snapshot, isMatched);

    // Compact status footer below the Abacus Bay inside Canvas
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
    ctx.fillText("ABACUS SHORTCUTS", card.x + 14, card.y + 18);

    ctx.fillStyle = "rgba(244, 236, 216, 0.84)";
    ctx.font = "11.5px 'Trebuchet MS', sans-serif";
    ctx.fillText("Drag/Click Beads · Arrows+Space · Enter Confirm · [C] Clear", card.x + 14, card.y + 42);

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
    ctx.font = snapshot.level?.columnCount >= 6 ? "bold 15px Georgia, serif" : "bold 18px Georgia, serif";
    if (snapshot.level?.winOnAllColumnsBalanced) {
      ctx.fillText(challenge.promptText, x + 104, y + 48);
    } else {
      ctx.fillText(`${challenge.promptText} = ${isMatched ? challenge.targetValue : "?"}`, x + 104, y + 48);
    }

    const bodyNames = ["Luna", "Hermes", "Kronos"];
    const breakdown = challenge.activeIndices
      .map((bodyIdx, i) => `${bodyNames[bodyIdx]} [${challenge.operands[i]}]`)
      .join("  ·  ");
    ctx.fillStyle = "rgba(123, 245, 235, 0.85)";
    ctx.font = "12px 'Trebuchet MS', sans-serif";
    ctx.fillText(breakdown, x + 52, y + 74);

    const diff = challenge.targetValue - abacusValue;
    const totalCols = snapshot.level?.columnCount ?? 3;
    const hint = snapshot.level?.winOnAllColumnsBalanced
      ? `Balanced: ${snapshot.balancedColumns?.count ?? 0} / ${totalCols} columns`
      : isMatched
        ? "Matched! Touch Golden Lock Pad."
        : diff > 0
          ? `Add +${diff} on Abacus`
          : `Reduce by ${Math.abs(diff)} on Abacus`;

    ctx.fillStyle = isMatched ? "#79ffc9" : "#f0d394";
    ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
    const ledgerStatus = snapshot.level?.winOnAllColumnsBalanced
      ? `Columns: ${snapshot.balancedColumns?.currentDigits.join("·") || "0"}   (${hint})`
      : `Abacus: ${String(abacusValue).padStart(3, "0")}   (${hint})`;
    ctx.fillText(ledgerStatus, x + 52, y + 102);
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
      `Five Celestial Trials · Audio ${snapshot.muted ? "Muted" : "Active"} [M]`,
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
    const bestStars = snapshot.bestStars || {};
    const completedLevels = snapshot.completedLevels || {};
    const unlockedLevel = snapshot.unlockedLevel ?? 1;
    const cardW = 274;
    const cardH = 152;
    const gapX = 24;
    const gapY = 22;
    const gridY = py + 118;

    const buttons = [];
    levels.forEach((lvl, idx) => {
      const row = idx < 3 ? 0 : 1;
      const rowCount = row === 0 ? Math.min(3, levels.length) : Math.max(1, levels.length - 3);
      const colInRow = row === 0 ? idx : idx - 3;
      const rowW = cardW * rowCount + gapX * (rowCount - 1);
      const rowStartX = px + (pw - rowW) / 2;
      const x = rowStartX + colInRow * (cardW + gapX);
      const y = gridY + row * (cardH + gapY);
      buttons.push({
        id: `select_level_${idx}`,
        x,
        y,
        w: cardW,
        h: cardH,
        level: lvl,
        bestScore: bestScores[lvl.id] || 0,
        bestStarCount: bestStars[lvl.id] || 0,
        completed: Boolean(completedLevels[lvl.id] || bestStars[lvl.id] > 0 || bestScores[lvl.id] > 0),
        locked: lvl.id > unlockedLevel,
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
    const w = card.locked ? 0 : (this.hoverWeights.get(card.id) ?? 0);
    const lift = w * 3;
    const x = card.x;
    const y = card.y - lift;
    const { w: cw, h: ch, level, bestScore, locked } = card;

    ctx.save();
    if (locked) ctx.globalAlpha = 0.62;
    ctx.shadowColor = w > 0.05 ? `rgba(243, 200, 100, ${0.38 * w})` : "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 10 + w * 14;

    const grad = ctx.createLinearGradient(x, y, x, y + ch);
    grad.addColorStop(0, w > 0.2 ? "rgba(42, 34, 86, 0.96)" : "rgba(20, 21, 54, 0.94)");
    grad.addColorStop(1, "rgba(9, 13, 34, 0.97)");
    ctx.fillStyle = grad;
    ctx.strokeStyle = locked ? "rgba(160, 130, 80, 0.45)" : w > 0.35 ? "#fff0be" : "#c79e52";
    ctx.lineWidth = 1.8 + w * 1.1;
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    if (locked) ctx.globalAlpha = 0.68;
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
    ctx.font = "bold 15.5px Georgia, serif";
    ctx.fillText(level.name, x + 62, y + 36);

    ctx.fillStyle = "#7bf5eb";
    ctx.font = "bold 10.5px 'Trebuchet MS', sans-serif";
    ctx.fillText(
      `${level.difficulty.toUpperCase()}  ·  ${level.columnCount} COLS  ·  ${this._formatTime(level.timeLimit)}`,
      x + 62,
      y + 54
    );

    // Top-right completion / lock status pill
    ctx.textAlign = "right";
    ctx.font = "bold 9px 'Trebuchet MS', sans-serif";
    const statusLabel = locked ? "LOCKED" : card.completed ? "COMPLETED ✓" : "UNLOCKED";
    ctx.fillStyle = locked ? "#ff8a98" : card.completed ? "#6effc8" : "#f2d699";
    ctx.fillText(statusLabel, x + cw - 16, y + 17);

    // Subtitle wrapped cleanly
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(238, 228, 204, 0.8)";
    ctx.font = "12px 'Trebuchet MS', sans-serif";
    this._drawWrappedText(ctx, level.subtitle, x + 18, y + 76, cw - 36, 16);

    // Visual earned stars (3 star icons)
    for (let s = 0; s < 3; s++) {
      this._drawStarIcon(ctx, x + cw - 52 + s * 16, y + ch - 42, 6.5, s < (card.bestStarCount || 0));
    }

    // Footer best score & launch/replay cue
    ctx.fillStyle = bestScore > 0 ? "#8effd4" : "rgba(212, 175, 106, 0.65)";
    ctx.font = "bold 11.5px 'Trebuchet MS', sans-serif";
    ctx.fillText(
      bestScore > 0 ? `BEST: ${bestScore}` : "BEST: —",
      x + 18,
      y + ch - 18
    );

    ctx.textAlign = "right";
    ctx.fillStyle = locked ? "#ff8a98" : w > 0.2 ? "#fff5d6" : "#d4af6a";
    ctx.fillText(locked ? "SEALED" : card.completed ? "REPLAY →" : "LAUNCH →", x + cw - 18, y + ch - 18);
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
    const px = 360;
    const py = 148;
    const pw = 560;
    const ph = 424;

    // Animated golden completion halo rays behind the card
    ctx.save();
    ctx.translate(640, 360);
    ctx.rotate(this.menuTime * 0.25);
    for (let i = 0; i < 12; i++) {
      ctx.rotate((Math.PI * 2) / 12);
      const rayGrad = ctx.createLinearGradient(0, 0, 0, -330);
      rayGrad.addColorStop(0, "rgba(255, 226, 130, 0.24)");
      rayGrad.addColorStop(1, "rgba(255, 226, 130, 0)");
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(16, 0);
      ctx.lineTo(36, -330);
      ctx.lineTo(-36, -330);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    this._drawPanel(ctx, px, py, pw, ph, "#6effc8");

    ctx.textAlign = "center";
    ctx.fillStyle = "#6effc8";
    ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
    ctx.fillText(`CONJUNCTION ${snapshot.level.roman} COMPLETE`, 640, py + 48);

    ctx.fillStyle = "#fff2cf";
    ctx.font = "bold 36px Georgia, serif";
    ctx.fillText(snapshot.level.name, 640, py + 90);

    // Earned Stars (1..3)
    const stars = snapshot.earnedStars ?? 1;
    for (let i = 0; i < 3; i++) {
      const sx = 582 + i * 58;
      const sy = py + 144;
      const earned = i < stars;
      const pulse = earned ? 1 + Math.sin(this.menuTime * 4 + i * 0.7) * 0.06 : 1;
      this._drawStarIcon(ctx, sx, sy, 20 * pulse, earned);
    }

    ctx.fillStyle = "#f2d699";
    ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
    ctx.fillText(`EARNED STARS: ${stars} / 3`, 640, py + 180);

    ctx.fillStyle = "rgba(244, 236, 216, 0.9)";
    ctx.font = "17px 'Trebuchet MS', sans-serif";
    ctx.fillText(`Final Score: ${snapshot.score}  (+${snapshot.lastLevelBonus} bonus)`, 640, py + 220);
    ctx.fillText(`Completion Time: ${this._formatTime(snapshot.completionTime ?? 0)}`, 640, py + 252);
    if ((snapshot.lastZeroMistakeBonus ?? 0) > 0) {
      ctx.fillStyle = "#8effd4";
      ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
      ctx.fillText("ZERO MISTAKES BONUS: +500", 640, py + 282);
    }

    const buttons = [
      { id: "next_level", x: px + 44, y: py + 318, w: 226, h: 52, label: "NEXT LEVEL  [ENTER]", primary: true },
      { id: "replay_level", x: px + pw - 270, y: py + 318, w: 226, h: 52, label: "REPLAY" },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawBrassButton(ctx, b, false));
  }

  _drawStarIcon(ctx, cx, cy, outerR, filled) {
    const innerR = outerR * 0.45;
    ctx.save();
    if (filled) {
      ctx.shadowColor = "rgba(255, 224, 120, 0.75)";
      ctx.shadowBlur = 14;
    }
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = filled ? "#ffe58f" : "rgba(255, 255, 255, 0.08)";
    ctx.strokeStyle = filled ? "#fff6d8" : "rgba(212, 175, 106, 0.45)";
    ctx.lineWidth = 1.8;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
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
    ctx.fillText(snapshot.gameOverReason || "TIMER EXPIRED", 640, py + 52);

    ctx.fillStyle = "#fff2cf";
    ctx.font = "bold 38px Georgia, serif";
    ctx.fillText(snapshot.gameOverTitle || "LEDGER INCOMPLETE", 640, py + 98);

    ctx.fillStyle = "rgba(244, 236, 216, 0.84)";
    ctx.font = "16px 'Trebuchet MS', sans-serif";
    ctx.fillText(`Level ${snapshot.level.roman}: ${snapshot.level.name}`, 640, py + 152);
    ctx.fillText(`Player Score: ${snapshot.score}`, 640, py + 184);

    const buttons = [
      { id: "retry_level", x: 495, y: py + 224, w: 290, h: 50, label: "TRY AGAIN  [ENTER]", primary: true },
      { id: "gameover_menu", x: 495, y: py + 288, w: 290, h: 46, label: "MAIN MENU" },
    ];
    this._setButtons(buttons);
    buttons.forEach((b) => this._drawBrassButton(ctx, b, false));
  }

  _drawVictory(ctx, snapshot) {
    const px = 320;
    const py = 128;
    const pw = 640;
    const ph = 464;
    this._drawPanel(ctx, px, py, pw, ph, "#ffe58f");

    ctx.textAlign = "center";
    ctx.fillStyle = "#6effc8";
    ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
    ctx.fillText("THE GRAND ORRERY APERTURE OPENS", 640, py + 46);

    ctx.fillStyle = "#fff6d8";
    ctx.font = "bold 36px Georgia, serif";
    ctx.fillText("THE HEAVENS ARE IN BALANCE", 640, py + 92);

    ctx.fillStyle = "#8effd4";
    ctx.font = "italic 18px Georgia, serif";
    ctx.fillText("You have mastered the Orrery Abacus.", 640, py + 132);

    const stars = snapshot.earnedStars ?? 3;
    for (let i = 0; i < 3; i++) {
      this._drawStarIcon(ctx, 582 + i * 58, py + 178, 19, i < stars);
    }

    ctx.fillStyle = "#ffe58f";
    ctx.font = "bold 26px Georgia, serif";
    ctx.fillText(`FINAL SCORE: ${snapshot.score}`, 640, py + 234);

    ctx.fillStyle = "rgba(244, 236, 216, 0.88)";
    ctx.font = "15px 'Trebuchet MS', sans-serif";
    ctx.fillText(
      `Completion Time: ${this._formatTime(snapshot.completionTime ?? 0)}  ·  Mistakes: ${snapshot.mistakes ?? 0}`,
      640,
      py + 268
    );
    if ((snapshot.lastZeroMistakeBonus ?? 0) > 0) {
      ctx.fillStyle = "#8effd4";
      ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
      ctx.fillText("PERFECT CALIBRATION · ZERO MISTAKES +500", 640, py + 294);
    }

    const buttons = [
      { id: "victory_replay", x: 485, y: py + 322, w: 310, h: 50, label: "NEW EXPEDITION  [ENTER]", primary: true },
      { id: "victory_menu", x: 485, y: py + 386, w: 310, h: 46, label: "MAIN MENU" },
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
