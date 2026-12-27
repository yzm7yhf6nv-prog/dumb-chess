import * as THREE from 'three';
import { MAPS, SPECS, pickRandomMapKey, pickRandomSkinKey } from './config.js';
import { createSkyDome } from './shaders.js';
import { createBoardSystem } from './board.js';
import { buildPieceMesh, makePieceMaterial } from './pieces.js';
import { createFxAudio } from './fx-audio.js';
import { createNetClient } from './net.js';

const $ = (id) => document.getElementById(id);

const statusEl = $('status');
const scoreEl = $('score');
const skillBadge = $('skillBadge');
const comboPop = $('comboPop');
const powerBarWrap = $('powerBarWrap');
const powerBar = $('powerBar');
const menuEl = $('menu');
const overlay = $('overlay');
const winText = $('winText');
const btnSound = $('btnSound');
const btnToggleHp = $('btnToggleHp');
const btnToggleCinema = $('btnToggleCinema');

const tutHud = $('tutorialHud');
const tutStepEl = $('tutStep');
const tutTitleEl = $('tutTitle');
const tutTextEl = $('tutText');
const tutVoiceBtn = $('tutVoice');
const tutRepeatBtn = $('tutRepeat');
const tutNextBtn = $('tutNext');
const tutSkipBtn = $('tutSkip');

const netWsInput = $('netWsUrl');
const netRoomInput = $('netRoom');
const netStatusEl = $('netStatus');

const DIFFICULTIES = {
  easy: { powerMul: 0.72, jitter: 1.9, thinkDelay: 0.65, aimKingChance: 0.25 },
  normal: { powerMul: 0.98, jitter: 0.95, thinkDelay: 0.38, aimKingChance: 0.58 },
  hard: { powerMul: 1.18, jitter: 0.35, thinkDelay: 0.22, aimKingChance: 0.85 },
  nightmare: { powerMul: 1.35, jitter: 0.12, thinkDelay: 0.14, aimKingChance: 0.98 }
};

const TUTORIAL_STEPS = [
  {
    title: 'Наши фигуры — режим «Руки»',
    text: 'Хватай белую фигуру прямо на доске, тащи за собой и резко швыряй в противника.',
    focus: 'ours'
  },
  {
    title: 'Чужие фигуры — масса и таран',
    text: 'Чёрные тяжёлые держат удар. Ладья и ферзь крошат мелочь, а пешка об них бьётся сама.',
    focus: 'enemies'
  },
  {
    title: 'Край доски — обрыв',
    text: 'На жёстком выносе фигуры заваливаются за борт — следи за углами и не подставляйся.',
    focus: 'edge'
  },
  {
    title: 'Король решает исход',
    text: 'Сломай вражеского короля под слоу-мо и импакт, чтобы забрать раунд.',
    focus: 'king'
  }
];

let ruleMode = 'smash';
let mapChoice = 'classic';
let currentMapKey = 'classic';
let skinChoice = 'marble';
let currentSkinKey = 'marble';
let controlMode = 'hands';
let oppMode = 'bot';
let difficultyKey = 'normal';
let showHpBars = false;
let cinemaMode = true;
let multiMoveEnabled = false;
let onlineActive = false;
let myNetTeam = null;

let tutActive = false;
let tutIndex = 0;
let tutVoiceEnabled = true;

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpMatInv = new THREE.Matrix4();
const _tmpRayHit = new THREE.Vector3();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1020);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 260);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.body.appendChild(renderer.domElement);

const sky = createSkyDome();
scene.add(sky.mesh);

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(
  new THREE.SphereGeometry(20, 12, 10),
  new THREE.MeshBasicMaterial({ color: 0x334155, side: THREE.BackSide })
));
const envLight = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 6),
  new THREE.MeshBasicMaterial({ color: 0xfff3d6, side: THREE.DoubleSide })
);
envLight.position.set(0, 12, 4);
envLight.rotation.x = Math.PI / 2;
envScene.add(envLight);
scene.environment = pmrem.fromScene(envScene, 0.04).texture;
pmrem.dispose();

scene.add(new THREE.HemisphereLight(0xf8fafc, 0x261b38, 1.15));
const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
keyLight.position.set(7, 17, 9);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const rimLight = new THREE.PointLight(0xf97316, 3.6, 48);
rimLight.position.set(-8, 6, -7);
scene.add(rimLight);

const warmLight = new THREE.PointLight(0xfbbf24, 3.2, 48);
warmLight.position.set(8, 6, 7);
scene.add(warmLight);

const impactLight = new THREE.PointLight(0xff8c1a, 0, 24);
impactLight.position.set(0, 2.8, 0);
scene.add(impactLight);

const fxTemp = createFxAudio(new THREE.Group(), impactLight);
const boardSys = createBoardSystem(scene, fxTemp.ringTex, fxTemp.smokeTex, fxTemp.frostTex, fxTemp.emberTex);
const fx = createFxAudio(boardSys.boardGroup, impactLight);
const boardGroup = boardSys.boardGroup;

const selectRing = new THREE.Mesh(
  new THREE.RingGeometry(0.58, 0.8, 24),
  new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
);
selectRing.rotation.x = -Math.PI / 2;
selectRing.position.y = 0.08;
selectRing.visible = false;
boardGroup.add(selectRing);

const knightAimGroup = new THREE.Group();
knightAimGroup.visible = false;
const kDot = new THREE.Mesh(
  new THREE.RingGeometry(0.18, 0.32, 16),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
);
kDot.rotation.x = -Math.PI / 2;
kDot.position.y = 0.09;
knightAimGroup.add(kDot);
boardGroup.add(knightAimGroup);

const trajDots = Array.from({ length: 12 }, () => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  m.visible = false;
  boardGroup.add(m);
  return m;
});

let turn = 0;
let score = [0, 0];
let combo = 0;
let pieces = [];
let waitingTurn = false;
let turnTimer = 0;
let botTimer = 0;
let botStuckTimer = 0;
let botTurnDone = false;
let gameOver = false;
let hitstop = 0;

let manualYaw = 0;
let sideLift = 0;
let camPushX = 0;
let camPushZ = 0;
let camShake = 0;
let boardDip = 0;
let slowMoTimer = 0;
let slowMoScale = 1;
let cineFocusX = 0;
let cineFocusZ = 0;
let cineZoom = 0;
let cineCamPos = new THREE.Vector3(0, 19, 14);
let cineCamLook = new THREE.Vector3(0, 0.15, 0);
let parallaxX = 0;
let parallaxZ = 0;
let targetParallaxX = 0;
let targetParallaxZ = 0;
let selectedChessPiece = null;
let lastStampTime = 0;
let lastSkidTime = 0;
let comboTimeoutId = null;

function speakTutorial(text) {
  if (!tutVoiceEnabled || typeof window.speechSynthesis === 'undefined') return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU';
    u.rate = 1.06;
    window.speechSynthesis.speak(u);
  } catch (_) {}
}

function applyTutorialCameraFocus(focusKey) {
  const { halfW, halfD } = boardSys.getMetrics();
  if (focusKey === 'ours') {
    cineFocusX = 0;
    cineFocusZ = halfD * 0.58;
    cineZoom = 6.2;
  } else if (focusKey === 'enemies') {
    cineFocusX = 0;
    cineFocusZ = -halfD * 0.58;
    cineZoom = 6.2;
  } else if (focusKey === 'edge') {
    cineFocusX = halfW * 0.72;
    cineFocusZ = 0;
    cineZoom = 5.4;
  } else if (focusKey === 'king') {
    const enemyKing = pieces.find(p => p.alive && p.team === 1 && p.type === 'king');
    cineFocusX = enemyKing ? enemyKing.x : 0;
    cineFocusZ = enemyKing ? enemyKing.z : -halfD * 0.65;
    cineZoom = 7.5;
  }
}

