import * as THREE from 'three';
import { MAPS, SPECS, pickRandomMapKey, pickRandomSkinKey } from './config.js';
import { createSkyDome } from './shaders.js';
import { createBoardSystem } from './board.js';
import { buildPieceMesh, makePieceMaterial } from './pieces.js';
import { createFxAudio } from './fx-audio.js';

const statusEl = document.getElementById('status');
const scoreEl = document.getElementById('score');
const skillBadge = document.getElementById('skillBadge');
const comboPop = document.getElementById('comboPop');
const powerBarWrap = document.getElementById('powerBarWrap');
const powerBar = document.getElementById('powerBar');
const menuEl = document.getElementById('menu');
const overlay = document.getElementById('overlay');
const winText = document.getElementById('winText');
const btnSound = document.getElementById('btnSound');
const btnToggleHp = document.getElementById('btnToggleHp');
const btnToggleCinema = document.getElementById('btnToggleCinema');

const tutHud = document.getElementById('tutorialHud');
const tutStepEl = document.getElementById('tutStep');
const tutTitleEl = document.getElementById('tutTitle');
const tutTextEl = document.getElementById('tutText');
const tutNextBtn = document.getElementById('tutNext');
const tutSkipBtn = document.getElementById('tutSkip');

let ruleMode = 'smash';
let mapChoice = 'classic';
let currentMapKey = 'classic';
let skinChoice = 'marble';
let currentSkinKey = 'marble';
let controlMode = 'pull';
let oppMode = 'bot';
let showHpBars = false;
let cinemaMode = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 260);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.45;
document.body.appendChild(renderer.domElement);

const sky = createSkyDome();
scene.add(sky.mesh);

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: 0x334155, side: THREE.BackSide })));
const envLight1 = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ color: 0xfff3d6, side: THREE.DoubleSide }));
envLight1.position.set(0, 12, 4); envLight1.rotation.x = Math.PI / 2; envScene.add(envLight1);
scene.environment = pmrem.fromScene(envScene, 0.04).texture;

scene.add(new THREE.HemisphereLight(0xf8fafc, 0x261b38, 1.2));
const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.4);
keyLight.position.set(7, 17, 9); keyLight.castShadow = true; keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);
const rimLight = new THREE.PointLight(0xf97316, 3.0, 46); rimLight.position.set(-8, 6, -7); scene.add(rimLight);
const warmLight = new THREE.PointLight(0xfbbf24, 2.7, 46); warmLight.position.set(8, 6, 7); scene.add(warmLight);
const impactLight = new THREE.PointLight(0xf59e0b, 0, 10); impactLight.position.set(0, 2, 0); scene.add(impactLight);

const fxTemp = createFxAudio(new THREE.Group(), impactLight);
const boardSys = createBoardSystem(scene, fxTemp.ringTex, fxTemp.smokeTex, fxTemp.frostTex, fxTemp.emberTex);
const fx = createFxAudio(boardSys.boardGroup, impactLight);
const boardGroup = boardSys.boardGroup;

const selectRing = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.76, 28), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }));
selectRing.rotation.x = -Math.PI / 2; selectRing.position.y = 0.08; selectRing.visible = false; boardGroup.add(selectRing);

const knightAimGroup = new THREE.Group(); knightAimGroup.visible = false;
const kDot = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.32, 16), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
kDot.rotation.x = -Math.PI / 2; kDot.position.y = 0.09; knightAimGroup.add(kDot); boardGroup.add(knightAimGroup);
const trajDots = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfbbf24 })); m.visible = false; boardGroup.add(m); return m; });

let turn = 0, score = [0, 0], combo = 0, pieces = [], waitingTurn = false, turnTimer = 0, gameOver = false, botTimer = 0, hitstop = 0;
let manualYaw = 0;
let camPushX = 0, camPushZ = 0, camShake = 0, boardDip = 0;
let slowMoTimer = 0, slowMoScale = 1, cineFocusX = 0, cineFocusZ = 0, cineZoom = 0, cineLookX = 0, cineLookZ = 0;
let gyroAsked = false, parallaxX = 0, parallaxZ = 0, targetParallaxX = 0, targetParallaxZ = 0;
let selectedChessPiece = null;

// Туториал / кат-сцена
const TUT_STEPS = [
  {
    step: 'Обучение 1 / 4',
    title: 'Твои фигуры (белые)',
    text: 'Это твоя армия. Цель простая — выбить или разнести вражеского короля.',
    cam: { pos: [3.8, 6.2, 8.8], look: [0, 0.5, 3.6] },
    btn: 'Дальше'
  },
  {
    step: 'Обучение 2 / 4',
    title: 'Соперник (чёрные)',
    text: 'Напротив стоит бот. Он тоже отвечает ударами — не зевай и бей сильнее.',
    cam: { pos: [-4.2, 6.8, -1.6], look: [0, 0.6, -3.5] },
    btn: 'Дальше'
  },
  {
    step: 'Обучение 3 / 4',
    title: 'Как бить (Натяг)',
    text: 'Зажми любую белую фигуру, оттяни палец назад и отпусти — она полетит в соперника. Конь прыгает «Г», ладья — таранит.',
    cam: { pos: [0.5, 8.4, 9.2], look: [0, 0.35, 1.4] },
    btn: 'Дальше'
  },
  {
    step: 'Обучение 4 / 4',
    title: 'Погнали!',
    text: 'Режимы, карты и «Обычные шахматы» всегда в кнопке «Меню» сверху. Жми «В бой» и делай первый удар.',
    cam: null,
    btn: 'В бой!'
  }
];
let tutorialActive = false;
let tutorialIdx = 0;
let tutCamPos = new THREE.Vector3(0, 12, 10);
let tutCamLook = new THREE.Vector3(0, 0.25, 0);

