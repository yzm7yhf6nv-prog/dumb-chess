import * as THREE from 'three';
import { BOARD_W, BOARD_D, HALF_W, HALF_D, MAPS } from './config.js';

export function createBoardSystem(scene, ringTex, smokeTex, frostTex, emberTex) {
  const boardGroup = new THREE.Group();
  scene.add(boardGroup);

  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;

  let boardW = BOARD_W;
  let boardD = BOARD_D;
  let cols = 8;
  let rows = 10;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x261a16, roughness: 0.32, metalness: 0.62 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.96, 0.72, BOARD_D + 0.96), frameMat);
  slab.position.y = -0.39;
  slab.receiveShadow = true;
  slab.castShadow = true;
  boardGroup.add(slab);

  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.88, emissive: 0x451a03, emissiveIntensity: 0.5 });
  const trim = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.18, 0.12, BOARD_D + 0.18), trimMat);
  trim.position.y = -0.11;
  boardGroup.add(trim);

  const auraMat = new THREE.MeshBasicMaterial({
    map: ringTex, color: 0xf59e0b, transparent: true, opacity: 0.45,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W + 7.2, BOARD_D + 7.2), auraMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -0.72;
  boardGroup.add(aura);

  const boardMat = new THREE.MeshPhysicalMaterial({
    map: tex, roughness: 0.2, metalness: 0.22, clearcoat: 0.55, clearcoatRoughness: 0.18, envMapIntensity: 1.55
  });
  const surface = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W, 0.18, BOARD_D), boardMat);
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
        const x0 = c * cw;
        const y0 = r * ch;
        ctx.fillStyle = (r + c) % 2 === 0 ? hexA : hexB;
        ctx.fillRect(x0, y0, cw, ch);

        // Лёгкий мраморный/каменный шум внутри клетки
        const g = ctx.createRadialGradient(x0 + cw * 0.5, y0 + ch * 0.5, 4, x0 + cw * 0.5, y0 + ch * 0.5, Math.max(cw, ch) * 0.75);
        g.addColorStop(0, 'rgba(255,255,255,0.10)');
        g.addColorStop(0.7, 'rgba(255,255,255,0.01)');
        g.addColorStop(1, 'rgba(0,0,0,0.22)');
        ctx.fillStyle = g;
        ctx.fillRect(x0, y0, cw, ch);

        // Тонкая фаска по краям клетки
        ctx.strokeStyle = 'rgba(255,255,255,0.09)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x0 + 2, y0 + 2, cw - 4, ch - 4);
      }
    }

    ctx.strokeStyle = key === 'minecraft' ? 'rgba(10,18,14,0.65)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = key === 'minecraft' ? 4 : 1.5;
    for (let c = 0; c <= cols; c++) { ctx.beginPath(); ctx.moveTo(c * cw, 0); ctx.lineTo(c * cw, canvas.height); ctx.stroke(); }
    for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * ch); ctx.lineTo(canvas.width, r * ch); ctx.stroke(); }

    tex.needsUpdate = true;
  }

  function rebuildAmbient(key) {
    const m = MAPS[key] || MAPS.classic;
    for (const a of ambient) boardGroup.remove(a.sprite);
    ambient.length = 0;
    const count = m.snow ? 95 : (m.embers ? 70 : 30);
    for (let i = 0; i < count; i++) {
      const spriteTex = m.snow ? frostTex : (m.embers ? emberTex : smokeTex);
      const col = m.snow ? 0xe0f2fe : (m.embers ? 0xfb923c : m.aura);
      const mat = new THREE.SpriteMaterial({ map: spriteTex, color: col, transparent: true, opacity: m.snow ? 0.72 : 0.38, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      const sz = key === 'minecraft' ? (0.34 + Math.random() * 0.2) : (m.snow ? (0.24 + Math.random() * 0.26) : (0.18 + Math.random() * 0.24));
      sprite.scale.set(sz, sz, 1);
      sprite.position.set((Math.random() - 0.5) * 22, Math.random() * 10, (Math.random() - 0.5) * 24);
      boardGroup.add(sprite);
      ambient.push({ sprite, vy: m.snow ? -(1.3 + Math.random() * 1.5) : (0.65 + Math.random() * 1.05), phase: Math.random() * 6.28, snow: m.snow });
    }
  }

  // Детализированные сколы и трещины на доске (без чёрных дыр)
  function stampCrackAndHole(x, z, rad = 0.65, heavy = false, skin = 'marble') {
    const u = (x / boardW + 0.5) * canvas.width;
    const v = (z / boardD + 0.5) * canvas.height;
    const r = Math.min(82, rad * (canvas.width / boardW) * 0.65);

    ctx.save();
    // Мягкое пятно скола с объёмным ободком
    const g = ctx.createRadialGradient(u, v, r * 0.05, u, v, r);
    if (skin === 'ice') {
      g.addColorStop(0, 'rgba(240,249,255,0.52)');
      g.addColorStop(0.45, 'rgba(125,211,252,0.22)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    } else if (skin === 'ash') {
      g.addColorStop(0, 'rgba(251,146,60,0.45)');
      g.addColorStop(0.45, 'rgba(56,34,26,0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      g.addColorStop(0, 'rgba(48,36,28,0.34)');
      g.addColorStop(0.5, 'rgba(48,36,28,0.14)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(u, v, r, 0, Math.PI * 2); ctx.fill();

    // Ломаные трещины с подсветкой края
    const rays = heavy ? 7 : 4;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const len = r * (0.52 + Math.random() * 0.55);
      const pts = [{ x: u + Math.cos(a) * r * 0.1, y: v + Math.sin(a) * r * 0.1 }];
      for (let k = 1; k <= 3; k++) {
        const seg = (len / 3) * k;
        const j = (Math.random() - 0.5) * 0.28;
        pts.push({ x: u + Math.cos(a + j) * seg, y: v + Math.sin(a + j) * seg });
      }
      ctx.strokeStyle = skin === 'ice' ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.16)';
      ctx.lineWidth = heavy ? 3.2 : 2.0;
      ctx.beginPath(); ctx.moveTo(pts[0].x + 1.5, pts[0].y + 1.5);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x + 1.5, pts[k].y + 1.5);
      ctx.stroke();

      ctx.strokeStyle = skin === 'ice' ? 'rgba(224,242,254,0.75)' : 'rgba(32,22,18,0.52)';
      ctx.lineWidth = heavy ? 2.1 : 1.3;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
      ctx.stroke();
    }

    // Мелкие отколовшиеся чешуйки вокруг удара
    const chips = heavy ? 12 : 6;
    for (let i = 0; i < chips; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = r * (0.2 + Math.random() * 0.85);
      const px = u + Math.cos(ang) * dist;
      const py = v + Math.sin(ang) * dist;
      const sz = 2.5 + Math.random() * (heavy ? 5.5 : 3.2);
      ctx.fillStyle = skin === 'ice' ? 'rgba(240,249,255,0.65)' : (skin === 'ash' ? 'rgba(253,186,116,0.45)' : 'rgba(65,48,38,0.36)');
      ctx.beginPath();
      ctx.moveTo(px, py - sz);
      ctx.lineTo(px + sz * 0.9, py + sz * 0.6);
      ctx.lineTo(px - sz * 0.8, py + sz * 0.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    tex.needsUpdate = true;
  }

  function stampSkid(x1, z1, x2, z2, skin = 'marble') {
    const u1 = (x1 / boardW + 0.5) * canvas.width, v1 = (z1 / boardD + 0.5) * canvas.height;
    const u2 = (x2 / boardW + 0.5) * canvas.width, v2 = (z2 / boardD + 0.5) * canvas.height;
    ctx.save();
    ctx.strokeStyle = skin === 'ice' ? 'rgba(224,242,254,0.32)' : 'rgba(28,20,16,0.16)';
    ctx.lineWidth = 5.0; ctx.lineCap = 'round';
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
    boardMat.roughness = key === 'xmas' ? 0.12 : (key === 'minecraft' ? 0.85 : 0.2);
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
