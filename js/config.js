import * as THREE from 'three';
import { MAPS, SPECS, pickRandomMapKey, pickRandomSkinKey } from './config.js';
import { createSkyDome } from './shaders.js';
import { createBoardSystem } from './board.js';
import { buildPieceMesh, makePieceMaterial } from './pieces.js';
import { createFxAudio } from './fx-audio.js';
import { createNetClient } from './net.js';

function showFatalError(err) {
  console.error(err);
  let box = document.getElementById('fatalErrBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'fatalErrBox';
    box.style.cssText = 'position:fixed;inset:12px;z-index:99999;background:rgba(20,10,15,0.95);color:#fecaca;border:1px solid #ef4444;border-radius:12px;padding:14px;font:13px/1.4 monospace;overflow:auto;white-space:pre-wrap;';
    document.body.appendChild(box);
  }
  box.textContent = 'Ошибка запуска game.js:\n' + (err?.stack || err?.message || String(err));
}

window.addEventListener('error', (e) => showFatalError(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => showFatalError(e.reason));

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
const tutVoiceBtn = document.getElementById('tutVoice');
const tutRepeatBtn = document.getElementById('tutRepeat');

const netWsInput = document.getElementById('netWsUrl');
const netRoomInput = document.getElementById('netRoom');
const netStatusEl = document.getElementById('netStatus');

const DIFFICULTIES = {
  easy: { label: 'Лёгкий', powerMul: 0.68, jitter: 2.0, thinkDelay: 0.65, aimKingChance: 0.2, chessRandom: 0.65 },
  normal: { label: 'Средний', powerMul: 0.92, jitter: 1.0, thinkDelay: 0.4, aimKingChance: 0.52, chessRandom: 0.3 },
  hard: { label: 'Сложный', powerMul: 1.12, jitter: 0.35, thinkDelay: 0.22, aimKingChance: 0.85, chessRandom: 0.1 },
  nightmare: { label: 'Кошмар', powerMul: 1.28, jitter: 0.12, thinkDelay: 0.14, aimKingChance: 0.98, chessRandom: 0.02 }
};

let ruleMode = 'smash', mapChoice = 'classic', currentMapKey = 'classic', skinChoice = 'marble', currentSkinKey = 'marble';
let controlMode = 'grab', oppMode = 'bot', difficultyKey = 'normal', showHpBars = false, cinemaMode = true;
let multiMoveEnabled = false, onlineActive = false, myNetTeam = null;

let voiceChatOn = false, localStream = null, peerConn = null, remoteAudioEl = null, btnVoiceChat = null;

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpMatInv = new THREE.Matrix4();
const _tmpRayHit = new THREE.Vector3();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 260);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.28;
document.body.appendChild(renderer.domElement);

const sky = createSkyDome(); scene.add(sky.mesh);
const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 12, 10), new THREE.MeshBasicMaterial({ color: 0x334155, side: THREE.BackSide })));
const envLight1 = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ color: 0xfff3d6, side: THREE.DoubleSide }));
envLight1.position.set(0, 12, 4); envLight1.rotation.x = Math.PI / 2; envScene.add(envLight1);
const envTex = pmrem.fromScene(envScene, 0.04).texture;
scene.environment = envTex;
pmrem.dispose();

scene.add(new THREE.HemisphereLight(0xf8fafc, 0x261b38, 1.2));
const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35); keyLight.position.set(7, 17, 9); keyLight.castShadow = true; keyLight.shadow.mapSize.set(1024, 1024); scene.add(keyLight);
const rimLight = new THREE.PointLight(0xf97316, 2.9, 46); rimLight.position.set(-8, 6, -7); scene.add(rimLight);
const warmLight = new THREE.PointLight(0xfbbf24, 2.5, 46); warmLight.position.set(8, 6, 7); scene.add(warmLight);
const impactLight = new THREE.PointLight(0xf59e0b, 0, 10); impactLight.position.set(0, 2, 0); scene.add(impactLight);

const fxTemp = createFxAudio(new THREE.Group(), impactLight);
const boardSys = createBoardSystem(scene, fxTemp.ringTex, fxTemp.smokeTex, fxTemp.frostTex, fxTemp.emberTex);
const fx = createFxAudio(boardSys.boardGroup, impactLight);
const boardGroup = boardSys.boardGroup;

const selectRing = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.76, 24), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }));
selectRing.rotation.x = -Math.PI / 2; selectRing.position.y = 0.08; selectRing.visible = false; boardGroup.add(selectRing);

const knightAimGroup = new THREE.Group(); knightAimGroup.visible = false;
const kDot = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.32, 16), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
kDot.rotation.x = -Math.PI / 2; kDot.position.y = 0.09; knightAimGroup.add(kDot); boardGroup.add(knightAimGroup);
const trajDots = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfbbf24 })); m.visible = false; boardGroup.add(m); return m; });

let turn = 0, score = [0, 0], combo = 0, pieces = [], waitingTurn = false, turnTimer = 0, botStuckTimer = 0, botTurnDone = false, gameOver = false, botTimer = 0, hitstop = 0;
let manualYaw = 0, sideLift = 0, camPushX = 0, camPushZ = 0, camShake = 0, boardDip = 0;
let slowMoTimer = 0, slowMoScale = 1, cineFocusX = 0, cineFocusZ = 0, cineZoom = 0, cineLookX = 0, cineLookZ = 0;
let cineCamPos = new THREE.Vector3(0, 14, 13), cineCamLook = new THREE.Vector3(0, 0.25, 0), shakeVec = new THREE.Vector3();
let gyroAsked = false, parallaxX = 0, parallaxZ = 0, targetParallaxX = 0, targetParallaxZ = 0, selectedChessPiece = null;
let lastStampTime = 0, lastSkidTime = 0, comboTimeoutId = null;

function ensureExtraControls() {
  const topBar = document.querySelector('.top-bar') || document.body;

  let diffBox = document.getElementById('diffBox');
  if (!diffBox && menuEl) {
    diffBox = document.createElement('div');
    diffBox.id = 'diffBox';
    diffBox.style.cssText = 'position:static;width:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:6px;margin:8px 0;padding:8px;border-radius:10px;background:rgba(15,23,42,0.65);border:1px solid rgba(255,255,255,0.12);';
    const label = document.createElement('div');
    label.textContent = 'Сложность бота';
    label.style.cssText = 'font-size:12px;opacity:0.85;font-weight:600;';
    diffBox.appendChild(label);

    const diffRow = document.createElement('div');
    diffRow.id = 'diffRow';
    diffRow.className = 'row diff-row';
    diffRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;width:100%;';
    for (const [key, cfg] of Object.entries(DIFFICULTIES)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn diff-btn' + (key === difficultyKey ? ' active' : '');
      btn.dataset.diff = key;
      btn.textContent = cfg.label;
      btn.onclick = () => {
        difficultyKey = key;
        diffRow.querySelectorAll('.diff-btn').forEach(x => x.classList.toggle('active', x.dataset.diff === key));
        updateUI();
        syncRoomState(true);
      };
      diffRow.appendChild(btn);
    }
    diffBox.appendChild(diffRow);

    const oppAnchor = document.querySelector('.opp-btn')?.closest('.row, .group, div');
    if (oppAnchor && oppAnchor.parentElement === menuEl) oppAnchor.insertAdjacentElement('afterend', diffBox);
    else menuEl.prepend(diffBox);
  }

  let btnMulti = document.getElementById('btnToggleMulti');
  if (!btnMulti && menuEl) {
    btnMulti = document.createElement('button');
    btnMulti.id = 'btnToggleMulti';
    btnMulti.className = 'btn';
    btnMulti.type = 'button';
    (btnToggleCinema?.parentElement || menuEl).appendChild(btnMulti);
  }
  if (btnMulti) {
    btnMulti.textContent = multiMoveEnabled ? 'Несколько ходов: ВКЛ' : 'Несколько ходов: ВЫКЛ';
    btnMulti.classList.toggle('active', multiMoveEnabled);
    btnMulti.onclick = () => {
      multiMoveEnabled = !multiMoveEnabled;
      btnMulti.textContent = multiMoveEnabled ? 'Несколько ходов: ВКЛ' : 'Несколько ходов: ВЫКЛ';
      btnMulti.classList.toggle('active', multiMoveEnabled);
      syncRoomState(true);
    };
  }

  if (!btnVoiceChat) {
    btnVoiceChat = document.createElement('button');
    btnVoiceChat.id = 'btnVoiceChat';
    btnVoiceChat.className = 'btn';
    btnVoiceChat.type = 'button';
    btnVoiceChat.textContent = '🎤 Голос';
    topBar.appendChild(btnVoiceChat);
    btnVoiceChat.onclick = toggleVoiceChat;
  }
}

