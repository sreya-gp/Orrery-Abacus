/**
 * Dynamic Astral Tide simulation, floating brass buoys, and Sight-Glass Tide Indicator.
 */
export class TideSystem {
  constructor() {
    this.minY = 215;
    this.maxY = 696;
    this.currentY = 640;
    this.baseRiseSpeed = 6.5;
    this.syzygyMultiplier = 1;
    this.phase = 0;
    this.buoys = [];
    this.bubbles = [];
    this.splashRings = [];
    this.tideState = null;
    this.ebbDuration = 12;
    this.floodDuration = 12;
    this.warningTime = 3.0;
    this.ebbResistance = 0.62;
    this.floodResistance = 0.58;
    this.tideTimer = 12;
    this.tideDuration = 12;
    this.cycleMultiplier = 1;
  }

  reset(levelConfig) {
    this.disabled = Boolean(levelConfig.disableTide);
    this.currentY = this.disabled ? 735 : (levelConfig.startTideY ?? 645);
    this.baseRiseSpeed = this.disabled ? 0 : (levelConfig.tideRiseSpeed ?? 6.5);
    this.minY = levelConfig.minTideY ?? 215;
    this.maxY = 696;
    this.phase = 0;
    this.syzygyMultiplier = 1;
    this.cycleMultiplier = 1;

    const cycle = levelConfig.tideCycle || {};
    this.ebbDuration = cycle.ebbDuration ?? 12;
    this.floodDuration = cycle.floodDuration ?? 12;
    this.warningTime = cycle.warningTime ?? 3.0;
    this.ebbResistance = cycle.ebbResistance ?? 0.62;
    this.floodResistance = cycle.floodResistance ?? 0.58;
    this.tideState = this.disabled ? null : (cycle.initialState || "EBB");
    this.tideDuration = this.tideState === "FLOOD" ? this.floodDuration : this.ebbDuration;
    this.tideTimer = this.tideDuration;

    this.buoys = this.disabled
      ? []
      : (levelConfig.buoys || []).map((b) => ({
          x: b.x,
          baseW: b.w || 88,
          w: b.w || 88,
          h: 16,
          y: this.currentY - 10,
          prevY: this.currentY - 10,
          bobOffset: b.offset || 0,
          isBuoy: true,
        }));

    this.bubbles = Array.from({ length: 22 }, () => this._spawnBubble(true));
    this.splashRings = [];
  }

  _spawnBubble(randomY = false) {
    const waterHeight = Math.max(20, 720 - this.currentY);
    return {
      x: 36 + Math.random() * 792,
      y: randomY ? this.currentY + Math.random() * waterHeight : 716,
      r: 1.5 + Math.random() * 3.2,
      speed: 18 + Math.random() * 30,
      alpha: 0.25 + Math.random() * 0.45,
    };
  }

  recede(pixels) {
    this.currentY = Math.min(this.maxY, this.currentY + pixels);
    this.splashRings.push({
      x: 432,
      y: this.currentY,
      radius: 18,
      alpha: 0.85,
    });
  }

  getSurfaceYAt(x) {
    const waveA = Math.sin(x * 0.015 + this.phase * 2.1) * 6;
    const waveB = Math.cos(x * 0.027 - this.phase * 1.45) * 3.5;
    return this.currentY + waveA + waveB;
  }

  getDangerRatio() {
    const span = this.maxY - this.minY;
    if (span <= 0) return 0;
    return Math.max(0, Math.min(1, (this.maxY - this.currentY) / span));
  }

  setCycleMultiplier(mult = 1) {
    this.cycleMultiplier = Math.max(0.5, mult);
  }

  getTideStatus() {
    if (this.disabled || !this.tideState) {
      return {
        enabled: false,
        state: null,
        countdown: 0,
        duration: 1,
        progress: 0,
        warningActive: false,
        nextState: null,
        flowDirection: 0,
      };
    }
    const duration = Math.max(0.1, this.tideDuration);
    const countdown = Math.max(0, this.tideTimer);
    return {
      enabled: true,
      state: this.tideState,
      countdown,
      duration,
      progress: Math.max(0, Math.min(1, 1 - countdown / duration)),
      warningActive: countdown <= this.warningTime,
      nextState: this.tideState === "EBB" ? "FLOOD" : "EBB",
      flowDirection: this.tideState === "EBB" ? 1 : -1,
    };
  }

  getBeadResistance(columnCount) {
    if (this.disabled || !this.tideState || !columnCount) return null;
    const isEbb = this.tideState === "EBB";
    const dragFactor = isEbb ? this.ebbResistance : this.floodResistance;
    return Array.from({ length: columnCount }, (_, idx) => {
      const affected = isEbb ? idx % 2 === 0 : idx % 2 === 1;
      return affected ? dragFactor : 1;
    });
  }

  getBuoyPlatforms() {
    return this.buoys;
  }

