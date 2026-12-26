import * as THREE from 'three';
import { HALF_W, HALF_D, MAPS } from './config.js';
import { makePieceMaterial } from './pieces.js';

function makeRadialTex(innerColor, midColor) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, innerColor); g.addColorStop(0.5, midColor); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createFxAudio(boardGroup, impactLight) {
  const smokeTex = makeRadialTex('rgba(241,245,249,0.72)', 'rgba(148,163,184,0.25)');
  const frostTex = makeRadialTex('rgba(224,242,254,0.92)', 'rgba(56,189,248,0.34)');
  const emberTex = makeRadialTex('rgba(254,215,170,0.98)', 'rgba(239,68,68,0.52)');
  const ringTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 34, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.62, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();

  let audioCtx = null, noiseBuf = null, scrapeGain = null, scrapeFilter = null;
  let muted = false;

  function ensureAudio() {
    if (muted) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    if (!noiseBuf && audioCtx) {
      noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.65, audioCtx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.22));
      const src = audioCtx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      scrapeFilter = audioCtx.createBiquadFilter(); scrapeFilter.type = 'bandpass'; scrapeFilter.frequency.value = 680; scrapeFilter.Q.value = 2.1;
      scrapeGain = audioCtx.createGain(); scrapeGain.gain.value = 0;
      src.connect(scrapeFilter); scrapeFilter.connect(scrapeGain); scrapeGain.connect(audioCtx.destination); src.start();
    }
    return audioCtx;
  }

  function setMuted(v) {
    muted = !!v;
    if (muted && scrapeGain && audioCtx) scrapeGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.02);
    return muted;
  }
  function isMuted() { return muted; }

  function playSound(kind, intensity, mass, skin) {
    if (muted) return;
    try {
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime, k = Math.max(0.14, Math.min(1, intensity));
      const sub = ctx.createOscillator(), subGain = ctx.createGain();
      sub.type = 'sine';
      const baseFreq = skin === 'ice' ? 520 : (kind === 'break' ? 155 : 128);
      sub.frequency.setValueAtTime(baseFreq / Math.max(0.7, Math.min(1.45, mass / 2.2)), now);
      sub.frequency.exponentialRampToValueAtTime(22, now + (kind === 'break' ? 0.36 : 0.24));
      subGain.gain.setValueAtTime(0.75 * k, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'break' ? 0.38 : 0.26));
      sub.connect(subGain); subGain.connect(ctx.destination); sub.start(now); sub.stop(now + 0.4);

      const stone = ctx.createOscillator(), stoneGain = ctx.createGain();
      stone.type = kind === 'break' ? 'sawtooth' : 'triangle';
      stone.frequency.setValueAtTime((kind === 'skill' ? 760 : 480) + k * 640, now);
      stone.frequency.exponentialRampToValueAtTime(64, now + 0.17);
      stoneGain.gain.setValueAtTime(0.45 * k, now);
      stoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      stone.connect(stoneGain); stoneGain.connect(ctx.destination); stone.start(now); stone.stop(now + 0.19);

      if (noiseBuf && (kind === 'break' || kind === 'hazard')) {
        const nSrc = ctx.createBufferSource(); nSrc.buffer = noiseBuf;
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.35 * k, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        nSrc.connect(nGain); nGain.connect(ctx.destination); nSrc.start(now); nSrc.stop(now + 0.29);
      }
    } catch (_) {}
  }

  function updateScrapeSound(speedSum) {
    if (muted || !audioCtx || !scrapeGain || !scrapeFilter) return;
    const target = Math.min(0.2, Math.max(0, (speedSum - 4.5) * 0.0055));
    scrapeGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.04);
    scrapeFilter.frequency.setTargetAtTime(520 + Math.min(1900, speedSum * 56), audioCtx.currentTime, 0.05);
  }

  const vfxList = [], MAX_VFX = 130;
  function spawnSoftFX(x, z, power, mapKey, skin) {
    const col = (MAPS[mapKey] || MAPS.classic).fx;
    impactLight.position.set(x, 1.9, z); impactLight.color.setHex(col); impactLight.intensity = Math.min(10, 4.2 + power * 3.4);
    if (vfxList.length < MAX_VFX) {
      const wMat = new THREE.MeshBasicMaterial({ map: ringTex, color: col, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const wave = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), wMat);
      wave.rotation.x = -Math.PI / 2; wave.position.set(x, 0.12, z); boardGroup.add(wave);
      vfxList.push({ mesh: wave, mat: wMat, type: 'wave', life: 0.44, maxLife: 0.44, maxScale: 1.8 + power * 2.1 });
    }
    const puffs = Math.min(10, 4 + Math.round(power * 3.5));
    for (let i = 0; i < puffs && vfxList.length < MAX_VFX; i++) {
      const a = Math.random() * Math.PI * 2, spd = 1.6 + Math.random() * 3.2 * power;
      const tex = skin === 'ice' ? frostTex : ((skin === 'ash' || mapKey === 'ash') ? emberTex : smokeTex);
      const colP = skin === 'ice' ? 0xbae6fd : ((skin === 'ash' || mapKey === 'ash') ? 0xfb923c : (mapKey === 'minecraft' ? 0x4ade80 : 0xe2e8f0));
      const sMat = new THREE.SpriteMaterial({ map: tex, color: colP, transparent: true, opacity: 0.65, depthWrite: false });
      const sp = new THREE.Sprite(sMat); sp.position.set(x, 0.38, z); const sz = 0.95 + Math.random() * 1.05; sp.scale.setScalar(sz);
      boardGroup.add(sp); vfxList.push({ mesh: sp, mat: sMat, type: 'smoke', vx: Math.cos(a) * spd, vy: 1.2 + Math.random() * 1.6, vz: Math.sin(a) * spd, life: 0.58, maxLife: 0.58 });
    }
  }

  function spawnTrail(x, y, z, power, mapKey, skin) {
    if (vfxList.length >= MAX_VFX) return;
    const col = (MAPS[mapKey] || MAPS.classic).fx;
    const sMat = new THREE.SpriteMaterial({ map: skin === 'ice' ? frostTex : smokeTex, color: col, transparent: true, opacity: 0.5 * power, depthWrite: false, blending: THREE.AdditiveBlending });
    const sp = new THREE.Sprite(sMat); sp.position.set(x, y + 0.34, z); const sz = 0.85 + power * 0.7; sp.scale.setScalar(sz);
    boardGroup.add(sp); vfxList.push({ mesh: sp, mat: sMat, type: 'trail', vx: 0, vy: 0.28, vz: 0, life: 0.26, maxLife: 0.26 });
  }

  const shardGeo = new THREE.TetrahedronGeometry(0.28, 0);
  const flyingShards = [], restingShards = [], MAX_FLYING = 80, MAX_RESTING = 65;
  function spawnShard(x, y, z, team, dirX, dirZ, count, power, skin, customGeo = null) {
    const len = Math.hypot(dirX, dirZ) || 1, ndx = dirX / len, ndz = dirZ / len;
    const mat = makePieceMaterial(team, skin, 2);
    for (let i = 0; i < count; i++) {
      while (flyingShards.length >= MAX_FLYING) boardGroup.remove(flyingShards.shift().mesh);
      const m = new THREE.Mesh(customGeo || shardGeo, mat);
      m.scale.setScalar(customGeo ? 0.94 : (0.4 + Math.random() * 0.55));
      m.position.set(x, y + 0.38, z); m.castShadow = true; boardGroup.add(m);
      const ang = (Math.random() - 0.5) * Math.PI * 1.9, sp = (4.0 + Math.random() * 7.2) * power;
      flyingShards.push({ mesh: m, team, vx: (ndx * 0.65 + Math.cos(ang) * 0.45) * sp, vy: 4.2 + Math.random() * 6.4 * power, vz: (ndz * 0.65 + Math.sin(ang) * 0.45) * sp, rx: (Math.random() - 0.5) * 24, ry: (Math.random() - 0.5) * 24, rz: (Math.random() - 0.5) * 24, bounces: 0, life: 1.25 });
    }
  }
  function clearShards() {
    for (const s of flyingShards) boardGroup.remove(s.mesh); flyingShards.length = 0;
    for (const s of restingShards) boardGroup.remove(s); restingShards.length = 0;
  }
  function updateFx(dt, skin) {
    for (let i = flyingShards.length - 1; i >= 0; i--) {
      const d = flyingShards[i]; d.vy -= 26 * dt;
      d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
      if (d.mesh.position.y < 0.14 && Math.abs(d.mesh.position.x) <= HALF_W && Math.abs(d.mesh.position.z) <= HALF_D && d.bounces < 1) {
        d.mesh.position.y = 0.14; d.vy = Math.abs(d.vy) * 0.45; d.vx *= 0.65; d.vz *= 0.65; d.bounces++;
      } else if (d.bounces >= 1 && d.life < 0.55) {
        boardGroup.remove(d.mesh);
        const m = new THREE.Mesh(d.mesh.geometry, makePieceMaterial(d.team, skin, 1));
        m.position.set(d.mesh.position.x, 0.08, d.mesh.position.z); m.rotation.set(0.18, Math.random() * 6, 0.18); m.scale.copy(d.mesh.scale).multiplyScalar(0.85);
        boardGroup.add(m); restingShards.push(m);
        if (restingShards.length > MAX_RESTING) boardGroup.remove(restingShards.shift());
        flyingShards.splice(i, 1); continue;
      }
      d.mesh.rotation.x += d.rx * dt; d.mesh.rotation.y += d.ry * dt; d.mesh.rotation.z += d.rz * dt;
      d.life -= dt; if (d.life <= 0 || d.mesh.position.y < -14) { boardGroup.remove(d.mesh); flyingShards.splice(i, 1); }
    }
    for (let i = vfxList.length - 1; i >= 0; i--) {
      const v = vfxList[i]; v.life -= dt; const t = 1 - v.life / v.maxLife;
      if (v.type === 'wave') { v.mesh.scale.setScalar(1 + t * v.maxScale); v.mat.opacity = (1 - t) * 0.82; }
      else { v.mesh.position.x += v.vx * dt; v.mesh.position.y += v.vy * dt; v.mesh.position.z += v.vz * dt; v.mesh.scale.multiplyScalar(1 + dt * 1.45); v.mat.opacity = (1 - t) * (v.type === 'trail' ? 0.42 : 0.6); }
      if (v.life <= 0) { boardGroup.remove(v.mesh); v.mat.dispose(); vfxList.splice(i, 1); }
    }
  }

  return { smokeTex, frostTex, emberTex, ringTex, ensureAudio, setMuted, isMuted, playSound, updateScrapeSound, spawnSoftFX, spawnTrail, spawnShard, clearShards, updateFx };
}
