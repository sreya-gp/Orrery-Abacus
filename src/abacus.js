// ============================================================================
// PURE REUSABLE ABACUS DATA & MATHEMATICAL SYSTEM (Canvas-Independent)
// ============================================================================

const DEFAULT_ROMAN = ["C", "X", "I", "IV", "V", "VI"];

/**
 * Create a configurable abacus data structure.
 * Supports arbitrary numbers of columns, multiple beads per column,
 * individual bead positions & numerical values, and per-column target values.
 *
 * @param {object} [config]
 * @param {number} [config.columnCount=3] Number of vertical columns.
 * @param {number} [config.heavenBeadsPerColumn=1] Upper beads per column (value 5).
 * @param {number} [config.earthBeadsPerColumn=4] Lower beads per column (value 1).
 * @param {number[]} [config.targetValues] Optional initial target values per column.
 * @param {number[]} [config.multipliers] Optional place-value multipliers per column.
 * @param {Array} [config.columns] Optional explicit per-column descriptors.
 */
export function createAbacus(config = {}) {
  const columnCount = Math.max(
    1,
    config.columns ? config.columns.length : (config.columnCount ?? 3)
  );
  const heavenCount = Math.max(0, config.heavenBeadsPerColumn ?? 1);
  const earthCount = Math.max(0, config.earthBeadsPerColumn ?? 4);
  const heavenValue = config.heavenValue ?? 5;
  const earthValue = config.earthValue ?? 1;

  const columns = Array.from({ length: columnCount }, (_, colIdx) => {
    const custom = config.columns?.[colIdx];
    const defaultMultiplier = Math.pow(10, columnCount - 1 - colIdx);
    const multiplier =
      custom?.multiplier ?? config.multipliers?.[colIdx] ?? defaultMultiplier;
    const label = custom?.label ?? `×${multiplier}`;
    const romanLabel =
      custom?.romanLabel ?? DEFAULT_ROMAN[colIdx] ?? `#${colIdx + 1}`;
    const targetValue =
      custom?.targetValue ?? config.targetValues?.[colIdx] ?? 0;

    let beads;
    if (Array.isArray(custom?.beads)) {
      beads = custom.beads.map((b, bIdx) => ({
        id: b.id ?? `c${colIdx}_b${bIdx}`,
        kind: b.kind ?? (b.value >= 5 ? "heaven" : "earth"),
        value: Number(b.value ?? 1),
        position: clampUnit(b.position ?? 0),
        anim: clampUnit(b.position ?? 0),
      }));
    } else {
      beads = [];
      for (let h = 0; h < heavenCount; h++) {
        beads.push({
          id: `c${colIdx}_h${h}`,
          kind: "heaven",
          value: heavenValue,
          position: 0,
          anim: 0,
        });
      }
      for (let e = 0; e < earthCount; e++) {
        beads.push({
          id: `c${colIdx}_e${e}`,
          kind: "earth",
          value: earthValue,
          position: 0,
          anim: 0,
        });
      }
    }

    return {
      index: colIdx,
      label,
      romanLabel,
      multiplier,
      targetValue,
      beads,
    };
  });

  return {
    columnCount,
    columns,
  };
}

function clampUnit(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}

/**
 * Calculate the current numerical total for a single abacus column.
 * Any bead with position >= 0.5 is engaged and contributes its defined value.
 */
export function calculateColumnTotal(column) {
  if (!column || !Array.isArray(column.beads)) return 0;
  let total = 0;
  for (const bead of column.beads) {
    if (bead.position >= 0.5) {
      total += bead.value;
    }
  }
  return total;
}

/** Calculate current numerical totals for every column in the abacus. */
export function calculateAllTotals(abacus) {
  if (!abacus || !Array.isArray(abacus.columns)) return [];
  return abacus.columns.map((col) => calculateColumnTotal(col));
}

/** Calculate the combined weighted numerical value across all columns. */
export function calculateAbacusValue(abacus) {
  if (!abacus || !Array.isArray(abacus.columns)) return 0;
  let sum = 0;
  for (const col of abacus.columns) {
    sum += calculateColumnTotal(col) * (col.multiplier ?? 1);
  }
  return sum;
}

/**
 * Update a bead's position (0 = rest, 1 = active) and return the new column total.
 */
export function updateBeadPosition(abacus, colIndex, beadIndex, position) {
  const col = abacus?.columns?.[colIndex];
  const bead = col?.beads?.[beadIndex];
  if (!bead) return 0;
  bead.position = clampUnit(position);
  return calculateColumnTotal(col);
}

