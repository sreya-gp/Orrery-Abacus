// ============================================================================
// PURE REUSABLE ABACUS DATA & MATHEMATICAL SYSTEM (Canvas-Independent)
// ============================================================================

const DEFAULT_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

/**
 * Create a configurable abacus data structure.
 * Supports arbitrary numbers of columns, multiple beads per column,
 * individual bead positions & numerical values, and per-column target values.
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
    const label = custom?.label ?? `C${colIdx + 1}`;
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
  if (abacus.columnCount > 3) {
    return calculateAllTotals(abacus).reduce((acc, v) => acc + v, 0);
  }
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

/** Update target numerical values for each column. */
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
 * Interactive Brass & Copper Abacus Instrument Bay (supports 3 to 8+ columns).
 * Handles mouse click/drag/release, keyboard selection, restrictions, and tide resistance.
 */
export class Abacus {
  constructor(config = {}) {
    this.bounds = { x: 886, y: 222, w: 376, h: 406 };
    this.configure(config);
  }

  configure(config = {}) {
    const columnCount = config.columnCount ?? 3;
    const heavenBeadsPerColumn = config.heavenBeadsPerColumn ?? 1;
    const earthBeadsPerColumn = config.earthBeadsPerColumn ?? 4;
    this.model = createAbacus({
      columnCount,
      heavenBeadsPerColumn,
      earthBeadsPerColumn,
      targetValues: config.targetValues ?? new Array(columnCount).fill(0),
    });
    this.heavenCount = heavenBeadsPerColumn;
    this.earthCount = earthBeadsPerColumn;
    this.maxColumnDigit = heavenBeadsPerColumn * 5 + earthBeadsPerColumn;

    if (columnCount === 3) {
      this.labels = ["×100", "×10", "×1"];
      this.romanLabels = ["C", "X", "I"];
    } else {
      this.labels = this.model.columns.map((_, i) => `R${i + 1}`);
      this.romanLabels = this.model.columns.map((_, i) => DEFAULT_ROMAN[i] ?? `${i + 1}`);
    }

    this.hoverTarget = null;
    this.clearHover = false;
    this.matchFlash = 0;
    this.selectedBead = { rod: 0, row: heavenBeadsPerColumn };
    this.dragState = null;
    this.confirmFlash = 0;
    this.selectionPulse = 0;

    this.restrictedColumns = new Set();
    this.warnedColumns = new Set();
    this.columnResistance = new Array(columnCount).fill(1);
    this.lockedFlashTimer = 0;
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
    this.lockedFlashTimer = 0;
  }

  syncTargets(targets) {
    setTargetValues(this.model, targets);
  }

  setRestrictions({ restricted = [], warned = [], resistance = null } = {}) {
    this.restrictedColumns = new Set(restricted);
    this.warnedColumns = new Set(warned);
    if (Array.isArray(resistance) && resistance.length === this.model.columnCount) {
      this.columnResistance = resistance.slice();
    } else {
      this.columnResistance = new Array(this.model.columnCount).fill(1);
    }
    if (this.dragState && this.restrictedColumns.has(this.dragState.rod)) {
      this.dragState = null;
    }
  }

  isColumnRestricted(colIndex) {
    return this.restrictedColumns.has(colIndex);
  }

  cancelDrag() {
    this.dragState = null;
  }

  isDragging() {
    return Boolean(this.dragState);
  }

  _getHeavenBeads(colIndex) {
    return this.model.columns[colIndex]?.beads.filter((b) => b.kind === "heaven") || [];
  }

  _getEarthBeads(colIndex) {
    return this.model.columns[colIndex]?.beads.filter((b) => b.kind === "earth") || [];
  }

  _getHeavenActiveCount(colIndex) {
    return this._getHeavenBeads(colIndex).filter((b) => b.position >= 0.5).length;
  }

  _getEarthActiveCount(colIndex) {
    return this._getEarthBeads(colIndex).filter((b) => b.position >= 0.5).length;
  }

  _setHeavenActiveCount(colIndex, count) {
    const col = this.model.columns[colIndex];
    if (!col) return;
    let hIdx = 0;
    col.beads.forEach((bead, beadIndex) => {
      if (bead.kind === "heaven") {
        updateBeadPosition(this.model, colIndex, beadIndex, hIdx < count ? 1 : 0);
        hIdx += 1;
      }
    });
  }

