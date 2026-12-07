/**
 * Reusable factory creating an independent planetary arm with optional
 * epicycle sub-arms and decorative celestial attachments.
 */
export function createPlanetaryArm(config = {}) {
  const epicycles = (config.epicycles || []).map((ep, idx) => ({
    radius: ep.radius ?? 22,
    angle: ep.angle ?? idx * 1.8,
    speed: ep.speed ?? (idx % 2 === 0 ? 1.6 : -2.1),
    planetRadius: ep.planetRadius ?? 4.5,
    color: ep.color ?? "#f5da9a",
    hasGear: Boolean(ep.hasGear),
  }));

  const initialSpeed = config.speed ?? 0.4;
  return {
    name: config.name ?? "Arm",
    orbitRadius: config.orbitRadius ?? 100,
    radius: config.radius ?? 12,
    angle: config.angle ?? 0,
    baseSpeed: initialSpeed,
    speed: initialSpeed,
    targetSpeed: initialSpeed,
    initialDirection: initialSpeed >= 0 ? 1 : -1,
    retrogradeInterval: config.retrogradeInterval ?? null,
    retrogradeWarningTime: config.retrogradeWarningTime ?? 2.6,
    retrogradeTimer: config.retrogradeInterval ?? 0,
    isRetrograde: false,
    color: config.color ?? "#f4c86e",
    glow: config.glow ?? "rgba(244, 200, 110, 0.5)",
    armStyle: config.armStyle ?? "single",
    hasRing: Boolean(config.hasRing),
    epicycles,
    value: null,
    active: true,
  };
}

/**
 * Grand Mechanical Brass Orrery in the Observatory center.
 * Features central brass pivot, circular tracks, independent copper planetary arms,
 * and rotating epicycle attachments.
 */
export class OrrerySystem {
  constructor() {
    this.cx = 432;
    this.cy = 296;
    this.time = 0;
    this.syzygy = 0;
    this.chimeBurst = 0;
    this.apertureProgress = 0;
    this.stationary = false;
    this.restrictionZones = [];

    this.decorativeTracks = [50, 214];
    this.glyphs = ["∑", "π", "φ", "Δ", "∞", "θ", "√", "Ω", "∫", "≈", "λ", "ψ"];

    this.bodies = [
      {
        name: "Luna",
        orbitRadius: 88,
        radius: 11,
        angle: 0.4,
        speed: 0.58,
        color: "#7bf5eb",
        glow: "rgba(61, 224, 208, 0.58)",
        armStyle: "single",
        value: 0,
        active: true,
      },
      {
        name: "Hermes",
        orbitRadius: 130,
        radius: 13,
        angle: 2.3,
        speed: -0.34,
        color: "#f4c86e",
        glow: "rgba(244, 200, 110, 0.52)",
        armStyle: "truss",
        value: 0,
        active: true,
      },
      {
        name: "Kronos",
        orbitRadius: 174,
        radius: 14,
        angle: 4.5,
        speed: 0.21,
        color: "#cfa0ff",
        glow: "rgba(207, 160, 255, 0.46)",
        armStyle: "counterweight",
        hasRing: true,
        value: 0,
        active: false,
      },
    ];

    this.challenge = {
      promptText: "4 + 5",
      operator: "+",
      operands: [4, 5],
      targetValue: 9,
      activeIndices: [0, 1],
    };
  }

