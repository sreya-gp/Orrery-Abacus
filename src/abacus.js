/**
 * Dedicated Mechanical Brass & Copper Abacus Instrument Bay (Hundreds, Tens, Ones).
 * Supports mouse click, drag, and release of beads, plus keyboard cursor navigation.
 */
export class Abacus {
  constructor() {
    this.bounds = { x: 886, y: 222, w: 376, h: 406 };
    this.labels = ["×100", "×10", "×1"];
    this.romanLabels = ["C", "X", "I"];
    this.rods = this._createRods();
    this.hoverTarget = null;
    this.clearHover = false;
    this.matchFlash = 0;

    // Selection & drag state
    this.selectedBead = { rod: 2, row: 1 }; // row 0 = heaven, rows 1..4 = earth 0..3
    this.dragState = null;
    this.confirmFlash = 0;
    this.selectionPulse = 0;
  }

  _createRods() {
    return [0, 1, 2].map(() => ({
      heaven: false,
      earth: 0,
      heavenAnim: 0,
      earthAnim: [0, 0, 0, 0],
    }));
  }

  reset() {
    this.rods = this._createRods();
    this.hoverTarget = null;
    this.dragState = null;
    this.matchFlash = 0;
    this.confirmFlash = 0;
  }

  cancelDrag() {
    this.dragState = null;
  }

  isDragging() {
    return Boolean(this.dragState);
  }

  getRodDigit(rodIndex) {
    const rod = this.rods[rodIndex];
    if (!rod) return 0;
    return (rod.heaven ? 5 : 0) + rod.earth;
  }

  setRodDigit(rodIndex, digit) {
    const clamped = Math.max(0, Math.min(9, digit));
    const rod = this.rods[rodIndex];
    if (!rod) return false;
    const prev = this.getRodDigit(rodIndex);
    rod.heaven = clamped >= 5;
    rod.earth = clamped % 5;
    return prev !== clamped;
  }

  stepRod(rodIndex, delta) {
    const current = this.getRodDigit(rodIndex);
    const next = (current + delta + 10) % 10;
    this.selectedBead.rod = rodIndex;
    return this.setRodDigit(rodIndex, next);
  }

  getValue() {
    return (
      this.getRodDigit(0) * 100 +
      this.getRodDigit(1) * 10 +
      this.getRodDigit(2)
    );
  }

  /** Move keyboard bead cursor across rods (dRod) and rows (dRow). */
  moveSelection(dRod, dRow) {
    this.selectedBead.rod = (this.selectedBead.rod + dRod + 3) % 3;
    this.selectedBead.row = (this.selectedBead.row + dRow + 5) % 5;
    return { ...this.selectedBead };
  }

  /** Get logical center coordinates of the currently selected bead. */
  getSelectedBeadCenter() {
    const layout = this._getLayout();
    const { rod, row } = this.selectedBead;
    const rect =
      row === 0
        ? this._getHeavenBeadRect(rod, layout, true)
        : this._getEarthBeadRect(rod, row - 1, layout, true);
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
  }

  /** Toggle the bead currently highlighted by the selection cursor. */
  toggleSelectedBead() {
    const { rod, row } = this.selectedBead;
    if (row === 0) {
      this.rods[rod].heaven = !this.rods[rod].heaven;
    } else {
      const b = row - 1;
      const rObj = this.rods[rod];
      rObj.earth = b < rObj.earth ? b : b + 1;
    }
    return {
      changed: true,
      rodIndex: rod,
      center: this.getSelectedBeadCenter(),
    };
  }

  /** Trigger visual confirmation feedback on the Abacus and selected bead. */
  confirmSelection() {
    this.confirmFlash = 0.55;
    return {
      rodIndex: this.selectedBead.rod,
      value: this.getValue(),
      center: this.getSelectedBeadCenter(),
    };
  }

