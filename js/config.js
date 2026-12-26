import * as THREE from 'three';

export const BOARD_W = 8.2;
export const BOARD_D = 10.6;
export const HALF_W = BOARD_W / 2;
export const HALF_D = BOARD_D / 2;

export const MAPS = {
  classic: {
    cTop: new THREE.Color(0x4b2919), cMid: new THREE.Color(0x1f1218), cBot: new THREE.Color(0x0b080e), cGlow: new THREE.Color(0xfbbf24),
    aura: 0xf59e0b, lightA: 0xf2e5ce, lightB: 0x4b3325, frame: 0x291b18, rim: 0xf97316, warm: 0xfbbf24, fx: 0xf59e0b,
    skin: 'marble', dampMul: 1.0, scatterMul: 0.78, snow: false, embers: false
  },
  xmas: {
    cTop: new THREE.Color(0x0f4c75), cMid: new THREE.Color(0x0c2847), cBot: new THREE.Color(0x051121), cGlow: new THREE.Color(0x7dd3fc),
    aura: 0x38bdf8, lightA: 0xe8f9ff, lightB: 0x174a3c, frame: 0x163656, rim: 0x38bdf8, warm: 0xfde047, fx: 0x7dd3fc,
    skin: 'ice', dampMul: 1.35, scatterMul: 0.86, snow: true, embers: false
  },
  neon: {
    cTop: new THREE.Color(0x4c1178), cMid: new THREE.Color(0x121647), cBot: new THREE.Color(0x060615), cGlow: new THREE.Color(0x22d3ee),
    aura: 0x22d3ee, lightA: 0x38bdf8, lightB: 0x221a5c, frame: 0x191d42, rim: 0x22d3ee, warm: 0xf43f5e, fx: 0x38bdf8,
    skin: 'chrome', dampMul: 1.06, scatterMul: 0.75, snow: false, embers: false
  },
  ash: {
    cTop: new THREE.Color(0x6e1410), cMid: new THREE.Color(0x2a0b0b), cBot: new THREE.Color(0x0b0506), cGlow: new THREE.Color(0xfb923c),
    aura: 0xef4444, lightA: 0x7c7068, lightB: 0x261c19, frame: 0x331814, rim: 0xef4444, warm: 0xf97316, fx: 0xf97316,
    skin: 'ash', dampMul: 0.86, scatterMul: 0.72, snow: false, embers: true
  }
};

export const SPECS = {
  king:   { name: 'Король · шоквейв',   r: 0.54, mass: 6.2, hp: 145, speed: 8.6,  bounce: 0.44, grip: 5.5,  maxThrow: 10.4, dmgOut: 1.95, damp: 0.11 },
  rook:   { name: 'Ладья · таран',      r: 0.47, mass: 5.6, hp: 125, speed: 10.2, bounce: 0.42, grip: 6.8,  maxThrow: 12.2, dmgOut: 2.05, damp: 0.13 },
  queen:  { name: 'Ферзь · взрыв',      r: 0.48, mass: 4.1, hp: 98,  speed: 10.8, bounce: 0.58, grip: 9.2,  maxThrow: 14.2, dmgOut: 1.75, damp: 0.16 },
  knight: { name: 'Конь · прыжок «Г»',  r: 0.44, mass: 2.5, hp: 76,  speed: 11.0, bounce: 0.66, grip: 12.5, maxThrow: 16.0, dmgOut: 1.45, damp: 0.21 },
  bishop: { name: 'Слон · рикошет',     r: 0.44, mass: 1.9, hp: 66,  speed: 11.8, bounce: 0.80, grip: 14.5, maxThrow: 18.0, dmgOut: 1.25, damp: 0.25 },
  pawn:   { name: 'Пешка · быстрый',    r: 0.39, mass: 1.0, hp: 48,  speed: 12.4, bounce: 0.64, grip: 17.5, maxThrow: 19.5, dmgOut: 0.95, damp: 0.27 }
};