  update(dt, orrerySyzygy = 0) {
    if (this.disabled) return;
    const flowDir = this.tideState === "FLOOD" ? -1 : 1;
    this.phase += dt * flowDir;

    // Alternating EBB / FLOOD timer
    this.tideTimer -= dt * this.cycleMultiplier;
    if (this.tideTimer <= 0) {
      this.tideState = this.tideState === "EBB" ? "FLOOD" : "EBB";
      this.tideDuration = this.tideState === "FLOOD" ? this.floodDuration : this.ebbDuration;
      this.tideTimer = this.tideDuration;
      this.splashRings.push({
        x: 432,
        y: Math.min(688, this.currentY),
        radius: 26,
        alpha: 0.9,
      });
    }

    this.syzygyMultiplier = 1 + orrerySyzygy * 0.85;
    const tideSlope = this.tideState === "FLOOD" ? 1.0 : -0.35;
    this.currentY = Math.max(
      this.minY,
      Math.min(this.maxY, this.currentY - this.baseRiseSpeed * this.syzygyMultiplier * tideSlope * dt)
    );

    for (const buoy of this.buoys) {
      buoy.prevY = buoy.y;
      const surface = this.getSurfaceYAt(buoy.x + buoy.w * 0.5);
      const bob = Math.sin(this.phase * 3.2 + buoy.bobOffset) * 2.5;
      buoy.y = Math.min(674, surface - 10 + bob);
    }

    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      b.y -= b.speed * dt;
      b.x += (flowDir * 28 + Math.sin(this.phase * 2 + i) * 8) * dt;
      if (b.x < 32) b.x = 824;
      if (b.x > 826) b.x = 34;
      if (b.y < this.currentY + 4) {
        this.bubbles[i] = this._spawnBubble(false);
      }
    }