function renderTutorialStep() {
  const step = TUTORIAL_STEPS[tutIndex] || TUTORIAL_STEPS[0];
  if (tutStepEl) tutStepEl.textContent = `Обучение ${tutIndex + 1} / ${TUTORIAL_STEPS.length}`;
  if (tutTitleEl) tutTitleEl.textContent = step.title;
  if (tutTextEl) tutTextEl.textContent = step.text;
  if (tutNextBtn) tutNextBtn.textContent = tutIndex >= TUTORIAL_STEPS.length - 1 ? 'В бой' : 'Дальше';
  applyTutorialCameraFocus(step.focus);
  speakTutorial(`${step.title}. ${step.text}`);
}

function closeTutorial() {
  tutActive = false;
  tutHud?.classList.remove('active');
  if (typeof window.speechSynthesis !== 'undefined') window.speechSynthesis.cancel();
}

function syncModeButtons() {
  document.querySelectorAll('.mode-btn').forEach(x => {
    x.classList.toggle('active', x.dataset.mode === controlMode);
  });
}

function readGridSettings() {
  return {
    cols: Math.max(4, Math.min(12, parseInt($('cfgCols')?.value || '8', 10) || 8)),
    rows: Math.max(5, Math.min(14, parseInt($('cfgRows')?.value || '10', 10) || 10)),
    scale: parseFloat($('cfgScale')?.value || '1') || 1
  };
}

function readTeamCounts(prefix) {
  const readCnt = (id, def) => {
    const raw = parseInt($(id)?.value ?? String(def), 10);
    return Number.isFinite(raw) ? Math.max(0, Math.min(10, raw)) : def;
  };
  return {
    queens: readCnt(prefix + 'Queen', 1),
    rooks: readCnt(prefix + 'Rook', 2),
    knights: readCnt(prefix + 'Knight', 2),
    bishops: readCnt(prefix + 'Bishop', 2),
    pawns: readCnt(prefix + 'Pawn', 8)
  };
}

function buildArmyList(counts) {
  const list = [];
  const take = (type, n) => { for (let i = 0; i < Math.max(0, n); i++) list.push(type); };
  const hR = Math.floor(counts.rooks / 2);
  const hK = Math.floor(counts.knights / 2);
  const hB = Math.floor(counts.bishops / 2);
  take('rook', hR);
  take('knight', hK);
  take('bishop', hB);
  take('queen', counts.queens);
  list.push('king');
  take('bishop', counts.bishops - hB);
  take('knight', counts.knights - hK);
  take('rook', counts.rooks - hR);
  take('pawn', counts.pawns);
  return list;
}

function resolveThemeForRound() {
  currentMapKey = mapChoice === 'random' ? pickRandomMapKey() : mapChoice;
  currentSkinKey = skinChoice === 'random' ? pickRandomSkinKey() : skinChoice;
  boardSys.applyTheme(currentMapKey, sky.uniforms, rimLight, warmLight);
}

function gridToWorld(gx, gz) {
  const { boardW, boardD, halfW, halfD, cols, rows } = boardSys.getMetrics();
  return {
    x: -halfW + (gx + 0.5) * (boardW / cols),
    z: -halfD + (gz + 0.5) * (boardD / rows)
  };
}

function syncPieceGridCoords(p) {
  const { boardW, boardD, halfW, halfD, cols, rows } = boardSys.getMetrics();
  p.gx = Math.max(0, Math.min(cols - 1, Math.floor((p.x + halfW) / (boardW / cols))));
  p.gz = Math.max(0, Math.min(rows - 1, Math.floor((p.z + halfD) / (boardD / rows))));
}

function findPieceAtCell(gx, gz, excludePiece = null) {
  const cell = gridToWorld(gx, gz);
  const { boardW, boardD, cols, rows } = boardSys.getMetrics();
  const cellR = Math.max(boardW / cols, boardD / rows) * 0.65;
  let best = null;
  let bestD = cellR;
  for (const o of pieces) {
    if (!o.alive || o.falling || o === excludePiece) continue;
    const d = Math.hypot(o.x - cell.x, o.z - cell.z);
    if (d < bestD) { best = o; bestD = d; }
  }
  return best || pieces.find(o => o.alive && !o.falling && o !== excludePiece && o.gx === gx && o.gz === gz) || null;
}

function addPiece(team, type, x, z, gx = 0, gz = 0, idx = 0) {
  const s = SPECS[type];
  const weightMul = type === 'king' ? 1.65 : type === 'rook' ? 1.45 : type === 'queen' ? 1.3 : type === 'pawn' ? 0.68 : 1.0;
  const mass = s.mass * weightMul;
  const maxHp = type === 'king' ? Math.round(s.hp * 1.6) : type === 'pawn' ? Math.round(s.hp * 0.78) : s.hp;
  const dmgOut = type === 'pawn' ? s.dmgOut * 0.55 : type === 'king' ? s.dmgOut * 1.35 : s.dmgOut;

  const b = buildPieceMesh(type, team, currentSkinKey);
  b.group.position.set(x, 0, z);
  boardGroup.add(b.group);
  pieces.push({
    team, type, gx, gz, phase: idx * 0.75,
    mesh: b.group, parts: b.parts, hpPivot: b.hpPivot, fill: b.fill, fillMat: b.fillMat,
    crackStage: 0, x, z, lastSkidX: x, lastSkidZ: z, targetX: x, targetZ: z,
    y: 0, vx: 0, vy: 0, vz: 0, rotY: 0, vRotY: 0,
    falling: false, fallRotX: 0, fallRotZ: 0,
    isKnightJump: false, jumpPhase: 0, jumpStartX: 0, jumpStartZ: 0, jumpEndX: 0, jumpEndZ: 0,
    tiltX: 0, tiltZ: 0, vTiltX: 0, vTiltZ: 0,
    r: s.r, mass, hp: maxHp, maxHp, bounce: s.bounce, grip: s.grip,
    maxThrow: s.maxThrow, dmgOut, damp: s.damp, speed: s.speed,
    alive: true, grabbed: false
  });
}

function syncToggles() {
  for (const p of pieces) if (p.alive) p.hpPivot.visible = showHpBars && p.hp < p.maxHp;
  if (btnToggleHp) {
    btnToggleHp.textContent = showHpBars ? 'Полоски HP: ВКЛ' : 'Полоски HP: ВЫКЛ';
    btnToggleHp.classList.toggle('active', showHpBars);
  }
  if (btnToggleCinema) {
    btnToggleCinema.textContent = cinemaMode ? 'Кино-камера: ВКЛ' : 'Кино-камера: ВЫКЛ';
    btnToggleCinema.classList.toggle('active', cinemaMode);
  }
}

function updateUI() {
  if (scoreEl) scoreEl.textContent = `${score[0]}:${score[1]}`;
  if (!gameOver && statusEl) {
    const side = turn === 0 ? 'Белые' : (oppMode === 'bot' ? 'Бот' : 'Чёрные');
    const tag = multiMoveEnabled ? ' · серия' : '';
    statusEl.textContent = controlMode === 'free' ? 'Свободный' : (ruleMode === 'chess' ? `${side} · шахматы${tag}` : `${side}${tag}`);
  }
}

function triggerCinemaImpact(x, z, heavy = false) {
  if (!cinemaMode) return;
  cineFocusX = cineFocusX * 0.15 + x * 0.85;
  cineFocusZ = cineFocusZ * 0.15 + z * 0.85;
  cineZoom = Math.max(cineZoom, heavy ? 8.2 : 5.4);
  slowMoTimer = Math.max(slowMoTimer, heavy ? 0.95 : 0.48);
  slowMoScale = heavy ? 0.18 : 0.36;
  impactLight.position.set(x, 2.8, z);
  impactLight.intensity = heavy ? 18.0 : 12.0;
}