function updateTutorialUI() {
  const s = TUT_STEPS[tutorialIdx];
  tutStepEl.textContent = s.step;
  tutTitleEl.textContent = s.title;
  tutTextEl.textContent = s.text;
  tutNextBtn.textContent = s.btn;
}

function startTutorial() {
  tutorialActive = true;
  tutorialIdx = 0;
  menuEl.classList.add('hidden');
  document.body.classList.remove('menu-open');
  initRound();
  updateTutorialUI();
  tutHud.classList.add('active');
}

function endTutorial() {
  tutorialActive = false;
  tutHud.classList.remove('active');
}

tutNextBtn.onclick = () => {
  fx.ensureAudio();
  if (tutorialIdx < TUT_STEPS.length - 1) {
    tutorialIdx++;
    updateTutorialUI();
  } else {
    endTutorial();
  }
};
tutSkipBtn.onclick = () => {
  fx.ensureAudio();
  endTutorial();
};
window.addEventListener('start-tutorial', startTutorial);

function isPvpFlatBoard() {
  return oppMode === 'pvp' && controlMode !== 'free';
}

function isContrastMismatch() {
  if (isPvpFlatBoard()) return false;
  return (currentMapKey === 'xmas' && currentSkinKey === 'ash') || (currentMapKey === 'ash' && currentSkinKey === 'ice');
}

function triggerCinemaImpact(x, z, heavy = false) {
  if (!cinemaMode || tutorialActive) return;
  cineFocusX = x * 0.42;
  cineFocusZ = z * 0.42;
  cineZoom = Math.max(cineZoom, heavy ? 3.4 : 1.7);
  slowMoTimer = Math.max(slowMoTimer, heavy ? 0.52 : 0.24);
  slowMoScale = heavy ? 0.34 : 0.56;
}

function onDeviceOrientation(e) {
  targetParallaxX = Math.max(-0.1, Math.min(0.1, -(e.gamma || 0) * 0.002));
  targetParallaxZ = Math.max(-0.08, Math.min(0.08, ((e.beta || 45) - 45) * 0.0017));
}

async function initGyroAlways() {
  if (gyroAsked) return; gyroAsked = true;
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      if (await DeviceOrientationEvent.requestPermission() === 'granted') window.addEventListener('deviceorientation', onDeviceOrientation);
    } else window.addEventListener('deviceorientation', onDeviceOrientation);
  } catch (_) {}
}

function readGridSettings() {
  const cols = Math.max(4, Math.min(12, parseInt(document.getElementById('cfgCols')?.value || '8', 10) || 8));
  const rows = Math.max(5, Math.min(14, parseInt(document.getElementById('cfgRows')?.value || '10', 10) || 10));
  const scale = parseFloat(document.getElementById('cfgScale')?.value || '1') || 1;
  return { cols, rows, scale };
}

function readPieceCounts() {
  const readCnt = (id, def) => Math.max(0, Math.min(8, parseInt(document.getElementById(id)?.value ?? def, 10) || 0));
  const queens = readCnt('cntQueen', 1);
  const rooks = readCnt('cntRook', 2);
  const knights = readCnt('cntKnight', 2);
  const bishops = readCnt('cntBishop', 2);
  const pawns = readCnt('cntPawn', 8);
  const isStandard = queens === 1 && rooks === 2 && knights === 2 && bishops === 2 && pawns === 8;
  return { queens, rooks, knights, bishops, pawns, isStandard };
}

function buildBackRow(cols) {
  const { queens, rooks, knights, bishops, isStandard } = readPieceCounts();
  if (cols === 8 && isStandard) {
    return ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
  }
  const pool = [
    ...Array(rooks).fill('rook'),
    ...Array(knights).fill('knight'),
    ...Array(bishops).fill('bishop'),
    ...Array(queens).fill('queen')
  ].slice(0, Math.max(0, cols - 1));
  const mid = Math.floor(pool.length / 2);
  pool.splice(mid, 0, 'king');
  while (pool.length < cols) pool.push('pawn');
  return pool.slice(0, cols);
}

function addPiece(team, type, x, z, gx = 0, gz = 0) {
  const s = SPECS[type], b = buildPieceMesh(type, team, currentSkinKey);
  b.group.position.set(x, 0, z); boardGroup.add(b.group);
  pieces.push({
    team, type, gx, gz, mesh: b.group, parts: b.parts, hpPivot: b.hpPivot, fill: b.fill, fillMat: b.fillMat,
    crackStage: 0, x, z, lastSkidX: x, lastSkidZ: z, targetX: x, targetZ: z, y: 0, vx: 0, vy: 0, vz: 0, rotY: 0, vRotY: 0,
    falling: false, fallRotX: 0, fallRotZ: 0, isKnightJump: false, jumpPhase: 0, jumpStartX: 0, jumpStartZ: 0, jumpEndX: 0, jumpEndZ: 0,
    tiltX: 0, tiltZ: 0, vTiltX: 0, vTiltZ: 0, r: s.r, mass: s.mass, hp: s.hp, maxHp: s.hp,
    bounce: s.bounce, grip: s.grip, maxThrow: s.maxThrow, dmgOut: s.dmgOut, damp: s.damp, speed: s.speed, alive: true, grabbed: false
  });
}

function gridToWorld(gx, gz) {
  const { boardW, boardD, halfW, halfD, cols, rows } = boardSys.getMetrics();
  return {
    x: -halfW + (gx + 0.5) * (boardW / cols),
    z: -halfD + (gz + 0.5) * (boardD / rows)
  };
}

