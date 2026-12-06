/**
 * Curated level definitions and celestial challenge generators for Orrery Abacus.
 * Arena space spans x: 24..846, y: 80..678.
 */

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export const LEVELS = [
  {
    id: 1,
    roman: "I",
    name: "Vernal Equinox",
    subtitle: "Align the twin orbs and calm the rising sea.",
    alignmentsRequired: 3,
    tideRiseSpeed: 4.0,
    startTideY: 646,
    minTideY: 250,
    orrerySpeed: 0.85,
    useThreeBodies: false,
    sparkInterval: 0, // No falling sparks in introductory level
    spawn: { x: 96, y: 618 },
    lockPad: { x: 382, y: 392, w: 88, h: 16 },
    buoys: [
      { x: 185, w: 94, offset: 0 },
      { x: 565, w: 94, offset: 1.8 },
    ],
    platforms: [
      { x: 58, y: 572, w: 170, h: 16, passThrough: true },
      { x: 610, y: 572, w: 175, h: 16, passThrough: true },
      { x: 255, y: 484, w: 150, h: 16, passThrough: true },
      { x: 465, y: 484, w: 150, h: 16, passThrough: true },
      { x: 345, y: 408, w: 162, h: 16, passThrough: true },
      { x: 80, y: 345, w: 165, h: 16, passThrough: true },
      { x: 605, y: 345, w: 175, h: 16, passThrough: true },
    ],
    generateChallenge(stepIndex) {
      if (stepIndex === 0) {
        const a = randInt(3, 9);
        const b = randInt(4, 9);
        return {
          promptText: `${a} + ${b}`,
          operands: [a, b],
          targetValue: a + b,
          activeIndices: [0, 1],
        };
      }
      const a = randInt(11, 28);
      const b = randInt(12, 31);
      return {
        promptText: `${a} + ${b}`,
        operands: [a, b],
        targetValue: a + b,
        activeIndices: [0, 1],
      };
    },
  },
  {
    id: 2,
    roman: "II",
    name: "Twin Moons",
    subtitle: "Balance lunar sums and differences before floodtide.",
    alignmentsRequired: 3,
    tideRiseSpeed: 5.2,
    startTideY: 635,
    minTideY: 235,
    orrerySpeed: 1.05,
    useThreeBodies: false,
    sparkInterval: 6.0,
    spawn: { x: 100, y: 618 },
    lockPad: { x: 650, y: 318, w: 88, h: 16 },
    buoys: [
      { x: 150, w: 88, offset: 0.3 },
      { x: 430, w: 92, offset: 2.1 },
    ],
    platforms: [
      { x: 54, y: 572, w: 160, h: 16, passThrough: true },
      { x: 340, y: 552, w: 165, h: 16, passThrough: true },
      { x: 625, y: 572, w: 165, h: 16, passThrough: true },
      { x: 175, y: 462, w: 165, h: 16, passThrough: true },
      { x: 495, y: 454, w: 165, h: 16, passThrough: true },
      { x: 620, y: 348, w: 150, h: 16, passThrough: true },
      { x: 74, y: 348, w: 155, h: 16, passThrough: true },
      { x: 350, y: 274, w: 160, h: 16, passThrough: true },
    ],
    generateChallenge(stepIndex) {
      if (stepIndex % 2 === 0) {
        const a = randInt(24, 49);
        const b = randInt(17, 45);
        return {
          promptText: `${a} + ${b}`,
          operands: [a, b],
          targetValue: a + b,
          activeIndices: [0, 1],
        };
      }
      const a = randInt(52, 95);
      const b = randInt(14, 38);
      return {
        promptText: `${a} − ${b}`,
        operands: [a, b],
        targetValue: a - b,
        activeIndices: [0, 1],
      };
    },
  },
  {
    id: 3,
    roman: "III",
    name: "Syzygy Surge",
    subtitle: "Planetary harmonics multiply as the buoys pitch.",
    alignmentsRequired: 4,
    tideRiseSpeed: 6.1,
    startTideY: 628,
    minTideY: 225,
    orrerySpeed: 1.25,
    useThreeBodies: false,
    sparkInterval: 4.5,
    spawn: { x: 410, y: 618 },
    lockPad: { x: 102, y: 274, w: 88, h: 16 },
    buoys: [
      { x: 110, w: 84, offset: 0 },
      { x: 380, w: 84, offset: 1.5 },
      { x: 645, w: 84, offset: 3.1 },
    ],
    platforms: [
      { x: 66, y: 572, w: 150, h: 16, passThrough: true },
      { x: 635, y: 572, w: 150, h: 16, passThrough: true },
      { x: 245, y: 478, w: 150, h: 16, passThrough: true },
      { x: 460, y: 478, w: 150, h: 16, passThrough: true },
      { x: 350, y: 382, w: 160, h: 16, passThrough: true },
      { x: 74, y: 290, w: 148, h: 16, passThrough: true },
      { x: 625, y: 290, w: 155, h: 16, passThrough: true },
    ],
    generateChallenge(stepIndex) {
      if (stepIndex < 2) {
        const a = randInt(4, 12);
        const b = randInt(5, 9);
        return {
          promptText: `${a} × ${b}`,
          operands: [a, b],
          targetValue: a * b,
          activeIndices: [0, 1],
        };
      }
      const a = randInt(11, 18);
      const b = randInt(4, 8);
      return {
        promptText: `${a} × ${b}`,
        operands: [a, b],
        targetValue: a * b,
        activeIndices: [0, 1],
      };
    },
  },
  {
    id: 4,
    roman: "IV",
    name: "Eclipse Calculus",
    subtitle: "Kronos enters orbit—master the Hundreds rod.",
    alignmentsRequired: 4,
    tideRiseSpeed: 6.8,
    startTideY: 620,
    minTideY: 215,
    orrerySpeed: 1.38,
    useThreeBodies: true,
    sparkInterval: 3.7,
    spawn: { x: 96, y: 618 },
    lockPad: { x: 386, y: 230, w: 88, h: 16 },
    buoys: [
      { x: 185, w: 82, offset: 0.4 },
      { x: 565, w: 82, offset: 2.2 },
    ],
    platforms: [
      { x: 56, y: 572, w: 155, h: 16, passThrough: true },
      { x: 625, y: 572, w: 155, h: 16, passThrough: true },
      { x: 255, y: 482, w: 135, h: 16, passThrough: true },
      { x: 465, y: 482, w: 135, h: 16, passThrough: true },
      { x: 90, y: 392, w: 155, h: 16, passThrough: true },
      { x: 600, y: 392, w: 155, h: 16, passThrough: true },
      { x: 235, y: 312, w: 130, h: 16, passThrough: true },
      { x: 495, y: 312, w: 130, h: 16, passThrough: true },
      { x: 356, y: 246, w: 150, h: 16, passThrough: true },
    ],
    generateChallenge(stepIndex) {
      if (stepIndex % 2 === 0) {
        const a = randInt(45, 95);
        const b = randInt(35, 85);
        const c = randInt(12, 45);
        return {
          promptText: `${a} + ${b} + ${c}`,
          operands: [a, b, c],
          targetValue: a + b + c,
          activeIndices: [0, 1, 2],
        };
      }
      const a = randInt(7, 14);
      const b = randInt(6, 12);
      const c = randInt(18, 55);
      return {
        promptText: `${a} × ${b} + ${c}`,
        operands: [a, b, c],
        targetValue: a * b + c,
        activeIndices: [0, 1, 2],
      };
    },
  },
  {
    id: 5,
    roman: "V",
    name: "Grand Conjunction",
    subtitle: "Lock all five celestial chords to still the Astral Sea.",
    alignmentsRequired: 5,
    tideRiseSpeed: 7.6,
    startTideY: 615,
    minTideY: 210,
    orrerySpeed: 1.55,
    useThreeBodies: true,
    sparkInterval: 3.0,
    spawn: { x: 410, y: 618 },
    lockPad: { x: 652, y: 244, w: 88, h: 16 },
    buoys: [
      { x: 118, w: 80, offset: 0 },
      { x: 382, w: 80, offset: 1.7 },
      { x: 642, w: 80, offset: 3.4 },
    ],
    platforms: [
      { x: 60, y: 572, w: 145, h: 16, passThrough: true },
      { x: 640, y: 572, w: 145, h: 16, passThrough: true },
      { x: 240, y: 478, w: 140, h: 16, passThrough: true },
      { x: 470, y: 478, w: 140, h: 16, passThrough: true },
      { x: 92, y: 374, w: 145, h: 16, passThrough: true },
      { x: 365, y: 364, w: 140, h: 16, passThrough: true },
      { x: 625, y: 260, w: 148, h: 16, passThrough: true },
      { x: 225, y: 265, w: 145, h: 16, passThrough: true },
    ],
    generateChallenge(stepIndex) {
      if (stepIndex === 4) {
        const a = randInt(12, 18);
        const b = randInt(9, 14);
        const c = randInt(40, 88);
        return {
          promptText: `${a} × ${b} + ${c}`,
          operands: [a, b, c],
          targetValue: a * b + c,
          activeIndices: [0, 1, 2],
        };
      }
      const a = randInt(80, 160);
      const b = randInt(55, 135);
      const c = randInt(15, 45);
      return {
        promptText: `${a} + ${b} − ${c}`,
        operands: [a, b, c],
        targetValue: a + b - c,
        activeIndices: [0, 1, 2],
      };
    },
  },
];