  configure(levelConfig) {
    this.stationary = Boolean(levelConfig.stationaryOrrery);
    this.apertureProgress = 0;
    this.restrictionZones = (levelConfig.restrictionZones || []).map((z) => ({
      ...z,
    }));

    if (Array.isArray(levelConfig.arms) && levelConfig.arms.length > 0) {
      this.bodies = levelConfig.arms.map((armCfg, idx) => {
        const defaultEpicycles =
          !this.stationary && (!armCfg.epicycles || armCfg.epicycles.length === 0)
            ? [
                {
                  radius: 22 + idx * 3,
                  speed: idx % 2 === 0 ? 1.45 : -1.85,
                  planetRadius: 4.5,
                  color: idx === 0 ? "#b8fff8" : "#ffe6a6",
                  hasGear: idx === 1,
                },
              ]
            : armCfg.epicycles;
        return createPlanetaryArm({
          ...armCfg,
          speed: this.stationary ? 0 : (armCfg.speed ?? 0.4),
          epicycles: this.stationary ? [] : defaultEpicycles,
        });
      });
      this.syzygy = 0;
      return;
    }

    const speedScale = this.stationary ? 0 : (levelConfig.orrerySpeed ?? 1);
    this.bodies = [
      createPlanetaryArm({
        name: "Luna",
        orbitRadius: 88,
        radius: 11,
        angle: 0.4,
        speed: 0.55 * speedScale,
        color: "#7bf5eb",
        glow: "rgba(61, 224, 208, 0.58)",
        armStyle: "single",
        epicycles: this.stationary ? [] : [{ radius: 22, speed: 1.7, planetRadius: 4, color: "#b8fff8" }],
      }),
      createPlanetaryArm({
        name: "Hermes",
        orbitRadius: 130,
        radius: 13,
        angle: 2.3,
        speed: -0.33 * speedScale,
        color: "#f4c86e",
        glow: "rgba(244, 200, 110, 0.52)",
        armStyle: "truss",
        epicycles: this.stationary
          ? []
          : [
              { radius: 25, speed: -1.55, planetRadius: 4.5, color: "#ffe6a6", hasGear: true },
              { radius: 16, speed: 2.3, angle: 3.1, planetRadius: 3.2, color: "#f2a477" },
            ],
      }),
      createPlanetaryArm({
        name: "Kronos",
        orbitRadius: 174,
        radius: 14,
        angle: 4.5,
        speed: 0.2 * speedScale,
        color: "#cfa0ff",
        glow: "rgba(207, 160, 255, 0.46)",
        armStyle: "counterweight",
        hasRing: true,
        epicycles: this.stationary ? [] : [{ radius: 28, speed: 1.25, planetRadius: 4.8, color: "#e8c8ff" }],
      }),
    ];
    this.bodies[2].active = Boolean(levelConfig.useThreeBodies);

    if (this.stationary) {
      this.bodies[0].angle = 0.55;
      this.bodies[1].angle = 2.25;
      this.bodies[2].angle = 4.35;
      this.syzygy = 0;
    }
  }

  _normalizeAngle(a) {
    const twoPi = Math.PI * 2;
    return ((a % twoPi) + twoPi) % twoPi;
  }

  _angleInArc(angle, start, end) {
    const a = this._normalizeAngle(angle);
    const s = this._normalizeAngle(start);
    const e = this._normalizeAngle(end);
    if (s <= e) return a >= s && a <= e;
    return a >= s || a <= e;
  }

  /** Evaluate active & warned bead rail restrictions from planetary arm zones. */
  getRestrictionStatus() {
    const restricted = new Set();
    const warned = new Set();
    const activeLabels = [];
    const warningLabels = [];

    for (const zone of this.restrictionZones) {
      const arm = this.bodies[zone.armIndex];
      if (!arm) continue;
      const inLock = this._angleInArc(arm.angle, zone.startAngle, zone.endAngle);
      if (inLock) {
        for (const c of zone.columns || []) restricted.add(c);
        if (zone.label) activeLabels.push(zone.label);
      } else {
        const warnSpan = zone.warningSpan ?? 0.55;
        const speed = arm.speed ?? 0;
        const approaching =
          speed >= 0
            ? this._angleInArc(arm.angle, zone.startAngle - warnSpan, zone.startAngle)
            : this._angleInArc(arm.angle, zone.endAngle, zone.endAngle + warnSpan);
        if (approaching) {
          for (const c of zone.columns || []) warned.add(c);
          if (zone.label) warningLabels.push(`INCOMING: ${zone.label}`);
        }
      }
    }

    return {
      restrictedColumns: Array.from(restricted),
      warnedColumns: Array.from(warned),
      activeLabels,
      warningLabels,
    };
  }