function syncToggles() {
  for (const p of pieces) {
    if (!p.alive) continue;
    p.hpPivot.visible = showHpBars && p.hp < p.maxHp;
  }
  if (btnToggleHp) {
    btnToggleHp.textContent = showHpBars ? 'Полоски HP: ВКЛ' : 'Полоски HP: ВЫКЛ';
    btnToggleHp.classList.toggle('active', showHpBars);
  }
  if (btnToggleCinema) {
    btnToggleCinema.textContent = cinemaMode ? 'Кино-камера: ВКЛ' : 'Кино-камера: ВЫКЛ';
    btnToggleCinema.classList.toggle('active', cinemaMode);
  }
}

function applyDamageVisuals(p, nx, nz, heavy) {
  const ratio = Math.max(0, p.hp / p.maxHp), stage = ratio > 0.78 ? 0 : ratio > 0.52 ? 1 : ratio > 0.25 ? 2 : 3;
  if (stage !== p.crackStage) { p.crackStage = stage; const m = makePieceMaterial(p.team, currentSkinKey, stage); for (const part of p.parts) part.material = m; }
  if (heavy && p.parts.length > 0 && stage >= 1 && Math.random() < 0.7) {
    const part = p.parts.splice(Math.floor(Math.random() * p.parts.length), 1)[0];
    p.mesh.remove(part);
    fx.spawnShard(p.x + nx * 0.25, part.position.y, p.z + nz * 0.25, p.team, nx, nz, 1, 1.15, currentSkinKey, part.geometry);
  }
  if (ratio < 0.99 && p.alive) {
    p.hpPivot.visible = showHpBars;
    p.fill.scale.x = Math.max(0.02, ratio); p.fill.position.x = -(1 - ratio) * 0.49;
    p.fillMat.color.setHex(ratio > 0.5 ? 0x4ade80 : (ratio > 0.25 ? 0xfacc15 : 0xef4444));
  }
}

function shatterPiece(p, nx, nz) {
  if (!p.alive) return;
  p.alive = false; p.mesh.visible = false; combo++;
  comboPop.textContent = `x${combo}`; comboPop.style.opacity = combo > 1 ? '1' : '0';
  setTimeout(() => { comboPop.style.opacity = '0'; }, 900);
  hitstop = Math.max(hitstop, p.type === 'king' ? 0.09 : 0.045);
  boardDip = Math.max(boardDip, p.type === 'king' ? 0.32 : 0.16);
  triggerCinemaImpact(p.x, p.z, true);
  fx.playSound('break', 1.0, p.mass, currentSkinKey);
  boardSys.stampCrackAndHole(p.x, p.z, p.type === 'king' ? 0.95 : 0.7, true, currentSkinKey);
  fx.spawnSoftFX(p.x, p.z, p.type === 'king' ? 2.1 : 1.45, currentMapKey, currentSkinKey);
  for (const part of p.parts) fx.spawnShard(p.x, part.position.y, p.z, p.team, nx, nz, 1, 1.25, currentSkinKey, part.geometry);
  fx.spawnShard(p.x, 0.4, p.z, p.team, nx, nz, p.type === 'king' ? 16 : 10, 1.25, currentSkinKey);
  camPushX += nx * 0.55; camPushZ += nz * 0.55; camShake = Math.max(camShake, 0.65);
}

function updateUI() {
  scoreEl.textContent = `${score[0]}:${score[1]}`;
  if (!gameOver) {
    const side = turn === 0 ? 'Белые' : (oppMode === 'bot' ? 'Бот' : 'Чёрные');
    statusEl.textContent = controlMode === 'free' ? 'Свободный' : (ruleMode === 'chess' ? `${side} · шахматы` : side);
  }
}

function resolveThemeForRound() {
  currentMapKey = mapChoice === 'random' ? pickRandomMapKey() : mapChoice;
  currentSkinKey = skinChoice === 'random' ? pickRandomSkinKey() : skinChoice;
  boardSys.applyTheme(currentMapKey, sky.uniforms, rimLight, warmLight);
}

function initRound() {
  for (const p of pieces) boardGroup.remove(p.mesh);
  pieces = [];
  selectedChessPiece = null;
  fx.clearShards();

  const { cols, rows, scale } = readGridSettings();
  boardSys.setGridConfig(cols, rows, scale);
  resolveThemeForRound();

  const { boardW, boardD, halfW, halfD } = boardSys.getMetrics();
  waitingTurn = false; gameOver = false; turn = 0; botTimer = 0; hitstop = 0; combo = 0; boardDip = 0; slowMoTimer = 0; cineZoom = 0;
  knightAimGroup.visible = false; selectRing.visible = false; powerBarWrap.style.opacity = '0'; overlay.style.display = 'none';

  const backRow = buildBackRow(cols);
  const { pawns } = readPieceCounts();
  const occupied = new Set();
  const placeUnique = (team, type, gx, gz) => {
    const k = `${gx},${gz}`;
    if (occupied.has(k)) return;
    occupied.add(k);
    const w = gridToWorld(gx, gz);
    addPiece(team, type, w.x, w.z, gx, gz);
  };

  const backRow0 = rows - 1;
  const pawnRow0 = Math.max(0, rows - 2);
  const backRow1 = 0;
  const pawnRow1 = Math.min(rows - 1, 1);

  if (ruleMode === 'chess') {
    for (let i = 0; i < cols; i++) {
      placeUnique(0, backRow[i], i, backRow0);
      placeUnique(1, backRow[i], i, backRow1);
    }
    const pCount = Math.min(cols, pawns);
    for (let i = 0; i < pCount; i++) {
      const gx = pCount === cols ? i : Math.floor((i + 0.5) * (cols / pCount));
      placeUnique(0, 'pawn', gx, pawnRow0);
      placeUnique(1, 'pawn', gx, pawnRow1);
    }
  } else {
    for (let i = 0; i < cols; i++) {
      const x = -halfW + (i + 0.5) * (boardW / cols);
      addPiece(0, backRow[i], x, halfD - 1.05 * scale, i, backRow0);
      addPiece(1, backRow[i], x, -halfD + 1.05 * scale, i, backRow1);
    }
    const pCount = Math.max(0, pawns);
    for (let i = 0; i < pCount; i++) {
      const x = -halfW + (i + 1) * (boardW / (pCount + 1));
      addPiece(0, 'pawn', x, halfD - 2.45 * scale, Math.min(cols - 1, i), pawnRow0);
      addPiece(1, 'pawn', x, -halfD + 2.45 * scale, Math.min(cols - 1, i), pawnRow1);
    }
  }
  syncToggles();
  updateUI();
}