function stampBoardThrottled(x, z, r, hole, skinKey, nowMs) {
  if (nowMs - lastStampTime < 50) return;
  lastStampTime = nowMs;
  boardSys.stampCrackAndHole(x, z, r, hole, skinKey);
}

function startEdgeFall(p, dirX, dirZ) {
  if (!p.alive || p.falling) return;
  p.falling = true;
  p.isKnightJump = false;
  p.grabbed = false;
  p.vy = -4.2;
  p.vx = dirX * Math.max(4.0, Math.abs(p.vx) * 0.78);
  p.vz = dirZ * Math.max(4.0, Math.abs(p.vz) * 0.78);
  p.fallRotX = (dirZ >= 0 ? 1 : -1) * 7.5;
  p.fallRotZ = (dirX >= 0 ? -1 : 1) * 7.5;
  triggerCinemaImpact(p.x, p.z, true);
  fx.playSound('break', 0.95, p.mass, currentSkinKey);
  fx.spawnSoftFX(p.x, p.z, 2.0, currentMapKey, currentSkinKey);
  if (!multiMoveEnabled && controlMode !== 'free') {
    waitingTurn = true;
    turnTimer = Math.max(turnTimer, 0.35);
  }
}

function applyDamageVisuals(p, nx, nz, heavy) {
  const ratio = Math.max(0, p.hp / p.maxHp);
  const stage = ratio > 0.78 ? 0 : ratio > 0.52 ? 1 : ratio > 0.25 ? 2 : 3;
  if (stage !== p.crackStage) {
    p.crackStage = stage;
    const m = makePieceMaterial(p.team, currentSkinKey, stage);
    for (const part of p.parts) part.material = m;
  }
  if (p.parts.length > 1 && (heavy || stage >= 2) && Math.random() < (heavy ? 0.8 : 0.45)) {
    const part = p.parts.splice(Math.floor(Math.random() * p.parts.length), 1)[0];
    p.mesh.remove(part);
    fx.spawnShard(p.x + nx * 0.25, part.position.y, p.z + nz * 0.25, p.team, nx, nz, 3, 1.9, currentSkinKey, part.geometry);
  }
  if (ratio < 0.99 && p.alive) {
    p.hpPivot.visible = showHpBars;
    p.fill.scale.x = Math.max(0.02, ratio);
    p.fill.position.x = -(1 - ratio) * 0.49;
    p.fillMat.color.setHex(ratio > 0.5 ? 0x4ade80 : (ratio > 0.25 ? 0xfacc15 : 0xef4444));
  }
}

function shatterPiece(p, nx, nz) {
  if (!p.alive) return;
  p.alive = false;
  p.mesh.visible = false;
  combo++;
  if (comboPop) { comboPop.textContent = `x${combo}`; comboPop.style.opacity = combo > 1 ? '1' : '0'; }
  clearTimeout(comboTimeoutId);
  comboTimeoutId = setTimeout(() => { if (comboPop) comboPop.style.opacity = '0'; }, 900);
  hitstop = Math.max(hitstop, p.type === 'king' ? 0.14 : 0.08);
  boardDip = Math.max(boardDip, p.type === 'king' ? 0.5 : 0.3);
  triggerCinemaImpact(p.x, p.z, true);
  fx.playSound('break', 1.0, p.mass, currentSkinKey);
  stampBoardThrottled(p.x, p.z, p.type === 'king' ? 1.35 : 1.0, true, currentSkinKey, performance.now());
  fx.spawnSoftFX(p.x, p.z, p.type === 'king' ? 3.0 : 2.2, currentMapKey, currentSkinKey);
  for (const part of p.parts) fx.spawnShard(p.x, part.position.y, p.z, p.team, nx, nz, 3, 2.0, currentSkinKey, part.geometry);
  fx.spawnShard(p.x, 0.5, p.z, p.team, nx, nz, p.type === 'king' ? 22 : 16, 2.1, currentSkinKey);
  camPushX += nx * 1.3;
  camPushZ += nz * 1.3;
  camShake = Math.max(camShake, 1.65);
}

let activePiece = null;
let pullStart = { x: 0, y: 0 };
let pullCur = { x: 0, y: 0 };
let lastHit = null;
let lastTimePtr = 0;
let throwVx = 0;
let throwVz = 0;

function initRound() {
  for (const p of pieces) boardGroup.remove(p.mesh);
  pieces = [];
  activePiece = null;
  selectedChessPiece = null;
  fx.clearShards();

  const { cols, rows, scale } = readGridSettings();
  boardSys.setGridConfig(cols, rows, scale);
  resolveThemeForRound();

  const { boardW, boardD, halfW, halfD } = boardSys.getMetrics();
  waitingTurn = false;
  turnTimer = 0;
  botTimer = 0;
  botStuckTimer = 0;
  botTurnDone = false;
  gameOver = false;
  turn = 0;
  hitstop = 0;
  combo = 0;
  boardDip = 0;
  sideLift = 0;
  camShake = 0;
  camPushX = 0;
  camPushZ = 0;
  slowMoTimer = 0;
  cineZoom = 0;
  cineFocusX = 0;
  cineFocusZ = 0;

  knightAimGroup.visible = false;
  selectRing.visible = false;
  if (powerBarWrap) powerBarWrap.style.opacity = '0';
  if (overlay) overlay.style.display = 'none';

  const wList = buildArmyList(readTeamCounts('w'));
  const bList = buildArmyList(readTeamCounts('b'));
  const cellW = boardW / cols;
  const cellD = boardD / rows;

  const placeTeam = (team, list) => {
    list.forEach((type, idx) => {
      const gx = idx % cols;
      const rowOffset = Math.floor(idx / cols);
      const gz = team === 0 ? Math.max(0, rows - 1 - rowOffset) : Math.min(rows - 1, rowOffset);
      const x = -halfW + (gx + 0.5) * cellW;
      const z = ruleMode === 'chess'
        ? (-halfD + (gz + 0.5) * cellD)
        : (team === 0
          ? halfD - (0.85 + rowOffset * Math.max(1.15, cellD * 0.92))
          : -halfD + (0.85 + rowOffset * Math.max(1.15, cellD * 0.92)));
      addPiece(team, type, x, z, gx, gz, idx);
    });
  };

  placeTeam(0, wList);
  placeTeam(1, bList);
  syncToggles();
  updateUI();
}

function resetMatch() {
  score = [0, 0];
  closeTutorial();
  if (overlay) overlay.style.display = 'none';
  initRound();
}

function resetMenuDefaults() {
  ruleMode = 'smash';
  controlMode = 'hands';
  oppMode = 'bot';
  difficultyKey = 'normal';
  mapChoice = 'classic';
  skinChoice = 'marble';
  showHpBars = false;
  cinemaMode = true;
  multiMoveEnabled = false;
  manualYaw = 0;
  score = [0, 0];

  const setVal = (id, v) => {
    const el = $(id);
    if (el) el.value = String(v);
  };
  setVal('cfgCols', 8);
  setVal('cfgRows', 10);
  setVal('cfgScale', 1);

  for (const prefix of ['w', 'b']) {
    setVal(prefix + 'Queen', 1);
    setVal(prefix + 'Rook', 2);
    setVal(prefix + 'Knight', 2);
    setVal(prefix + 'Bishop', 2);
    setVal(prefix + 'Pawn', 8);
  }

  const syncGroup = (selector, attr, val) => {
    document.querySelectorAll(selector).forEach((btn) => {
      btn.classList.toggle('active', btn.dataset[attr] === val);
    });
  };
  syncGroup('.rule-btn', 'rule', ruleMode);
  syncGroup('.mode-btn', 'mode', controlMode);
  syncGroup('.opp-btn', 'opp', oppMode);
  syncGroup('.map-btn', 'map', mapChoice);
  syncGroup('.skin-btn', 'skin', skinChoice);
  syncGroup('.size-btn', 'cols', '8');

  closeTutorial();
  if (overlay) overlay.style.display = 'none';
  gameOver = false;
  syncToggles();
  initRound();
}

