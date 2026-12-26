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
  const smokeTex = makeRadialTex('rgba(241,245,249,0.68)', 'rgba(148,163,184,0.24)');
  const frostTex = makeRadialTex('rgba(224,242,254,0.88)', 'rgba(56,189,248,0.3)');
  const emberTex = makeRadialTex('rgba(254,215,170,0.96)', 'rgba(239,68,68,0.45)');
  const ringTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 34, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.62, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();

  let audioCtx = null, noiseBuf = null, scrapeGain = null, scrapeFilter = null;
  function ensureAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (!noiseBuf) {
      noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.55, audioCtx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.18));
      const src = audioCtx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      scrapeFilter = audioCtx.createBiquadFilter(); scrapeFilter.type = 'bandpass'; scrapeFilter.frequency.value = 650; scrapeFilter.Q.value = 2.4;
      scrapeGain = audioCtx.createGain(); scrapeGain.gain.value = 0;
      src.connect(scrapeFilter); scrapeFilter.connect(scrapeGain); scrapeGain.connect(audioCtx.destination); src.start();
    }
  }
  function playSound(kind, intensity, mass, skin) {
    try {
      ensureAudio();
      const now = audioCtx.currentTime, k = Math.max(0.08, Math.min(1, intensity));
      const sub = audioCtx.createOscillator(), subGain = audioCtx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime((skin === 'ice' ? 450 : (kind === 'break' ? 138 : 112)) / Math.max(0.7, Math.min(1.4, mass / 2.2)), now);
      sub.frequency.exponentialRampToValueAtTime(20, now + 0.3);
      subGain.gain.setValueAtTime(0.6 * k, now); subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      sub.connect(subGain); subGain.connect(audioCtx.destination); sub.start(now); sub.stop(now + 0.34);

      const stone = audioCtx.createOscillator(), stoneGain = audioCtx.createGain();
      stone.type = kind === 'break' ? 'sawtooth' : 'triangle';
      stone.frequency.setValueAtTime(420 + k * 580, now); stone.frequency.exponentialRampToValueAtTime(58, now + 0.15);
      stoneGain.gain.setValueAtTime(0.36 * k, now); stoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      stone.connect(stoneGain); stoneGain.connect(audioCtx.destination); stone.start(now); stone.stop(now + 0.17);
    } catch (_) {}
  }
  function updateScrapeSound(speedSum) {
    if (!audioCtx || !scrapeGain || !scrapeFilter) return;
    const target = Math.min(0.16, Math.max(0, (speedSum - 5) * 0.0045));
    scrapeGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.04);
    scrapeFilter.frequency.setTargetAtTime(500 + Math.min(1800, speedSum * 52), audioCtx.currentTime, 0.05);
  }

  const vfxList = [], MAX_VFX = 100;
  function spawnSoftFX(x, z, power, mapKey, skin) {
    const col = MAPS[mapKey].fx;
    impactLight.position.set(x, 1.8, z); impactLight.color.setHex(col); impactLight.intensity = Math.min(8, 3.5 + power * 3);
    if (vfxList.length < MAX_VFX) {
      const wMat = new THREE.MeshBasicMaterial({ map: ringTex, color: col, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const wave = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), wMat);
      wave.rotation.x = -Math.PI / 2; wave.position.set(x, 0.11, z); boardGroup.add(wave);
      vfxList.push({ mesh: wave, mat: wMat, type: 'wave', life: 0.4, maxLife: 0.4, maxScale: 1.6 + power * 1.9 });
    }
    const puffs = Math.min(8, 3 + Math.round(power * 3));
    for (let i = 0; i < puffs && vfxList.length < MAX_VFX; i++) {
      const a = Math.random() * Math.PI * 2, spd = 1.5 + Math.random() * 2.8 * power;
      const sMat = new THREE.SpriteMaterial({ map: skin === 'ice' ? frostTex : (skin === 'ash' ? emberTex : smokeTex), color: skin === 'ice' ? 0xbae6fd : (skin === 'ash' ? 0xfb923c : 0xe2e8f0), transparent: true, opacity: 0.58, depthWrite: false });
      const sp = new THREE.Sprite(sMat); sp.position.set(x, 0.36, z); const sz = 0.9 + Math.random() * 0.95; sp.scale.setScalar(sz);
      boardGroup.add(sp); vfxList.push({ mesh: sp, mat: sMat, type: 'smoke', vx: Math.cos(a) * spd, vy: 1.0 + Math.random() * 1.4, vz: Math.sin(a) * spd, life: 0.54, maxLife: 0.54 });
    }
  }
  function spawnTrail(x, y, z, power, mapKey, skin) {
    if (vfxList.length >= MAX_VFX) return;
    const col = MAPS[mapKey].fx;
    const sMat = new THREE.SpriteMaterial({ map: skin === 'ice' ? frostTex : smokeTex, color: col, transparent: true, opacity: 0.46 * power, depthWrite: false, blending: THREE.AdditiveBlending });
    const sp = new THREE.Sprite(sMat); sp.position.set(x, y + 0.32, z); const sz = 0.8 + power * 0.65; sp.scale.setScalar(sz);
    boardGroup.add(sp); vfxList.push({ mesh: sp, mat: sMat, type: 'trail', vx: 0, vy: 0.25, vz: 0, life: 0.25, maxLife: 0.25 });
  }

  const shardGeo = new THREE.TetrahedronGeometry(0.28, 0);
  const flyingShards = [], restingShards = [], MAX_FLYING = 64, MAX_RESTING = 50;
  function spawnShard(x, y, z, team, dirX, dirZ, count, power, skin, customGeo = null) {
    const len = Math.hypot(dirX, dirZ) || 1, ndx = dirX / len, ndz = dirZ / len;
    const mat = makePieceMaterial(team, skin, 2);
    for (let i = 0; i < count; i++) {
      while (flyingShards.length >= MAX_FLYING) boardGroup.remove(flyingShards.shift().mesh);
      const m = new THREE.Mesh(customGeo || shardGeo, mat);
      m.scale.setScalar(customGeo ? 0.92 : (0.38 + Math.random() * 0.5));
      m.position.set(x, y + 0.35, z); m.castShadow = true; boardGroup.add(m);
      const ang = (Math.random() - 0.5) * Math.PI * 1.8, sp = (3.6 + Math.random() * 6.6) * power;
      flyingShards.push({ mesh: m, team, vx: (ndx * 0.6 + Math.cos(ang) * 0.4) * sp, vy: 3.8 + Math.random() * 5.8 * power, vz: (ndz * 0.6 + Math.sin(ang) * 0.4) * sp, rx: (Math.random() - 0.5) * 20, ry: (Math.random() - 0.5) * 20, rz: (Math.random() - 0.5) * 20, bounces: 0, life: 1.15 });
    }
  }
  function clearShards() {
    for (const s of flyingShards) boardGroup.remove(s.mesh); flyingShards.length = 0;
    for (const s of restingShards) boardGroup.remove(s); restingShards.length = 0;
  }
  function updateFx(dt, skin) {
    for (let i = flyingShards.length - 1; i >= 0; i--) {
      const d = flyingShards[i]; d.vy -= 25 * dt;
      d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
      if (d.mesh.position.y < 0.14 && Math.abs(d.mesh.position.x) <= HALF_W && Math.abs(d.mesh.position.z) <= HALF_D && d.bounces < 1) {
        d.mesh.position.y = 0.14; d.vy = Math.abs(d.vy) * 0.45; d.vx *= 0.65; d.vz *= 0.65; d.bounces++;
      } else if (d.bounces >= 1 && d.life < 0.5) {
        boardGroup.remove(d.mesh);
        const m = new THREE.Mesh(d.mesh.geometry, makePieceMaterial(d.team, skin, 1));
        m.position.set(d.mesh.position.x, 0.08, d.mesh.position.z); m.rotation.set(0.18, Math.random() * 6, 0.18); m.scale.copy(d.mesh.scale).multiplyScalar(0.85);
        boardGroup.add(m); restingShards.push(m);
        if (restingShards.length > MAX_RESTING) boardGroup.remove(restingShards.shift());
        flyingShards.splice(i, 1); continue;
      }
      d.mesh.rotation.x += d.rx * dt; d.mesh.rotation.y += d.ry * dt; d.mesh.rotation.z += d.rz * dt;
      d.life -= dt; if (d.life <= 0 || d.mesh.position.y < -13) { boardGroup.remove(d.mesh); flyingShards.splice(i, 1); }
    }
    for (let i = vfxList.length - 1; i >= 0; i--) {
      const v = vfxList[i]; v.life -= dt; const t = 1 - v.life / v.maxLife;
      if (v.type === 'wave') { v.mesh.scale.setScalar(1 + t * v.maxScale); v.mat.opacity = (1 - t) * 0.75; }
      else { v.mesh.position.x += v.vx * dt; v.mesh.position.y += v.vy * dt; v.mesh.position.z += v.vz * dt; v.mesh.scale.multiplyScalar(1 + dt * 1.4); v.mat.opacity = (1 - t) * (v.type === 'trail' ? 0.38 : 0.55); }
      if (v.life <= 0) { boardGroup.remove(v.mesh); v.mat.dispose(); vfxList.splice(i, 1); }
    }
  }

  return { smokeTex, frostTex, emberTex, ringTex, ensureAudio, playSound, updateScrapeSound, spawnSoftFX, spawnTrail, spawnShard, clearShards, updateFx };
}