function resetMenuToDefault() {
  ruleMode = 'smash';
  controlMode = 'pull';
  oppMode = 'bot';
  mapChoice = 'classic';
  skinChoice = 'marble';
  showHpBars = false;
  cinemaMode = true;
  manualYaw = 0;

  document.getElementById('cfgCols').value = '8';
  document.getElementById('cfgRows').value = '10';
  document.getElementById('cfgScale').value = '1';
  document.getElementById('cntQueen').value = '1';
  document.getElementById('cntRook').value = '2';
  document.getElementById('cntKnight').value = '2';
  document.getElementById('cntBishop').value = '2';
  document.getElementById('cntPawn').value = '8';

  const setActive = (sel, attr, val) => {
    document.querySelectorAll(sel).forEach(b => b.classList.toggle('active', b.dataset[attr] === val));
  };
  setActive('.rule-btn', 'rule', ruleMode);
  setActive('.mode-btn', 'mode', controlMode);
  setActive('.opp-btn', 'opp', oppMode);
  setActive('.map-btn', 'map', mapChoice);
  setActive('.skin-btn', 'skin', skinChoice);

  syncToggles();
  initRound();
}

function isChessMoveLegal(p, gx, gz) {
  const { cols, rows } = boardSys.getMetrics();
  if (gx < 0 || gx >= cols || gz < 0 || gz >= rows) return false;
  if (gx === p.gx && gz === p.gz) return false;
  const occ = pieces.find(o => o.alive && !o.falling && o.gx === gx && o.gz === gz);
  if (occ && occ.team === p.team) return false;
  const dx = gx - p.gx, dz = gz - p.gz, adx = Math.abs(dx), adz = Math.abs(dz);
  if (p.type === 'pawn') {
    const dir = p.team === 0 ? -1 : 1;
    if (dx === 0 && dz === dir && !occ) return true;
    if (adx === 1 && dz === dir && occ) return true;
    return false;
  }
  if (p.type === 'knight') return (adx === 1 && adz === 2) || (adx === 2 && adz === 1);
  if (p.type === 'king') return adx <= 1 && adz <= 1;
  if (p.type === 'rook') return dx === 0 || dz === 0;
  if (p.type === 'bishop') return adx === adz;
  return dx === 0 || dz === 0 || adx === adz;
}

function executeChessMove(p, gx, gz) {
  const target = pieces.find(o => o.alive && !o.falling && o.gx === gx && o.gz === gz);
  const pos = gridToWorld(gx, gz);
  p.gx = gx; p.gz = gz;
  p.vx = (pos.x - p.x) * 4.2;
  p.vz = (pos.z - p.z) * 4.2;
  p.vRotY += (Math.random() - 0.5) * 9;
  if (target) {
    const nx = Math.sign(pos.x - p.x) || 0, nz = Math.sign(pos.z - p.z) || 1;
    shatterPiece(target, nx, nz);
  } else {
    fx.playSound('clack', 0.45, p.mass, currentSkinKey);
  }
  waitingTurn = true; turnTimer = 0;
}

const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
let activePiece = null, pullStart = { x: 0, y: 0 }, pullCur = { x: 0, y: 0 }, lastHit = null, lastTimePtr = 0, throwVx = 0, throwVz = 0;

function rayToBoard(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1; pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera); const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(plane, hit)) return null;
  return hit.applyMatrix4(new THREE.Matrix4().copy(boardGroup.matrixWorld).invert());
}

function computeKnightL(p, dx, dz, ratio) {
  const len = 1.7 + ratio * 3.0, ang = Math.atan2(dx, dz), dirX = Math.sin(ang), dirZ = Math.cos(ang), perpX = -dirZ, perpZ = dirX, side = dx >= 0 ? 1 : -1;
  const midX = p.x + dirX * len * 0.72, midZ = p.z + dirZ * len * 0.72;
  return { endX: midX + perpX * len * 0.58 * side, endZ: midZ + perpZ * len * 0.58 * side };
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  initGyroAlways(); fx.ensureAudio();
  if (!menuEl.classList.contains('hidden') || tutorialActive || gameOver) return;
  if (controlMode !== 'free' && ((oppMode === 'bot' && turn === 1) || waitingTurn)) return;
  const hit = rayToBoard(e.clientX, e.clientY); if (!hit) return;

  const { boardW, boardD, halfW, halfD, cols, rows } = boardSys.getMetrics();
  if (ruleMode === 'chess') {
    const gx = Math.max(0, Math.min(cols - 1, Math.floor((hit.x + halfW) / (boardW / cols))));
    const gz = Math.max(0, Math.min(rows - 1, Math.floor((hit.z + halfD) / (boardD / rows))));
    if (selectedChessPiece && isChessMoveLegal(selectedChessPiece, gx, gz)) {
      executeChessMove(selectedChessPiece, gx, gz);
      selectedChessPiece = null; selectRing.visible = false; skillBadge.style.opacity = '0';
      return;
    }
    const own = pieces.find(p => p.alive && !p.falling && p.team === turn && p.gx === gx && p.gz === gz);
    if (own) {
      selectedChessPiece = own;
      selectRing.visible = true; selectRing.position.set(own.x, 0.08, own.z);
      skillBadge.textContent = SPECS[own.type].name + ' · выбери клетку'; skillBadge.style.opacity = '1';
    }
    return;
  }

  let best = null, bestD = 1.65;
  for (const p of pieces) { if (!p.alive || p.falling || (controlMode !== 'free' && p.team !== turn)) continue; const d = Math.hypot(hit.x - p.x, hit.z - p.z); if (d < bestD) { best = p; bestD = d; } }
  if (!best) return;
  activePiece = best; selectRing.visible = true; selectRing.position.set(best.x, 0.08, best.z);
  if (controlMode === 'pull') { pullStart = { x: e.clientX, y: e.clientY }; pullCur = { ...pullStart }; skillBadge.textContent = SPECS[best.type].name + ' · тяни и отпусти'; skillBadge.style.opacity = '1'; }
  else { best.grabbed = true; best.vx = 0; best.vz = 0; best.targetX = best.x; best.targetZ = best.z; lastHit = hit.clone(); lastTimePtr = performance.now(); throwVx = 0; throwVz = 0; skillBadge.textContent = SPECS[best.type].name; skillBadge.style.opacity = '1'; }
});