function readGridSettings() {
  return {
    cols: Math.max(4, Math.min(12, parseInt(document.getElementById('cfgCols')?.value || '8', 10) || 8)),
    rows: Math.max(5, Math.min(14, parseInt(document.getElementById('cfgRows')?.value || '10', 10) || 10)),
    scale: parseFloat(document.getElementById('cfgScale')?.value || '1') || 1
  };
}
function readTeamCounts(prefix) {
  const readCnt = (id, def) => {
    const raw = parseInt(document.getElementById(id)?.value ?? String(def), 10);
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
  const halfRooks = Math.floor(counts.rooks / 2);
  const halfKnights = Math.floor(counts.knights / 2);
  const halfBishops = Math.floor(counts.bishops / 2);

  take('rook', halfRooks);
  take('knight', halfKnights);
  take('bishop', halfBishops);
  take('queen', counts.queens);
  list.push('king');
  take('bishop', counts.bishops - halfBishops);
  take('knight', counts.knights - halfKnights);
  take('rook', counts.rooks - halfRooks);
  take('pawn', counts.pawns);
  return list;
}

function getRoomSnapshot() {
  return {
    ruleMode, mapChoice, skinChoice, controlMode, oppMode, difficultyKey,
    showHpBars, cinemaMode, multiMoveEnabled,
    cols: document.getElementById('cfgCols')?.value || '8',
    rows: document.getElementById('cfgRows')?.value || '10',
    scale: document.getElementById('cfgScale')?.value || '1',
    w: readTeamCounts('w'),
    b: readTeamCounts('b')
  };
}

function applyRoomSnapshot(snap) {
  if (!snap) return;
  ruleMode = snap.ruleMode || ruleMode;
  mapChoice = snap.mapChoice || mapChoice;
  skinChoice = snap.skinChoice || skinChoice;
  controlMode = snap.controlMode || controlMode;
  oppMode = snap.oppMode || oppMode;
  difficultyKey = DIFFICULTIES[snap.difficultyKey] ? snap.difficultyKey : difficultyKey;
  showHpBars = Boolean(snap.showHpBars);
  cinemaMode = snap.cinemaMode !== undefined ? Boolean(snap.cinemaMode) : cinemaMode;
  multiMoveEnabled = Boolean(snap.multiMoveEnabled);

  if (snap.cols && document.getElementById('cfgCols')) document.getElementById('cfgCols').value = snap.cols;
  if (snap.rows && document.getElementById('cfgRows')) document.getElementById('cfgRows').value = snap.rows;
  if (snap.scale && document.getElementById('cfgScale')) document.getElementById('cfgScale').value = snap.scale;
  if (snap.w) {
    if (document.getElementById('wQueen')) document.getElementById('wQueen').value = snap.w.queens;
    if (document.getElementById('wRook')) document.getElementById('wRook').value = snap.w.rooks;
    if (document.getElementById('wKnight')) document.getElementById('wKnight').value = snap.w.knights;
    if (document.getElementById('wBishop')) document.getElementById('wBishop').value = snap.w.bishops;
    if (document.getElementById('wPawn')) document.getElementById('wPawn').value = snap.w.pawns;
  }
  if (snap.b) {
    if (document.getElementById('bQueen')) document.getElementById('bQueen').value = snap.b.queens;
    if (document.getElementById('bRook')) document.getElementById('bRook').value = snap.b.rooks;
    if (document.getElementById('bKnight')) document.getElementById('bKnight').value = snap.b.knights;
    if (document.getElementById('bBishop')) document.getElementById('bBishop').value = snap.b.bishops;
    if (document.getElementById('bPawn')) document.getElementById('bPawn').value = snap.b.pawns;
  }

  const setActive = (sel, attr, val) => document.querySelectorAll(sel).forEach(b => b.classList.toggle('active', b.dataset[attr] === val));
  setActive('.rule-btn', 'rule', ruleMode);
  setActive('.mode-btn', 'mode', controlMode);
  setActive('.opp-btn', 'opp', oppMode);
  setActive('.map-btn', 'map', mapChoice);
  setActive('.skin-btn', 'skin', skinChoice);
  setActive('.diff-btn', 'diff', difficultyKey);
  ensureExtraControls();
  syncToggles();
  initRound();
}

function syncRoomState(force = false) {
  if (!onlineActive && !force) return;
  try { net.sendMove({ kind: 'room_state', state: getRoomSnapshot() }); } catch (_) {}
}

async function createPeerConnection() {
  if (peerConn) return peerConn;
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  pc.onicecandidate = (ev) => {
    if (ev.candidate && onlineActive) net.sendMove({ kind: 'rtc_ice', candidate: ev.candidate });
  };
  pc.ontrack = (ev) => {
    if (!remoteAudioEl) {
      remoteAudioEl = document.createElement('audio');
      remoteAudioEl.autoplay = true;
      remoteAudioEl.playsInline = true;
      document.body.appendChild(remoteAudioEl);
    }
    remoteAudioEl.srcObject = ev.streams[0];
  };
  if (localStream) {
    for (const track of localStream.getTracks()) pc.addTrack(track, localStream);
  }
  peerConn = pc;
  return pc;
}

async function toggleVoiceChat() {
  try {
    if (!voiceChatOn) {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      voiceChatOn = true;
      btnVoiceChat.classList.add('active');
      btnVoiceChat.textContent = '🎤 В эфире';
      if (onlineActive) {
        const pc = await createPeerConnection();
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        net.sendMove({ kind: 'rtc_offer', sdp: offer });
      }
    } else {
      voiceChatOn = false;
      btnVoiceChat.classList.remove('active');
      btnVoiceChat.textContent = '🎤 Голос';
      localStream?.getTracks().forEach(t => t.stop());
      localStream = null;
      peerConn?.close();
      peerConn = null;
    }
  } catch (_) {
    if (netStatusEl) netStatusEl.textContent = 'Нет доступа к микрофону';
  }
}

let voiceEnabled = true;
function pickFemaleRuVoice() {
  if (!('speechSynthesis' in window)) return null;
  const ru = (window.speechSynthesis.getVoices() || []).filter(v => /ru/i.test(v.lang));
  if (!ru.length) return null;
  return ru.find(v => /milena|irina|svetlana|alena|elena|katya|female|woman|google русский/i.test(v.name)) || ru[0];
}
function speakTutorialStep(text) {
  if (!voiceEnabled || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickFemaleRuVoice();
    if (v) u.voice = v;
    u.lang = 'ru-RU'; u.rate = 1.02; u.pitch = 1.16;
    window.speechSynthesis.speak(u);
  } catch (_) {}
}
function stopTutorialVoice() { try { window.speechSynthesis?.cancel(); } catch (_) {} }

const TUT_STEPS = [
  { step: 'Обучение 1 / 4', title: 'Твои фигуры (белые)', text: 'Это твоя армия. Цель — выбить или разнести вражеского короля.', cam: { pos: [3.8, 6.2, 8.8], look: [0, 0.5, 3.6] }, btn: 'Дальше' },
  { step: 'Обучение 2 / 4', title: 'Соперник (чёрные)', text: 'Напротив стоит бот или второй игрок. Он отвечает на твои броски.', cam: { pos: [-4.2, 6.8, -1.6], look: [0, 0.6, -3.5] }, btn: 'Дальше' },
  { step: 'Обучение 3 / 4', title: 'Хватай и кидай', text: 'Зажми фигуру, подними в воздух и резко кинь в толпу врага или за край доски.', cam: { pos: [0.5, 8.4, 9.2], look: [0, 0.35, 1.4] }, btn: 'Дальше' },
  { step: 'Обучение 4 / 4', title: 'Погнали!', text: 'Режим хватания уже включён. Сложность бота, сетка и армии — в Меню.', cam: null, btn: 'В бой!' }
];
let tutorialActive = false, tutorialIdx = 0;
let tutCamPos = new THREE.Vector3(0, 14, 13), tutCamLook = new THREE.Vector3(0, 0.25, 0);

function updateTutorialUI() {
  const s = TUT_STEPS[tutorialIdx];
  if (tutStepEl) tutStepEl.textContent = s.step;
  if (tutTitleEl) tutTitleEl.textContent = s.title;
  if (tutTextEl) tutTextEl.textContent = s.text;
  if (tutNextBtn) tutNextBtn.textContent = s.btn;
  speakTutorialStep(s.text);
}
function startTutorial() {
  tutorialActive = true; tutorialIdx = 0;
  menuEl?.classList.add('hidden'); document.body.classList.remove('menu-open');
  controlMode = 'grab';
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === 'grab'));
  initRound(); updateTutorialUI(); tutHud?.classList.add('active');
}
function endTutorial() { tutorialActive = false; tutHud?.classList.remove('active'); stopTutorialVoice(); }
if (tutNextBtn) tutNextBtn.onclick = () => { fx.ensureAudio(); if (tutorialIdx < TUT_STEPS.length - 1) { tutorialIdx++; updateTutorialUI(); } else endTutorial(); };
if (tutSkipBtn) tutSkipBtn.onclick = () => { fx.ensureAudio(); endTutorial(); };
if (tutVoiceBtn) tutVoiceBtn.onclick = () => { voiceEnabled = !voiceEnabled; tutVoiceBtn.classList.toggle('active', voiceEnabled); tutVoiceBtn.textContent = voiceEnabled ? '🎙️ Голос' : '🔇 Без голоса'; if (!voiceEnabled) stopTutorialVoice(); else speakTutorialStep(TUT_STEPS[tutorialIdx]?.text || ''); };
if (tutRepeatBtn) tutRepeatBtn.onclick = () => { voiceEnabled = true; tutVoiceBtn?.classList.add('active'); speakTutorialStep(TUT_STEPS[tutorialIdx]?.text || ''); };
window.addEventListener('start-tutorial', startTutorial);