function isChessMoveLegal(p, gx, gz) {
  const { cols, rows } = boardSys.getMetrics();
  if (gx < 0 || gx >= cols || gz < 0 || gz >= rows || (gx === p.gx && gz === p.gz)) return false;
  const occ = findPieceAtCell(gx, gz, p);
  if (occ && occ.team === p.team) return false;
  const dx = gx - p.gx, dz = gz - p.gz, adx = Math.abs(dx), adz = Math.abs(dz);
  if (p.type === 'pawn') {
    const dir = p.team === 0 ? -1 : 1;
    const startRow = p.team === 0 ? rows - 2 : 1;
    if (occ && occ.team !== p.team) return adx <= 1 && (dz === dir || dz === 0);
    return (dx === 0 && dz === dir) || (dx === 0 && p.gz === startRow && dz === dir * 2);
  }
  if (p.type === 'knight') return (adx === 1 && adz === 2) || (adx === 2 && adz === 1);
  if (p.type === 'king') return adx <= 1 && adz <= 1;
  if (p.type === 'rook') return dx === 0 || dz === 0;
  if (p.type === 'bishop') return adx === adz;
  return dx === 0 || dz === 0 || adx === adz;
}

function promotePawnIfNeeded(p) {
  const { rows } = boardSys.getMetrics();
  if (p.type !== 'pawn' || !((p.team === 0 && p.gz === 0) || (p.team === 1 && p.gz === rows - 1))) return;
  p.type = 'queen';
  p.maxHp = SPECS.queen.hp;
  p.hp = Math.max(p.hp, SPECS.queen.hp);
  p.dmgOut = SPECS.queen.dmgOut;
  boardGroup.remove(p.mesh);
  const b = buildPieceMesh('queen', p.team, currentSkinKey);
  p.mesh = b.group; p.parts = b.parts; p.hpPivot = b.hpPivot; p.fill = b.fill; p.fillMat = b.fillMat;
  p.mesh.position.set(p.x, p.y, p.z);
  boardGroup.add(p.mesh);
  fx.spawnSoftFX(p.x, p.z, 1.9, currentMapKey, currentSkinKey);
  fx.playSound('break', 0.75, p.mass, currentSkinKey);
}