  _setEarthActiveCount(colIndex, count) {
    const col = this.model.columns[colIndex];
    if (!col) return;
    let eIdx = 0;
    col.beads.forEach((bead, beadIndex) => {
      if (bead.kind === "earth") {
        updateBeadPosition(this.model, colIndex, beadIndex, eIdx < count ? 1 : 0);
        eIdx += 1;
      }
    });
  }

  getRodDigit(rodIndex) {
    const col = this.model.columns[rodIndex];
    return col ? calculateColumnTotal(col) : 0;
  }

  setRodDigit(rodIndex, digit) {
    return setColumnDigit(
      this.model,
      rodIndex,
      Math.max(0, Math.min(this.maxColumnDigit, digit))
    );
  }

  stepRod(rodIndex, delta) {
    if (this.isColumnRestricted(rodIndex)) {
      this.lockedFlashTimer = 0.45;
      return false;
    }
    const current = this.getRodDigit(rodIndex);
    const mod = this.maxColumnDigit + 1;
    const next = (current + delta + mod) % mod;
    this.selectedBead.rod = rodIndex;
    return this.setRodDigit(rodIndex, next);
  }

  getValue() {
    return calculateAbacusValue(this.model);
  }

  getColumnTotals() {
    return calculateAllTotals(this.model);
  }

  getBalanceSummary() {
    return checkColumnBalance(this.model);
  }

  /** Move keyboard bead cursor across columns (dRod) and rows (dRow). */
  moveSelection(dRod, dRow) {
    const cols = this.model.columnCount;
    const rows = this.model.columns[this.selectedBead.rod]?.beads.length ?? 5;
    this.selectedBead.rod = (this.selectedBead.rod + dRod + cols) % cols;
    this.selectedBead.row = (this.selectedBead.row + dRow + rows) % rows;
    return { ...this.selectedBead };
  }

  getSelectedBeadCenter() {
    const layout = this._getLayout();
    const { rod, row } = this.selectedBead;
    const hCount = this._getHeavenBeads(rod).length;
    const rect =
      row < hCount
        ? this._getHeavenBeadRect(rod, row, layout, true)
        : this._getEarthBeadRect(rod, row - hCount, layout, true);
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
  }