const net = createNetClient((msg) => {
  if (msg.type === 'status') { if (netStatusEl) netStatusEl.textContent = msg.text; return; }
  if (msg.type === 'joined') {
    onlineActive = true;
    myNetTeam = msg.role === 'black' ? 1 : 0;
    oppMode = 'pvp';
    document.querySelectorAll('.opp-btn').forEach(x => x.classList.toggle('active', x.dataset.opp === 'pvp'));
    if (netStatusEl) netStatusEl.textContent = `Комната ${msg.roomId} · ты ${myNetTeam === 0 ? 'Белые' : 'Чёрные'} (${msg.players}/2)`;
    syncRoomState(true);
    updateUI();
  }
  if (msg.type === 'peer_joined') {
    if (netStatusEl) netStatusEl.textContent = `Комната ${net.getRoomId()} · игроков: ${msg.players}/2`;
    syncRoomState(true);
  }
  if (msg.type === 'peer_left') {
    if (netStatusEl) netStatusEl.textContent = `Комната ${net.getRoomId()} · игроков: ${msg.players}/2`;
  }
  if (msg.type === 'remote_move' && msg.payload) {
    applyRemoteMove(msg.payload);
  }
});

async function applyRemoteMove(payload) {
  if (payload.kind === 'room_state' && payload.state) { applyRoomSnapshot(payload.state); return; }
  if (payload.kind === 'rtc_offer' && payload.sdp) {
    const pc = await createPeerConnection();
    await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    net.sendMove({ kind: 'rtc_answer', sdp: answer });
    return;
  }
  if (payload.kind === 'rtc_answer' && payload.sdp && peerConn) {
    await peerConn.setRemoteDescription(new RTCSessionDescription(payload.sdp));
    return;
  }
  if (payload.kind === 'rtc_ice' && payload.candidate && peerConn) {
    try { await peerConn.addIceCandidate(new RTCIceCandidate(payload.candidate)); } catch (_) {}
    return;
  }
  if (payload.kind === 'chess') {
    const p = pieces.find(x => x.alive && !x.falling && x.gx === payload.fromGx && x.gz === payload.fromGz);
    if (p) executeChessMove(p, payload.toGx, payload.toGz, true);
    return;
  }
  if (payload.kind === 'pull') {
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

function isDuoMode() { return oppMode === 'pvp'; }

function triggerCinemaImpact(x, z, heavy = false) {
  if (!cinemaMode || tutorialActive) return;
  cineFocusX = cineFocusX * 0.45 + x * 0.35;
  cineFocusZ = cineFocusZ * 0.45 + z * 0.35;
  cineZoom = Math.max(cineZoom, heavy ? 2.4 : 1.4);
  slowMoTimer = Math.max(slowMoTimer, heavy ? 0.52 : 0.24);
  slowMoScale = heavy ? 0.38 : 0.58;
}

function stampBoardThrottled(x, z, r, hole, skinKey, nowMs) {
  if (nowMs - lastStampTime < 90) return;
  lastStampTime = nowMs;
  boardSys.stampCrackAndHole(x, z, r, hole, skinKey);
}

function startEdgeFall(p, dirX, dirZ) {
  if (!p.alive || p.falling) return;
  p.falling = true;
  p.isKnightJump = false;
  p.grabbed = false;
  p.vy = -3.4;
  p.vx = dirX * Math.max(2.6, Math.abs(p.vx) * 0.65);
  p.vz = dirZ * Math.max(2.6, Math.abs(p.vz) * 0.65);
  p.fallRotX = (dirZ >= 0 ? 1 : -1) * 4.8;
  p.fallRotZ = (dirX >= 0 ? -1 : 1) * 4.8;
  fx.playSound('clack', 0.45, p.mass, currentSkinKey);
  if (!multiMoveEnabled && controlMode !== 'free') {
    waitingTurn = true;
    turnTimer = Math.max(turnTimer, 0.35);
  }
}

function onDeviceOrientation(e) {
  targetParallaxX = Math.max(-0.08, Math.min(0.08, -(e.gamma || 0) * 0.0018));
  targetParallaxZ = Math.max(-0.06, Math.min(0.06, ((e.beta || 45) - 45) * 0.0015));
}
async function initGyroAlways() {
  if (gyroAsked) return; gyroAsked = true;
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      if (await DeviceOrientationEvent.requestPermission() === 'granted') window.addEventListener('deviceorientation', onDeviceOrientation);
    } else window.addEventListener('deviceorientation', onDeviceOrientation);
  } catch (_) {}
}