const net = createNetClient((msg) => {
  if (msg.type === 'status' && netStatusEl) netStatusEl.textContent = msg.text;
  if (msg.type === 'joined') {
    onlineActive = true;
    myNetTeam = msg.role === 'black' ? 1 : 0;
    oppMode = 'pvp';
    if (netStatusEl) netStatusEl.textContent = `Комната ${msg.roomId} · ${myNetTeam === 0 ? 'Белые' : 'Чёрные'}`;
    updateUI();
  }
  if (msg.type === 'remote_move' && msg.payload) {
    const payload = msg.payload;
    if (payload.kind === 'chess') {
      const p = pieces.find(x => x.alive && !x.falling && x.gx === payload.fromGx && x.gz === payload.fromGz);
      if (p) executeChessMove(p, payload.toGx, payload.toGz, true);
    } else if (payload.kind === 'pull') {
      const p = pieces.find(x => x.alive && !x.falling && x.team === payload.team && x.type === payload.pieceType && Math.hypot(x.x - payload.x, x.z - payload.z) < 2.2);
      if (!p) return;
      if (payload.isKnightJump) {
        p.isKnightJump = true; p.jumpPhase = 0; p.jumpStartX = p.x; p.jumpStartZ = p.z; p.jumpEndX = payload.jumpEndX; p.jumpEndZ = payload.jumpEndZ;
      } else {
        p.vx = payload.vx; p.vz = payload.vz; p.vRotY = payload.vRotY || 0;
      }
      if (!multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
    }
  }
});

function executeChessMove(p, gx, gz, fromRemote = false) {
  syncPieceGridCoords(p);
  const fromGx = p.gx, fromGz = p.gz;
  const target = findPieceAtCell(gx, gz, p);
  const pos = gridToWorld(gx, gz);
  const dx = pos.x - p.x, dz = pos.z - p.z, dist = Math.hypot(dx, dz) || 1, nx = dx / dist, nz = dz / dist;
  p.gx = gx; p.gz = gz;
  const ramBoost = p.type === 'rook' ? 17.5 : (p.type === 'queen' ? 15.0 : 10.8);
  p.vx = nx * Math.min(30, dist * 2.6 + ramBoost);
  p.vz = nz * Math.min(30, dist * 2.6 + ramBoost);
  p.vRotY += (Math.random() - 0.5) * (p.type === 'rook' ? 18 : 11);
  p.vTiltX += nz * 5.2;
  p.vTiltZ -= nx * 5.2;
  if (target && target.team !== p.team) shatterPiece(target, nx, nz);
  else fx.playSound('clack', 0.65, p.mass, currentSkinKey);
  promotePawnIfNeeded(p);
  if (!multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
  if (!fromRemote && onlineActive) net.sendMove({ kind: 'chess', fromGx, fromGz, toGx: gx, toGz: gz });
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);

function rayToBoard(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  if (!raycaster.ray.intersectPlane(plane, _tmpRayHit)) return null;
  _tmpMatInv.copy(boardGroup.matrixWorld).invert();
  return _tmpRayHit.applyMatrix4(_tmpMatInv);
}

function computeKnightL(p, dx, dz, ratio) {
  const len = 1.7 + ratio * 3.0, ang = Math.atan2(dx, dz), dirX = Math.sin(ang), dirZ = Math.cos(ang), perpX = -dirZ, perpZ = dirX, side = dx >= 0 ? 1 : -1;
  return { endX: p.x + dirX * len * 0.72 + perpX * len * 0.58 * side, endZ: p.z + dirZ * len * 0.72 + perpZ * len * 0.58 * side };
}

function canControlTeam(team) {
  if (controlMode === 'free') return true;
  if (onlineActive) return myNetTeam === team && (multiMoveEnabled || turn === team);
  return team === turn;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  fx.ensureAudio();
  if (menuEl && !menuEl.classList.contains('hidden')) return;
  if (gameOver) return;
  if (controlMode !== 'free' && ((oppMode === 'bot' && turn === 1) || (!multiMoveEnabled && waitingTurn))) return;
  const hit = rayToBoard(e.clientX, e.clientY);
  if (!hit) return;
  const { boardW, boardD, halfW, halfD, cols, rows } = boardSys.getMetrics();
  if (ruleMode === 'chess') {
    const gx = Math.max(0, Math.min(cols - 1, Math.floor((hit.x + halfW) / (boardW / cols))));
    const gz = Math.max(0, Math.min(rows - 1, Math.floor((hit.z + halfD) / (boardD / rows))));
    for (const p of pieces) if (p.alive && !p.falling) syncPieceGridCoords(p);
    const own = pieces.find(p => p.alive && !p.falling && canControlTeam(p.team) && p.gx === gx && p.gz === gz);
    if (own && own !== selectedChessPiece) {
      selectedChessPiece = own; selectRing.visible = true; selectRing.position.set(own.x, 0.08, own.z);
      return;
    }
    if (selectedChessPiece && isChessMoveLegal(selectedChessPiece, gx, gz)) {
      executeChessMove(selectedChessPiece, gx, gz);
      selectedChessPiece = null; selectRing.visible = false;
      return;
    }
    selectedChessPiece = null; selectRing.visible = false;
    return;
  }
  let best = null, bestD = 2.05;
  for (const p of pieces) {
    if (!p.alive || p.falling || !canControlTeam(p.team)) continue;
    const d = Math.hypot(hit.x - p.x, hit.z - p.z);
    if (d < bestD) { best = p; bestD = d; }
  }
  if (!best) return;
  activePiece = best;
  selectRing.visible = true;
  selectRing.position.set(best.x, 0.08, best.z);
  fx.playSound('clack', 0.35, best.mass, currentSkinKey);
  if (controlMode === 'pull') {
    pullStart = { x: e.clientX, y: e.clientY };
    pullCur = { ...pullStart };
  } else {
    best.grabbed = true; best.vx = 0; best.vz = 0; best.targetX = best.x; best.targetZ = best.z;
    lastHit = hit.clone(); lastTimePtr = performance.now(); throwVx = 0; throwVz = 0;
  }
});

window.addEventListener('pointermove', (e) => {
  if (!activePiece || ruleMode === 'chess') return;
  const { halfW, halfD } = boardSys.getMetrics();
  selectRing.position.set(activePiece.x, 0.08, activePiece.z);
  if (controlMode === 'pull') {
    pullCur = { x: e.clientX, y: e.clientY };
    let dx = pullStart.x - e.clientX, dz = pullStart.y - e.clientY;
    if (onlineActive && myNetTeam === 1) { dx = -dx; dz = -dz; }
    const ratio = Math.min(1, Math.hypot(dx, dz) / 160);
    if (powerBarWrap) powerBarWrap.style.opacity = ratio > 0.08 ? '1' : '0';
    if (powerBar) powerBar.style.width = `${Math.round(ratio * 100)}%`;
    for (const d of trajDots) d.visible = false;
    knightAimGroup.visible = false;
    if (ratio < 0.08) return;
    if (activePiece.type === 'knight') {
      const { endX, endZ } = computeKnightL(activePiece, dx, dz, ratio);
      kDot.position.set(endX, 0.09, endZ); knightAimGroup.visible = true;
    } else {
      const dist = Math.hypot(dx, dz) || 1;
      let sx = activePiece.x, sz = activePiece.z, svx = (dx / dist) * ratio * activePiece.speed, svz = (dz / dist) * ratio * activePiece.speed;
      for (let i = 0; i < trajDots.length; i++) {
        sx += svx * 0.055; sz += svz * 0.055; svx *= 0.94; svz *= 0.94;
        trajDots[i].position.set(sx, 0.16, sz); trajDots[i].visible = true;
      }
    }
    return;
  }
  const hit = rayToBoard(e.clientX, e.clientY);
  if (!hit) return;
  const now = performance.now(), dtPtr = Math.max(0.008, (now - lastTimePtr) / 1000);
  if (lastHit) {
    throwVx = throwVx * 0.42 + ((hit.x - lastHit.x) / dtPtr) * 0.58;
    throwVz = throwVz * 0.42 + ((hit.z - lastHit.z) / dtPtr) * 0.58;
  }
  const cx = Math.max(-halfW + activePiece.r, Math.min(halfW - activePiece.r, hit.x));
  const cz = Math.max(-halfD + activePiece.r, Math.min(halfD - activePiece.r, hit.z));
  const leash = Math.max(1.2, 3.8 - activePiece.mass * 0.25);
  const dx = cx - activePiece.x, dz = cz - activePiece.z, dist = Math.hypot(dx, dz);
  activePiece.targetX = dist > leash ? activePiece.x + (dx / dist) * leash : cx;
  activePiece.targetZ = dist > leash ? activePiece.z + (dz / dist) * leash : cz;
  lastHit = hit.clone();
  lastTimePtr = now;
});

const onUp = () => {
  if (!activePiece) return;
  const p = activePiece;
  activePiece = null;
  selectRing.visible = false;
  if (skillBadge) skillBadge.style.opacity = '0';
  if (powerBarWrap) powerBarWrap.style.opacity = '0';
  for (const d of trajDots) d.visible = false;
  knightAimGroup.visible = false;
  const { halfW, halfD } = boardSys.getMetrics();
  if (controlMode === 'pull') {
    let dx = pullStart.x - pullCur.x, dz = pullStart.y - pullCur.y;
    if (onlineActive && myNetTeam === 1) { dx = -dx; dz = -dz; }
    const px = Math.hypot(dx, dz);
    if (px < 16) { p.grabbed = false; return; }
    const ratio = Math.min(1, px / 160);
    combo = 0;
    if (p.type === 'knight') {
      const { endX, endZ } = computeKnightL(p, dx, dz, ratio);
      p.isKnightJump = true; p.jumpPhase = 0; p.jumpStartX = p.x; p.jumpStartZ = p.z;
      p.jumpEndX = Math.max(-halfW + p.r, Math.min(halfW - p.r, endX));
      p.jumpEndZ = Math.max(-halfD + p.r, Math.min(halfD - p.r, endZ));
      if (onlineActive) net.sendMove({ kind: 'pull', team: p.team, pieceType: p.type, x: p.x, z: p.z, isKnightJump: true, jumpEndX: p.jumpEndX, jumpEndZ: p.jumpEndZ });
    } else {
      const dist = px || 1, mul = p.type === 'rook' ? 1.45 : 1.28;
      p.vx = (dx / dist) * ratio * p.speed * mul;
      p.vz = (dz / dist) * ratio * p.speed * mul;
      p.vRotY += (Math.random() - 0.5) * ratio * 15;
      p.vTiltX += p.vz * 0.28;
      p.vTiltZ -= p.vx * 0.28;
      if (onlineActive) net.sendMove({ kind: 'pull', team: p.team, pieceType: p.type, x: p.x, z: p.z, isKnightJump: false, vx: p.vx, vz: p.vz, vRotY: p.vRotY });
    }
    fx.playSound('clack', 0.72, p.mass, currentSkinKey);
    if (!multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
    return;
  }
  p.grabbed = false;
  lastHit = null;
  const spd = Math.hypot(throwVx, throwVz);
  const maxSp = p.maxThrow * 1.35;
  const sc = spd > maxSp ? maxSp / spd : 1;
  p.vx = throwVx * sc * 1.2;
  p.vz = throwVz * sc * 1.2;
  p.vRotY += (Math.random() - 0.5) * 12;
  p.vTiltX += p.vz * 0.32;
  p.vTiltZ -= p.vx * 0.32;
  combo = 0;
  if (controlMode !== 'free' && !multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
};
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);

document.querySelectorAll('.rule-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.rule-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); ruleMode = b.dataset.rule; initRound(); });
document.querySelectorAll('.mode-btn').forEach(b => b.onclick = () => { controlMode = b.dataset.mode; syncModeButtons(); updateUI(); });
document.querySelectorAll('.opp-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.opp-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); oppMode = b.dataset.opp; updateUI(); });
document.querySelectorAll('.map-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.map-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); mapChoice = b.dataset.map; resolveThemeForRound(); initRound(); });
document.querySelectorAll('.skin-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.skin-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); skinChoice = b.dataset.skin; initRound(); });
document.querySelectorAll('.size-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.size-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); if ($('cfgCols')) $('cfgCols').value = b.dataset.cols; if ($('cfgRows')) $('cfgRows').value = b.dataset.rows; initRound(); });
for (const id of ['cfgCols', 'cfgRows', 'cfgScale', 'wQueen', 'wRook', 'wKnight', 'wBishop', 'wPawn', 'bQueen', 'bRook', 'bKnight', 'bBishop', 'bPawn']) {
  const el = $(id);
  if (el) el.addEventListener('change', initRound);
}

for (const id of ['btnResetDefaults', 'btnDefaults', 'btnResetMenu', 'resetDefaults']) {
  const el = $(id);
  if (el) el.onclick = () => { fx.ensureAudio(); resetMenuDefaults(); };
}

menuEl?.addEventListener('click', (e) => {
  const btn = e.target.closest('button, [role="button"]');
  if (!btn || btn.id === 'btnReset') return;
  const isDefaultReset =
    btn.dataset.reset === 'defaults' ||
    btn.dataset.action === 'reset-defaults' ||
    /по умолчанию|сброс настроек|reset defaults/i.test(btn.textContent || '');
  if (isDefaultReset) {
    fx.ensureAudio();
    resetMenuDefaults();
  }
});

if ($('btnNetConnect')) $('btnNetConnect').onclick = () => net.connect(netRoomInput?.value, netWsInput?.value);
if ($('btnNetCopy')) $('btnNetCopy').onclick = () => {
  const link = net.buildInviteLink();
  if (netRoomInput) netRoomInput.value = net.getRoomId();
  navigator.clipboard?.writeText(link).catch(() => {});
  if (netStatusEl) netStatusEl.textContent = `Ссылка: ${link}`;
};

if (btnToggleHp) btnToggleHp.onclick = () => { showHpBars = !showHpBars; syncToggles(); };
if (btnToggleCinema) btnToggleCinema.onclick = () => { cinemaMode = !cinemaMode; if (!cinemaMode) { slowMoTimer = 0; cineZoom = 0; } syncToggles(); };
if (btnSound) btnSound.onclick = () => { const m = !fx.isMuted(); fx.setMuted(m); btnSound.textContent = m ? '🔇' : '🔊'; btnSound.classList.toggle('active', !m); };
if ($('btnFlipBoard')) $('btnFlipBoard').onclick = () => { manualYaw = (manualYaw + Math.PI) % (Math.PI * 2); };
if ($('btnMenuFlip')) $('btnMenuFlip').onclick = () => { manualYaw = (manualYaw + Math.PI) % (Math.PI * 2); };
if ($('btnPlay')) $('btnPlay').onclick = () => { fx.ensureAudio(); menuEl?.classList.add('hidden'); document.body.classList.remove('menu-open'); initRound(); };
if ($('btnMenu')) $('btnMenu').onclick = () => { closeTutorial(); if (overlay) overlay.style.display = 'none'; gameOver = false; menuEl?.classList.remove('hidden'); document.body.classList.add('menu-open'); };
if ($('btnOverlayMenu')) $('btnOverlayMenu').onclick = () => { closeTutorial(); if (overlay) overlay.style.display = 'none'; gameOver = false; menuEl?.classList.remove('hidden'); document.body.classList.add('menu-open'); };
if ($('btnReset')) $('btnReset').onclick = () => { fx.ensureAudio(); resetMatch(); };
if ($('btnAgain')) $('btnAgain').onclick = () => { fx.ensureAudio(); initRound(); };

if (tutVoiceBtn) {
  tutVoiceBtn.onclick = () => {
    tutVoiceEnabled = !tutVoiceEnabled;
    tutVoiceBtn.classList.toggle('active', tutVoiceEnabled);
    if (tutVoiceEnabled) renderTutorialStep();
    else if (typeof window.speechSynthesis !== 'undefined') window.speechSynthesis.cancel();
  };
}
if (tutRepeatBtn) tutRepeatBtn.onclick = () => renderTutorialStep();
if (tutSkipBtn) tutSkipBtn.onclick = () => { closeTutorial(); cineZoom = 0; cineFocusX = 0; cineFocusZ = 0; };
if (tutNextBtn) {
  tutNextBtn.onclick = () => {
    if (tutIndex < TUTORIAL_STEPS.length - 1) {
      tutIndex++;
      renderTutorialStep();
    } else {
      closeTutorial();
      cineZoom = 0;
      cineFocusX = 0;
      cineFocusZ = 0;
    }
  };
}

window.addEventListener('start-tutorial', () => {
  controlMode = 'hands';
  syncModeButtons();
  initRound();
  tutActive = true;
  tutIndex = 0;
  tutHud?.classList.add('active');
  renderTutorialStep();
});

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  if (hitstop > 0) { hitstop -= rawDt; renderer.render(scene, camera); return; }
  if (slowMoTimer > 0) slowMoTimer = Math.max(0, slowMoTimer - rawDt);

  const duo = oppMode === 'pvp';
  const activeSide = onlineActive && myNetTeam !== null ? (turn === myNetTeam ? 1 : -1) : (turn === 0 ? 1 : -1);
  sideLift += ((duo ? activeSide : 0) - sideLift) * (1 - Math.exp(-rawDt * 6));

  const dt = rawDt * (cinemaMode && slowMoTimer > 0 ? slowMoScale : 1);
  sky.uniforms.uTime.value += rawDt;
  impactLight.intensity *= Math.pow(0.002, rawDt);
  boardSys.updateAmbient(dt);

  boardDip *= Math.pow(0.015, rawDt);
  camShake *= Math.pow(0.006, rawDt);
  camPushX *= Math.pow(0.02, rawDt);
  camPushZ *= Math.pow(0.02, rawDt);
  if (!tutActive) {
    cineZoom *= Math.pow(0.24, rawDt);
    cineFocusX *= Math.pow(0.18, rawDt);
    cineFocusZ *= Math.pow(0.18, rawDt);
  }

  parallaxX += (targetParallaxX - parallaxX) * Math.min(1, rawDt * 6);
  parallaxZ += (targetParallaxZ - parallaxZ) * Math.min(1, rawDt * 6);
  boardGroup.position.y = -boardDip + Math.max(0, sideLift) * 0.22;
  boardGroup.rotation.set(parallaxZ - sideLift * 0.12 + Math.sin(now * 0.0012) * 0.015, manualYaw, parallaxX + Math.cos(now * 0.001) * 0.015);

  if (activePiece && activePiece.grabbed && activePiece.alive) {
    const k = Math.min(1, dt * activePiece.grip);
    activePiece.x += (activePiece.targetX - activePiece.x) * k;
    activePiece.z += (activePiece.targetZ - activePiece.z) * k;
    activePiece.y += (1.15 + Math.sin(now * 0.018) * 0.16 - activePiece.y) * Math.min(1, dt * 13);
    activePiece.tiltX += ((activePiece.targetZ - activePiece.z) * 0.35 - activePiece.tiltX) * Math.min(1, dt * 12);
    activePiece.tiltZ += (-(activePiece.targetX - activePiece.x) * 0.35 - activePiece.tiltZ) * Math.min(1, dt * 12);
    if (cinemaMode) {
      cineFocusX += (activePiece.x - cineFocusX) * Math.min(1, rawDt * 8.5);
      cineFocusZ += (activePiece.z - cineFocusZ) * Math.min(1, rawDt * 8.5);
      cineZoom = Math.max(cineZoom, 6.8);
    }
  }

  for (const p of pieces) {
    if (!p.alive || p.falling || !p.isKnightJump) continue;
    p.jumpPhase += dt * 1.55;
    const t = Math.min(1, p.jumpPhase);
    p.x = p.jumpStartX + (p.jumpEndX - p.jumpStartX) * t;
    p.z = p.jumpStartZ + (p.jumpEndZ - p.jumpStartZ) * t;
    p.y = Math.sin(t * Math.PI) * 3.8;
    p.tiltX = Math.sin(t * Math.PI * 2) * 0.52;
    if (t >= 1) { p.isKnightJump = false; p.y = 0; p.tiltX = 0; }
  }

  const { halfW, halfD, cols, rows } = boardSys.getMetrics();
  const mapCfg = MAPS[currentMapKey] || MAPS.classic;
  const subSteps = 2;
  const subDt = dt / subSteps;
  let moving = 0;
  let speedSum = 0;

  for (let s = 0; s < subSteps; s++) {
    for (const p of pieces) {
      if (!p.alive || p.falling || p.grabbed || p.isKnightJump) continue;
      p.x += p.vx * subDt;
      p.z += p.vz * subDt;
      const damp = Math.min(0.68, p.damp * mapCfg.dampMul * 1.35);
      p.vx *= Math.pow(damp, subDt);
      p.vz *= Math.pow(damp, subDt);

      const fallSp = p.type === 'king' ? 18.0 : (11.5 + p.mass * 2.2);
      const canFall = ruleMode !== 'chess' && (p.type !== 'king' || p.hp < p.maxHp * 0.25);
      if (p.x - p.r < -halfW - 0.14) {
        if (canFall && Math.abs(p.vx) > fallSp) startEdgeFall(p, -1, p.vz ? Math.sign(p.vz) : 0);
        else { p.x = -halfW + p.r; p.vx = Math.abs(p.vx) * Math.max(0.55, p.bounce); }
      }
      if (p.x + p.r > halfW + 0.14) {
        if (canFall && Math.abs(p.vx) > fallSp) startEdgeFall(p, 1, p.vz ? Math.sign(p.vz) : 0);
        else { p.x = halfW - p.r; p.vx = -Math.abs(p.vx) * Math.max(0.55, p.bounce); }
      }
      if (p.z + p.r > halfD + 0.16) {
        if (canFall && p.vz > fallSp) startEdgeFall(p, p.vx ? Math.sign(p.vx) : 0, 1);
        else { p.z = halfD - p.r; p.vz = -Math.abs(p.vz) * Math.max(0.45, p.bounce); }
      }
      if (p.z - p.r < -halfD - 0.16) {
        if (canFall && p.vz < -fallSp) startEdgeFall(p, p.vx ? Math.sign(p.vx) : 0, -1);
        else { p.z = -halfD + p.r; p.vz = Math.abs(p.vz) * Math.max(0.45, p.bounce); }
      }
    }

    for (let i = 0; i < pieces.length; i++) {
      const a = pieces[i]; if (!a.alive || a.falling) continue;
      for (let j = i + 1; j < pieces.length; j++) {
        const b = pieces[j]; if (!b.alive || b.falling) continue;
        const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz), minD = a.r + b.r;
        if (dist > 0 && dist < minD) {
          const nx = dx / dist, nz = dz / dist, ov = minD - dist, tot = a.mass + b.mass;
          const ratioAB = b.mass / a.mass;
          const ratioBA = a.mass / b.mass;

          const pushA = ratioAB < 0.65 ? ratioAB * 0.22 : Math.min(1.0, Math.pow(ratioAB, 1.1));
          const pushB = ratioBA < 0.65 ? ratioBA * 0.22 : Math.min(1.0, Math.pow(ratioBA, 1.1));

          if (!a.grabbed) { a.x -= nx * ov * (b.mass / tot) * pushA; a.z -= nz * ov * (b.mass / tot) * pushA; }
          if (!b.grabbed) { b.x += nx * ov * (a.mass / tot) * pushB; b.z += nz * ov * (a.mass / tot) * pushB; }

          const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
          if (vn < -0.7) {
            const relSp = Math.abs(vn);
            const imp = Math.min(
              25.0,
              -(1 + Math.min(a.bounce, b.bounce) * 0.7) * vn / (1 / a.mass + 1 / b.mass) * mapCfg.scatterMul * 1.2
            );
            if (!a.grabbed) {
              a.vx -= (imp / a.mass) * nx * 0.92 * pushA;
              a.vz -= (imp / a.mass) * nz * 0.92 * pushA;
              a.vTiltX -= nz * relSp * 0.38 * pushA;
              a.vTiltZ += nx * relSp * 0.38 * pushA;
            }
            if (!b.grabbed) {
              b.vx += (imp / b.mass) * nx * 0.92 * pushB;
              b.vz += (imp / b.mass) * nz * 0.92 * pushB;
              b.vTiltX += nz * relSp * 0.38 * pushB;
              b.vTiltZ -= nx * relSp * 0.38 * pushB;
            }
            if (s === 0 && relSp > 1.7) {
              const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5;
              const heavy = relSp > 4.6;
              fx.playSound('clack', Math.min(1, relSp / 8.0), (a.mass + b.mass) * 0.65, currentSkinKey);
              fx.spawnShard(mx, 0.35, mz, relSp > 3.8 ? b.team : a.team, nx, nz, heavy ? 16 : 8, heavy ? 2.1 : 1.4, currentSkinKey);
              fx.spawnSoftFX(mx, mz, heavy ? 2.0 : 1.15, currentMapKey, currentSkinKey);
              stampBoardThrottled(mx, mz, heavy ? 0.96 : 0.55, heavy, currentSkinKey, performance.now());
              if (heavy) {
                hitstop = Math.max(hitstop, 0.085);
                boardDip = Math.max(boardDip, 0.32);
                camShake = Math.max(camShake, 1.2);
                triggerCinemaImpact(mx, mz, false);
              }
              if (a.team !== b.team) {
                const calcDmg = (attacker, defender, ratio) => {
                  const minSpeed = defender.type === 'king' ? 5.2 : 1.9;
                  if (relSp < minSpeed) return 0;
                  const selfCrush = ratio < 0.58 ? 2.45 : 1.0;
                  const raw = (relSp - minSpeed * 0.35) * 3.25 * Math.pow(ratio, 1.45) * attacker.dmgOut * selfCrush;
                  const kingCap = defender.type === 'king' ? defender.maxHp * 0.25 : defender.maxHp * 0.95;
                  return Math.min(kingCap, raw);
                };
                const dmgToA = calcDmg(b, a, ratioBA);
                const dmgToB = calcDmg(a, b, ratioAB);
                if (dmgToA > 0) {
                  a.hp -= dmgToA;
                  applyDamageVisuals(a, -nx, -nz, heavy);
                  if (a.hp <= 0) shatterPiece(a, -nx, -nz);
                }
                if (dmgToB > 0) {
                  b.hp -= dmgToB;
                  applyDamageVisuals(b, nx, nz, heavy);
                  if (b.hp <= 0) shatterPiece(b, nx, nz);
                }
              }
            }
          }
        }
      }
    }
  }

  for (const p of pieces) {
    if (!p.alive) continue;
    if (p.falling) {
      p.vy -= 38 * dt;
      p.x += p.vx * dt * 0.82; p.z += p.vz * dt * 0.82; p.y += p.vy * dt;
      p.tiltX = Math.max(-1.55, Math.min(1.55, p.tiltX + p.fallRotX * dt));
      p.tiltZ = Math.max(-1.55, Math.min(1.55, p.tiltZ + p.fallRotZ * dt));
      p.mesh.position.set(p.x, p.y, p.z); p.mesh.rotation.set(p.tiltX, p.rotY, p.tiltZ);
      if (p.y < -9) { p.alive = false; p.mesh.visible = false; }
      continue;
    }
    const sp = Math.hypot(p.vx, p.vz);
    speedSum += sp;
    if (sp > 2.2 && now - lastSkidTime > 52 && Math.hypot(p.x - p.lastSkidX, p.z - p.lastSkidZ) > 0.5) {
      lastSkidTime = now;
      boardSys.stampSkid(p.lastSkidX, p.lastSkidZ, p.x, p.z, currentSkinKey);
      p.lastSkidX = p.x; p.lastSkidZ = p.z;
    }
    if (sp < 0.18 && !p.grabbed) { p.vx = 0; p.vz = 0; } else if (!p.grabbed) moving++;
    if (!p.grabbed && !p.isKnightJump) {
      const idleBob = sp < 0.25 ? Math.sin(now * 0.004 + p.phase) * 0.045 : 0;
      if (p.y > 0) p.y = Math.max(0, p.y - 12 * dt);
      p.mesh.position.y = p.y + idleBob;
    } else {
      p.mesh.position.y = p.y;
    }

    if (!p.grabbed && !p.isKnightJump) {
      const targetTiltX = Math.max(-0.58, Math.min(0.58, p.vz * 0.045 + (sp < 0.25 ? Math.sin(now * 0.003 + p.phase) * 0.03 : 0)));
      const targetTiltZ = Math.max(-0.58, Math.min(0.58, -p.vx * 0.045 + (sp < 0.25 ? Math.cos(now * 0.003 + p.phase) * 0.03 : 0)));
      p.vTiltX += (targetTiltX - p.tiltX) * 30 * dt;
      p.vTiltZ += (targetTiltZ - p.tiltZ) * 30 * dt;
      p.vTiltX *= Math.pow(0.08, dt);
      p.vTiltZ *= Math.pow(0.08, dt);
      p.tiltX += p.vTiltX * dt;
      p.tiltZ += p.vTiltZ * dt;
    }

    p.rotY += p.vRotY * dt; p.vRotY *= Math.pow(0.08, dt);
    p.mesh.position.x = p.x;
    p.mesh.position.z = p.z;
    p.mesh.rotation.set(p.tiltX, p.rotY, p.tiltZ);
    if (p.hpPivot.visible) p.hpPivot.lookAt(camera.position);
  }
  fx.updateScrapeSound(speedSum);
  fx.updateFx(dt, currentSkinKey);

  if (!gameOver && (!menuEl || menuEl.classList.contains('hidden'))) {
    const k0 = pieces.some(p => p.alive && p.team === 0 && p.type === 'king');
    const k1 = pieces.some(p => p.alive && p.team === 1 && p.type === 'king');
    if (!k0 || !k1) {
      gameOver = true;
      if (!k1) { score[0]++; if (winText) winText.textContent = 'Белые победили!'; }
      else { score[1]++; if (winText) winText.textContent = oppMode === 'bot' ? 'Бот победил!' : 'Чёрные победили!'; }
      updateUI();
      if (overlay) overlay.style.display = 'flex';
    }
  }

  const anyFalling = pieces.some(p => p.falling);
  const diff = DIFFICULTIES[difficultyKey] || DIFFICULTIES.normal;
  if (turn === 0) botTurnDone = false;

  if (controlMode !== 'free' && !multiMoveEnabled && waitingTurn && !gameOver && !activePiece) {
    turnTimer += dt;
    if ((moving === 0 && !anyFalling) || turnTimer > 1.35) {
      waitingTurn = false;
      turnTimer = 0;
      turn = 1 - turn;
      botTimer = turn === 1 ? diff.thinkDelay : 0;
      botStuckTimer = 0;
      if (turn === 0) botTurnDone = false;
      updateUI();
    }
  }

  if (controlMode !== 'free' && !onlineActive && oppMode === 'bot' && turn === 1 && !gameOver && !activePiece && !waitingTurn && !botTurnDone) {
    botTimer -= dt;
    botStuckTimer += dt;
    if ((botTimer <= 0 && moving === 0 && !anyFalling) || botStuckTimer > 3.2) {
      botTurnDone = true;
      botStuckTimer = 0;
      botTimer = 999;
      const bots = pieces.filter(p => p.alive && !p.falling && p.team === 1);
      const users = pieces.filter(p => p.alive && !p.falling && p.team === 0);
      if (bots.length && users.length) {
        const king = users.find(u => u.type === 'king');
        const s = (king && Math.random() < diff.aimKingChance * 0.65)
          ? bots.reduce((best, cur) => (cur.mass > best.mass ? cur : best), bots[0])
          : bots[Math.floor(Math.random() * bots.length)];
        if (ruleMode === 'chess') {
          for (const p of pieces) if (p.alive && !p.falling) syncPieceGridCoords(p);
          const candidates = [];
          for (let gx = 0; gx < cols; gx++) for (let gz = 0; gz < rows; gz++) if (isChessMoveLegal(s, gx, gz)) candidates.push([gx, gz]);
          if (candidates.length) {
            const pick = candidates[Math.floor(Math.random() * candidates.length)];
            executeChessMove(s, pick[0], pick[1]);
          } else {
            const t = king || users[Math.floor(Math.random() * users.length)];
            const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz) || 1;
            const sp = Math.min(s.maxThrow, 16.5 * diff.powerMul);
            s.vx = (dx / d) * sp; s.vz = (dz / d) * sp;
            if (!multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
          }
        } else {
          const t = (king && Math.random() < diff.aimKingChance) ? king : users[Math.floor(Math.random() * users.length)];
          const dx = t.x - s.x + (Math.random() - 0.5) * diff.jitter;
          const dz = t.z - s.z + (Math.random() - 0.5) * diff.jitter;
          const d = Math.hypot(dx, dz) || 1;
          const sp = Math.min(s.maxThrow * 1.15, (14.5 + Math.random() * 6.5) * diff.powerMul);
          s.vx = (dx / d) * sp; s.vz = (dz / d) * sp; s.vRotY += (Math.random() - 0.5) * 9;
          s.vTiltX += s.vz * 0.22; s.vTiltZ -= s.vx * 0.22;
          if (!multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
        }
      } else {
        waitingTurn = false; turn = 0; botTurnDone = false; updateUI();
      }
    }
  } else {
    botStuckTimer = 0;
  }

  const aspect = window.innerWidth / window.innerHeight;
  const isPortrait = aspect < 0.75;
  const zoomEff = cinemaMode ? cineZoom : 0;
  const focusX = cinemaMode ? cineFocusX : 0;
  const focusZ = cinemaMode ? cineFocusZ : 0;
  const baseDist = isPortrait ? 18.8 : 14.2;
  const distCam = Math.max(8.5, baseDist - zoomEff);
  const sideDir = onlineActive && myNetTeam === 1 ? -1 : 1;

  const shakeX = (Math.random() - 0.5) * camShake * 0.85;
  const shakeY = (Math.random() - 0.5) * camShake * 0.65;

  _tmpVecA.set(
    focusX * 0.72 + camPushX * 0.48 + shakeX,
    distCam * (isPortrait ? 0.96 : 0.82) + shakeY,
    focusZ * 0.72 + distCam * 0.64 * sideDir + camPushZ * 0.48
  );
  _tmpVecB.set(focusX * 0.88, 0.35, focusZ * 0.88);

  cineCamPos.lerp(_tmpVecA, 1 - Math.exp(-rawDt * 8.4));
  cineCamLook.lerp(_tmpVecB, 1 - Math.exp(-rawDt * 10.0));
  camera.up.set(0, 1, 0);
  camera.position.copy(cineCamPos);
  camera.lookAt(cineCamLook);
  renderer.render(scene, camera);
}

if (netWsInput) netWsInput.value = net.getWsUrl();
const qRoom = new URLSearchParams(location.search).get('room');
if (qRoom && netRoomInput) netRoomInput.value = qRoom;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

syncModeButtons();
initRound();
requestAnimationFrame(animate);