  /** Return retrograde status, warnings, and per-arm rotation direction (CW/CCW). */
  getRetrogradeStatus() {
    let anyRetrograde = false;
    let warningActive = false;
    let minCountdown = Infinity;

    const arms = this.bodies.map((b) => {
      const hasRetro = Boolean(b.retrogradeInterval && b.retrogradeInterval > 0);
      const warning = hasRetro && b.retrogradeTimer <= b.retrogradeWarningTime;
      if (b.isRetrograde) anyRetrograde = true;
      if (warning) warningActive = true;
      if (hasRetro) minCountdown = Math.min(minCountdown, b.retrogradeTimer);
      return {
        name: b.name,
        direction: b.speed >= 0 ? "CW" : "CCW",
        isRetrograde: Boolean(b.isRetrograde),
        warning,
        countdown: hasRetro ? Math.max(0, b.retrogradeTimer) : null,
      };
    });

    return {
      anyRetrograde,
      warningActive,
      minCountdown: Number.isFinite(minCountdown) ? minCountdown : null,
      arms,
    };
  }

  /** Set external speed multiplier (used in multi-phase levels). */
  setSpeedMultiplier(mult = 1) {
    for (const body of this.bodies) {
      const sign = body.targetSpeed >= 0 ? 1 : -1;
      body.targetSpeed = sign * Math.abs(body.baseSpeed) * mult;
    }
  }

  /** Dramatic Grand Orrery alignment & central iris reveal on Level 5 Victory. */
  alignForVictory(progress) {
    const p = Math.max(0, Math.min(1, progress));
    this.apertureProgress = p;
    this.syzygy = p;
    const targetZenith = -Math.PI / 2;
    const ease = 1 - Math.pow(1 - p, 2);
    for (const body of this.bodies) {
      body.speed *= Math.max(0, 1 - p * 0.2);
      const diff = Math.atan2(
        Math.sin(targetZenith - body.angle),
        Math.cos(targetZenith - body.angle)
      );
      body.angle += diff * Math.min(1, 0.14 + ease * 0.25);
    }
  }

  setChallenge(challenge) {
    this.challenge = challenge;
    this.bodies.forEach((b, idx) => {
      const activePos = challenge.activeIndices.indexOf(idx);
      b.active = activePos !== -1;
      b.value = activePos !== -1 ? challenge.operands[activePos] : null;
    });
  }

  triggerChimeBurst() {
    this.chimeBurst = 1.0;
  }

  update(dt) {
    if (this.chimeBurst > 0) {
      this.chimeBurst = Math.max(0, this.chimeBurst - dt * 1.8);
    }

    if (this.stationary) {
      return;
    }

    this.time += dt;
    for (const body of this.bodies) {
      if (!this.stationary && body.retrogradeInterval && body.retrogradeInterval > 0) {
        body.retrogradeTimer -= dt;
        if (body.retrogradeTimer <= 0) {
          body.targetSpeed = -body.targetSpeed;
          body.isRetrograde = !body.isRetrograde;
          body.retrogradeTimer = body.retrogradeInterval;
        }
      }

      // Smoothly animate direction reversals
      body.speed += (body.targetSpeed - body.speed) * Math.min(1, dt * 4.2);
      body.angle = (body.angle + body.speed * dt) % (Math.PI * 2);

      if (Array.isArray(body.epicycles)) {
        const epDir = body.speed >= 0 ? 1 : -1;
        for (const ep of body.epicycles) {
          ep.angle = (ep.angle + Math.abs(ep.speed) * (ep.speed >= 0 ? epDir : -epDir) * dt) % (Math.PI * 2);
        }
      }
    }

    const diff = Math.abs(this.bodies[0].angle - this.bodies[1].angle);
    const alignment = Math.abs(Math.cos(diff));
    this.syzygy = Math.pow(alignment, 2.2);
  }