/** Update target numerical values for each column (array or integer split across place values). */
export function setTargetValues(abacus, targets) {
  if (!abacus || !Array.isArray(abacus.columns)) return;
  if (Array.isArray(targets)) {
    abacus.columns.forEach((col, i) => {
      if (targets[i] !== undefined) {
        col.targetValue = Math.max(0, Math.round(Number(targets[i]) || 0));
      }
    });
    return;
  }
  let remaining = Math.max(0, Math.round(Number(targets) || 0));
  for (const col of abacus.columns) {
    const mult = col.multiplier || 1;
    col.targetValue = Math.floor(remaining / mult);
    remaining %= mult;
  }
}

/** Reset all bead positions in the abacus to 0 (inactive). */
export function resetAbacus(abacus) {
  if (!abacus || !Array.isArray(abacus.columns)) return abacus;
  for (const col of abacus.columns) {
    for (const bead of col.beads) {
      bead.position = 0;
      bead.anim = 0;
    }
  }
  return abacus;
}

/** Check whether a single column's total equals its target value. */
export function isColumnBalanced(abacus, colIndex) {
  const col = abacus?.columns?.[colIndex];
  if (!col) return false;
  return calculateColumnTotal(col) === col.targetValue;
}

/** Return per-column balance status, balanced count, totals, and targets. */
export function checkColumnBalance(abacus) {
  if (!abacus || !Array.isArray(abacus.columns)) {
    return { balancedCount: 0, totalColumns: 0, allBalanced: false, columns: [] };
  }
  const columns = abacus.columns.map((col, idx) => {
    const current = calculateColumnTotal(col);
    const target = col.targetValue;
    return {
      index: idx,
      current,
      target,
      balanced: current === target,
    };
  });
  const balancedCount = columns.filter((c) => c.balanced).length;
  return {
    balancedCount,
    totalColumns: columns.length,
    allBalanced: columns.length > 0 && balancedCount === columns.length,
    columns,
  };
}

/** Set a column's beads cleanly to represent a non-negative integer digit. */
export function setColumnDigit(abacus, colIndex, digit) {
  const col = abacus?.columns?.[colIndex];
  if (!col) return false;
  const prev = calculateColumnTotal(col);
  let remaining = Math.max(0, Math.round(digit));

  // Engage heaven beads first, then earth beads
  for (const bead of col.beads) {
    if (bead.kind === "heaven") {
      if (remaining >= bead.value) {
        bead.position = 1;
        remaining -= bead.value;
      } else {
        bead.position = 0;
      }
    }
  }
  for (const bead of col.beads) {
    if (bead.kind !== "heaven") {
      if (remaining >= bead.value) {
        bead.position = 1;
        remaining -= bead.value;
      } else {
        bead.position = 0;
      }
    }
  }
  return prev !== calculateColumnTotal(col);
}

// ============================================================================
// CANVAS RENDERER & INTERACTIVE SOROBAN BAY CONTROLLER
// ============================================================================

/**
 * Interactive Brass & Copper Abacus Instrument Bay (renders an Abacus data model).
 * Supports mouse click, drag, and release of beads, plus keyboard cursor navigation.
 */
export class Abacus {
  constructor(config = {}) {
    this.bounds = { x: 886, y: 222, w: 376, h: 406 };
    this.model = createAbacus({
      columnCount: config.columnCount ?? 3,
      heavenBeadsPerColumn: config.heavenBeadsPerColumn ?? 1,
      earthBeadsPerColumn: config.earthBeadsPerColumn ?? 4,
      targetValues: config.targetValues ?? [0, 0, 0],
    });
    this.labels = this.model.columns.map((c) => c.label);
    this.romanLabels = this.model.columns.map((c) => c.romanLabel);
    this.hoverTarget = null;
    this.clearHover = false;
    this.matchFlash = 0;

    // Selection & drag state
    this.selectedBead = { rod: Math.max(0, this.model.columnCount - 1), row: 1 };
    this.dragState = null;
    this.confirmFlash = 0;
    this.selectionPulse = 0;
  }

  get columnCount() {
    return this.model.columnCount;
  }

  reset() {
    resetAbacus(this.model);
    this.hoverTarget = null;
    this.dragState = null;
    this.matchFlash = 0;
    this.confirmFlash = 0;
  }

  syncTargets(targets) {
    setTargetValues(this.model, targets);
  }

  cancelDrag() {
    this.dragState = null;
  }