function addPiece(team, type, x, z, gx = 0, gz = 0) {
  const s = SPECS[type], b = buildPieceMesh(type, team, currentSkinKey);
  b.group.position.set(x, 0, z); boardGroup.add(b.group);
  pieces.push({ team, type, gx, gz, mesh: b.group, parts: b.parts, hpPivot: b.hpPivot, fill: b.fill, fillMat: b.fillMat, crackStage: 0, x, z, lastSkidX: x, lastSkidZ: z, targetX: x, targetZ: z, y: 0, vx: 0, vy: 0, vz: 0, rotY: 0, vRotY: 0, falling: false, fallRotX: 0, fallRotZ: 0, isKnightJump: false, jumpPhase: 0, jumpStartX: 0, jumpStartZ: 0, jumpEndX: 0, jumpEndZ: 0, tiltX: 0, tiltZ: 0, vTiltX: 0, vTiltZ: 0, r: s.r, mass: s.mass, hp: s.hp, maxHp: s.hp, bounce: s.bounce, grip: s.grip, maxThrow: s.maxThrow, dmgOut: s.dmgOut, damp: s.damp, speed: s.speed, alive: true, grabbed: false });
}
function gridToWorld(gx, gz) { const { boardW, boardD, halfW, halfD, cols, rows } = boardSys.getMetrics(); return { x: -halfW + (gx + 0.5) * (boardW / cols), z: -halfD + (gz + 0.5) * (boardD / rows) }; }
function syncPieceGridCoords(p) {
  const { boardW, boardD, halfW, halfD, cols, rows } = boardSys.getMetrics();
  p.gx = Math.max(0, Math.min(cols - 1, Math.floor((p.x + halfW) / (boardW / cols))));
  p.gz = Math.max(0, Math.min(rows - 1, Math.floor((p.z + halfD) / (boardD / rows))));
}
function findPieceAtCell(gx, gz, excludePiece = null) {
  const cell = gridToWorld(gx, gz);
  const { boardW, boardD, cols, rows } = boardSys.getMetrics();
  const cellR = Math.max(boardW / cols, boardD / rows) * 0.65;
  let best = null, bestD = cellR;
  for (const o of pieces) {
    if (!o.alive || o.falling || o === excludePiece) continue;
    const d = Math.hypot(o.x - cell.x, o.z - cell.z);
    if (d < bestD) { best = o; bestD = d; }
  }
  return best || pieces.find(o => o.alive && !o.falling && o !== excludePiece && o.gx === gx && o.gz === gz) || null;
}

function syncToggles() {
  for (const p of pieces) if (p.alive) p.hpPivot.visible = showHpBars && p.hp < p.maxHp;
  if (btnToggleHp) { btnToggleHp.textContent = showHpBars ? 'Полоски HP: ВКЛ' : 'Полоски HP: ВЫКЛ'; btnToggleHp.classList.toggle('active', showHpBars); }
  if (btnToggleCinema) { btnToggleCinema.textContent = cinemaMode ? 'Кино-камера: ВКЛ' : 'Кино-камера: ВЫКЛ'; btnToggleCinema.classList.toggle('active', cinemaMode); }
  const btnMulti = document.getElementById('btnToggleMulti');
  if (btnMulti) { btnMulti.textContent = multiMoveEnabled ? 'Несколько ходов: ВКЛ' : 'Несколько ходов: ВЫКЛ'; btnMulti.classList.toggle('active', multiMoveEnabled); }
}

function applyDamageVisuals(p, nx, nz, heavy) {
  const ratio = Math.max(0, p.hp / p.maxHp), stage = ratio > 0.78 ? 0 : ratio > 0.52 ? 1 : ratio > 0.25 ? 2 : 3;
  if (stage !== p.crackStage) { p.crackStage = stage; const m = makePieceMaterial(p.team, currentSkinKey, stage); for (const part of p.parts) part.material = m; }
  if (p.parts.length > 1 && (heavy || stage >= 2) && Math.random() < (heavy ? 0.5 : 0.25)) {
    const part = p.parts.splice(Math.floor(Math.random() * p.parts.length), 1)[0];
    p.mesh.remove(part);
    fx.spawnShard(p.x + nx * 0.25, part.position.y, p.z + nz * 0.25, p.team, nx, nz, 1, 1.35, currentSkinKey, part.geometry);
  }
  if (ratio < 0.99 && p.alive) { p.hpPivot.visible = showHpBars; p.fill.scale.x = Math.max(0.02, ratio); p.fill.position.x = -(1 - ratio) * 0.49; p.fillMat.color.setHex(ratio > 0.5 ? 0x4ade80 : (ratio > 0.25 ? 0xfacc15 : 0xef4444)); }
}

function shatterPiece(p, nx, nz) {
  if (!p.alive) return;
  p.alive = false; p.mesh.visible = false; combo++;
  if (comboPop) { comboPop.textContent = `x${combo}`; comboPop.style.opacity = combo > 1 ? '1' : '0'; }
  clearTimeout(comboTimeoutId);
  comboTimeoutId = setTimeout(() => { if (comboPop) comboPop.style.opacity = '0'; }, 900);
  hitstop = Math.max(hitstop, p.type === 'king' ? 0.06 : 0.03);
  boardDip = Math.max(boardDip, p.type === 'king' ? 0.24 : 0.12);
  triggerCinemaImpact(p.x, p.z, true);
  fx.playSound('break', 1.0, p.mass, currentSkinKey);
  stampBoardThrottled(p.x, p.z, p.type === 'king' ? 0.95 : 0.72, true, currentSkinKey, performance.now());
  fx.spawnSoftFX(p.x, p.z, p.type === 'king' ? 1.8 : 1.3, currentMapKey, currentSkinKey);
  for (const part of p.parts) fx.spawnShard(p.x, part.position.y, p.z, p.team, nx, nz, 1, 1.25, currentSkinKey, part.geometry);
  fx.spawnShard(p.x, 0.4, p.z, p.team, nx, nz, p.type === 'king' ? 8 : 5, 1.2, currentSkinKey);
  camPushX += nx * 0.4; camPushZ += nz * 0.4; camShake = Math.max(camShake, 0.55);
}

function updateUI() {
  if (scoreEl) scoreEl.textContent = `${score[0]}:${score[1]}`;
  if (!gameOver && statusEl) {
    const diffName = DIFFICULTIES[difficultyKey]?.label || 'Средний';
    const side = turn === 0 ? 'Белые' : (oppMode === 'bot' ? `Бот · ${diffName}` : 'Чёрные');
    const multiTag = multiMoveEnabled ? ' · серия' : '';
    statusEl.textContent = controlMode === 'free' ? 'Свободный' : (ruleMode === 'chess' ? `${side} · шахматы${multiTag}` : `${side}${multiTag}`);
  }
}
function resolveThemeForRound() { currentMapKey = mapChoice === 'random' ? pickRandomMapKey() : mapChoice; currentSkinKey = skinChoice === 'random' ? pickRandomSkinKey() : skinChoice; boardSys.applyTheme(currentMapKey, sky.uniforms, rimLight, warmLight); }

function initRound() {
  for (const p of pieces) boardGroup.remove(p.mesh);
  pieces = []; activePiece = null; selectedChessPiece = null; fx.clearShards();
  const { cols, rows, scale } = readGridSettings();
  boardSys.setGridConfig(cols, rows, scale); resolveThemeForRound();
  const { boardW, halfW, halfD } = boardSys.getMetrics();
  waitingTurn = false; turnTimer = 0; botStuckTimer = 0; botTurnDone = false; gameOver = false; turn = 0; botTimer = 0; hitstop = 0; combo = 0; boardDip = 0; sideLift = 0; camShake = 0; slowMoTimer = 0; cineZoom = 0;
  knightAimGroup.visible = false; selectRing.visible = false;
  if (powerBarWrap) powerBarWrap.style.opacity = '0';
  if (overlay) overlay.style.display = 'none';

  const wList = buildArmyList(readTeamCounts('w'));
  const bList = buildArmyList(readTeamCounts('b'));
  const backRow0 = rows - 1, pawnRow0 = Math.max(0, rows - 2), backRow1 = 0, pawnRow1 = Math.min(rows - 1, 1);

  const placeTeam = (team, list) => {
    list.forEach((type, idx) => {
      const gx = idx % cols;
      const rowOffset = Math.floor(idx / cols);
      const gz = team === 0
        ? Math.max(0, (rowOffset === 0 ? backRow0 : pawnRow0) - Math.max(0, rowOffset - 1))
        : Math.min(rows - 1, (rowOffset === 0 ? backRow1 : pawnRow1) + Math.max(0, rowOffset - 1));
      const x = -halfW + (gx + 0.5) * (boardW / cols);
      const z = ruleMode === 'chess'
        ? gridToWorld(gx, gz).z
        : (team === 0 ? halfD - (1.05 + rowOffset * 1.25) * scale : -halfD + (1.05 + rowOffset * 1.25) * scale);
      addPiece(team, type, x, z, gx, gz);
    });
  };

  placeTeam(0, wList);
  placeTeam(1, bList);
  syncToggles(); updateUI();
}