    for (let i = this.splashRings.length - 1; i >= 0; i--) {
      const ring = this.splashRings[i];
      ring.radius += 280 * dt;
      ring.alpha -= 1.3 * dt;
      if (ring.alpha <= 0) {
        this.splashRings.splice(i, 1);
      }
    }
  }

  draw(ctx, chamberLeft = 24, chamberRight = 842, height = 720) {
    if (this.disabled) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(chamberLeft, 72, chamberRight - chamberLeft, height - 72);
    ctx.clip();

    const isEbb = this.tideState !== "FLOOD";
    const status = this.getTideStatus();
    const flowDir = isEbb ? 1 : -1;

    // Back wave layer (Blue for EBB, Turquoise for FLOOD)
    ctx.beginPath();
    ctx.moveTo(chamberLeft, height);
    for (let x = chamberLeft; x <= chamberRight; x += 20) {
      const y =
        this.currentY -
        6 +
        Math.sin(x * 0.012 - this.phase * 1.6) * 7 +
        Math.cos(x * 0.022 + this.phase * 1.1) * 3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(chamberRight, height);
    ctx.closePath();
    ctx.fillStyle = isEbb ? "rgba(37, 99, 235, 0.34)" : "rgba(20, 184, 166, 0.34)";
    ctx.fill();

    // Front wave layer
    const grad = ctx.createLinearGradient(0, this.currentY - 12, 0, height);
    grad.addColorStop(0, isEbb ? "rgba(96, 165, 250, 0.58)" : "rgba(45, 212, 191, 0.62)");
    grad.addColorStop(0.28, isEbb ? "rgba(29, 78, 216, 0.7)" : "rgba(15, 118, 110, 0.72)");
    grad.addColorStop(1, "rgba(8, 16, 44, 0.92)");

    ctx.beginPath();
    ctx.moveTo(chamberLeft, height);
    for (let x = chamberLeft; x <= chamberRight; x += 16) {
      ctx.lineTo(x, this.getSurfaceYAt(x));
    }
    ctx.lineTo(chamberRight, height);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Luminous crest line
    ctx.beginPath();
    for (let x = chamberLeft; x <= chamberRight; x += 14) {
      const y = this.getSurfaceYAt(x);
      if (x === chamberLeft) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = isEbb ? "rgba(147, 197, 253, 0.92)" : "rgba(153, 246, 228, 0.92)";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Animated directional current chevrons along the water body
    const span = chamberRight - chamberLeft;
    const drift = ((this.phase * 48) % 110 + 110) % 110;
    const bandY = Math.min(height - 20, this.currentY + 26);
    ctx.save();
    ctx.strokeStyle = status.warningActive
      ? "rgba(255, 224, 130, 0.82)"
      : isEbb
        ? "rgba(147, 197, 253, 0.65)"
        : "rgba(94, 234, 212, 0.68)";
    ctx.lineWidth = 2;
    for (let x = chamberLeft + 24; x < chamberRight - 24; x += 110) {
      const cx = chamberLeft + ((x - chamberLeft + drift) % span);
      ctx.beginPath();
      ctx.moveTo(cx - 10 * flowDir, bandY - 5);
      ctx.lineTo(cx, bandY);
      ctx.lineTo(cx - 10 * flowDir, bandY + 5);
      ctx.moveTo(cx - 2 * flowDir, bandY - 5);
      ctx.lineTo(cx + 8 * flowDir, bandY);
      ctx.lineTo(cx - 2 * flowDir, bandY + 5);
      ctx.stroke();
    }
    ctx.restore();

    // Bioluminescent bubbles
    for (const b of this.bubbles) {
      if (b.y > this.currentY + 6) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(170, 250, 245, ${b.alpha})`;
        ctx.fill();
      }
    }

    // Recede shockwaves
    for (const ring of this.splashRings) {
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, ring.radius, ring.radius * 0.18, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 224, 130, ${ring.alpha})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Floating Brass Buoys
    for (const buoy of this.buoys) {
      this._drawBuoy(ctx, buoy);
    }
    ctx.restore();
  }

  /** Visible Brass Sight-Glass Tide Column mounted beside the Observatory Chamber. */
  drawTideGauge(ctx, x, y, w, h, syzygy = 0) {
    const danger = this.getDangerRatio();
    const isSurge = syzygy > 0.72;
    const tubeX = x + 6;
    const tubeW = w - 12;
    const tubeTop = y + 32;
    const tubeH = h - 54;

    ctx.save();

    // Brass housing frame
    const frameGrad = ctx.createLinearGradient(x, y, x + w, y);
    frameGrad.addColorStop(0, "#6b4c1b");
    frameGrad.addColorStop(0.5, "#cfa454");
    frameGrad.addColorStop(1, "#5c3f14");
    ctx.fillStyle = "rgba(10, 15, 36, 0.94)";
    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Top Syzygy / Tide Beacon Gem
    const gemCy = y + 16;
    const isEbb = this.tideState === "EBB";
    const tideStatus = this.getTideStatus();
    ctx.beginPath();
    ctx.arc(x + w / 2, gemCy, 7, 0, Math.PI * 2);
    ctx.fillStyle = this.disabled
      ? "#6e5c3e"
      : tideStatus.warningActive
        ? "#ffcf5c"
        : isEbb
          ? "#3b82f6"
          : "#2dd4bf";
    ctx.fill();
    ctx.strokeStyle = "#fff1c7";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Inner glass sight tube
    ctx.fillStyle = "#060b1c";
    ctx.strokeStyle = "rgba(212, 175, 106, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(tubeX, tubeTop, tubeW, tubeH, 6);
    ctx.fill();
    ctx.stroke();

    // Liquid height inside sight tube
    const fillH = Math.max(8, tubeH * (this.disabled ? 0.08 : danger));
    const fillY = tubeTop + tubeH - fillH;
    const liqGrad = ctx.createLinearGradient(0, fillY, 0, tubeTop + tubeH);
    liqGrad.addColorStop(
      0,
      this.disabled ? "#475569" : isEbb ? "#60a5fa" : "#5eead4"
    );
    liqGrad.addColorStop(
      0.35,
      this.disabled ? "#1e293b" : isEbb ? "#2563eb" : "#0d9488"
    );
    liqGrad.addColorStop(1, "#0d2e4a");

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(tubeX + 1, tubeTop + 1, tubeW - 2, tubeH - 2, 5);
    ctx.clip();
    ctx.fillStyle = liqGrad;
    ctx.fillRect(tubeX + 1, fillY, tubeW - 2, fillH);

    // Specular glass highlight stripe
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.fillRect(tubeX + 3, tubeTop + 4, 3, tubeH - 8);
    ctx.restore();

    // Brass depth tick graduations
    for (let i = 1; i <= 9; i++) {
      const ty = tubeTop + (tubeH * i) / 10;
      const major = i % 3 === 0;
      ctx.beginPath();
      ctx.moveTo(tubeX, ty);
      ctx.lineTo(tubeX + (major ? tubeW * 0.65 : tubeW * 0.38), ty);
      ctx.strokeStyle = major
        ? "rgba(242, 214, 153, 0.78)"
        : "rgba(212, 175, 106, 0.35)";
      ctx.lineWidth = major ? 1.5 : 1;
      ctx.stroke();
    }

    // Bobbing brass level pointer on meniscus
    ctx.fillStyle = "#ffe69e";
    ctx.beginPath();
    ctx.moveTo(tubeX - 2, fillY);
    ctx.lineTo(tubeX + tubeW + 2, fillY - 2);
    ctx.lineTo(tubeX + tubeW + 2, fillY + 2);
    ctx.closePath();
    ctx.fill();

    // Vertical label at bottom
    ctx.fillStyle = this.disabled ? "#9f8a64" : isEbb ? "#93c5fd" : "#5eead4";
    ctx.font = "bold 9px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.disabled ? "CALM" : isEbb ? "EBB" : "FLD", x + w / 2, y + h - 11);

    ctx.restore();
  }

  _drawBuoy(ctx, buoy) {
    const { x, y, w, h } = buoy;
    ctx.save();
    ctx.fillStyle = "rgba(61, 224, 208, 0.2)";
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h, w * 0.56, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, "#f2d38c");
    grad.addColorStop(0.55, "#b9893a");
    grad.addColorStop(1, "#6c4b1b");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "#fff1c7";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#3de0d0";
    ctx.fillRect(x + 12, y + 5, w - 24, 4);
    ctx.restore();
  }
}
