import * as THREE from 'three';

export const COLS = 8;
export const ROWS = 10;
export const CELL = 1.35;
export const BOARD_W = COLS * CELL;
export const BOARD_D = ROWS * CELL;
export const HALF_W = BOARD_W / 2;
export const HALF_D = BOARD_D / 2;

export const SPECS = {
  pawn:   { name: 'Пешка',  r: 0.42, mass: 1.0, hp: 40,  bounce: 0.45, grip: 14, maxThrow: 18, dmgOut: 0.9, damp: 0.14, speed: 16 },
  knight: { name: 'Конь',   r: 0.48, mass: 1.4, hp: 65,  bounce: 0.50, grip: 13, maxThrow: 20, dmgOut: 1.2, damp: 0.13, speed: 18 },
  bishop: { name: 'Слон',   r: 0.46, mass: 1.3, hp: 60,  bounce: 0.55, grip: 13, maxThrow: 19, dmgOut: 1.1, damp: 0.13, speed: 17 },
  rook:   { name: 'Ладья',  r: 0.54, mass: 2.2, hp: 100, bounce: 0.35, grip: 11, maxThrow: 22, dmgOut: 1.5, damp: 0.12, speed: 16 },
  queen:  { name: 'Ферзь',  r: 0.52, mass: 1.9, hp: 95,  bounce: 0.50, grip: 12, maxThrow: 23, dmgOut: 1.6, damp: 0.12, speed: 20 },
  king:   { name: 'Король', r: 0.56, mass: 2.4, hp: 140, bounce: 0.30, grip: 10, maxThrow: 16, dmgOut: 1.2, damp: 0.11, speed: 14 }
};

export const MAPS = {
  classic: {
    name: 'Классика',
    dampMul: 1.0,
    scatterMul: 1.0,
    cTop:  new THREE.Color(0x0b1020),
    cMid:  new THREE.Color(0x1e293b),
    cBot:  new THREE.Color(0x090d16),
    cGlow: new THREE.Color(0xf59e0b)
  },
  xmas: {
    name: 'Зима / Лёд',
    dampMul: 0.45,
    scatterMul: 1.2,
    cTop:  new THREE.Color(0x082f49),
    cMid:  new THREE.Color(0x0369a1),
    cBot:  new THREE.Color(0x0c4a6e),
    cGlow: new THREE.Color(0x38bdf8)
  },
  neon: {
    name: 'Неон',
    dampMul: 0.9,
    scatterMul: 1.15,
    cTop:  new THREE.Color(0x140b2d),
    cMid:  new THREE.Color(0x3b0764),
    cBot:  new THREE.Color(0x090514),
    cGlow: new THREE.Color(0x22d3ee)
  },
  ash: {
    name: 'Лава / Пепел',
    dampMul: 1.25,
    scatterMul: 1.05,
    cTop:  new THREE.Color(0x3b0d0c),
    cMid:  new THREE.Color(0x7c2d12),
    cBot:  new THREE.Color(0x1c0908),
    cGlow: new THREE.Color(0xf97316)
  },
  minecraft: {
    name: 'Майнкрафт',
    dampMul: 1.1,
    scatterMul: 1.0,
    cTop:  new THREE.Color(0x1d4ed8),
    cMid:  new THREE.Color(0x166534),
    cBot:  new THREE.Color(0x1e293b),
    cGlow: new THREE.Color(0x4ade80)
  }
};

export const SKINS = ['marble', 'ice', 'chrome', 'ash', 'voxel'];

export function pickRandomMapKey() {
  const keys = Object.keys(MAPS);
  return keys[Math.floor(Math.random() * keys.length)];
}

export function pickRandomSkinKey() {
  return SKINS[Math.floor(Math.random() * SKINS.length)];
}