function resetMenuToDefault() {
  ruleMode = 'smash'; controlMode = 'grab'; oppMode = 'bot'; difficultyKey = 'normal'; mapChoice = 'classic'; skinChoice = 'marble'; showHpBars = false; cinemaMode = true; multiMoveEnabled = false; manualYaw = 0;
  if (document.getElementById('cfgCols')) document.getElementById('cfgCols').value = '8';
  if (document.getElementById('cfgRows')) document.getElementById('cfgRows').value = '10';
  if (document.getElementById('cfgScale')) document.getElementById('cfgScale').value = '1';
  for (const pre of ['w', 'b']) {
    for (const [k, v] of [['Queen', '1'], ['Rook', '2'], ['Knight', '2'], ['Bishop', '2'], ['Pawn', '8']]) {
      const el = document.getElementById(pre + k);
      if (el) el.value = v;
    }
  }
  const setActive = (sel, attr, val) => document.querySelectorAll(sel).forEach(b => b.classList.toggle('active', b.dataset[attr] === val));
  setActive('.rule-btn', 'rule', ruleMode); setActive('.mode-btn', 'mode', controlMode); setActive('.opp-btn', 'opp', oppMode); setActive('.diff-btn', 'diff', difficultyKey); setActive('.map-btn', 'map', mapChoice); setActive('.skin-btn', 'skin', skinChoice);
  document.querySelectorAll('.size-btn').forEach(b => b.classList.toggle('active', b.dataset.cols === '8' && b.dataset.rows === '10'));
  syncToggles(); initRound(); syncRoomState(true);
}

