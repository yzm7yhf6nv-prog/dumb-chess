import * as THREE from 'three';
import { BOARD_W, BOARD_D, HALF_W, HALF_D, MAPS } from './config.js';

export function createBoardSystem(scene, ringTex, smokeTex, frostTex, emberTex) {
  const boardGroup = new THREE.Group();
  scene.add(boardGroup);

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;

  let boardW = BOARD_W;
  let boardD = BOARD_D;
  let cols = 8;
  let rows = 10;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2b1c18, roughness: 0.34, metalness: 0.55 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.92, 0.66, BOARD_D + 0.92), frameMat);
  slab.position.y = -0.37;
  slab.receiveShadow = true;
  slab.castShadow = true;
  boardGroup.add(slab);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85, emissive: 0x451a03, emissiveIntensity: 0.45 });
  const trim = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.16, 0.1, BOARD_D + 0.16), trimMat);
  trim.position.y = -0.11;
  boardGroup.add(trim);

  const auraMat = new THREE.MeshBasicMaterial({
    map: ringTex, color: 0xf59e0b, transparent: true, opacity: 0.52,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W + 7.2, BOARD_D + 7.2), auraMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -0.7;
  boardGroup.add(aura);

  const boardMat = new THREE.MeshPhysicalMaterial({
    map: tex, roughness: 0.24, metalness: 0.18, clearcoat: 0.45, clearcoatRoughness: 0.22, envMapIntensity: 1.45
  });
  const surface = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W, 0.16, BOARD_D), boardMat);
  surface.position.y = -0.02;
  surface.receiveShadow = true;
  boardGroup.add(surface);

  const ambient = [];
  let mapKey = 'classic';

  function setGridConfig(c, r, scaleMul = 1) {
    cols = Math.max(4, Math.min(12, c | 0));
    rows = Math.max(5, Math.min(14, r | 0));
    boardW = BOARD_W * scaleMul;
    boardD = BOARD_D * scaleMul;

    const sx = boardW / BOARD_W;
    const sz = boardD / BOARD_D;
    slab.scale.set(sx, 1, sz);
    trim.scale.set(sx, 1, sz);
    surface.scale.set(sx, 1, sz);
    aura.scale.set(sx, sz, 1);
    resetTexture(mapKey);
  }

  function resetTexture(key = mapKey) {
    mapKey = key;
    const m = MAPS[key] || MAPS.classic;
    const cw = canvas.width / cols;
    const ch = canvas.height / rows;
    const hexA = '#' + m.lightA.toString(16).padStart(6, '0');
    const hexB = '#' + m.lightB.toString(16).padStart(6, '0');

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? hexA : hexB;
        ctx.fillRect(c * cw, r * ch, cw, ch);
        const g = ctx.createRadialGradient(c * cw + cw * 0.5, r * ch + ch * 0.5, 2, c * cw + cw * 0.5, r * ch + ch * 0.5, Math.max(cw, ch) * 0.72);
        g.addColorStop(0, 'rgba(255,255,255,0.08)');
        g.addColorStop(1, 'rgba(0,0,0,0.18)');
        ctx.fillStyle = g;
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }

    ctx.strokeStyle = key === 'minecraft' ? 'rgba(10,18,14,0.55)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = key === 'minecraft' ? 3 : 1.2;
    for (let c = 0; c <= cols; c++) { ctx.beginPath(); ctx.moveTo(c * cw, 0); ctx.lineTo(c * cw, canvas.height); ctx.stroke(); }
    for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * ch); ctx.lineTo(canvas.width, r * ch); ctx.stroke(); }

    tex.needsUpdate = true;
  }

  function rebuildAmbient(key) {
    const m = MAPS[key] || MAPS.classic;
    for (const a of ambient) boardGroup.remove(a.sprite);
    ambient.length = 0;
    const count = m.snow ? 90 : (m.embers ? 65 : 28);
    for (let i = 0; i < count; i++) {
      const spriteTex = m.snow ? frostTex : (m.embers ? emberTex : smokeTex);
      const col = m.snow ? 0xe0f2fe : (m.embers ? 0xfb923c : m.aura);
      const mat = new THREE.SpriteMaterial({ map: spriteTex, color: col, transparent: true, opacity: m.snow ? 0.75 : 0.42, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      const sz = key === 'minecraft' ? (0.34 + Math.random() * 0.2) : (m.snow ? (0.24 + Math.random() * 0.28) : (0.18 + Math.random() * 0.26));
      sprite.scale.set(sz, sz, 1);
      sprite.position.set((Math.random() - 0.5) * 22, Math.random() * 10, (Math.random() - 0.5) * 24);
      boardGroup.add(sprite);
      ambient.push({ sprite, vy: m.snow ? -(1.3 + Math.random() * 1.5) : (0.65 + Math.random() * 1.05), phase: Math.random() * 6.28, snow: m.snow });
    }
  }

  // Аккуратные сколы и мягкий след удара без чёрных дыр и паутины
  function stampCrackAndHole(x, z, rad = 0.65, heavy = false, skin = 'marble') {
    const u = (x / boardW + 0.5) * canvas.width;
    const v = (z / boardD + 0.5) * canvas.height;
    const r = Math.min(54, rad * (canvas.width / boardW) * 0.62);

    ctx.save();
    const g = ctx.createRadialGradient(u, v, r * 0.08, u, v, r);
    if (skin === 'ice') {
      g.addColorStop(0, 'rgba(224,242,254,0.38)');
      g.addColorStop(0.55, 'rgba(125,211,252,0.16)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    } else if (skin === 'ash') {
      g.addColorStop(0, 'rgba(251,146,60,0.36)');
      g.addColorStop(0.5, 'rgba(41,25,20,0.28)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      g.addColorStop(0, 'rgba(42,30,24,0.26)');
      g.addColorStop(0.55, 'rgba(42,30,24,0.10)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(u, v, r, 0, Math.PI * 2); ctx.fill();

    // Тонкие короткие трещинки (максимум 5)
    ctx.strokeStyle = skin === 'ice' ? 'rgba(240,249,255,0.52)' : 'rgba(35,24,20,0.32)';
    ctx.lineWidth = heavy ? 1.8 : 1.1;
    ctx.lineCap = 'round';
    const rays = heavy ? 5 : 3;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const len = r * (0.45 + Math.random() * 0.45);
      let cx = u + Math.cos(a) * r * 0.14;
      let cy = v + Math.sin(a) * r * 0.14;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      cx += Math.cos(a + (Math.random() - 0.5) * 0.25) * len * 0.5;
      cy += Math.sin(a + (Math.random() - 0.5) * 0.25) * len * 0.5;
      ctx.lineTo(cx, cy);
      cx += Math.cos(a + (Math.random() - 0.5) * 0.35) * len * 0.5;
      cy += Math.sin(a + (Math.random() - 0.5) * 0.35) * len * 0.5;
      ctx.lineTo(cx, cy);
      ctx.stroke();
    }
    ctx.restore();
    tex.needsUpdate = true;
  }

  function stampSkid(x1, z1, x2, z2, skin = 'marble') {
    const u1 = (x1 / boardW + 0.5) * canvas.width, v1 = (z1 / boardD + 0.5) * canvas.height;
    const u2 = (x2 / boardW + 0.5) * canvas.width, v2 = (z2 / boardD + 0.5) * canvas.height;
    ctx.save();
    ctx.strokeStyle = skin === 'ice' ? 'rgba(224,242,254,0.28)' : 'rgba(28,20,16,0.14)';
    ctx.lineWidth = 4.0; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(u1, v1); ctx.lineTo(u2, v2); ctx.stroke();
    ctx.restore();
    tex.needsUpdate = true;
  }

  function applyTheme(key, skyUniforms, rimLight, warmLight) {
    mapKey = key;
    const m = MAPS[key] || MAPS.classic;
    skyUniforms.uTop.value.copy(m.cTop);
    skyUniforms.uMid.value.copy(m.cMid);
    skyUniforms.uBot.value.copy(m.cBot);
    skyUniforms.uGlow.value.copy(m.cGlow);
    frameMat.color.setHex(m.frame);
    trimMat.color.setHex(m.aura);
    trimMat.emissive.setHex(m.rim);
    auraMat.color.setHex(m.aura);
    rimLight.color.setHex(m.rim);
    warmLight.color.setHex(m.warm);
    boardMat.roughness = key === 'xmas' ? 0.12 : (key === 'minecraft' ? 0.85 : 0.24);
    rebuildAmbient(key);
    resetTexture(key);
  }

  function updateAmbient(dt) {
    for (const a of ambient) {
      a.phase += dt * 1.5;
      a.sprite.position.y += a.vy * dt;
      a.sprite.position.x += Math.sin(a.phase) * 0.55 * dt;
      if (a.snow && a.sprite.position.y < -0.5) a.sprite.position.y = 9.5;
      if (!a.snow && a.sprite.position.y > 9.5) a.sprite.position.y = -0.3;
    }
  }

  return {
    boardGroup, applyTheme, resetTexture, setGridConfig, stampCrackAndHole, stampSkid, updateAmbient,
    getMetrics: () => ({ boardW, boardD, halfW: boardW * 0.5, halfD: boardD * 0.5, cols, rows }),
    bounds: { HALF_W, HALF_D }
  };
}
