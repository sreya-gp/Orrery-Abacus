/**
 * Dedicated Mechanical Brass & Copper Abacus Instrument Bay (Hundreds, Tens, Ones).
 * Supports direct mouse clicks on beads/buttons and keyboard rod controls.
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
    this.matchFlash = 0;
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
    return this.setRodDigit(rodIndex, next);
  }

  getValue() {
    return (
      this.getRodDigit(0) * 100 +
      this.getRodDigit(1) * 10 +
      this.getRodDigit(2)
    );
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

  _getHeavenBeadRect(rodIndex, layout, useAnim = false) {
    const rod = this.rods[rodIndex];
    const cx = layout.rodXs[rodIndex];
    const restY = layout.frameTop + 10;
    const activeY = layout.barY - layout.beadH - 9;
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
    const gap = 5;
    const step = layout.beadH + gap;
    const activeTop = layout.barY + 10 + beadIndex * step;
    const restTop = layout.frameBottom - 10 - (4 - beadIndex) * step + gap;
    const active = beadIndex < rod.earth ? 1 : 0;
    const t = useAnim ? rod.earthAnim[beadIndex] : active;
    const topY = restTop + (activeTop - restTop) * t;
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

  handlePointerMove(px, py) {
    const layout = this._getLayout();
    this.clearHover = this._hitRect(px, py, layout.clearBtn);
    this.hoverTarget = null;

    if (
      px < this.bounds.x ||
      px > this.bounds.x + this.bounds.w ||
      py < this.bounds.y ||
      py > this.bounds.y + this.bounds.h
    ) {
      return false;
    }

    for (let r = 0; r < 3; r++) {
      if (this._hitRect(px, py, this._getHeavenBeadRect(r, layout, true))) {
        this.hoverTarget = { type: "heaven", rod: r };
        return true;
      }
      for (let b = 0; b < 4; b++) {
        if (this._hitRect(px, py, this._getEarthBeadRect(r, b, layout, true))) {
          this.hoverTarget = { type: "earth", rod: r, bead: b };
          return true;
        }
      }
      const steppers = this._getStepperRects(r, layout);
      if (this._hitRect(px, py, steppers.minus)) {
        this.hoverTarget = { type: "minus", rod: r };
        return true;
      }
      if (this._hitRect(px, py, steppers.plus)) {
        this.hoverTarget = { type: "plus", rod: r };
        return true;
      }
    }
    return this.clearHover;
  }

  handlePointerDown(px, py) {
    const layout = this._getLayout();

    if (this._hitRect(px, py, layout.clearBtn)) {
      const hadValue = this.getValue() !== 0;
      this.reset();
      return { changed: hadValue, rodIndex: 1 };
    }

    for (let r = 0; r < 3; r++) {
      if (this._hitRect(px, py, this._getHeavenBeadRect(r, layout, true))) {
        this.rods[r].heaven = !this.rods[r].heaven;
        return { changed: true, rodIndex: r };
      }
      for (let b = 0; b < 4; b++) {
        if (this._hitRect(px, py, this._getEarthBeadRect(r, b, layout, true))) {
          const rod = this.rods[r];
          rod.earth = b < rod.earth ? b : b + 1;
          return { changed: true, rodIndex: r };
        }
      }
      const steppers = this._getStepperRects(r, layout);
      if (this._hitRect(px, py, steppers.minus)) {
        return { changed: this.stepRod(r, -1), rodIndex: r };
      }
      if (this._hitRect(px, py, steppers.plus)) {
        return { changed: this.stepRod(r, 1), rodIndex: r };
      }
    }

    return { changed: false, rodIndex: null };
  }

  update(dt, isMatched = false) {
    const ease = Math.min(1, dt * 16);
    for (const rod of this.rods) {
      const targetH = rod.heaven ? 1 : 0;
      rod.heavenAnim += (targetH - rod.heavenAnim) * ease;
      for (let b = 0; b < 4; b++) {
        const targetE = b < rod.earth ? 1 : 0;
        rod.earthAnim[b] += (targetE - rod.earthAnim[b]) * ease;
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

    ctx.fillStyle = "rgba(212, 175, 106, 0.68)";
    ctx.font = "11px 'Trebuchet MS', sans-serif";
    ctx.fillText("Click beads or press [1] [2] [3]", x + w / 2, y + 35);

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

    // Beads
    for (let r = 0; r < 3; r++) {
      const hRect = this._getHeavenBeadRect(r, layout, true);
      const hHover =
        this.hoverTarget &&
        this.hoverTarget.type === "heaven" &&
        this.hoverTarget.rod === r;
      this._drawBead(ctx, hRect, this.rods[r].heaven, true, hHover);

      for (let b = 0; b < 4; b++) {
        const eRect = this._getEarthBeadRect(r, b, layout, true);
        const isActive = b < this.rods[r].earth;
        const eHover =
          this.hoverTarget &&
          this.hoverTarget.type === "earth" &&
          this.hoverTarget.rod === r &&
          this.hoverTarget.bead === b;
        this._drawBead(ctx, eRect, isActive, false, eHover);
      }

      // Column label & digit readout
      const rx = layout.rodXs[r];
      ctx.fillStyle = "rgba(212, 175, 106, 0.78)";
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
    ctx.fillText("CLEAR [R]", cb.x + cb.w / 2, cb.y + cb.h / 2 + 0.5);

    ctx.restore();
  }

  _drawBead(ctx, rect, isActive, isHeaven, isHovered) {
    const { x, y, w, h } = rect;
    const cx = x + w / 2;
    const cy = y + h / 2;

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    if (isHeaven) {
      // Copper-and-astral-teal Heaven beads
      grad.addColorStop(0, isActive ? "#98fcf1" : "#e3946a");
      grad.addColorStop(0.5, isActive ? "#32c4b9" : "#9c5330");
      grad.addColorStop(1, isActive ? "#125c5d" : "#4d2312");
    } else {
      // Antique brass & gilded Earth beads
      grad.addColorStop(0, isActive ? "#ffe8a6" : "#b89558");
      grad.addColorStop(0.5, isActive ? "#d8a340" : "#765728");
      grad.addColorStop(1, isActive ? "#7d4f13" : "#3a2911");
    }

    ctx.fillStyle = grad;
    ctx.strokeStyle = isHovered ? "#ffffff" : isActive ? "#fff3cf" : "#9e7b43";
    ctx.lineWidth = isHovered ? 2.1 : 1.2;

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

    // Specular ridge
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.beginPath();
    ctx.moveTo(x + 12, cy - 2.5);
    ctx.lineTo(x + w - 12, cy - 2.5);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.36)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (isHovered) {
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