  draw(ctx, isMatched = false, options = {}) {
    const {
      centerX = this.cx,
      centerY = this.cy,
      scale = 1,
      showBadges = true,
    } = options;

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.scale(scale, scale);
    ctx.translate(-this.cx, -this.cy);
    const { cx, cy } = this;

    // Ambient celestial halo behind the orrery
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 255);
    aura.addColorStop(0, "rgba(243, 190, 82, 0.16)");
    aura.addColorStop(0.45, "rgba(74, 42, 130, 0.14)");
    aura.addColorStop(1, "rgba(8, 12, 34, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 255, 0, Math.PI * 2);
    ctx.fill();

    // Outer engraved astrolabe bezel (r = 232..242)
    ctx.strokeStyle = "rgba(212, 175, 106, 0.24)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 238, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(184, 108, 62, 0.28)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 224, 0, Math.PI * 2);
    ctx.stroke();

    // Degree ticks & engraved mathematical glyphs around outer ring
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + this.time * 0.018;
      const major = i % 4 === 0;
      const r1 = major ? 225 : 231;
      const r2 = 238;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.strokeStyle = major
        ? "rgba(240, 211, 148, 0.42)"
        : "rgba(212, 175, 106, 0.16)";
      ctx.lineWidth = major ? 1.6 : 1;
      ctx.stroke();

      if (major) {
        const glyph = this.glyphs[(i / 4) % this.glyphs.length];
        const gr = 205;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * gr, cy + Math.sin(a) * gr);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = "rgba(232, 198, 130, 0.28)";
        ctx.font = "italic 12px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(glyph, 0, 0);
        ctx.restore();
      }
    }

    // Multiple circular planetary & armillary tracks (5 total tracks)
    for (const r of this.decorativeTracks) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(212, 175, 106, 0.2)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 6]);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Rotating diagonal brass meridian crosshairs
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.time * 0.04);
    for (let k = 0; k < 2; k++) {
      const ang = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * -222, Math.sin(ang) * -222);
      ctx.lineTo(Math.cos(ang) * 222, Math.sin(ang) * 222);
      ctx.strokeStyle = "rgba(212, 175, 106, 0.11)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();

    // Planetary tracks
    this.bodies.forEach((body, idx) => {
      // Subtle groove shadow
      ctx.beginPath();
      ctx.arc(cx, cy, body.orbitRadius, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(4, 7, 20, 0.45)";
      ctx.lineWidth = 4.5;
      ctx.stroke();

      // Brass orbital track
      ctx.beginPath();
      ctx.arc(cx, cy, body.orbitRadius, 0, Math.PI * 2);
      ctx.strokeStyle = body.active
        ? "rgba(240, 211, 148, 0.42)"
        : "rgba(212, 175, 106, 0.18)";
      ctx.lineWidth = body.active ? 2 : 1.2;
      if (idx === 1) ctx.setLineDash([8, 6]);
      else ctx.setLineDash([]);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Draw Restriction & Warning Sector Arcs
    for (const zone of this.restrictionZones) {
      const arm = this.bodies[zone.armIndex];
      if (!arm) continue;
      const r = arm.orbitRadius;
      const inLock = this._angleInArc(arm.angle, zone.startAngle, zone.endAngle);
      const warnSpan = zone.warningSpan ?? 0.55;
      const speed = arm.speed ?? 0;

      // Warning sector arc ahead of collision zone
      ctx.save();
      ctx.beginPath();
      if (speed >= 0) {
        ctx.arc(cx, cy, r, zone.startAngle - warnSpan, zone.startAngle);
      } else {
        ctx.arc(cx, cy, r, zone.endAngle, zone.endAngle + warnSpan);
      }
      ctx.strokeStyle = "rgba(255, 207, 92, 0.42)";
      ctx.lineWidth = 7;
      ctx.stroke();

      // Restriction zone arc
      ctx.beginPath();
      ctx.arc(cx, cy, r, zone.startAngle, zone.endAngle);
      ctx.strokeStyle = inLock
        ? "rgba(255, 92, 114, 0.82)"
        : "rgba(255, 92, 114, 0.32)";
      ctx.lineWidth = inLock ? 10 : 7;
      ctx.stroke();
      ctx.restore();
    }

    // Constellation harmonic polygon between active bodies
    const activeCoords = [];
    for (const body of this.bodies) {
      const bx = cx + Math.cos(body.angle) * body.orbitRadius;
      const by = cy + Math.sin(body.angle) * body.orbitRadius;
      if (body.active) {
        activeCoords.push({ x: bx, y: by, body });
      }
    }

    if (activeCoords.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(activeCoords[0].x, activeCoords[0].y);
      for (let i = 1; i < activeCoords.length; i++) {
        ctx.lineTo(activeCoords[i].x, activeCoords[i].y);
      }
      ctx.closePath();
      ctx.strokeStyle = isMatched
        ? "rgba(110, 255, 200, 0.55)"
        : "rgba(61, 224, 208, 0.28)";
      ctx.lineWidth = isMatched ? 2 : 1.4;
      ctx.stroke();
    }

    // Copper-colored rotating planetary arms (drawn under planets & sun cap)
    for (const body of this.bodies) {
      this._drawCopperArm(ctx, cx, cy, body);
    }

    // Syzygy Tide Resonance Ring + Retrograde Warning Halo
    const retro = this.getRetrogradeStatus();
    if (retro.warningActive) {
      const pulse = 0.5 + Math.sin(this.time * 10) * 0.45;
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(217, 152, 255, ${0.45 + pulse * 0.4})`;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (this.syzygy > 0.65) {
      const pulse = (this.syzygy - 0.65) / 0.35;
      ctx.beginPath();
      ctx.arc(cx, cy, 46 + Math.sin(this.time * 6) * 4, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(61, 224, 208, ${0.46 * pulse})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Chime burst ring on alignment lock
    if (this.chimeBurst > 0) {
      const r = 34 + (1 - this.chimeBurst) * 230;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 232, 148, ${this.chimeBurst * 0.85})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Central Geared Brass Sun Hub
    this._drawCentralSun(ctx, cx, cy);

    // Orbiting Planets, Epicycle Attachments & Engraved Medallion Value Badges
    for (const body of this.bodies) {
      this._drawPlanet(ctx, cx, cy, body, isMatched, showBadges);
      this._drawEpicycles(ctx, cx, cy, body);
    }

    ctx.restore();
  }

  _drawCopperArm(ctx, cx, cy, body) {
    const { angle, orbitRadius, armStyle } = body;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Arm drop shadow
    ctx.fillStyle = "rgba(4, 7, 20, 0.35)";
    ctx.fillRect(14, -2, orbitRadius - 14, 7);

    // Burnished copper gradient along the rotating arm
    const copperGrad = ctx.createLinearGradient(0, -4, 0, 4);
    copperGrad.addColorStop(0, "#f2a477");
    copperGrad.addColorStop(0.5, "#be683c");
    copperGrad.addColorStop(1, "#6f3319");

    if (armStyle === "truss") {
      ctx.fillStyle = copperGrad;
      ctx.fillRect(18, -4.5, orbitRadius - 22, 2.5);
      ctx.fillRect(18, 2, orbitRadius - 22, 2.5);
      // Cross struts
      ctx.strokeStyle = "#d98456";
      ctx.lineWidth = 1.4;
      for (let rx = 32; rx < orbitRadius - 16; rx += 22) {
        ctx.beginPath();
        ctx.moveTo(rx, -3.5);
        ctx.lineTo(rx + 12, 3.5);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = copperGrad;
      ctx.beginPath();
      ctx.roundRect(16, -3, orbitRadius - 18, 6, 3);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 205, 165, 0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Counterweight tail opposite Kronos
    if (armStyle === "counterweight") {
      ctx.fillStyle = copperGrad;
      ctx.fillRect(-42, -2.5, 26, 5);
      ctx.beginPath();
      ctx.arc(-44, 0, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = "#c99b49";
      ctx.fill();
      ctx.strokeStyle = "#f4d799";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Brass pivot collar near center hub
    ctx.beginPath();
    ctx.arc(28, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#e8be6b";
    ctx.fill();

    ctx.restore();
  }

  _drawEpicycles(ctx, cx, cy, body) {
    if (!Array.isArray(body.epicycles) || body.epicycles.length === 0) return;
    const px = cx + Math.cos(body.angle) * body.orbitRadius;
    const py = cy + Math.sin(body.angle) * body.orbitRadius;

    ctx.save();
    for (const ep of body.epicycles) {
      // Epicycle guide track around main planet
      ctx.beginPath();
      ctx.arc(px, py, ep.radius, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(240, 211, 148, 0.22)";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Rotating secondary copper/brass sub-arm
      const ex = px + Math.cos(ep.angle) * ep.radius;
      const ey = py + Math.sin(ep.angle) * ep.radius;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = "#d98456";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Secondary brass pivot collar
      if (ep.hasGear) {
        ctx.beginPath();
        ctx.arc(px, py, body.radius + 5, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(245, 218, 154, 0.5)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Orbiting attachment moon / decorative brass bob
      ctx.beginPath();
      ctx.arc(ex, ey, ep.planetRadius, 0, Math.PI * 2);
      ctx.fillStyle = ep.color;
      ctx.fill();
      ctx.strokeStyle = "#0a1026";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawCentralSun(ctx, cx, cy) {
    // Sun radial glow
    const sunGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 38);
    sunGrad.addColorStop(0, "#fff8d6");
    sunGrad.addColorStop(0.5, "rgba(243, 190, 82, 0.72)");
    sunGrad.addColorStop(1, "rgba(196, 120, 26, 0)");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fill();

    // Central brass gear collar
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.time * 0.25);
    ctx.fillStyle = "#b88635";
    ctx.strokeStyle = "#f2d394";
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-2.5, -24, 5, 6);
      ctx.restore();
    }
    ctx.restore();

    // Core sun sphere & expanding Grand Orrery aperture petals on Victory
    if (this.apertureProgress > 0.01) {
      const openR = 18 + this.apertureProgress * 28;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = `rgba(110, 255, 200, ${0.45 + 0.5 * this.apertureProgress})`;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + this.apertureProgress * 0.7;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * openR * 0.45, Math.sin(a) * openR * 0.45, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, openR, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 240, 175, ${0.28 * this.apertureProgress})`;
      ctx.fill();
      ctx.strokeStyle = "#ffe58f";
      ctx.stroke();
      ctx.restore();
    }

    const coreGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 17);
    coreGrad.addColorStop(0, "#fffbe6");
    coreGrad.addColorStop(0.65, "#f5c458");
    coreGrad.addColorStop(1, "#a66d1b");
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fillStyle = coreGrad;
    ctx.fill();
    ctx.strokeStyle = "#fff5d2";
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  _drawPlanet(ctx, cx, cy, body, isMatched, showBadges = true) {
    const bx = cx + Math.cos(body.angle) * body.orbitRadius;
    const by = cy + Math.sin(body.angle) * body.orbitRadius;

    // Soft halo
    ctx.beginPath();
    ctx.arc(bx, by, body.radius + 9, 0, Math.PI * 2);
    ctx.fillStyle = body.glow;
    ctx.fill();

    // Brass mounting bezel around planet
    ctx.beginPath();
    ctx.arc(bx, by, body.radius + 3, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(218, 178, 102, 0.72)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (body.hasRing) {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-0.35);
      ctx.beginPath();
      ctx.ellipse(0, 0, body.radius + 10, 5.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(244, 214, 154, 0.85)";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }

    // Sphere gradient
    const pGrad = ctx.createRadialGradient(
      bx - body.radius * 0.35,
      by - body.radius * 0.35,
      1.5,
      bx,
      by,
      body.radius
    );
    pGrad.addColorStop(0, "#ffffff");
    pGrad.addColorStop(0.35, body.color);
    pGrad.addColorStop(1, "#141d38");

    ctx.beginPath();
    ctx.arc(bx, by, body.radius, 0, Math.PI * 2);
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.strokeStyle = "#0a1026";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Engraved brass operand medallion
    if (showBadges && body.active && body.value !== null) {
      const badgeY = by - body.radius - 17;
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = 6;
      ctx.fillStyle = "rgba(11, 16, 40, 0.94)";
      ctx.strokeStyle = isMatched ? "#6effc8" : "#dfba70";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx - 18, badgeY - 11, 36, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = isMatched ? "#98ffda" : "#fff2cf";
      ctx.font = "bold 12px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(body.value), bx, badgeY + 0.5);
    }
  }
}