window.addEventListener('pointermove', (e) => {
  if (!activePiece || ruleMode === 'chess') return;
  const { halfW, halfD } = boardSys.getMetrics();
  selectRing.position.set(activePiece.x, 0.08, activePiece.z);
  if (controlMode === 'pull') {
    pullCur = { x: e.clientX, y: e.clientY };
    let dx = pullStart.x - e.clientX, dz = pullStart.y - e.clientY;
    if (Math.cos(manualYaw) < -0.5) { dx = -dx; dz = -dz; }
    const ratio = Math.min(1, Math.hypot(dx, dz) / 160);
    powerBarWrap.style.opacity = ratio > 0.08 ? '1' : '0'; powerBar.style.width = `${Math.round(ratio * 100)}%`;
    for (const d of trajDots) d.visible = false; knightAimGroup.visible = false;
    if (ratio < 0.08) return;
    if (activePiece.type === 'knight') { const { endX, endZ } = computeKnightL(activePiece, dx, dz, ratio); kDot.position.set(endX, 0.09, endZ); knightAimGroup.visible = true; }
    else { const dist = Math.hypot(dx, dz) || 1; let sx = activePiece.x, sz = activePiece.z, svx = (dx / dist) * ratio * activePiece.speed, svz = (dz / dist) * ratio * activePiece.speed; for (let i = 0; i < trajDots.length; i++) { sx += svx * 0.055; sz += svz * 0.055; svx *= 0.94; svz *= 0.94; trajDots[i].position.set(sx, 0.16, sz); trajDots[i].visible = true; } }
    return;
  }
  const hit = rayToBoard(e.clientX, e.clientY); if (!hit) return;
  const now = performance.now(), dtPtr = Math.max(0.008, (now - lastTimePtr) / 1000);
  if (lastHit) { throwVx = throwVx * 0.55 + ((hit.x - lastHit.x) / dtPtr) * 0.45; throwVz = throwVz * 0.55 + ((hit.z - lastHit.z) / dtPtr) * 0.45; }
  const cx = Math.max(-halfW + activePiece.r, Math.min(halfW - activePiece.r, hit.x)), cz = Math.max(-halfD + activePiece.r, Math.min(halfD - activePiece.r, hit.z));
  const leash = Math.max(0.85, 3.0 - activePiece.mass * 0.34), dx = cx - activePiece.x, dz = cz - activePiece.z, dist = Math.hypot(dx, dz);
  activePiece.targetX = dist > leash ? activePiece.x + (dx / dist) * leash : cx; activePiece.targetZ = dist > leash ? activePiece.z + (dz / dist) * leash : cz;
  lastHit = hit.clone(); lastTimePtr = now;
});

const onUp = () => {
  if (!activePiece) return;
  const p = activePiece; activePiece = null; selectRing.visible = false; skillBadge.style.opacity = '0'; powerBarWrap.style.opacity = '0';
  for (const d of trajDots) d.visible = false; knightAimGroup.visible = false;
  const { halfW, halfD } = boardSys.getMetrics();
  if (controlMode === 'pull') {
    let dx = pullStart.x - pullCur.x, dz = pullStart.y - pullCur.y;
    if (Math.cos(manualYaw) < -0.5) { dx = -dx; dz = -dz; }
    const px = Math.hypot(dx, dz); if (px < 16) return;
    const ratio = Math.min(1, px / 160); combo = 0;
    if (p.type === 'knight') { const { endX, endZ } = computeKnightL(p, dx, dz, ratio); p.isKnightJump = true; p.jumpPhase = 0; p.jumpStartX = p.x; p.jumpStartZ = p.z; p.jumpEndX = Math.max(-halfW + p.r, Math.min(halfW - p.r, endX)); p.jumpEndZ = Math.max(-halfD + p.r, Math.min(halfD - p.r, endZ)); }
    else { const dist = px || 1, mul = p.type === 'rook' ? 1.2 : 1.08; p.vx = (dx / dist) * ratio * p.speed * mul; p.vz = (dz / dist) * ratio * p.speed * mul; p.vRotY += (Math.random() - 0.5) * ratio * 10; }
    fx.playSound('clack', 0.55, p.mass, currentSkinKey); waitingTurn = true; turnTimer = 0; return;
  }
  p.grabbed = false; lastHit = null; const spd = Math.hypot(throwVx, throwVz), sc = spd > p.maxThrow ? p.maxThrow / spd : 1;
  p.vx = throwVx * sc * 0.76; p.vz = throwVz * sc * 0.76; p.vRotY += (Math.random() - 0.5) * 6;
  if (controlMode !== 'free') { waitingTurn = true; turnTimer = 0; }
};
window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);

