/**
 * Curated 5-level campaign definitions and centralized LevelManager for Orrery Abacus.
 */

export const LEVELS = [
  {
    id: 1,
    roman: "I",
    name: "The First Alignment",
    difficulty: "Easy",
    timeLimit: 120,
    twoStarTime: 75,
    threeStarTime: 45,
    scoreTarget: 1000,
    maxMistakes: null,
    columnCount: 3,
    heavenBeadsPerColumn: 1,
    earthBeadsPerColumn: 4,
    story:
      "The player enters an ancient astronomical observatory where the celestial abacus has lost its alignment.",
    objective: "Balance three numerical columns by sliding the correct beads.",
    subtitle: "Balance three numerical columns while the celestial arms rest still.",
    alignmentsRequired: 1,
    winOnAllColumnsBalanced: true,
    stationaryOrrery: true,
    disableTide: true,
    isTutorialAlignment: true,
    tideRiseSpeed: 0,
    startTideY: 735,
    minTideY: 250,
    orrerySpeed: 0,
    useThreeBodies: true,
    sparkInterval: 0,
    spawn: { x: 88, y: 634 },
    lockPad: { x: 382, y: 392, w: 88, h: 16 },
    buoys: [],
    platforms: [],
    arms: [
      {
        name: "Luna",
        orbitRadius: 88,
        radius: 11,
        angle: 0.55,
        speed: 0,
        color: "#7bf5eb",
        glow: "rgba(61, 224, 208, 0.58)",
        armStyle: "single",
        epicycles: [],
      },
      {
        name: "Hermes",
        orbitRadius: 130,
        radius: 13,
        angle: 2.25,
        speed: 0,
        color: "#f4c86e",
        glow: "rgba(244, 200, 110, 0.52)",
        armStyle: "truss",
        epicycles: [],
      },
      {
        name: "Kronos",
        orbitRadius: 174,
        radius: 14,
        angle: 4.35,
        speed: 0,
        color: "#cfa0ff",
        glow: "rgba(207, 160, 255, 0.46)",
        armStyle: "counterweight",
        hasRing: true,
        epicycles: [],
      },
    ],
    generateChallenge() {
      return {
        promptText: "3  |  7  |  4",
        operands: [3, 7, 4],
        columnTargets: [3, 7, 4],
        targetValue: 374,
        activeIndices: [0, 1, 2],
      };
    },
  },
  {
    id: 2,
    roman: "II",
    name: "The Brass Equation",
    difficulty: "Medium",
    timeLimit: 105,
    twoStarTime: 70,
    threeStarTime: 45,
    scoreTarget: 2200,
    maxMistakes: 5,
    columnCount: 5,
    heavenBeadsPerColumn: 2,
    earthBeadsPerColumn: 4,
    story:
      "The brass gears awaken. One celestial arm sweeps a restriction zone across the abacus rails.",
    objective: "Balance five numerical columns before the ledger locks.",
    subtitle: "5 columns · Increased beads · Temporary rail restrictions.",
    alignmentsRequired: 1,
    winOnAllColumnsBalanced: true,
    stationaryOrrery: false,
    disableTide: true,
    isTutorialAlignment: false,
    tideRiseSpeed: 0,
    startTideY: 735,
    minTideY: 250,
    orrerySpeed: 0.72,
    useThreeBodies: true,
    sparkInterval: 0,
    spawn: { x: 88, y: 634 },
    lockPad: { x: 382, y: 392, w: 88, h: 16 },
    buoys: [],
    platforms: [],
    restrictionZones: [
      {
        armIndex: 1,
        startAngle: 0.2,
        endAngle: 1.1,
        warningSpan: 0.55,
        columns: [2],
        label: "RAIL III LOCKED",
      },
    ],
    arms: [
      {
        name: "Luna",
        orbitRadius: 86,
        radius: 11,
        angle: 1.4,
        speed: 0.42,
        color: "#7bf5eb",
        glow: "rgba(61, 224, 208, 0.58)",
        armStyle: "single",
        epicycles: [],
      },
      {
        name: "Hermes",
        orbitRadius: 136,
        radius: 13,
        angle: 3.4,
        speed: 0.54,
        color: "#f4c86e",
        glow: "rgba(244, 200, 110, 0.52)",
        armStyle: "truss",
        epicycles: [],
      },
      {
        name: "Kronos",
        orbitRadius: 180,
        radius: 14,
        angle: 5.1,
        speed: -0.25,
        color: "#cfa0ff",
        glow: "rgba(207, 160, 255, 0.46)",
        armStyle: "counterweight",
        hasRing: true,
        epicycles: [],
      },
    ],
    generateChallenge() {
      return {
        promptText: "6 | 11 | 8 | 13 | 9",
        operands: [6, 11, 8],
        columnTargets: [6, 11, 8, 13, 9],
        targetValue: 47,
        activeIndices: [0, 1, 2],
      };
    },
  },
  {
    id: 3,
    roman: "III",
    name: "Retrograde Pursuit",
    difficulty: "Medium-Hard",
    timeLimit: 115,
    twoStarTime: 78,
    threeStarTime: 50,
    scoreTarget: 2800,
    maxMistakes: 5,
    columnCount: 5,
    heavenBeadsPerColumn: 2,
    earthBeadsPerColumn: 4,
    story:
      "Three planetary arms spin in opposing directions and abruptly reverse into retrograde.",
    objective: "Balance five numerical columns while avoiding moving planetary arms.",
    subtitle: "5 columns · 3 reversing arms · Retrograde rail locks.",
    alignmentsRequired: 1,
    winOnAllColumnsBalanced: true,
    stationaryOrrery: false,
    disableTide: true,
    isTutorialAlignment: false,
    tideRiseSpeed: 0,
    startTideY: 735,
    minTideY: 250,
    orrerySpeed: 0.9,
    useThreeBodies: true,
    sparkInterval: 0,
    spawn: { x: 88, y: 634 },
    lockPad: { x: 382, y: 392, w: 88, h: 16 },
    buoys: [],
    platforms: [],
    restrictionZones: [
      { minAngle: -0.45, maxAngle: 0.45, warnAngle: 0.35, columns: [1], label: "Solar Transit" },
      { minAngle: Math.PI - 0.45, maxAngle: Math.PI + 0.45, warnAngle: 0.35, columns: [3], label: "Lunar Opposition" },
    ],
    arms: [
      {
        name: "Mercury",
        radius: 132,
        speed: 0.85,
        angle: 0.2,
        planetRadius: 9,
        color: "#eab308",
        restrictZoneIndex: 0,
        epicycles: [{ radius: 22, speed: -2.2, angle: 0, planetRadius: 4.5, color: "#fef08a" }],
      },
      {
        name: "Venus",
        radius: 174,
        speed: -0.58,
        angle: 2.1,
        planetRadius: 11,
        color: "#fb923c",
        retrogradeInterval: 7.5,
        retrogradeWarningTime: 2.0,
        restrictZoneIndex: 1,
        epicycles: [{ radius: 28, speed: 1.6, angle: 1.2, planetRadius: 5, color: "#fdba74" }],
      },
      {
        name: "Mars",
        radius: 212,
        speed: 0.44,
        angle: 4.2,
        planetRadius: 10,
        color: "#f87171",
        retrogradeInterval: 9.0,
        retrogradeWarningTime: 2.2,
        restrictZoneIndex: 0,
        epicycles: [{ radius: 24, speed: -1.4, angle: 0.7, planetRadius: 4.5, color: "#fca5a5" }],
      },
    ],
    generateChallenge() {
      return {
        promptText: "12 | 7 | 14 | 9 | 11",
        operands: [12, 7, 14],
        columnTargets: [12, 7, 14, 9, 11],
        targetValue: 53,
        activeIndices: [0, 1, 2],
      };
    },
  },
  {
    id: 4,
    roman: "IV",
    name: "The Reversing Tides",
    difficulty: "Hard",
    timeLimit: 120,
    twoStarTime: 84,
    threeStarTime: 54,
    scoreTarget: 3400,
    maxMistakes: 6,
    columnCount: 6,
    heavenBeadsPerColumn: 2,
    earthBeadsPerColumn: 4,
    story:
      "Astral waters surge and ebb beneath the dome, adding resistance to the brass bead rails.",
    objective: "Balance six numerical columns while planetary arms rotate and tides reverse.",
    subtitle: "6 columns · Ebb & Flood tides · Reversing bead resistance.",
    alignmentsRequired: 1,
    winOnAllColumnsBalanced: true,
    stationaryOrrery: false,
    disableTide: false,
    isTutorialAlignment: false,
    tideRiseSpeed: 2.2,
    startTideY: 660,
    minTideY: 560,
    orrerySpeed: 1.0,
    useThreeBodies: true,
    sparkInterval: 0,
    spawn: { x: 88, y: 634 },
    lockPad: { x: 382, y: 392, w: 88, h: 16 },
    buoys: [],
    platforms: [],
    tideCycle: {
      initialState: "EBB",
      ebbDuration: 11,
      floodDuration: 11,
      warningTime: 3.0,
      ebbResistance: 0.62,
      floodResistance: 0.56,
    },
    restrictionZones: [
      { minAngle: -0.42, maxAngle: 0.42, warnAngle: 0.34, columns: [1], label: "Ebb Meridian" },
      { minAngle: Math.PI - 0.42, maxAngle: Math.PI + 0.42, warnAngle: 0.34, columns: [4], label: "Flood Zenith" },
    ],
    arms: [
      {
        name: "Luna",
        radius: 136,
        speed: 0.78,
        angle: 0.5,
        planetRadius: 10,
        color: "#60a5fa",
        restrictZoneIndex: 0,
        epicycles: [{ radius: 22, speed: -2.1, angle: 0, planetRadius: 4.5, color: "#bfdbfe" }],
      },
      {
        name: "Triton",
        radius: 178,
        speed: -0.54,
        angle: 2.3,
        planetRadius: 11,
        color: "#2dd4bf",
        retrogradeInterval: 10.0,
        retrogradeWarningTime: 2.2,
        restrictZoneIndex: 1,
        epicycles: [{ radius: 26, speed: 1.5, angle: 1.1, planetRadius: 4.5, color: "#99f6e4" }],
      },
      {
        name: "Neptune",
        radius: 218,
        speed: 0.4,
        angle: 4.5,
        planetRadius: 12,
        color: "#818cf8",
        epicycles: [{ radius: 28, speed: -1.3, angle: 0.8, planetRadius: 5, color: "#c7d2fe" }],
      },
    ],
    generateChallenge() {
      return {
        promptText: "8 | 13 | 5 | 11 | 14 | 7",
        operands: [8, 13, 5],
        columnTargets: [8, 13, 5, 11, 14, 7],
        targetValue: 58,
        activeIndices: [0, 1, 2],
      };
    },
  },
  {
    id: 5,
    roman: "V",
    name: "The Grand Orrery",
    difficulty: "Very Hard",
    timeLimit: 150,
    twoStarTime: 105,
    threeStarTime: 70,
    scoreTarget: 5000,
    maxMistakes: 8,
    columnCount: 8,
    heavenBeadsPerColumn: 2,
    earthBeadsPerColumn: 4,
    story:
      "The ancient celestial machine is collapsing. Planetary arms have lost synchronization, tides are reversing, and the final astronomical ledger must be balanced before the entire mechanism locks.",
    objective: "Balance eight numerical columns using every previously introduced mechanic.",
    subtitle: "8 columns · 3 escalating phases · Retrograde & Tidal Collapse.",
    alignmentsRequired: 1,
    winOnAllColumnsBalanced: true,
    isFinalGrandOrrery: true,
    stationaryOrrery: false,
    disableTide: false,
    isTutorialAlignment: false,
    tideRiseSpeed: 2.6,
    startTideY: 658,
    minTideY: 550,
    orrerySpeed: 1.1,
    useThreeBodies: true,
    sparkInterval: 0,
    spawn: { x: 88, y: 634 },
    lockPad: { x: 382, y: 392, w: 88, h: 16 },
    buoys: [],
    platforms: [],
    restrictionZones: [
      { minAngle: -0.4, maxAngle: 0.4, warnAngle: 0.35, columns: [2], label: "Vernal Node" },
      { minAngle: 1.85, maxAngle: 2.65, warnAngle: 0.35, columns: [5], label: "Solstice Gate" },
    ],
    arms: [
      {
        name: "Mercury",
        radius: 118,
        speed: 0.95,
        angle: 0.4,
        planetRadius: 8,
        color: "#eab308",
        epicycles: [{ radius: 18, speed: -2.6, angle: 0, planetRadius: 4, color: "#fef08a" }],
      },
      {
        name: "Mars",
        radius: 158,
        speed: -0.68,
        angle: 1.7,
        planetRadius: 10,
        color: "#f87171",
        retrogradeInterval: 8.0,
        retrogradeWarningTime: 2.2,
        restrictZoneIndex: 0,
        epicycles: [{ radius: 24, speed: 1.9, angle: 0.5, planetRadius: 4.5, color: "#fca5a5" }],
      },
      {
        name: "Jupiter",
        radius: 198,
        speed: 0.48,
        angle: 3.3,
        planetRadius: 13,
        color: "#fbbf24",
        retrogradeInterval: 10.5,
        retrogradeWarningTime: 2.5,
        restrictZoneIndex: 1,
        epicycles: [
          { radius: 26, speed: -1.6, angle: 0, planetRadius: 4.5, color: "#fde68a" },
          { radius: 34, speed: 1.1, angle: 2.2, planetRadius: 4, color: "#f59e0b" },
        ],
      },
      {
        name: "Saturn",
        radius: 234,
        speed: -0.34,
        angle: 5.0,
        planetRadius: 12,
        color: "#c084fc",
        retrogradeInterval: 12.0,
        retrogradeWarningTime: 2.5,
        epicycles: [{ radius: 30, speed: 1.3, angle: 1.0, planetRadius: 4.5, color: "#e9d5ff" }],
      },
    ],
    generateChallenge() {
      return {
        promptText: "7 | 12 | 9 | 14 | 6 | 11 | 8 | 13",
        operands: [7, 12, 9],
        columnTargets: [7, 12, 9, 14, 6, 11, 8, 13],
        targetValue: 80,
        activeIndices: [0, 1, 2],
      };
    },
  },
];