  _getLayout() {
    const { x, y, w, h } = this.bounds;
    const innerX = x + 28;
    const innerW = w - 56;
    const frameTop = y + 46;
    const frameBottom = y + h - 98;
    const barY = frameTop + 72;
    const beadW = 54;
    const beadH = 22;
    const colSpacing = innerW / 3;

    const rodXs = [0, 1, 2].map((i) => innerX + colSpacing * (i + 0.5));
    const clearBtn = { x: x + w - 108, y: y + h - 36, w: 88, h: 26 };

    return {
      innerX,
      innerW,
      frameTop,
      frameBottom,
      barY,
      beadW,
      beadH,
      rodXs,
      clearBtn,
    };
  }

  _getHeavenTrack(layout) {
    const restY = layout.frameTop + 10;
    const activeY = layout.barY - layout.beadH - 9;
    return { restY, activeY };
  }

  _getEarthTrack(beadIndex, layout) {
    const gap = 5;
    const step = layout.beadH + gap;
    const activeY = layout.barY + 10 + beadIndex * step;
    const restY = layout.frameBottom - 10 - (4 - beadIndex) * step + gap;
    return { restY, activeY };
  }

  _getHeavenBeadRect(rodIndex, layout, useAnim = false) {
    const rod = this.rods[rodIndex];
    const cx = layout.rodXs[rodIndex];
    const { restY, activeY } = this._getHeavenTrack(layout);
    const t = useAnim ? rod.heavenAnim : rod.heaven ? 1 : 0;
    const topY = restY + (activeY - restY) * t;
    return {
      x: cx - layout.beadW / 2,
      y: topY,
      w: layout.beadW,
      h: layout.beadH,
    };
  }

  _getEarthBeadRect(rodIndex, beadIndex, layout, useAnim = false) {
    const rod = this.rods[rodIndex];
    const cx = layout.rodXs[rodIndex];
    const { restY, activeY } = this._getEarthTrack(beadIndex, layout);
    const active = beadIndex < rod.earth ? 1 : 0;
    const t = useAnim ? rod.earthAnim[beadIndex] : active;
    const topY = restY + (activeY - restY) * t;
    return {
      x: cx - layout.beadW / 2,
      y: topY,
      w: layout.beadW,
      h: layout.beadH,
    };
  }

  _getStepperRects(rodIndex, layout) {
    const cx = layout.rodXs[rodIndex];
    const y = layout.frameBottom + 44;
    return {
      minus: { x: cx - 34, y, w: 24, h: 20 },
      plus: { x: cx + 10, y, w: 24, h: 20 },
    };
  }

  _hitRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  _computeDragNormalized(py, drag, layout) {
    const { restY, activeY } =
      drag.type === "heaven"
        ? this._getHeavenTrack(layout)
        : this._getEarthTrack(drag.bead, layout);
    const span = activeY - restY;
    if (Math.abs(span) < 1) return 0;
    const targetTopY = py - layout.beadH / 2;
    return Math.max(0, Math.min(1, (targetTopY - restY) / span));
  }