  isDragging() {
    return Boolean(this.dragState);
  }

  _getHeavenBead(colIndex) {
    return this.model.columns[colIndex]?.beads.find((b) => b.kind === "heaven") || null;
  }

  _getEarthBeads(colIndex) {
    return this.model.columns[colIndex]?.beads.filter((b) => b.kind === "earth") || [];
  }

  _getEarthActiveCount(colIndex) {
    return this._getEarthBeads(colIndex).filter((b) => b.position >= 0.5).length;
  }

  _setEarthActiveCount(colIndex, count) {
    const col = this.model.columns[colIndex];
    if (!col) return;
    let earthIdx = 0;
    col.beads.forEach((bead, beadIndex) => {
      if (bead.kind === "earth") {
        updateBeadPosition(this.model, colIndex, beadIndex, earthIdx < count ? 1 : 0);
        earthIdx += 1;
      }
    });
  }

  getRodDigit(rodIndex) {
    const col = this.model.columns[rodIndex];
    return col ? calculateColumnTotal(col) : 0;
  }

  setRodDigit(rodIndex, digit) {
    return setColumnDigit(this.model, rodIndex, Math.max(0, Math.min(9, digit)));
  }

  stepRod(rodIndex, delta) {
    const current = this.getRodDigit(rodIndex);
    const next = (current + delta + 10) % 10;
    this.selectedBead.rod = rodIndex;
    return this.setRodDigit(rodIndex, next);
  }

  getValue() {
    return calculateAbacusValue(this.model);
  }

  getBalanceSummary() {
    return checkColumnBalance(this.model);
  }

  /** Move keyboard bead cursor across columns (dRod) and rows (dRow). */
  moveSelection(dRod, dRow) {
    const cols = this.model.columnCount;
    const rows = (this.model.columns[this.selectedBead.rod]?.beads.length ?? 5);
    this.selectedBead.rod = (this.selectedBead.rod + dRod + cols) % cols;
    this.selectedBead.row = (this.selectedBead.row + dRow + rows) % rows;
    return { ...this.selectedBead };
  }

  getSelectedBeadCenter() {
    const layout = this._getLayout();
    const { rod, row } = this.selectedBead;
    const rect =
      row === 0
        ? this._getHeavenBeadRect(rod, layout, true)
        : this._getEarthBeadRect(rod, row - 1, layout, true);
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
  }

  toggleSelectedBead() {
    const { rod, row } = this.selectedBead;
    if (row === 0) {
      const hBead = this._getHeavenBead(rod);
      if (hBead) {
        updateBeadPosition(this.model, rod, 0, hBead.position >= 0.5 ? 0 : 1);
      }
    } else {
      const b = row - 1;
      const activeCount = this._getEarthActiveCount(rod);
      this._setEarthActiveCount(rod, b < activeCount ? b : b + 1);
    }
    return {
      changed: true,
      rodIndex: rod,
      center: this.getSelectedBeadCenter(),
    };
  }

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
    const cols = this.model.columnCount;
    const innerX = x + 28;
    const innerW = w - 56;
    const frameTop = y + 54;
    const frameBottom = y + h - 94;
    const barY = frameTop + 66;
    const beadW = Math.min(54, Math.floor((innerW / cols) * 0.62));
    const beadH = 22;
    const colSpacing = innerW / cols;

