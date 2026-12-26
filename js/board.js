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
  const holes = [];

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x291b18, roughness: 0.4, metalness: 0.42 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 0.76, 0.58, BOARD_D + 0.76), frameMat);
  slab.position.y = -0.34;
  slab.receiveShadow = true;
  boardGroup.add(slab);

  const auraMat = new THREE.MeshBasicMaterial({
    map: ringTex, color: 0xf59e0b, transparent: true, opacity: 0.52,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_W + 6.5, BOARD_D + 6.5), auraMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = -0.64;
  boardGroup.add(aura);

  const boardMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.36, metalness: 0.18, envMapIntensity: 1.2 });
  const surface = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W, 0.14, BOARD_D), boardMat);
  surface.position.y = -0.02;
  surface.receiveShadow = true;
  boardGroup.add(surface);

  const ambient = [];

  function resetTexture(key) {
    const m = MAPS[key];
    const cols = 8, rows = 10, cw = canvas.width / cols, ch = canvas.height / rows;
    const hexA = '#' + m.lightA.toString(16).padStart(6, '0');
    const hexB = '#' + m.lightB.toString(16).padStart(6, '0');
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? hexA : hexB;
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
    tex.needsUpdate = true;
    for (const h of holes) boardGroup.remove(h);
    holes.length = 0;
  }

  function rebuildAmbient(key) {
    const m = MAPS[key];
    for (const a of ambient) boardGroup.remove(a.sprite);
    ambient.length = 0;
    const count = m.snow ? 85 : (m.embers ? 65 : 30);
    for (let i = 0; i < count; i++) {
      const spriteTex = m.snow ? frostTex : (m.embers ? emberTex : smokeTex);
      const col = m.snow ? 0xe0f2fe : (m.embers ? 0xfb923c : m.aura);
      const mat = new THREE.SpriteMaterial({ map: spriteTex, color: col, transparent: true, opacity: m.snow ? 0.75 : 0.58, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      const sz = m.snow ? (0.25 + Math.random() * 0.35) : (0.2 + Math.random() * 0.3);
      sprite.scale.set(sz, sz, 1);
      sprite.position.set((Math.random() - 0.5) * 19, Math.random() * 10, (Math.random() - 0.5) * 21);
      boardGroup.add(sprite);
      ambient.push({ sprite, vy: m.snow ? -(1.3 + Math.random() * 1.6) : (0.75 + Math.random() * 1.2), phase: Math.random() * 6.28, snow: m.snow });
    }
  }

  function stampCrackAndHole(x, z, rad = 0.8, heavy = false, skin = 'marble') {
    const u = (x / BOARD_W + 0.5) * canvas.width;
    const v = (z / BOARD_D + 0.5) * canvas.height;
    const r = rad * (canvas.width / BOARD_W);

    const g = ctx.createRadialGradient(u, v, r * 0.05, u, v, r);
    g.addColorStop(0, 'rgba(3,4,8,0.92)');
    g.addColorStop(0.5, 'rgba(14,10,12,0.65)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(u, v, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = skin === 'ice' ? 'rgba(224,242,254,0.78)' : 'rgba(12,9,9,0.85)';
    ctx.lineWidth = heavy ? 4.4 : 2.6;
    const rays = heavy ? 12 : 6;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      let cx = u, cy = v;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 4; s++) {
        cx += Math.cos(a + (Math.random() - 0.5) * 0.35) * r * 0.38;
        cy += Math.sin(a + (Math.random() - 0.5) * 0.35) * r * 0.38;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    ctx.restore();
    tex.needsUpdate = true;

    if (heavy && holes.length < 28) {
      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(rad * 0.46, rad * 0.56, 0.1, 10),
        new THREE.MeshBasicMaterial({ color: 0x05060a })
      );
      hole.position.set(x, 0.03, z);
      hole.rotation.set((Math.random() - 0.5) * 0.14, Math.random() * 6.28, (Math.random() - 0.5) * 0.14);
      boardGroup.add(hole);
      holes.push(hole);
    }
  }

  function stampSkid(x1, z1, x2, z2, skin = 'marble') {
    const u1 = (x1 / BOARD_W + 0.5) * canvas.width, v1 = (z1 / BOARD_D + 0.5) * canvas.height;
    const u2 = (x2 / BOARD_W + 0.5) * canvas.width, v2 = (z2 / BOARD_D + 0.5) * canvas.height;
    ctx.save();
    ctx.strokeStyle = skin === 'ice' ? 'rgba(224,242,254,0.36)' : 'rgba(18,12,10,0.28)';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(u1, v1);
    ctx.lineTo(u2, v2);
    ctx.stroke();
    ctx.restore();
    tex.needsUpdate = true;
  }

  function applyTheme(key, skyUniforms, rimLight, warmLight) {
    const m = MAPS[key];
    skyUniforms.uTop.value.copy(m.cTop);
    skyUniforms.uMid.value.copy(m.cMid);
    skyUniforms.uBot.value.copy(m.cBot);
    skyUniforms.uGlow.value.copy(m.cGlow);
    frameMat.color.setHex(m.frame);
    auraMat.color.setHex(m.aura);
    rimLight.color.setHex(m.rim);
    warmLight.color.setHex(m.warm);
    boardMat.roughness = key === 'xmas' ? 0.14 : 0.36;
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

  return { boardGroup, applyTheme, resetTexture, stampCrackAndHole, stampSkid, updateAmbient, bounds: { HALF_W, HALF_D } };
}