  handlePointerMove(px, py) {
    const layout = this._getLayout();

    if (this.dragState) {
      const drag = this.dragState;
      drag.currentY = py;
      if (Math.abs(py - drag.startY) > 6) {
        drag.moved = true;
      }

      if (drag.moved) {
        const t = this._computeDragNormalized(py, drag, layout);
        const rod = this.rods[drag.rod];
        let changed = false;

        if (drag.type === "heaven") {
          rod.heavenAnim = t;
          const nextActive = t >= 0.5;
          if (rod.heaven !== nextActive) {
            rod.heaven = nextActive;
            changed = true;
          }
        } else {
          const nextEarth = t >= 0.5 ? drag.bead + 1 : drag.bead;
          rod.earthAnim[drag.bead] = t;
          if (rod.earth !== nextEarth) {
            rod.earth = nextEarth;
            changed = true;
          }
        }

        return { hover: true, dragging: true, changed, rodIndex: drag.rod };
      }
      return { hover: true, dragging: true, changed: false, rodIndex: drag.rod };
    }

    this.clearHover = this._hitRect(px, py, layout.clearBtn);
    this.hoverTarget = null;

    if (
      px < this.bounds.x ||
      px > this.bounds.x + this.bounds.w ||
      py < this.bounds.y ||
      py > this.bounds.y + this.bounds.h
    ) {
      return { hover: false, dragging: false, changed: false, rodIndex: null };
    }

    for (let r = 0; r < 3; r++) {
      if (this._hitRect(px, py, this._getHeavenBeadRect(r, layout, true))) {
        this.hoverTarget = { type: "heaven", rod: r };
        return { hover: true, dragging: false, changed: false, rodIndex: r };
      }
      for (let b = 0; b < 4; b++) {
        if (this._hitRect(px, py, this._getEarthBeadRect(r, b, layout, true))) {
          this.hoverTarget = { type: "earth", rod: r, bead: b };
          return { hover: true, dragging: false, changed: false, rodIndex: r };
        }
      }
      const steppers = this._getStepperRects(r, layout);
      if (this._hitRect(px, py, steppers.minus)) {
        this.hoverTarget = { type: "minus", rod: r };
        return { hover: true, dragging: false, changed: false, rodIndex: r };
      }
      if (this._hitRect(px, py, steppers.plus)) {
        this.hoverTarget = { type: "plus", rod: r };
        return { hover: true, dragging: false, changed: false, rodIndex: r };
      }
    }
    return { hover: this.clearHover, dragging: false, changed: false, rodIndex: null };
  }

  handlePointerDown(px, py) {
    const layout = this._getLayout();

    if (this._hitRect(px, py, layout.clearBtn)) {
      const hadValue = this.getValue() !== 0;
      this.reset();
      return { changed: hadValue, rodIndex: 1, startedDrag: false };
    }

    for (let r = 0; r < 3; r++) {
      if (this._hitRect(px, py, this._getHeavenBeadRect(r, layout, true))) {
        this.selectedBead = { rod: r, row: 0 };
        this.dragState = {
          type: "heaven",
          rod: r,
          startY: py,
          currentY: py,
          moved: false,
        };
        return { changed: false, rodIndex: r, startedDrag: true };
      }
      for (let b = 0; b < 4; b++) {
        if (this._hitRect(px, py, this._getEarthBeadRect(r, b, layout, true))) {
          this.selectedBead = { rod: r, row: b + 1 };
          this.dragState = {
            type: "earth",
            rod: r,
            bead: b,
            startY: py,
            currentY: py,
            moved: false,
          };
          return { changed: false, rodIndex: r, startedDrag: true };
        }
      }
      const steppers = this._getStepperRects(r, layout);
      if (this._hitRect(px, py, steppers.minus)) {
        return { changed: this.stepRod(r, -1), rodIndex: r, startedDrag: false };
      }
      if (this._hitRect(px, py, steppers.plus)) {
        return { changed: this.stepRod(r, 1), rodIndex: r, startedDrag: false };
      }
    }

    return { changed: false, rodIndex: null, startedDrag: false };
  }

  handlePointerUp(px, py) {
    if (!this.dragState) {
      return { changed: false, rodIndex: null, released: false };
    }

    const drag = this.dragState;
    const layout = this._getLayout();
    let changed = false;

    if (!drag.moved) {
      // Pure click toggles the selected bead
      if (drag.type === "heaven") {
        this.rods[drag.rod].heaven = !this.rods[drag.rod].heaven;
        changed = true;
      } else {
        const rod = this.rods[drag.rod];
        rod.earth = drag.bead < rod.earth ? drag.bead : drag.bead + 1;
        changed = true;
      }
    } else {
      const t = this._computeDragNormalized(py, drag, layout);
      if (drag.type === "heaven") {
        const nextActive = t >= 0.5;
        if (this.rods[drag.rod].heaven !== nextActive) {
          this.rods[drag.rod].heaven = nextActive;
          changed = true;
        }
      } else {
        const nextEarth = t >= 0.5 ? drag.bead + 1 : drag.bead;
        if (this.rods[drag.rod].earth !== nextEarth) {
          this.rods[drag.rod].earth = nextEarth;
          changed = true;
        }
      }
    }

    this.dragState = null;
    return { changed, rodIndex: drag.rod, released: true };
  }