function isChessMoveLegal(p, gx, gz) {
  const { cols, rows } = boardSys.getMetrics();
  if (gx < 0 || gx >= cols || gz < 0 || gz >= rows || (gx === p.gx && gz === p.gz)) return false;
  const occ = findPieceAtCell(gx, gz, p);
  if (occ && occ.team === p.team) return false;
  const dx = gx - p.gx, dz = gz - p.gz, adx = Math.abs(dx), adz = Math.abs(dz);
  if (p.type === 'pawn') {
    const dir = p.team === 0 ? -1 : 1, startRow = p.team === 0 ? rows - 2 : 1;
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
  p.type = 'queen'; p.maxHp = SPECS.queen.hp; p.hp = Math.max(p.hp, SPECS.queen.hp); p.dmgOut = SPECS.queen.dmgOut;
  boardGroup.remove(p.mesh); const b = buildPieceMesh('queen', p.team, currentSkinKey);
  p.mesh = b.group; p.parts = b.parts; p.hpPivot = b.hpPivot; p.fill = b.fill; p.fillMat = b.fillMat;
  p.mesh.position.set(p.x, p.y, p.z); boardGroup.add(p.mesh);
  fx.spawnSoftFX(p.x, p.z, 1.9, currentMapKey, currentSkinKey); fx.playSound('break', 0.75, p.mass, currentSkinKey);
}
function executeChessMove(p, gx, gz, fromRemote = false) {
  syncPieceGridCoords(p);
  const fromGx = p.gx, fromGz = p.gz;
  const target = findPieceAtCell(gx, gz, p);
  const pos = gridToWorld(gx, gz), dx = pos.x - p.x, dz = pos.z - p.z, dist = Math.hypot(dx, dz) || 1, nx = dx / dist, nz = dz / dist;
  p.gx = gx; p.gz = gz;
  const ramBoost = p.type === 'rook' ? 14.5 : (p.type === 'queen' ? 12.2 : 8.8);
  p.vx = nx * Math.min(26, dist * 2.3 + ramBoost); p.vz = nz * Math.min(26, dist * 2.3 + ramBoost);
  p.vRotY += (Math.random() - 0.5) * (p.type === 'rook' ? 15 : 9); p.vTiltX += nz * (p.type === 'rook' ? 4.6 : 2.5); p.vTiltZ -= nx * (p.type === 'rook' ? 4.6 : 2.5);
  if (target && target.team !== p.team) {
    hitstop = Math.max(hitstop, p.type === 'rook' ? 0.06 : 0.03);
    boardDip = Math.max(boardDip, p.type === 'rook' ? 0.22 : 0.12);
    triggerCinemaImpact(pos.x, pos.z, p.type === 'rook' || target.type === 'king');
    fx.spawnSoftFX(pos.x, pos.z, p.type === 'rook' ? 1.8 : 1.4, currentMapKey, currentSkinKey);
    stampBoardThrottled(pos.x, pos.z, p.type === 'rook' ? 0.95 : 0.72, true, currentSkinKey, performance.now());
    shatterPiece(target, nx, nz);
  } else fx.playSound('clack', 0.58, p.mass, currentSkinKey);
  promotePawnIfNeeded(p);
  if (!multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
  if (!fromRemote && onlineActive) net.sendMove({ kind: 'chess', fromGx, fromGz, toGx: gx, toGz: gz });
}

const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
let activePiece = null, pullStart = { x: 0, y: 0 }, pullCur = { x: 0, y: 0 }, lastHit = null, lastTimePtr = 0, throwVx = 0, throwVz = 0;

function rayToBoard(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1; pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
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
function isSideInvertedForPull() { return onlineActive && myNetTeam === 1; }

renderer.domElement.addEventListener('pointerdown', (e) => {
  initGyroAlways(); fx.ensureAudio();
  if (menuEl && !menuEl.classList.contains('hidden')) return;
  if (tutorialActive || gameOver) return;
  if (controlMode !== 'free' && ((oppMode === 'bot' && turn === 1) || (!multiMoveEnabled && waitingTurn))) return;
  const hit = rayToBoard(e.clientX, e.clientY); if (!hit) return;
  const { boardW, boardD, halfW, halfD, cols, rows } = boardSys.getMetrics();
  if (ruleMode === 'chess') {
    const gx = Math.max(0, Math.min(cols - 1, Math.floor((hit.x + halfW) / (boardW / cols))));
    const gz = Math.max(0, Math.min(rows - 1, Math.floor((hit.z + halfD) / (boardD / rows))));
    for (const p of pieces) if (p.alive && !p.falling) syncPieceGridCoords(p);
    const own = pieces.find(p => p.alive && !p.falling && canControlTeam(p.team) && p.gx === gx && p.gz === gz);
    if (own && own !== selectedChessPiece) {
      selectedChessPiece = own; selectRing.visible = true; selectRing.position.set(own.x, 0.08, own.z);
      if (skillBadge) { skillBadge.textContent = SPECS[own.type].name + ' · выбери клетку'; skillBadge.style.opacity = '1'; }
      return;
    }
    if (selectedChessPiece && isChessMoveLegal(selectedChessPiece, gx, gz)) {
      executeChessMove(selectedChessPiece, gx, gz);
      selectedChessPiece = null; selectRing.visible = false; if (skillBadge) skillBadge.style.opacity = '0';
      return;
    }
    selectedChessPiece = null; selectRing.visible = false; if (skillBadge) skillBadge.style.opacity = '0';
    return;
  }
  let best = null, bestD = 1.85;
  for (const p of pieces) { if (!p.alive || p.falling || !canControlTeam(p.team)) continue; const d = Math.hypot(hit.x - p.x, hit.z - p.z); if (d < bestD) { best = p; bestD = d; } }
  if (!best) return;
  activePiece = best; selectRing.visible = true; selectRing.position.set(best.x, 0.08, best.z);
  if (controlMode === 'pull') {
    pullStart = { x: e.clientX, y: e.clientY }; pullCur = { ...pullStart };
    if (skillBadge) { skillBadge.textContent = SPECS[best.type].name + ' · тяни и отпусти'; skillBadge.style.opacity = '1'; }
  } else {
    best.grabbed = true; best.vx = 0; best.vz = 0; best.targetX = best.x; best.targetZ = best.z;
    lastHit = hit.clone(); lastTimePtr = performance.now(); throwVx = 0; throwVz = 0;
    if (skillBadge) { skillBadge.textContent = SPECS[best.type].name; skillBadge.style.opacity = '1'; }
  }
});

window.addEventListener('pointermove', (e) => {
  if (!activePiece || ruleMode === 'chess') return;
  const { halfW, halfD } = boardSys.getMetrics();
  selectRing.position.set(activePiece.x, 0.08, activePiece.z);
  if (controlMode === 'pull') {
    pullCur = { x: e.clientX, y: e.clientY };
    let dx = pullStart.x - e.clientX, dz = pullStart.y - e.clientY;
    if (isSideInvertedForPull()) { dx = -dx; dz = -dz; }
    const ratio = Math.min(1, Math.hypot(dx, dz) / 160);
    if (powerBarWrap) powerBarWrap.style.opacity = ratio > 0.08 ? '1' : '0';
    if (powerBar) powerBar.style.width = `${Math.round(ratio * 100)}%`;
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
  const p = activePiece; activePiece = null; selectRing.visible = false;
  if (skillBadge) skillBadge.style.opacity = '0';
  if (powerBarWrap) powerBarWrap.style.opacity = '0';
  for (const d of trajDots) d.visible = false; knightAimGroup.visible = false;
  const { halfW, halfD } = boardSys.getMetrics();
  if (controlMode === 'pull') {
    let dx = pullStart.x - pullCur.x, dz = pullStart.y - pullCur.y;
    if (isSideInvertedForPull()) { dx = -dx; dz = -dz; }
    const px = Math.hypot(dx, dz);
    if (px < 16) { p.grabbed = false; return; }
    const ratio = Math.min(1, px / 160); combo = 0;
    if (p.type === 'knight') {
      const { endX, endZ } = computeKnightL(p, dx, dz, ratio);
      p.isKnightJump = true; p.jumpPhase = 0; p.jumpStartX = p.x; p.jumpStartZ = p.z;
      p.jumpEndX = Math.max(-halfW + p.r, Math.min(halfW - p.r, endX)); p.jumpEndZ = Math.max(-halfD + p.r, Math.min(halfD - p.r, endZ));
      if (onlineActive) net.sendMove({ kind: 'pull', team: p.team, pieceType: p.type, x: p.x, z: p.z, isKnightJump: true, jumpEndX: p.jumpEndX, jumpEndZ: p.jumpEndZ });
    } else {
      const dist = px || 1, mul = p.type === 'rook' ? 1.32 : 1.16;
      p.vx = (dx / dist) * ratio * p.speed * mul; p.vz = (dz / dist) * ratio * p.speed * mul; p.vRotY += (Math.random() - 0.5) * ratio * 11;
      if (onlineActive) net.sendMove({ kind: 'pull', team: p.team, pieceType: p.type, x: p.x, z: p.z, isKnightJump: false, vx: p.vx, vz: p.vz, vRotY: p.vRotY });
    }
    fx.playSound('clack', 0.55, p.mass, currentSkinKey);
    if (!multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
    return;
  }
  p.grabbed = false; lastHit = null; const spd = Math.hypot(throwVx, throwVz), sc = spd > p.maxThrow ? p.maxThrow / spd : 1;
  p.vx = throwVx * sc * 0.92; p.vz = throwVz * sc * 0.92; p.vRotY += (Math.random() - 0.5) * 7;
  if (controlMode !== 'free' && !multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
};
window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);

const bindClick = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
document.querySelectorAll('.rule-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.rule-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); ruleMode = b.dataset.rule; initRound(); syncRoomState(true); });
document.querySelectorAll('.mode-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.mode-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); controlMode = b.dataset.mode; updateUI(); syncRoomState(true); });
document.querySelectorAll('.opp-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.opp-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); oppMode = b.dataset.opp; updateUI(); syncRoomState(true); });
document.querySelectorAll('.map-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.map-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); mapChoice = b.dataset.map; resolveThemeForRound(); initRound(); syncRoomState(true); });
document.querySelectorAll('.skin-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.skin-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); skinChoice = b.dataset.skin; initRound(); syncRoomState(true); });
document.querySelectorAll('.size-btn').forEach(b => b.onclick = () => { document.querySelectorAll('.size-btn').forEach(x => x.classList.remove('active')); b.classList.add('active'); if (document.getElementById('cfgCols')) document.getElementById('cfgCols').value = b.dataset.cols; if (document.getElementById('cfgRows')) document.getElementById('cfgRows').value = b.dataset.rows; initRound(); syncRoomState(true); });
for (const id of ['cfgCols', 'cfgRows', 'cfgScale', 'wQueen', 'wRook', 'wKnight', 'wBishop', 'wPawn', 'bQueen', 'bRook', 'bKnight', 'bBishop', 'bPawn']) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('change', () => { initRound(); syncRoomState(true); });
}

bindClick('btnNetConnect', () => net.connect(netRoomInput?.value, netWsInput?.value));
bindClick('btnNetCopy', () => {
  const link = net.buildInviteLink();
  if (netRoomInput) netRoomInput.value = net.getRoomId();
  navigator.clipboard?.writeText(link).catch(() => {});
  if (netStatusEl) netStatusEl.textContent = `Ссылка скопирована: ${link}`;
});

if (btnToggleHp) btnToggleHp.onclick = () => { showHpBars = !showHpBars; syncToggles(); syncRoomState(true); };
if (btnToggleCinema) btnToggleCinema.onclick = () => { cinemaMode = !cinemaMode; if (!cinemaMode) { slowMoTimer = 0; cineZoom = 0; } syncToggles(); syncRoomState(true); };
bindClick('btnResetMenu', resetMenuToDefault);
bindClick('btnMenuFlip', () => { manualYaw = (manualYaw + Math.PI) % (Math.PI * 2); });
bindClick('btnMenuFs', async () => { menuEl?.classList.add('hidden'); document.body.classList.remove('menu-open'); document.body.classList.add('cinema'); try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); } catch (_) {} });
if (btnSound) btnSound.onclick = () => { const nextMuted = !fx.isMuted(); fx.setMuted(nextMuted); btnSound.textContent = nextMuted ? '🔇' : '🔊'; btnSound.classList.toggle('active', !nextMuted); if (!nextMuted) fx.playSound('clack', 0.5, 1.8, currentSkinKey); };
bindClick('btnFlipBoard', () => { manualYaw = (manualYaw + Math.PI) % (Math.PI * 2); });
bindClick('btnPlay', () => { fx.ensureAudio(); endTutorial(); menuEl?.classList.add('hidden'); document.body.classList.remove('menu-open'); initRound(); syncRoomState(true); });
bindClick('btnMenu', () => { endTutorial(); if (overlay) overlay.style.display = 'none'; gameOver = false; menuEl?.classList.remove('hidden'); document.body.classList.add('menu-open'); });
bindClick('btnOverlayMenu', () => { if (overlay) overlay.style.display = 'none'; gameOver = false; menuEl?.classList.remove('hidden'); document.body.classList.add('menu-open'); });
bindClick('btnReset', () => { if (overlay) overlay.style.display = 'none'; initRound(); });
bindClick('btnAgain', () => { if (overlay) overlay.style.display = 'none'; initRound(); });
bindClick('btnFs', async () => { document.body.classList.add('cinema'); try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); } catch (_) {} });
bindClick('exitCinema', async () => { document.body.classList.remove('cinema'); try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (_) {} });

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.033, (now - lastTime) / 1000); lastTime = now;
  if (hitstop > 0) { hitstop -= rawDt; camShake *= Math.pow(0.05, rawDt); renderer.render(scene, camera); return; }
  if (slowMoTimer > 0) slowMoTimer = Math.max(0, slowMoTimer - rawDt);

  const duo = isDuoMode();
  const activeSide = onlineActive && myNetTeam !== null ? (turn === myNetTeam ? 1 : -1) : (turn === 0 ? 1 : -1);
  const targetLift = duo ? activeSide : 0;
  sideLift += (targetLift - sideLift) * (1 - Math.exp(-rawDt * 6.0));

  const timeMul = (cinemaMode && slowMoTimer > 0 && !tutorialActive) ? slowMoScale : 1;
  const dt = rawDt * timeMul;

  sky.uniforms.uTime.value += rawDt;
  impactLight.intensity *= Math.pow(0.002, rawDt);
  boardSys.updateAmbient(dt);

  boardDip *= Math.pow(0.015, rawDt);
  parallaxX += (targetParallaxX - parallaxX) * Math.min(1, rawDt * 6);
  parallaxZ += (targetParallaxZ - parallaxZ) * Math.min(1, rawDt * 6);
  boardGroup.position.y = -boardDip + Math.max(0, sideLift) * 0.22;
  boardGroup.rotation.set(parallaxZ - sideLift * 0.12, manualYaw, parallaxX);

  if (activePiece && activePiece.grabbed && activePiece.alive) {
    const k = Math.min(1, dt * activePiece.grip);
    activePiece.x += (activePiece.targetX - activePiece.x) * k; activePiece.z += (activePiece.targetZ - activePiece.z) * k; activePiece.y += (0.5 - activePiece.y) * Math.min(1, dt * 10);
  }
  for (const p of pieces) {
    if (!p.alive || p.falling || !p.isKnightJump) continue;
    p.jumpPhase += dt * 1.55; const t = Math.min(1, p.jumpPhase);
    p.x = p.jumpStartX + (p.jumpEndX - p.jumpStartX) * t; p.z = p.jumpStartZ + (p.jumpEndZ - p.jumpStartZ) * t; p.y = Math.sin(t * Math.PI) * 3.4;
    if (Math.random() < 0.35) fx.spawnTrail(p.x, p.y, p.z, 0.9, currentMapKey, currentSkinKey);
    if (t >= 1) { p.isKnightJump = false; p.y = 0; fx.spawnSoftFX(p.x, p.z, 1.4, currentMapKey, currentSkinKey); stampBoardThrottled(p.x, p.z, 0.7, true, currentSkinKey, now); fx.playSound('break', 0.9, p.mass, currentSkinKey); triggerCinemaImpact(p.x, p.z, false); }
  }

  const { halfW, halfD, cols, rows } = boardSys.getMetrics();
  const mapCfg = MAPS[currentMapKey] || MAPS.classic, subSteps = 2, subDt = dt / subSteps; let moving = 0, speedSum = 0;
  for (let s = 0; s < subSteps; s++) {
    for (const p of pieces) {
      if (!p.alive || p.falling || p.grabbed || p.isKnightJump) continue;
      p.x += p.vx * subDt; p.z += p.vz * subDt;
      const damp = Math.min(0.45, p.damp * mapCfg.dampMul); p.vx *= Math.pow(damp, subDt); p.vz *= Math.pow(damp, subDt);

      const fallSp = 2.4 + p.mass * 0.35;
      if (p.x - p.r < -halfW - 0.12) {
        if (Math.abs(p.vx) > fallSp || ruleMode !== 'chess') startEdgeFall(p, -1, p.vz ? Math.sign(p.vz) : 0);
        else { p.x = -halfW + p.r; p.vx = Math.abs(p.vx) * p.bounce; p.vRotY += 3.2; }
      }
      if (p.x + p.r > halfW + 0.12) {
        if (Math.abs(p.vx) > fallSp || ruleMode !== 'chess') startEdgeFall(p, 1, p.vz ? Math.sign(p.vz) : 0);
        else { p.x = halfW - p.r; p.vx = -Math.abs(p.vx) * p.bounce; p.vRotY -= 3.2; }
      }
      if (p.z + p.r > halfD + 0.14) {
        if (p.vz > fallSp || ruleMode !== 'chess') startEdgeFall(p, p.vx ? Math.sign(p.vx) : 0, 1);
        else { p.z = halfD - p.r; p.vz = 0; }
      }
      if (p.z - p.r < -halfD - 0.14) {
        if (p.vz < -fallSp || ruleMode !== 'chess') startEdgeFall(p, p.vx ? Math.sign(p.vx) : 0, -1);
        else { p.z = -halfD + p.r; p.vz = 0; }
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
            const imp = Math.min(14.5, -(1 + Math.min(a.bounce, b.bounce) * 0.62) * vn / (1 / a.mass + 1 / b.mass) * mapCfg.scatterMul);
            if (!a.grabbed) { a.vx -= (imp / a.mass) * nx * 0.78; a.vz -= (imp / a.mass) * nz * 0.78; a.vTiltX += nz * Math.min(4.8, Math.abs(vn) * 0.44); a.vTiltZ -= nx * Math.min(4.8, Math.abs(vn) * 0.44); a.vRotY += (nx - nz) * Math.min(6, Math.abs(vn) * 0.5); }
            if (!b.grabbed) { b.vx += (imp / b.mass) * nx * 0.78; b.vz += (imp / b.mass) * nz * 0.78; a.vTiltX -= nz * Math.min(4.8, Math.abs(vn) * 0.44); b.vTiltZ += nx * Math.min(4.8, Math.abs(vn) * 0.44); b.vRotY -= (nx - nz) * Math.min(6, Math.abs(vn) * 0.5); }
            if (s === 0 && Math.abs(vn) > 2.0) {
              const cx = (a.x + b.x) * 0.5, cz = (a.z + b.z) * 0.5, heavy = Math.abs(vn) > 6.0;
              if (heavy) triggerCinemaImpact(cx, cz, false);
              fx.spawnSoftFX(cx, cz, Math.min(1.5, Math.abs(vn) / 8.5), currentMapKey, currentSkinKey);
              fx.spawnShard(cx, 0.3, cz, a.team, nx, nz, heavy ? 4 : 2, heavy ? 1.1 : 0.8, currentSkinKey);
              if (heavy) stampBoardThrottled(cx, cz, 0.68, true, currentSkinKey, now);
              fx.playSound('clack', Math.min(1, Math.abs(vn) / 10), Math.max(a.mass, b.mass), currentSkinKey);
              camShake = Math.max(camShake, Math.min(0.45, Math.abs(vn) / 22));
              if (a.team !== b.team) {
                a.hp -= Math.abs(vn) * 2.5 * (b.mass / a.mass) * b.dmgOut; b.hp -= Math.abs(vn) * 2.5 * (a.mass / b.mass) * a.dmgOut;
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
    if (p.falling) {
      p.vy -= 38 * dt;
      p.x += p.vx * dt * 0.82; p.z += p.vz * dt * 0.82; p.y += p.vy * dt;
      p.tiltX = Math.max(-1.45, Math.min(1.45, p.tiltX + p.fallRotX * dt));
      p.tiltZ = Math.max(-1.45, Math.min(1.45, p.tiltZ + p.fallRotZ * dt));
      p.mesh.position.set(p.x, p.y, p.z); p.mesh.rotation.set(p.tiltX, p.rotY, p.tiltZ);
      if (p.y < -9) { p.alive = false; p.mesh.visible = false; }
      continue;
    }
    const sp = Math.hypot(p.vx, p.vz); speedSum += sp;
    if (sp > 4.6 && Math.random() < 0.25) fx.spawnTrail(p.x, p.y, p.z, Math.min(1, sp / 12), currentMapKey, currentSkinKey);
    if (sp > 3.0 && now - lastSkidTime > 65 && Math.hypot(p.x - p.lastSkidX, p.z - p.lastSkidZ) > 0.65) {
      lastSkidTime = now; boardSys.stampSkid(p.lastSkidX, p.lastSkidZ, p.x, p.z, currentSkinKey);
      p.lastSkidX = p.x; p.lastSkidZ = p.z;
    }
    if (sp < 0.18 && !p.grabbed) { p.vx = 0; p.vz = 0; } else if (!p.grabbed) moving++;
    if (!p.grabbed && !p.isKnightJump && p.y > 0) p.y = Math.max(0, p.y - 12 * dt);
    p.vTiltX += (-p.tiltX * 36 - p.vTiltX * 8) * dt; p.vTiltZ += (-p.tiltZ * 36 - p.vTiltZ * 8) * dt;
    p.tiltX = Math.max(-0.36, Math.min(0.36, p.tiltX + p.vTiltX * dt)); p.tiltZ = Math.max(-0.36, Math.min(0.36, p.tiltZ + p.vTiltZ * dt));
    p.rotY += p.vRotY * dt; p.vRotY *= Math.pow(0.08, dt); p.mesh.position.set(p.x, p.y, p.z); p.mesh.rotation.set(p.tiltX, p.rotY, p.tiltZ);
    if (p.hpPivot.visible) p.hpPivot.lookAt(camera.position);
  }
  fx.updateScrapeSound(speedSum); fx.updateFx(dt, currentSkinKey);

  if (!gameOver && !tutorialActive && (!menuEl || menuEl.classList.contains('hidden'))) {
    const k0 = pieces.some(p => p.alive && p.team === 0 && p.type === 'king'), k1 = pieces.some(p => p.alive && p.team === 1 && p.type === 'king');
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

  if (controlMode !== 'free' && !multiMoveEnabled && !tutorialActive && waitingTurn && !gameOver && !activePiece) {
    turnTimer += dt;
    if ((moving === 0 && !anyFalling) || turnTimer > 1.35) {
      waitingTurn = false; turnTimer = 0; turn = 1 - turn;
      botTimer = turn === 1 ? diff.thinkDelay : 0; botStuckTimer = 0;
      if (turn === 0) botTurnDone = false;
      updateUI();
    }
  }

  if (controlMode !== 'free' && !tutorialActive && !onlineActive && oppMode === 'bot' && turn === 1 && !gameOver && !activePiece && !waitingTurn && !botTurnDone) {
    botTimer -= dt; botStuckTimer += dt;
    if ((botTimer <= 0 && moving === 0 && !anyFalling) || botStuckTimer > 3.2) {
      botTurnDone = true; botStuckTimer = 0; botTimer = 999;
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
            let pick = candidates[Math.floor(Math.random() * candidates.length)];
            if (Math.random() > diff.chessRandom) {
              pick = candidates.reduce((best, cur) => {
                const occ = findPieceAtCell(cur[0], cur[1], s);
                const scoreCur = (occ && occ.team !== s.team ? (occ.type === 'king' ? 120 : 35) : 0) - (king ? Math.hypot(gridToWorld(cur[0], cur[1]).x - king.x, gridToWorld(cur[0], cur[1]).z - king.z) : 0);
                const occB = findPieceAtCell(best[0], best[1], s);
                const scoreBest = (occB && occB.team !== s.team ? (occB.type === 'king' ? 120 : 35) : 0) - (king ? Math.hypot(gridToWorld(best[0], best[1]).x - king.x, gridToWorld(best[0], best[1]).z - king.z) : 0);
                return scoreCur > scoreBest ? cur : best;
              }, pick);
            }
            executeChessMove(s, pick[0], pick[1]);
          } else {
            const t = king || users[Math.floor(Math.random() * users.length)];
            const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz) || 1;
            const sp = Math.min(s.maxThrow, 14.5 * diff.powerMul);
            s.vx = (dx / d) * sp; s.vz = (dz / d) * sp;
            if (!multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
          }
        } else {
          const targetPool = (king && Math.random() < diff.aimKingChance) ? [king] : users;
          const t = targetPool[Math.floor(Math.random() * targetPool.length)];
          const dx = t.x - s.x + (Math.random() - 0.5) * diff.jitter;
          const dz = t.z - s.z + (Math.random() - 0.5) * diff.jitter;
          const d = Math.hypot(dx, dz) || 1;
          const sp = Math.min(s.maxThrow, (11.5 + Math.random() * 6.0) * diff.powerMul);
          s.vx = (dx / d) * sp; s.vz = (dz / d) * sp; s.vRotY += (Math.random() - 0.5) * 7;
          if (!multiMoveEnabled) { waitingTurn = true; turnTimer = 0; }
        }
      } else { waitingTurn = false; turn = 0; botTurnDone = false; updateUI(); }
    }
  } else { botStuckTimer = 0; }

  const aspect = window.innerWidth / window.innerHeight;
  if (tutorialActive && TUT_STEPS[tutorialIdx]?.cam) {
    camera.up.set(0, 1, 0);
    const c = TUT_STEPS[tutorialIdx].cam, driftX = Math.sin(now * 0.00055) * 0.85;
    _tmpVecA.set(c.pos[0] + driftX, c.pos[1], c.pos[2]);
    _tmpVecB.set(c.look[0], c.look[1], c.look[2]);
    tutCamPos.lerp(_tmpVecA, Math.min(1, rawDt * 2.8));
    tutCamLook.lerp(_tmpVecB, Math.min(1, rawDt * 2.8));
    camera.position.copy(tutCamPos); camera.lookAt(tutCamLook);
  } else {
    camera.up.set(0, 1, 0);
    let targetZoom = 0, targetLookX = 0, targetLookZ = 0.25;
    if (cinemaMode) {
      if (activePiece && activePiece.alive) { targetZoom = 1.6; targetLookX = activePiece.x * 0.25; targetLookZ = activePiece.z * 0.25; }
      else if (slowMoTimer > 0) { targetZoom = cineZoom; targetLookX = cineFocusX; targetLookZ = cineFocusZ; }
    }
    const lerpZoom = 1 - Math.exp(-rawDt * 4.5), lerpLook = 1 - Math.exp(-rawDt * 5.5);
    cineZoom += (targetZoom - cineZoom) * lerpZoom;
    cineLookX += (targetLookX - cineLookX) * lerpLook;
    cineLookZ += (targetLookZ - cineLookZ) * lerpLook;
    if (slowMoTimer <= 0) cineZoom *= Math.pow(0.25, rawDt);

    camShake *= Math.pow(0.03, rawDt); camPushX *= Math.pow(0.04, rawDt); camPushZ *= Math.pow(0.04, rawDt);
    const shakeAmp = camShake * (slowMoTimer > 0 ? 0.22 : 0.55);
    _tmpVecA.set((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp * 0.6, (Math.random() - 0.5) * shakeAmp * 0.7);
    shakeVec.lerp(_tmpVecA, 1 - Math.exp(-rawDt * 18));

    const isPortrait = aspect < 0.72;
    const distCam = (isPortrait ? 19.2 : 16.4) - cineZoom;
    const lowAngle = cinemaMode && slowMoTimer > 0 ? 0.56 : 0.66;
    const heightMul = isPortrait ? 1.04 : 0.92;
    const sideDir = onlineActive && myNetTeam === 1 ? -1 : 1;

    _tmpVecA.set(camPushX * 0.35 + cineLookX * 0.32 + shakeVec.x, distCam * heightMul + shakeVec.y, distCam * lowAngle * sideDir + camPushZ * 0.35 + cineLookZ * 0.28 + shakeVec.z);
    _tmpVecB.set(cineLookX * 0.8, 0.15, cineLookZ * 0.8);

    cineCamPos.lerp(_tmpVecA, 1 - Math.exp(-rawDt * 6.5));
    cineCamLook.lerp(_tmpVecB, 1 - Math.exp(-rawDt * 8.0));

    camera.position.copy(cineCamPos); camera.lookAt(cineCamLook);
    tutCamPos.copy(camera.position); tutCamLook.copy(cineCamLook);
  }
  renderer.render(scene, camera);
}

try {
  ensureExtraControls();
  if (netWsInput) netWsInput.value = net.getWsUrl();
  const qRoom = new URLSearchParams(location.search).get('room');
  if (qRoom && netRoomInput) netRoomInput.value = qRoom;
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
  initRound();
  requestAnimationFrame(animate);
} catch (err) {
  showFatalError(err);
}