  toggleSelectedBead() {
    const { rod, row } = this.selectedBead;
    if (this.isColumnRestricted(rod)) {
      this.lockedFlashTimer = 0.45;
      return {
        changed: false,
        blocked: true,
        rodIndex: rod,
        center: this.getSelectedBeadCenter(),
      };
    }

    const hCount = this._getHeavenBeads(rod).length;
    if (row < hCount) {
      const activeH = this._getHeavenActiveCount(rod);
      // Toggle from bottom heaven bead upward toward reckoning bar
      const idxFromBar = hCount - 1 - row;
      const nextH = idxFromBar < activeH ? idxFromBar : idxFromBar + 1;
      this._setHeavenActiveCount(rod, nextH);
    } else {
      const b = row - hCount;
      const activeE = this._getEarthActiveCount(rod);
      this._setEarthActiveCount(rod, b < activeE ? b : b + 1);
    }

    return {
      changed: true,
      blocked: false,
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
    const innerX = x + 22;
    const innerW = w - 44;
    const frameTop = y + 58;
    const frameBottom = y + h - 92;
    const barY = frameTop + (this.heavenCount >= 2 ? 78 : 64);
    const colSpacing = innerW / cols;
    const beadW = Math.min(54, Math.max(24, Math.floor(colSpacing * 0.78)));
    const beadH = this.heavenCount >= 2 ? 17 : 22;
    const gap = this.heavenCount >= 2 ? 3 : 5;

    const rodXs = Array.from({ length: cols }, (_, i) => innerX + colSpacing * (i + 0.5));
    const clearBtn = { x: x + w - 108, y: y + h - 36, w: 88, h: 26 };

    return {
      cols,
      colSpacing,
      innerX,
      innerW,
      frameTop,
      frameBottom,
      barY,
      beadW,
      beadH,
      gap,
      rodXs,
      clearBtn,
    };
  }

  _getHeavenTrack(heavenIndex, layout) {
    const hCount = this.heavenCount;
    const step = layout.beadH + layout.gap;
    // heavenIndex 0 is topmost; heavenIndex (hCount-1) is closest to bar
    const fromTop = heavenIndex;
    const fromBar = hCount - 1 - heavenIndex;
    const restY = layout.frameTop + 6 + fromTop * step;
    const activeY = layout.barY - 7 - (fromBar + 1) * layout.beadH - fromBar * layout.gap;
    return { restY, activeY };
  }

  _getEarthTrack(beadIndex, layout) {
    const step = layout.beadH + layout.gap;
    const eCount = this.earthCount;
    const activeY = layout.barY + 8 + beadIndex * step;
    const restY = layout.frameBottom - 7 - (eCount - beadIndex) * step + layout.gap;
    return { restY, activeY };
  }

  _getHeavenBeadRect(rodIndex, heavenIndex, layout, useAnim = false) {
    const hBead = this._getHeavenBeads(rodIndex)[heavenIndex];
    const cx = layout.rodXs[rodIndex];
    const { restY, activeY } = this._getHeavenTrack(heavenIndex, layout);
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
    const btnW = layout.cols >= 7 ? 15 : layout.cols >= 5 ? 18 : 24;
    const offset = layout.cols >= 7 ? 1 : layout.cols >= 5 ? 3 : 10;
    return {
      minus: { x: cx - btnW - offset, y, w: btnW, h: 19 },
      plus: { x: cx + offset, y, w: btnW, h: 19 },
    };
  }

  _hitRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  _computeDragNormalized(py, drag, layout) {
    const { restY, activeY } =
      drag.type === "heaven"
        ? this._getHeavenTrack(drag.bead, layout)
        : this._getEarthTrack(drag.bead, layout);
    const span = activeY - restY;
    if (Math.abs(span) < 1) return 0;
    const resist = this.columnResistance[drag.rod] ?? 1;
    const deltaY = (py - drag.startY) * resist;
    const startCenter = restY + drag.startT * span + layout.beadH / 2;
    const effectiveTopY = startCenter + deltaY - layout.beadH / 2;
    return Math.max(0, Math.min(1, (effectiveTopY - restY) / span));
  }

  handlePointerMove(px, py) {
    const layout = this._getLayout();

    if (this.dragState) {
      const drag = this.dragState;
      if (this.isColumnRestricted(drag.rod)) {
        this.dragState = null;
        return { hover: false, dragging: false, changed: false, blocked: true, rodIndex: drag.rod };
      }

      drag.currentY = py;
      if (Math.abs(py - drag.startY) > 6) {
        drag.moved = true;
      }

      if (drag.moved) {
        const t = this._computeDragNormalized(py, drag, layout);
        let changed = false;

        if (drag.type === "heaven") {
          const hBeads = this._getHeavenBeads(drag.rod);
          const targetBead = hBeads[drag.bead];
          if (targetBead) targetBead.anim = t;
          const idxFromBar = hBeads.length - 1 - drag.bead;
          const prevCount = this._getHeavenActiveCount(drag.rod);
          const nextH = t >= 0.5 ? idxFromBar + 1 : idxFromBar;
          if (prevCount !== nextH) {
            this._setHeavenActiveCount(drag.rod, nextH);
            changed = true;
          }
        } else {
          const eBeads = this._getEarthBeads(drag.rod);
          const targetBead = eBeads[drag.bead];
          if (targetBead) targetBead.anim = t;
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
      const hCount = this._getHeavenBeads(r).length;
      for (let h = 0; h < hCount; h++) {
        if (this._hitRect(px, py, this._getHeavenBeadRect(r, h, layout, true))) {
          this.hoverTarget = { type: "heaven", rod: r, bead: h };
          return { hover: true, dragging: false, changed: false, rodIndex: r };
        }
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
      return { changed: hadValue, rodIndex: 0, startedDrag: false, blocked: false };
    }

    for (let r = 0; r < this.model.columnCount; r++) {
      const hBeads = this._getHeavenBeads(r);
      for (let h = 0; h < hBeads.length; h++) {
        if (this._hitRect(px, py, this._getHeavenBeadRect(r, h, layout, true))) {
          this.selectedBead = { rod: r, row: h };
          if (this.isColumnRestricted(r)) {
            this.lockedFlashTimer = 0.45;
            return { changed: false, blocked: true, rodIndex: r, startedDrag: false };
          }
          this.dragState = {
            type: "heaven",
            rod: r,
            bead: h,
            startY: py,
            currentY: py,
            startT: hBeads[h].position >= 0.5 ? 1 : 0,
            moved: false,
          };
          return { changed: false, blocked: false, rodIndex: r, startedDrag: true };
        }
      }

      const eBeads = this._getEarthBeads(r);
      for (let b = 0; b < eBeads.length; b++) {
        if (this._hitRect(px, py, this._getEarthBeadRect(r, b, layout, true))) {
          this.selectedBead = { rod: r, row: hBeads.length + b };
          if (this.isColumnRestricted(r)) {
            this.lockedFlashTimer = 0.45;
            return { changed: false, blocked: true, rodIndex: r, startedDrag: false };
          }
          this.dragState = {
            type: "earth",
            rod: r,
            bead: b,
            startY: py,
            currentY: py,
            startT: eBeads[b].position >= 0.5 ? 1 : 0,
            moved: false,
          };
          return { changed: false, blocked: false, rodIndex: r, startedDrag: true };
        }
      }

      const steppers = this._getStepperRects(r, layout);
      if (this._hitRect(px, py, steppers.minus)) {
        const blocked = this.isColumnRestricted(r);
        return { changed: this.stepRod(r, -1), blocked, rodIndex: r, startedDrag: false };
      }
      if (this._hitRect(px, py, steppers.plus)) {
        const blocked = this.isColumnRestricted(r);
        return { changed: this.stepRod(r, 1), blocked, rodIndex: r, startedDrag: false };
      }
    }

    return { changed: false, blocked: false, rodIndex: null, startedDrag: false };
  }

  handlePointerUp(px, py) {
    if (!this.dragState) {
      return { changed: false, rodIndex: null, released: false };
    }

    const drag = this.dragState;
    const layout = this._getLayout();
    let changed = false;

    if (!this.isColumnRestricted(drag.rod)) {
      if (!drag.moved) {
        if (drag.type === "heaven") {
          const hCount = this._getHeavenBeads(drag.rod).length;
          const idxFromBar = hCount - 1 - drag.bead;
          const activeH = this._getHeavenActiveCount(drag.rod);
          const nextH = idxFromBar < activeH ? idxFromBar : idxFromBar + 1;
          this._setHeavenActiveCount(drag.rod, nextH);
          changed = true;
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
          const hCount = this._getHeavenBeads(drag.rod).length;
          const idxFromBar = hCount - 1 - drag.bead;
          const prevCount = this._getHeavenActiveCount(drag.rod);
          const nextH = t >= 0.5 ? idxFromBar + 1 : idxFromBar;
          if (prevCount !== nextH) {
            this._setHeavenActiveCount(drag.rod, nextH);
            changed = true;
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
    }

    this.dragState = null;
    return { changed, rodIndex: drag.rod, released: true };
  }

  update(dt, isMatched = false) {
    this.selectionPulse = (this.selectionPulse + dt * 4.2) % (Math.PI * 2);
    if (this.confirmFlash > 0) {
      this.confirmFlash = Math.max(0, this.confirmFlash - dt * 2.2);
    }
    if (this.lockedFlashTimer > 0) {
      this.lockedFlashTimer = Math.max(0, this.lockedFlashTimer - dt);
    }

    for (let r = 0; r < this.model.columnCount; r++) {
      const resist = this.columnResistance[r] ?? 1;
      const ease = Math.min(1, dt * 16 * resist);

      const hBeads = this._getHeavenBeads(r);
      hBeads.forEach((bead, h) => {
        const draggingHeaven =
          this.dragState &&
          this.dragState.moved &&
          this.dragState.type === "heaven" &&
          this.dragState.rod === r &&
          this.dragState.bead === h;
        if (!draggingHeaven) {
          const prevA = bead.anim;
          const targetH = bead.position >= 0.5 ? 1 : 0;
          bead.anim += (targetH - bead.anim) * ease;
          const delta = Math.abs(bead.anim - prevA);
          bead.trail = Math.max((bead.trail || 0) * Math.max(0, 1 - dt * 12), Math.min(1, delta * 14));
        } else {
          bead.trail = 0.75;
        }
      });

      const eBeads = this._getEarthBeads(r);
      eBeads.forEach((bead, b) => {
        const draggingEarth =
          this.dragState &&
          this.dragState.moved &&
          this.dragState.type === "earth" &&
          this.dragState.rod === r &&
          this.dragState.bead === b;
        if (!draggingEarth) {
          const prevA = bead.anim;
          const targetE = bead.position >= 0.5 ? 1 : 0;
          bead.anim += (targetE - bead.anim) * ease;
          const delta = Math.abs(bead.anim - prevA);
          bead.trail = Math.max((bead.trail || 0) * Math.max(0, 1 - dt * 12), Math.min(1, delta * 14));
        } else {
          bead.trail = 0.75;
        }
      });
    }

    if (isMatched) {
      this.matchFlash = (this.matchFlash + dt * 4) % (Math.PI * 2);
    } else {
      this.matchFlash = 0;
    }
  }

  draw(ctx, targetValue, tideState = null) {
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
    ctx.strokeStyle = this.lockedFlashTimer > 0
      ? "#ff6b7d"
      : isMatched
        ? "#6effc8"
        : "#c79b4b";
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
    ctx.fillText("CELESTIAL SOROBAN BAY", x + w / 2, y + 15);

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
      layout.innerX - 10,
      layout.frameTop,
      layout.innerW + 20,
      layout.frameBottom - layout.frameTop,
      8
    );
    ctx.fill();
    ctx.stroke();

    // Per-column highlights, warnings, restrictions & Target Values above each column
    for (let r = 0; r < layout.cols; r++) {
      const rx = layout.rodXs[r];
      const colInfo = balance.columns[r];
      const colBalanced = Boolean(colInfo?.balanced);
      const isRestricted = this.restrictedColumns.has(r);
      const isWarned = !isRestricted && this.warnedColumns.has(r);
      const hasResist = (this.columnResistance[r] ?? 1) < 0.95;
      const laneW = Math.max(28, layout.colSpacing - 4);

      if (isRestricted) {
        ctx.fillStyle = "rgba(180, 46, 66, 0.22)";
        ctx.fillRect(rx - laneW / 2, layout.frameTop + 2, laneW, layout.frameBottom - layout.frameTop - 4);
      } else if (isWarned) {
        ctx.fillStyle = "rgba(255, 196, 72, 0.14)";
        ctx.fillRect(rx - laneW / 2, layout.frameTop + 2, laneW, layout.frameBottom - layout.frameTop - 4);
      } else if (colBalanced) {
        ctx.fillStyle = "rgba(110, 255, 200, 0.11)";
        ctx.fillRect(rx - laneW / 2, layout.frameTop + 2, laneW, layout.frameBottom - layout.frameTop - 4);
      } else if (hasResist && tideState) {
        ctx.fillStyle =
          tideState === "EBB"
            ? "rgba(68, 138, 255, 0.09)"
            : "rgba(45, 212, 191, 0.09)";
        ctx.fillRect(rx - laneW / 2, layout.frameTop + 2, laneW, layout.frameBottom - layout.frameTop - 4);
      }

      // Target Value medallion directly above each column
      const badgeY = layout.frameTop - 13;
      const badgeW = Math.min(72, Math.max(32, Math.floor(layout.colSpacing - 4)));
      ctx.fillStyle = isRestricted
        ? "rgba(88, 22, 34, 0.94)"
        : colBalanced
          ? "rgba(20, 74, 62, 0.94)"
          : "rgba(12, 16, 42, 0.94)";
      ctx.strokeStyle = isRestricted
        ? "#ff6b7d"
        : isWarned
          ? "#ffcf5c"
          : colBalanced
            ? "#6effc8"
            : "#cfa252";
      ctx.lineWidth = colBalanced || isRestricted ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.roundRect(rx - badgeW / 2, badgeY - 10, badgeW, 20, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isRestricted
        ? "#ffb0ba"
        : colBalanced
          ? "#98ffda"
          : "#ffe6a6";
      ctx.font = layout.cols >= 7 ? "bold 10px Georgia, serif" : "bold 11px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const badgeLabel =
        layout.cols <= 3
          ? `TARGET ${colInfo ? colInfo.target : 0}${colBalanced ? " ✓" : ""}`
          : layout.cols <= 6
            ? `T:${colInfo ? colInfo.target : 0}${colBalanced ? "✓" : ""}`
            : `${colInfo ? colInfo.target : 0}${colBalanced ? "✓" : ""}`;
      ctx.fillText(badgeLabel, rx, badgeY + 0.5);
    }

    // Vertical brass rods
    for (let r = 0; r < layout.cols; r++) {
      const rx = layout.rodXs[r];
      const colBalanced = Boolean(balance.columns[r]?.balanced);
      const isRestricted = this.restrictedColumns.has(r);
      const rodGrad = ctx.createLinearGradient(rx - 3, 0, rx + 3, 0);
      if (isRestricted) {
        rodGrad.addColorStop(0, "#5c1b26");
        rodGrad.addColorStop(0.5, "#ff7d8d");
        rodGrad.addColorStop(1, "#5c1b26");
      } else if (colBalanced) {
        rodGrad.addColorStop(0, "#297a66");
        rodGrad.addColorStop(0.5, "#98ffda");
        rodGrad.addColorStop(1, "#297a66");
      } else {
        rodGrad.addColorStop(0, "#664818");
        rodGrad.addColorStop(0.45, "#f5da9a");
        rodGrad.addColorStop(1, "#5c3f14");
      }
      ctx.fillStyle = rodGrad;
      ctx.fillRect(rx - 2.5, layout.frameTop + 2, 5, layout.frameBottom - layout.frameTop - 4);
    }

    // Horizontal Reckoning Bar
    const barGrad = ctx.createLinearGradient(0, layout.barY - 5, 0, layout.barY + 5);
    barGrad.addColorStop(0, "#f8dfa6");
    barGrad.addColorStop(0.5, "#b78534");
    barGrad.addColorStop(1, "#624315");
    ctx.fillStyle = barGrad;
    ctx.fillRect(layout.innerX - 9, layout.barY - 5, layout.innerW + 18, 10);

    // Beads + Selection Feedback + Restriction Shutter
    for (let r = 0; r < layout.cols; r++) {
      const hBeads = this._getHeavenBeads(r);
      for (let h = 0; h < hBeads.length; h++) {
        const hRect = this._getHeavenBeadRect(r, h, layout, true);
        if ((hBeads[h].trail || 0) > 0.08) {
          ctx.save();
          ctx.globalAlpha = hBeads[h].trail * 0.35;
          ctx.fillStyle = "#ffe58f";
          ctx.beginPath();
          ctx.roundRect(hRect.x + 6, hRect.y - 10, hRect.w - 12, hRect.h + 20, 6);
          ctx.fill();
          ctx.restore();
        }
        const hHover =
          this.hoverTarget &&
          this.hoverTarget.type === "heaven" &&
          this.hoverTarget.rod === r &&
          this.hoverTarget.bead === h;
        const hSelected = this.selectedBead.rod === r && this.selectedBead.row === h;
        const hDragged =
          this.dragState &&
          this.dragState.type === "heaven" &&
          this.dragState.rod === r &&
          this.dragState.bead === h;
        this._drawBead(
          ctx,
          hRect,
          hBeads[h].position >= 0.5,
          true,
          hHover,
          hSelected,
          hDragged,
          this.restrictedColumns.has(r)
        );
      }

      const eBeads = this._getEarthBeads(r);
      for (let b = 0; b < eBeads.length; b++) {
        const eRect = this._getEarthBeadRect(r, b, layout, true);
        if ((eBeads[b].trail || 0) > 0.08) {
          ctx.save();
          ctx.globalAlpha = eBeads[b].trail * 0.35;
          ctx.fillStyle = "#7bf5eb";
          ctx.beginPath();
          ctx.roundRect(eRect.x + 6, eRect.y - 10, eRect.w - 12, eRect.h + 20, 6);
          ctx.fill();
          ctx.restore();
        }
        const isActive = eBeads[b].position >= 0.5;
        const eHover =
          this.hoverTarget &&
          this.hoverTarget.type === "earth" &&
          this.hoverTarget.rod === r &&
          this.hoverTarget.bead === b;
        const eSelected =
          this.selectedBead.rod === r &&
          this.selectedBead.row === hBeads.length + b;
        const eDragged =
          this.dragState &&
          this.dragState.type === "earth" &&
          this.dragState.rod === r &&
          this.dragState.bead === b;
        this._drawBead(
          ctx,
          eRect,
          isActive,
          false,
          eHover,
          eSelected,
          eDragged,
          this.restrictedColumns.has(r)
        );
      }

      const rx = layout.rodXs[r];
      const isRestricted = this.restrictedColumns.has(r);
      const isWarned = !isRestricted && this.warnedColumns.has(r);
      const colBalanced = Boolean(balance.columns[r]?.balanced);

      // Lock / Warning overlay pill on reckoning bar
      if (isRestricted || isWarned) {
        ctx.fillStyle = isRestricted ? "rgba(130, 22, 42, 0.92)" : "rgba(116, 78, 16, 0.92)";
        ctx.strokeStyle = isRestricted ? "#ff7d8d" : "#ffcf5c";
        ctx.lineWidth = 1.2;
        const pw = Math.min(44, layout.colSpacing - 2);
        ctx.beginPath();
        ctx.roundRect(rx - pw / 2, layout.barY - 8, pw, 16, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isRestricted ? "#ffd0d7" : "#fff1c7";
        ctx.font = "bold 8.5px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(isRestricted ? "LOCK" : "WARN", rx, layout.barY + 0.5);
      }

      ctx.fillStyle = isRestricted
        ? "#ff8a98"
        : colBalanced
          ? "#8effd4"
          : this.selectedBead.rod === r
            ? "#ffe59e"
            : "rgba(212, 175, 106, 0.78)";
      ctx.font = layout.cols >= 7 ? "bold 9px 'Trebuchet MS', sans-serif" : "bold 10px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        layout.cols <= 3 ? `${this.romanLabels[r]} (${this.labels[r]})` : this.romanLabels[r],
        rx,
        layout.frameBottom + 13
      );

      ctx.fillStyle = colBalanced ? "#79ffc9" : "#fff2cf";
      ctx.font = layout.cols >= 7 ? "bold 16px Georgia, serif" : "bold 19px Georgia, serif";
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
    const summaryText =
      layout.cols <= 3
        ? `ABACUS: ${String(currentValue).padStart(3, "0")}`
        : `BALANCED: ${balance.balancedCount} / ${layout.cols}`;
    ctx.textAlign = "left";
    ctx.fillStyle = isMatched ? "#79ffc9" : "#f4e7c3";
    ctx.font = "bold 18px Georgia, serif";
    ctx.fillText(summaryText, x + 22, y + h - 22);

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

  _drawBead(
    ctx,
    rect,
    isActive,
    isHeaven,
    isHovered,
    isSelected = false,
    isDragged = false,
    isRestricted = false
  ) {
    const { x, y, w, h } = rect;
    const cx = x + w / 2;
    const cy = y + h / 2;

    ctx.save();
    if (isRestricted) ctx.globalAlpha = 0.52;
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
    ctx.strokeStyle = isRestricted
      ? "#ff6b7d"
      : isDragged
        ? "#fff8d2"
        : isHovered
          ? "#ffffff"
          : isSelected
            ? "#6effc8"
            : isActive
              ? "#fff3cf"
              : "#9e7b43";
    ctx.lineWidth = isDragged || isHovered ? 2.2 : isSelected ? 2 : 1.2;

    const bevel = Math.min(9, Math.floor(w * 0.2));
    ctx.beginPath();
    ctx.moveTo(x + bevel, y);
    ctx.lineTo(x + w - bevel, y);
    ctx.lineTo(x + w, cy);
    ctx.lineTo(x + w - bevel, y + h);
    ctx.lineTo(x + bevel, y + h);
    ctx.lineTo(x, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (isSelected && !isRestricted) {
      const pulse = 0.65 + Math.sin(this.selectionPulse) * 0.35;
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = isDragged
        ? "#ffe694"
        : `rgba(123, 255, 212, ${pulse})`;
      ctx.lineWidth = 1.6;
      const pad = 3;
      ctx.beginPath();
      ctx.roundRect(x - pad, y - pad + 1, w + pad * 2, h + pad * 2 - 2, 5);
      ctx.stroke();
    }

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.beginPath();
    ctx.moveTo(x + bevel + 2, cy - 2);
    ctx.lineTo(x + w - bevel - 2, cy - 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.36)";
    ctx.lineWidth = 1.3;
    ctx.stroke();

    if ((isHovered || isDragged) && !isRestricted) {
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
    ctx.font = "bold 12px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(symbol, rect.x + rect.w / 2, rect.y + rect.h / 2);
    ctx.restore();
  }
}