  update(dt, isMatched = false) {
    this.selectionPulse = (this.selectionPulse + dt * 4.2) % (Math.PI * 2);
    if (this.confirmFlash > 0) {
      this.confirmFlash = Math.max(0, this.confirmFlash - dt * 2.2);
    }

    const ease = Math.min(1, dt * 16);
    for (let r = 0; r < 3; r++) {
      const rod = this.rods[r];
      const draggingHeaven =
        this.dragState &&
        this.dragState.moved &&
        this.dragState.type === "heaven" &&
        this.dragState.rod === r;
      if (!draggingHeaven) {
        const targetH = rod.heaven ? 1 : 0;
        rod.heavenAnim += (targetH - rod.heavenAnim) * ease;
      }

      for (let b = 0; b < 4; b++) {
        const draggingEarth =
          this.dragState &&
          this.dragState.moved &&
          this.dragState.type === "earth" &&
          this.dragState.rod === r &&
          this.dragState.bead === b;
        if (!draggingEarth) {
          const targetE = b < rod.earth ? 1 : 0;
          rod.earthAnim[b] += (targetE - rod.earthAnim[b]) * ease;
        }
      }
    }

    if (isMatched) {
      this.matchFlash = (this.matchFlash + dt * 4) % (Math.PI * 2);
    } else {
      this.matchFlash = 0;
    }
  }

