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
  ice: {
    name: 'Лёд',
    dampMul: 0.45,
    scatterMul: 1.2,
    cTop:  new THREE.Color(0x082f49),
    cMid:  new THREE.Color(0x0369a1),
    cBot:  new THREE.Color(0x0c4a6e),
    cGlow: new THREE.Color(0x38bdf8)
  },
  sand: {
    name: 'Песок',
    dampMul: 1.45,
    scatterMul: 0.85,
    cTop:  new THREE.Color(0x451a03),
    cMid:  new THREE.Color(0x92400e),
    cBot:  new THREE.Color(0x291508),
    cGlow: new THREE.Color(0xfbbf24)
  }
};

export const SKINS = ['marble', 'obsidian', 'gold', 'neon'];

export function pickRandomMapKey() {
  const keys = Object.keys(MAPS);
  return keys[Math.floor(Math.random() * keys.length)];
}

export function pickRandomSkinKey() {
  return SKINS[Math.floor(Math.random() * SKINS.length)];
}