    const rodXs = Array.from({ length: cols }, (_, i) => innerX + colSpacing * (i + 0.5));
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
    const restY = layout.frameTop + 8;
    const activeY = layout.barY - layout.beadH - 8;
    return { restY, activeY };
  }

  _getEarthTrack(beadIndex, layout) {
    const gap = 5;
    const step = layout.beadH + gap;
    const activeY = layout.barY + 9 + beadIndex * step;
    const restY = layout.frameBottom - 8 - (4 - beadIndex) * step + gap;
    return { restY, activeY };
  }

  _getHeavenBeadRect(rodIndex, layout, useAnim = false) {
    const hBead = this._getHeavenBead(rodIndex);
    const cx = layout.rodXs[rodIndex];
    const { restY, activeY } = this._getHeavenTrack(layout);
    const t = hBead ? (useAnim ? hBead.anim : hBead.position >= 0.5 ? 1 : 0) : 0;
    const topY = restY + (activeY - restY) * t;
    return {
      x: cx - layout.beadW / 2,
      y: topY,
      w: layout.beadW,
      h: layout.beadH,
    };
  }

  _getEarthBeadRect(rodIndex, beadIndex, layout, useAnim = false) {
    const eBead = this._getEarthBeads(rodIndex)[beadIndex];
    const cx = layout.rodXs[rodIndex];
    const { restY, activeY } = this._getEarthTrack(beadIndex, layout);
    const t = eBead ? (useAnim ? eBead.anim : eBead.position >= 0.5 ? 1 : 0) : 0;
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
    const y = layout.frameBottom + 42;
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
        let changed = false;

        if (drag.type === "heaven") {
          const hBead = this._getHeavenBead(drag.rod);
          if (hBead) {
            const wasActive = hBead.position >= 0.5;
            hBead.anim = t;
            updateBeadPosition(this.model, drag.rod, 0, t);
            changed = wasActive !== (t >= 0.5);
          }
        } else {
          const eBeads = this._getEarthBeads(drag.rod);
          const targetBead = eBeads[drag.bead];
          if (targetBead) {
            targetBead.anim = t;
          }
          const prevCount = this._getEarthActiveCount(drag.rod);
          const nextEarth = t >= 0.5 ? drag.bead + 1 : drag.bead;
          if (prevCount !== nextEarth) {
            this._setEarthActiveCount(drag.rod, nextEarth);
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

    for (let r = 0; r < this.model.columnCount; r++) {
      if (this._hitRect(px, py, this._getHeavenBeadRect(r, layout, true))) {
        this.hoverTarget = { type: "heaven", rod: r };
        return { hover: true, dragging: false, changed: false, rodIndex: r };
      }
      const earthCount = this._getEarthBeads(r).length;
      for (let b = 0; b < earthCount; b++) {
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

    for (let r = 0; r < this.model.columnCount; r++) {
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
      const earthCount = this._getEarthBeads(r).length;
      for (let b = 0; b < earthCount; b++) {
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
      if (drag.type === "heaven") {
        const hBead = this._getHeavenBead(drag.rod);
        if (hBead) {
          updateBeadPosition(this.model, drag.rod, 0, hBead.position >= 0.5 ? 0 : 1);
          changed = true;
        }
      } else {
        const activeCount = this._getEarthActiveCount(drag.rod);
        this._setEarthActiveCount(
          drag.rod,
          drag.bead < activeCount ? drag.bead : drag.bead + 1
        );
        changed = true;
      }
    } else {
      const t = this._computeDragNormalized(py, drag, layout);
      if (drag.type === "heaven") {
        const hBead = this._getHeavenBead(drag.rod);
        if (hBead) {
          const prev = hBead.position >= 0.5;
          updateBeadPosition(this.model, drag.rod, 0, t >= 0.5 ? 1 : 0);
          changed = prev !== (t >= 0.5);
        }
      } else {
        const prevCount = this._getEarthActiveCount(drag.rod);
        const nextEarth = t >= 0.5 ? drag.bead + 1 : drag.bead;
        if (prevCount !== nextEarth) {
          this._setEarthActiveCount(drag.rod, nextEarth);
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
    for (let r = 0; r < this.model.columnCount; r++) {
      const hBead = this._getHeavenBead(r);
      const draggingHeaven =
        this.dragState &&
        this.dragState.moved &&
        this.dragState.type === "heaven" &&
        this.dragState.rod === r;
      if (hBead && !draggingHeaven) {
        const targetH = hBead.position >= 0.5 ? 1 : 0;
        hBead.anim += (targetH - hBead.anim) * ease;
      }

      const eBeads = this._getEarthBeads(r);
      eBeads.forEach((bead, b) => {
        const draggingEarth =
          this.dragState &&
          this.dragState.moved &&
          this.dragState.type === "earth" &&
          this.dragState.rod === r &&
          this.dragState.bead === b;
        if (!draggingEarth) {
          const targetE = bead.position >= 0.5 ? 1 : 0;
          bead.anim += (targetE - bead.anim) * ease;
        }
      });
    }

    if (isMatched) {
      this.matchFlash = (this.matchFlash + dt * 4) % (Math.PI * 2);
    } else {
      this.matchFlash = 0;
    }
  }

  draw(ctx, targetValue) {
    if (targetValue !== undefined) {
      this.syncTargets(targetValue);
    }

    const { x, y, w, h } = this.bounds;
    const layout = this._getLayout();
    const currentValue = this.getValue();
    const balance = this.getBalanceSummary();
    const isMatched = balance.allBalanced;

    ctx.save();

    // Dedicated Abacus Instrument Bay backing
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

    for (const [cx, cy] of [
      [x + 12, y + 12],
      [x + w - 12, y + 12],
      [x + 12, y + h - 12],
      [x + w - 12, y + h - 12],
    ]) {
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
    ctx.fillText("CELESTIAL SOROBAN BAY", x + w / 2, y + 17);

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

    // Per-column highlight glow + Target Values displayed directly above each column
    for (let r = 0; r < this.model.columnCount; r++) {
      const rx = layout.rodXs[r];
      const colInfo = balance.columns[r];
      const colBalanced = Boolean(colInfo?.balanced);

      // Subtle emerald column glow when balanced
      if (colBalanced) {
        const colGlow = ctx.createLinearGradient(rx, layout.frameTop, rx, layout.frameBottom);
        colGlow.addColorStop(0, "rgba(110, 255, 200, 0.14)");
        colGlow.addColorStop(0.5, "rgba(110, 255, 200, 0.08)");
        colGlow.addColorStop(1, "rgba(110, 255, 200, 0.14)");
        ctx.fillStyle = colGlow;
        ctx.fillRect(rx - 36, layout.frameTop + 2, 72, layout.frameBottom - layout.frameTop - 4);
      }

      // Target Value medallion directly above each column
      const badgeY = layout.frameTop - 13;
      ctx.fillStyle = colBalanced ? "rgba(20, 74, 62, 0.94)" : "rgba(12, 16, 42, 0.94)";
      ctx.strokeStyle = colBalanced ? "#6effc8" : "#cfa252";
      ctx.lineWidth = colBalanced ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.roundRect(rx - 36, badgeY - 10, 72, 20, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = colBalanced ? "#98ffda" : "#ffe6a6";
      ctx.font = "bold 11px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `TARGET ${colInfo ? colInfo.target : 0}${colBalanced ? " ✓" : ""}`,
        rx,
        badgeY + 0.5
      );
    }

    // Vertical brass rods (glowing emerald-gold when balanced)
    for (let r = 0; r < this.model.columnCount; r++) {
      const rx = layout.rodXs[r];
      const colBalanced = Boolean(balance.columns[r]?.balanced);
      const rodGrad = ctx.createLinearGradient(rx - 4, 0, rx + 4, 0);
      if (colBalanced) {
        rodGrad.addColorStop(0, "#297a66");
        rodGrad.addColorStop(0.5, "#98ffda");
        rodGrad.addColorStop(1, "#297a66");
      } else {
        rodGrad.addColorStop(0, "#664818");
        rodGrad.addColorStop(0.45, "#f5da9a");
        rodGrad.addColorStop(1, "#5c3f14");
      }
      ctx.fillStyle = rodGrad;
      ctx.fillRect(rx - 3, layout.frameTop + 2, 6, layout.frameBottom - layout.frameTop - 4);
    }

    // Horizontal Reckoning Bar
    const barGrad = ctx.createLinearGradient(0, layout.barY - 5, 0, layout.barY + 5);
    barGrad.addColorStop(0, "#f8dfa6");
    barGrad.addColorStop(0.5, "#b78534");
    barGrad.addColorStop(1, "#624315");
    ctx.fillStyle = barGrad;
    ctx.fillRect(layout.innerX - 11, layout.barY - 5, layout.innerW + 22, 10);

    // Beads + Selection Feedback
    for (let r = 0; r < this.model.columnCount; r++) {
      const hBead = this._getHeavenBead(r);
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
      this._drawBead(
        ctx,
        hRect,
        Boolean(hBead && hBead.position >= 0.5),
        true,
        hHover,
        hSelected,
        hDragged
      );

      const eBeads = this._getEarthBeads(r);
      for (let b = 0; b < eBeads.length; b++) {
        const eRect = this._getEarthBeadRect(r, b, layout, true);
        const isActive = eBeads[b].position >= 0.5;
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

      const rx = layout.rodXs[r];
      const colBalanced = Boolean(balance.columns[r]?.balanced);
      ctx.fillStyle = colBalanced
        ? "#8effd4"
        : this.selectedBead.rod === r
          ? "#ffe59e"
          : "rgba(212, 175, 106, 0.78)";
      ctx.font = "bold 10px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        `${this.romanLabels[r]} (${this.labels[r]})`,
        rx,
        layout.frameBottom + 13
      );

      ctx.fillStyle = colBalanced ? "#79ffc9" : "#fff2cf";
      ctx.font = "bold 19px Georgia, serif";
      ctx.fillText(String(this.getRodDigit(r)), rx, layout.frameBottom + 30);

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