  draw(ctx, targetValue) {
    const { x, y, w, h } = this.bounds;
    const layout = this._getLayout();
    const currentValue = this.getValue();
    const isMatched = currentValue === targetValue;

    ctx.save();

    // Dedicated Abacus Instrument Bay backing with subtle drop shadow
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 16;
    const bayGrad = ctx.createLinearGradient(x, y, x, y + h);
    bayGrad.addColorStop(0, "rgba(16, 19, 46, 0.96)");
    bayGrad.addColorStop(1, "rgba(10, 12, 32, 0.97)");
    ctx.fillStyle = bayGrad;
    ctx.strokeStyle = isMatched ? "#6effc8" : "#c79b4b";
    ctx.lineWidth = isMatched ? 2.8 : 2.2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (this.confirmFlash > 0) {
      ctx.strokeStyle = `rgba(255, 236, 158, ${this.confirmFlash * 1.4})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 15);
      ctx.stroke();
    }

    // Decorative antique brass corner rivets
    const corners = [
      [x + 12, y + 12],
      [x + w - 12, y + 12],
      [x + 12, y + h - 12],
      [x + w - 12, y + h - 12],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = "#e3ba6b";
      ctx.fill();
    }

    if (isMatched) {
      ctx.strokeStyle = `rgba(110, 255, 200, ${0.35 + Math.sin(this.matchFlash) * 0.2})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(x - 3, y - 3, w + 6, h + 6, 16);
      ctx.stroke();
    }

    // Header
    ctx.fillStyle = isMatched ? "#8effd4" : "#f2d699";
    ctx.font = "bold 14px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("CELESTIAL SOROBAN BAY", x + w / 2, y + 20);

    ctx.fillStyle = "rgba(212, 175, 106, 0.72)";
    ctx.font = "11px 'Trebuchet MS', sans-serif";
    ctx.fillText("Drag/Click Beads · Arrows + Space · Enter Confirm", x + w / 2, y + 35);

    // Recessed Obsidian/Walnut Soroban Frame
    const wellGrad = ctx.createLinearGradient(0, layout.frameTop, 0, layout.frameBottom);
    wellGrad.addColorStop(0, "#080c1f");
    wellGrad.addColorStop(0.5, "#111430");
    wellGrad.addColorStop(1, "#070a18");
    ctx.fillStyle = wellGrad;
    ctx.strokeStyle = "#9d7634";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(
      layout.innerX - 12,
      layout.frameTop,
      layout.innerW + 24,
      layout.frameBottom - layout.frameTop,
      8
    );
    ctx.fill();
    ctx.stroke();

    // Subtle engraved mechanical vertical hairline grooves behind rods
    for (let gx = layout.innerX + 10; gx < layout.innerX + layout.innerW; gx += 18) {
      ctx.beginPath();
      ctx.moveTo(gx, layout.frameTop + 4);
      ctx.lineTo(gx, layout.frameBottom - 4);
      ctx.strokeStyle = "rgba(212, 175, 106, 0.04)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Vertical brass rods
    for (let r = 0; r < 3; r++) {
      const rx = layout.rodXs[r];
      const rodGrad = ctx.createLinearGradient(rx - 4, 0, rx + 4, 0);
      rodGrad.addColorStop(0, "#664818");
      rodGrad.addColorStop(0.45, "#f5da9a");
      rodGrad.addColorStop(1, "#5c3f14");
      ctx.fillStyle = rodGrad;
      ctx.fillRect(rx - 3, layout.frameTop + 2, 6, layout.frameBottom - layout.frameTop - 4);
    }

    // Horizontal Reckoning Bar with bevel highlight
    const barGrad = ctx.createLinearGradient(0, layout.barY - 5, 0, layout.barY + 5);
    barGrad.addColorStop(0, "#f8dfa6");
    barGrad.addColorStop(0.5, "#b78534");
    barGrad.addColorStop(1, "#624315");
    ctx.fillStyle = barGrad;
    ctx.fillRect(layout.innerX - 11, layout.barY - 5, layout.innerW + 22, 10);

    // Beads + Selection Feedback
    for (let r = 0; r < 3; r++) {
      const hRect = this._getHeavenBeadRect(r, layout, true);
      const hHover =
        this.hoverTarget &&
        this.hoverTarget.type === "heaven" &&
        this.hoverTarget.rod === r;
      const hSelected = this.selectedBead.rod === r && this.selectedBead.row === 0;
      const hDragged =
        this.dragState &&
        this.dragState.type === "heaven" &&
        this.dragState.rod === r;
      this._drawBead(ctx, hRect, this.rods[r].heaven, true, hHover, hSelected, hDragged);

      for (let b = 0; b < 4; b++) {
        const eRect = this._getEarthBeadRect(r, b, layout, true);
        const isActive = b < this.rods[r].earth;
        const eHover =
          this.hoverTarget &&
          this.hoverTarget.type === "earth" &&
          this.hoverTarget.rod === r &&
          this.hoverTarget.bead === b;
        const eSelected = this.selectedBead.rod === r && this.selectedBead.row === b + 1;
        const eDragged =
          this.dragState &&
          this.dragState.type === "earth" &&
          this.dragState.rod === r &&
          this.dragState.bead === b;
        this._drawBead(ctx, eRect, isActive, false, eHover, eSelected, eDragged);
      }

      // Column label & digit readout
      const rx = layout.rodXs[r];
      ctx.fillStyle =
        this.selectedBead.rod === r ? "#98ffda" : "rgba(212, 175, 106, 0.78)";
      ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${this.romanLabels[r]} (${this.labels[r]})`, rx, layout.frameBottom + 13);

      ctx.fillStyle = isMatched ? "#8effd4" : "#fff2cf";
      ctx.font = "bold 19px Georgia, serif";
      ctx.fillText(String(this.getRodDigit(r)), rx, layout.frameBottom + 31);

      const steppers = this._getStepperRects(r, layout);
      this._drawStepper(
        ctx,
        steppers.minus,
        "−",
        this.hoverTarget?.type === "minus" && this.hoverTarget.rod === r
      );
      this._drawStepper(
        ctx,
        steppers.plus,
        "+",
        this.hoverTarget?.type === "plus" && this.hoverTarget.rod === r
      );
    }

    // Bottom readout + Clear clasp
    const formatted = String(currentValue).padStart(3, "0");
    ctx.textAlign = "left";
    ctx.fillStyle = isMatched ? "#79ffc9" : "#f4e7c3";
    ctx.font = "bold 19px Georgia, serif";
    ctx.fillText(`ABACUS: ${formatted}`, x + 22, y + h - 22);

    const cb = layout.clearBtn;
    ctx.fillStyle = this.clearHover ? "rgba(212, 175, 106, 0.32)" : "rgba(255, 255, 255, 0.06)";
    ctx.strokeStyle = this.clearHover ? "#ffe19e" : "rgba(212, 175, 106, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cb.x, cb.y, cb.w, cb.h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f4ecd8";
    ctx.font = "bold 11px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CLEAR [C]", cb.x + cb.w / 2, cb.y + cb.h / 2 + 0.5);

    ctx.restore();
  }

  _drawBead(ctx, rect, isActive, isHeaven, isHovered, isSelected = false, isDragged = false) {
    const { x, y, w, h } = rect;
    const cx = x + w / 2;
    const cy = y + h / 2;

    ctx.save();
    ctx.shadowColor = isDragged
      ? "rgba(255, 232, 150, 0.72)"
      : isSelected
        ? "rgba(110, 255, 200, 0.52)"
        : "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = isDragged ? 12 : isSelected ? 10 : 4;
    ctx.shadowOffsetY = isDragged ? 0 : 2;

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    if (isHeaven) {
      grad.addColorStop(0, isActive ? "#98fcf1" : "#e3946a");
      grad.addColorStop(0.5, isActive ? "#32c4b9" : "#9c5330");
      grad.addColorStop(1, isActive ? "#125c5d" : "#4d2312");
    } else {
      grad.addColorStop(0, isActive ? "#ffe8a6" : "#b89558");
      grad.addColorStop(0.5, isActive ? "#d8a340" : "#765728");
      grad.addColorStop(1, isActive ? "#7d4f13" : "#3a2911");
    }

    ctx.fillStyle = grad;
    ctx.strokeStyle = isDragged
      ? "#fff8d2"
      : isHovered
        ? "#ffffff"
        : isSelected
          ? "#6effc8"
          : isActive
            ? "#fff3cf"
            : "#9e7b43";
    ctx.lineWidth = isDragged || isHovered ? 2.2 : isSelected ? 2 : 1.2;

    ctx.beginPath();
    ctx.moveTo(x + 9, y);
    ctx.lineTo(x + w - 9, y);
    ctx.lineTo(x + w, cy);
    ctx.lineTo(x + w - 9, y + h);
    ctx.lineTo(x + 9, y + h);
    ctx.lineTo(x, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Visible selection reticle brackets around keyboard/mouse-selected bead
    if (isSelected) {
      const pulse = 0.65 + Math.sin(this.selectionPulse) * 0.35;
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = isDragged
        ? "#ffe694"
        : `rgba(123, 255, 212, ${pulse})`;
      ctx.lineWidth = 1.6;
      const pad = 4;
      ctx.beginPath();
      ctx.roundRect(x - pad, y - pad + 1, w + pad * 2, h + pad * 2 - 2, 6);
      ctx.stroke();
    }

    // Specular ridge
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.beginPath();
    ctx.moveTo(x + 12, cy - 2.5);
    ctx.lineTo(x + w - 12, cy - 2.5);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.36)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (isHovered || isDragged) {
      ctx.fillStyle = "#081024";
      ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isHeaven ? "5" : "1", cx, cy + 0.5);
    }

    ctx.restore();
  }

  _drawStepper(ctx, rect, symbol, isHovered) {
    ctx.save();
    ctx.fillStyle = isHovered ? "rgba(212, 175, 106, 0.35)" : "rgba(255, 255, 255, 0.08)";
    ctx.strokeStyle = isHovered ? "#ffe29a" : "rgba(212, 175, 106, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff2d0";
    ctx.font = "bold 13px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(symbol, rect.x + rect.w / 2, rect.y + rect.h / 2);
    ctx.restore();
  }
}