document.querySelectorAll('.rule-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.rule-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); ruleMode = b.dataset.rule; initRound(); });
document.querySelectorAll('.mode-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.mode-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); controlMode = b.dataset.mode; updateUI(); });
document.querySelectorAll('.opp-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.opp-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); oppMode = b.dataset.opp; updateUI(); });
document.querySelectorAll('.map-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.map-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); mapChoice = b.dataset.map; resolveThemeForRound(); initRound(); });
document.querySelectorAll('.skin-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.skin-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); skinChoice = b.dataset.skin; initRound(); });

if (btnToggleHp) btnToggleHp.onclick = () => { showHpBars = !showHpBars; syncToggles(); };
if (btnToggleCinema) btnToggleCinema.onclick = () => { cinemaMode = !cinemaMode; if (!cinemaMode) { slowMoTimer = 0; cineZoom = 0; } syncToggles(); };
document.getElementById('btnResetMenu').onclick = resetMenuToDefault;
document.getElementById('btnMenuFlip').onclick = () => { manualYaw += Math.PI; };
document.getElementById('btnMenuFs').onclick = async () => { menuEl.classList.add('hidden'); document.body.classList.remove('menu-open'); document.body.classList.add('cinema'); try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); } catch (_) {} };

btnSound.onclick = () => {
  const nextMuted = !fx.isMuted();
  fx.setMuted(nextMuted);
  btnSound.textContent = nextMuted ? '🔇' : '🔊';
  btnSound.classList.toggle('active', !nextMuted);
  if (!nextMuted) fx.playSound('clack', 0.5, 1.8, currentSkinKey);
};
document.getElementById('btnFlipBoard').onclick = () => { manualYaw += Math.PI; };
document.getElementById('btnPlay').onclick = () => { fx.ensureAudio(); endTutorial(); menuEl.classList.add('hidden'); document.body.classList.remove('menu-open'); initRound(); };
document.getElementById('btnMenu').onclick = () => { endTutorial(); menuEl.classList.remove('hidden'); document.body.classList.add('menu-open'); };
document.getElementById('btnOverlayMenu').onclick = () => { overlay.style.display = 'none'; menuEl.classList.remove('hidden'); document.body.classList.add('menu-open'); };
document.getElementById('btnReset').onclick = initRound; document.getElementById('btnAgain').onclick = initRound;
document.getElementById('btnFs').onclick = async () => { document.body.classList.add('cinema'); try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); } catch (_) {} };
document.getElementById('exitCinema').onclick = async () => { document.body.classList.remove('cinema'); try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (_) {} };

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.033, (now - lastTime) / 1000); lastTime = now;
  if (hitstop > 0) { hitstop -= rawDt; renderer.render(scene, camera); return; }

  if (slowMoTimer > 0) {
    slowMoTimer = Math.max(0, slowMoTimer - rawDt);
  }
  const timeMul = (cinemaMode && slowMoTimer > 0 && !tutorialActive) ? slowMoScale : 1;
  const dt = rawDt * timeMul;

  sky.uniforms.uTime.value += rawDt;
  impactLight.intensity *= Math.pow(0.002, rawDt); boardDip *= Math.pow(0.015, rawDt);
  boardSys.updateAmbient(dt);

  const flatBoard = isPvpFlatBoard();
  const targetX = (flatBoard || tutorialActive) ? 0 : targetParallaxX;
  const targetZ = (flatBoard || tutorialActive) ? 0 : targetParallaxZ;
  parallaxX += (targetX - parallaxX) * Math.min(1, rawDt * 6);
  parallaxZ += (targetZ - parallaxZ) * Math.min(1, rawDt * 6);
  boardGroup.position.y = (flatBoard || tutorialActive) ? 0 : -boardDip;
  boardGroup.rotation.set(parallaxZ, manualYaw, parallaxX);

  const contrastShiver = isContrastMismatch() ? Math.sin(now * 0.045) * 0.035 : 0;

  if (activePiece && activePiece.grabbed && activePiece.alive) {
    const k = Math.min(1, dt * activePiece.grip); activePiece.x += (activePiece.targetX - activePiece.x) * k; activePiece.z += (activePiece.targetZ - activePiece.z) * k; activePiece.y += (0.5 - activePiece.y) * Math.min(1, dt * 10);
  }
  for (const p of pieces) {
    if (!p.alive || p.falling || !p.isKnightJump) continue;
    p.jumpPhase += dt * 1.55; const t = Math.min(1, p.jumpPhase);
    p.x = p.jumpStartX + (p.jumpEndX - p.jumpStartX) * t; p.z = p.jumpStartZ + (p.jumpEndZ - p.jumpStartZ) * t; p.y = Math.sin(t * Math.PI) * 3.4;
    if (Math.random() < 0.75) fx.spawnTrail(p.x, p.y, p.z, 0.9, currentMapKey, currentSkinKey);
    if (t >= 1) { p.isKnightJump = false; p.y = 0; fx.spawnSoftFX(p.x, p.z, 1.55, currentMapKey, currentSkinKey); boardSys.stampCrackAndHole(p.x, p.z, 0.65, true, currentSkinKey); fx.playSound('break', 0.85, p.mass, currentSkinKey); triggerCinemaImpact(p.x, p.z, false); }
  }

  const { halfW, halfD, cols, rows } = boardSys.getMetrics();
  const mapCfg = MAPS[currentMapKey] || MAPS.classic, subSteps = 2, subDt = dt / subSteps; let moving = 0, speedSum = 0;
  for (let s = 0; s < subSteps; s++) {
    for (const p of pieces) {
      if (!p.alive || p.falling || p.grabbed || p.isKnightJump) continue;
      p.x += p.vx * subDt; p.z += p.vz * subDt;
      const damp = Math.min(0.45, p.damp * mapCfg.dampMul); p.vx *= Math.pow(damp, subDt); p.vz *= Math.pow(damp, subDt);
      if (p.x - p.r < -halfW) { p.x = -halfW + p.r; p.vx = Math.abs(p.vx) * p.bounce; p.vRotY += 3.2; }
      if (p.x + p.r > halfW) { p.x = halfW - p.r; p.vx = -Math.abs(p.vx) * p.bounce; p.vRotY -= 3.2; }
      const fallSp = 3.9 + p.mass * 0.6;
      if (ruleMode !== 'chess' && ((p.z + p.r > halfD + 0.15 && p.vz > fallSp) || (p.z - p.r < -halfD - 0.15 && p.vz < -fallSp))) {
        p.falling = true; p.vy = -3.6; p.fallRotX = p.vz >= 0 ? 4.5 : -4.5; p.fallRotZ = (Math.random() - 0.5) * 3.8;
      } else if (ruleMode === 'chess') {
        if (p.z - p.r < -halfD) { p.z = -halfD + p.r; p.vz = 0; }
        if (p.z + p.r > halfD) { p.z = halfD - p.r; p.vz = 0; }
      }
    }
    for (let i = 0; i < pieces.length; i++) {
      const a = pieces[i]; if (!a.alive || a.falling) continue;
      for (let j = i + 1; j < pieces.length; j++) {
        const b = pieces[j]; if (!b.alive || b.falling) continue;
        const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz), minD = a.r + b.r;
        if (dist > 0 && dist < minD) {
          const nx = dx / dist, nz = dz / dist, ov = minD - dist, tot = a.mass + b.mass;
          if (!a.grabbed) { a.x -= nx * ov * (b.mass / tot) * 0.78; a.z -= nz * ov * (b.mass / tot) * 0.78; }
          if (!b.grabbed) { b.x += nx * ov * (a.mass / tot) * 0.78; b.z += nz * ov * (a.mass / tot) * 0.78; }
          const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
          if (vn < -1.0) {
            const imp = Math.min(13.5, -(1 + Math.min(a.bounce, b.bounce) * 0.58) * vn / (1 / a.mass + 1 / b.mass) * mapCfg.scatterMul);
            if (!a.grabbed) { a.vx -= (imp / a.mass) * nx * 0.75; a.vz -= (imp / a.mass) * nz * 0.75; a.vTiltX += nz * Math.min(4.8, Math.abs(vn) * 0.44); a.vTiltZ -= nx * Math.min(4.8, Math.abs(vn) * 0.44); a.vRotY += (nx - nz) * Math.min(6, Math.abs(vn) * 0.5); }
            if (!b.grabbed) { b.vx += (imp / b.mass) * nx * 0.75; b.vz += (imp / b.mass) * nz * 0.75; b.vTiltX -= nz * Math.min(4.8, Math.abs(vn) * 0.44); b.vTiltZ += nx * Math.min(4.8, Math.abs(vn) * 0.44); b.vRotY -= (nx - nz) * Math.min(6, Math.abs(vn) * 0.5); }
            if (s === 0 && Math.abs(vn) > 2.0) {
              const cx = (a.x + b.x) * 0.5, cz = (a.z + b.z) * 0.5, heavy = Math.abs(vn) > 6.5;
              if (heavy) triggerCinemaImpact(cx, cz, false);
              fx.spawnSoftFX(cx, cz, Math.min(1.6, Math.abs(vn) / 8), currentMapKey, currentSkinKey);
              fx.spawnShard(cx, 0.3, cz, a.team, nx, nz, heavy ? 6 : 3, heavy ? 1.1 : 0.8, currentSkinKey);
              if (heavy) boardSys.stampCrackAndHole(cx, cz, 0.65, true, currentSkinKey);
              fx.playSound('clack', Math.min(1, Math.abs(vn) / 10.5), Math.max(a.mass, b.mass), currentSkinKey);
              camShake = Math.max(camShake, Math.min(0.6, Math.abs(vn) / 19));
              if (a.team !== b.team) {
                a.hp -= Math.abs(vn) * 2.4 * (b.mass / a.mass) * b.dmgOut; b.hp -= Math.abs(vn) * 2.4 * (a.mass / b.mass) * a.dmgOut;
                applyDamageVisuals(a, -nx, -nz, heavy); applyDamageVisuals(b, nx, nz, heavy);
                if (a.hp <= 0) shatterPiece(a, -nx, -nz); if (b.hp <= 0) shatterPiece(b, nx, nz);
              }
            }
          }
        }
      }
    }
  }

  for (const p of pieces) {
    if (!p.alive) continue;
    if (p.falling) { p.vy -= 29 * dt; p.x += p.vx * dt * 0.65; p.z += p.vz * dt * 0.65; p.y += p.vy * dt; p.tiltX += p.fallRotX * dt; p.tiltZ += p.fallRotZ * dt; p.mesh.position.set(p.x, p.y, p.z); p.mesh.rotation.set(p.tiltX, p.rotY, p.tiltZ); if (p.y < -11) { p.alive = false; p.mesh.visible = false; } continue; }
    const sp = Math.hypot(p.vx, p.vz); speedSum += sp;
    if (sp > 5.0 && Math.random() < 0.5) fx.spawnTrail(p.x, p.y, p.z, Math.min(1, sp / 12), currentMapKey, currentSkinKey);
    if (sp > 3.0 && Math.hypot(p.x - p.lastSkidX, p.z - p.lastSkidZ) > 0.5) { boardSys.stampSkid(p.lastSkidX, p.lastSkidZ, p.x, p.z, currentSkinKey); p.lastSkidX = p.x; p.lastSkidZ = p.z; }
    if (sp < 0.18 && !p.grabbed) { p.vx = 0; p.vz = 0; } else if (!p.grabbed) moving++;
    if (!p.grabbed && !p.isKnightJump && p.y > 0) p.y = Math.max(0, p.y - 12 * dt);
    p.vTiltX += (-p.tiltX * 36 - p.vTiltX * 8) * dt; p.vTiltZ += (-p.tiltZ * 36 - p.vTiltZ * 8) * dt;
    const maxTilt = flatBoard ? 0.1 : 0.34;
    p.tiltX = Math.max(-maxTilt, Math.min(maxTilt, p.tiltX + p.vTiltX * dt)); p.tiltZ = Math.max(-maxTilt, Math.min(maxTilt, p.tiltZ + p.vTiltZ * dt));
    p.rotY += p.vRotY * dt; p.vRotY *= Math.pow(0.08, dt);
    p.mesh.position.set(p.x + contrastShiver, p.y, p.z);
    p.mesh.rotation.set(p.tiltX, p.rotY, p.tiltZ);
    if (p.hpPivot.visible) p.hpPivot.lookAt(camera.position);
  }
  fx.updateScrapeSound(speedSum);
  fx.updateFx(dt, currentSkinKey);

  if (!gameOver && !tutorialActive && menuEl.classList.contains('hidden')) {
    const k0 = pieces.some(p => p.alive && p.team === 0 && p.type === 'king'), k1 = pieces.some(p => p.alive && p.team === 1 && p.type === 'king');
    if (!k0 || !k1) { gameOver = true; if (!k1) { score[0]++; winText.textContent = 'Белые победили!'; } else { score[1]++; winText.textContent = oppMode === 'bot' ? 'Бот победил!' : 'Чёрные победили!'; } updateUI(); overlay.style.display = 'flex'; }
  }
  const anyFalling = pieces.some(p => p.falling);
  if (controlMode !== 'free' && !tutorialActive && waitingTurn && !gameOver && !anyFalling && !activePiece) {
    turnTimer += dt;
    if (moving === 0 || turnTimer > 2.2) {
      waitingTurn = false;
      turn = 1 - turn;
      updateUI();
      if (oppMode === 'bot' && turn === 1) botTimer = 0.45;
    }
  }
  if (controlMode !== 'free' && !tutorialActive && oppMode === 'bot' && turn === 1 && !gameOver && !waitingTurn && !anyFalling) {
    botTimer -= dt;
    if (botTimer <= 0) {
      const bots = pieces.filter(p => p.alive && !p.falling && p.team === 1), users = pieces.filter(p => p.alive && !p.falling && p.team === 0);
      if (bots.length && users.length) {
        const s = bots[Math.floor(Math.random() * bots.length)];
        if (ruleMode === 'chess') {
          const candidates = [];
          for (let gx = 0; gx < cols; gx++) for (let gz = 0; gz < rows; gz++) if (isChessMoveLegal(s, gx, gz)) candidates.push([gx, gz]);
          if (candidates.length) { const [gx, gz] = candidates[Math.floor(Math.random() * candidates.length)]; executeChessMove(s, gx, gz); }
          else { waitingTurn = false; turn = 0; updateUI(); }
        } else {
          const t = users[Math.floor(Math.random() * users.length)];
          const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz) || 1, sp = Math.min(s.maxThrow * 0.82, 8.6 + Math.random() * 5.2);
          s.vx = (dx / d) * sp; s.vz = (dz / d) * sp; s.vRotY += (Math.random() - 0.5) * 6; waitingTurn = true; turnTimer = 0;
        }
      }
    }
  }

  // Камера: кат-сцена туториала или игровой режим
  if (tutorialActive && TUT_STEPS[tutorialIdx]?.cam) {
    const c = TUT_STEPS[tutorialIdx].cam;
    const driftX = Math.sin(now * 0.00055) * 0.85;
    const targetPos = new THREE.Vector3(c.pos[0] + driftX, c.pos[1], c.pos[2]);
    const targetLook = new THREE.Vector3(c.look[0], c.look[1], c.look[2]);
    tutCamPos.lerp(targetPos, Math.min(1, rawDt * 2.8));
    tutCamLook.lerp(targetLook, Math.min(1, rawDt * 2.8));
    camera.position.copy(tutCamPos);
    camera.lookAt(tutCamLook);
  } else {
    let targetZoom = 0, targetLookX = 0, targetLookZ = 0.25;
    if (cinemaMode && !flatBoard) {
      if (activePiece && activePiece.alive) {
        targetZoom = 2.6;
        targetLookX = activePiece.x * 0.36;
        targetLookZ = activePiece.z * 0.36;
      } else if (slowMoTimer > 0) {
        targetZoom = cineZoom;
        targetLookX = cineFocusX;
        targetLookZ = cineFocusZ;
      }
    }
    cineZoom += (targetZoom - cineZoom) * Math.min(1, rawDt * 4.2);
    cineLookX += (targetLookX - cineLookX) * Math.min(1, rawDt * 4.2);
    cineLookZ += (targetLookZ - cineLookZ) * Math.min(1, rawDt * 4.2);
    if (slowMoTimer <= 0) cineZoom *= Math.pow(0.18, rawDt);

    camShake *= Math.pow(0.04, rawDt); camPushX *= Math.pow(0.02, rawDt); camPushZ *= Math.pow(0.02, rawDt);
    const aspect = window.innerWidth / window.innerHeight, distCam = (aspect < 0.72 ? 19.6 : 15.6) - cineZoom;
    camera.position.set(
      camPushX + cineLookX * 0.45 + (Math.random() - 0.5) * camShake,
      distCam * 0.88 + (Math.random() - 0.5) * camShake,
      distCam * 0.56 + camPushZ + cineLookZ * 0.35
    );
    camera.lookAt(cineLookX, 0.25, cineLookZ);
    tutCamPos.copy(camera.position);
    tutCamLook.set(cineLookX, 0.25, cineLookZ);
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
initRound();
requestAnimationFrame(animate);