/**
 * Centralized Level Configuration Manager.
 * Provides validated, reusable access to level definitions and challenge generation.
 */
export class LevelManager {
  constructor(levels = LEVELS) {
    this.levels = levels.map((cfg, idx) => this._normalizeConfig(cfg, idx));
  }

  _normalizeConfig(cfg, index) {
    return {
      ...cfg,
      id: cfg.id ?? index + 1,
      timeLimit: cfg.timeLimit ?? 120,
      twoStarTime: cfg.twoStarTime ?? Math.round((cfg.timeLimit ?? 120) * 0.65),
      threeStarTime: cfg.threeStarTime ?? Math.round((cfg.timeLimit ?? 120) * 0.42),
      scoreTarget: cfg.scoreTarget ?? (index + 1) * 1000,
      maxMistakes: cfg.maxMistakes ?? null,
      columnCount: cfg.columnCount ?? 3,
      heavenBeadsPerColumn: cfg.heavenBeadsPerColumn ?? 1,
      earthBeadsPerColumn: cfg.earthBeadsPerColumn ?? 4,
      alignmentsRequired: cfg.alignmentsRequired ?? 1,
      tideRiseSpeed: cfg.tideRiseSpeed ?? 0,
      startTideY: cfg.startTideY ?? 735,
      minTideY: cfg.minTideY ?? 220,
      orrerySpeed: cfg.orrerySpeed ?? 1.0,
      stationaryOrrery: Boolean(cfg.stationaryOrrery),
      disableTide: Boolean(cfg.disableTide),
      winOnAllColumnsBalanced: cfg.winOnAllColumnsBalanced !== false,
      isTutorialAlignment: Boolean(cfg.isTutorialAlignment),
      isFinalGrandOrrery: Boolean(cfg.isFinalGrandOrrery),
      useThreeBodies: Boolean(cfg.useThreeBodies),
      sparkInterval: cfg.sparkInterval ?? 0,
      platforms: Array.isArray(cfg.platforms) ? cfg.platforms : [],
      buoys: Array.isArray(cfg.buoys) ? cfg.buoys : [],
      restrictionZones: Array.isArray(cfg.restrictionZones) ? cfg.restrictionZones : [],
      arms: Array.isArray(cfg.arms) ? cfg.arms : null,
      tideCycle: cfg.tideCycle ?? null,
    };
  }

  getAll() {
    return this.levels;
  }

  getCount() {
    return this.levels.length;
  }

  getLevel(index) {
    if (this.levels.length === 0) return null;
    const clamped = Math.max(0, Math.min(this.levels.length - 1, index));
    return this.levels[clamped];
  }

  getById(id) {
    return this.levels.find((lvl) => lvl.id === id) || null;
  }

  hasNext(index) {
    return index + 1 < this.levels.length;
  }

  createChallenge(levelIndex, stepIndex) {
    const level = this.getLevel(levelIndex);
    if (!level || typeof level.generateChallenge !== "function") {
      return {
        promptText: "1 | 2 | 3",
        operands: [1, 2, 3],
        columnTargets: [1, 2, 3],
        targetValue: 123,
        activeIndices: [0, 1, 2],
      };
    }
    return level.generateChallenge(stepIndex);
  }
}
