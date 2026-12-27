import * as THREE from 'three';

const cache = {};

export function getCrackTexture(skinKey, team, stage) {
  const key = `${skinKey}_${team}_${stage}`;
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 512, 512);

  if (skinKey === 'ice') {
    grad.addColorStop(0, team === 0 ? '#f0f9ff' : '#0284c7');
    grad.addColorStop(0.5, team === 0 ? '#7dd3fc' : '#0c4a6e');
    grad.addColorStop(1, team === 0 ? '#bae6fd' : '#082f49');
  } else if (skinKey === 'chrome') {
    grad.addColorStop(0, team === 0 ? '#ffffff' : '#6366f1');
    grad.addColorStop(0.5, team === 0 ? '#94a3b8' : '#1e1b4b');
    grad.addColorStop(1, team === 0 ? '#e2e8f0' : '#09090b');
  } else if (skinKey === 'ash') {
    grad.addColorStop(0, team === 0 ? '#fed7aa' : '#ef4444');
    grad.addColorStop(0.5, team === 0 ? '#ea580c' : '#292524');
    grad.addColorStop(1, team === 0 ? '#7c2d12' : '#0c0a09');
  } else if (skinKey === 'voxel') {
    grad.addColorStop(0, team === 0 ? '#bbf7d0' : '#475569');
    grad.addColorStop(0.5, team === 0 ? '#22c55e' : '#1e293b');
    grad.addColorStop(1, team === 0 ? '#15803d' : '#0f172a');
  } else {
    grad.addColorStop(0, team === 0 ? '#fffdf8' : '#475569');
    grad.addColorStop(0.52, team === 0 ? '#dfd2bf' : '#1e293b');
    grad.addColorStop(1, team === 0 ? '#a8967d' : '#090d16');
  }
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 512);

  if (skinKey === 'marble' || skinKey === 'ice' || skinKey === 'ash') {
    ctx.save();
    ctx.globalAlpha = skinKey === 'ice' ? 0.22 : 0.14;
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = team === 0 ? (skinKey === 'ice' ? '#ffffff' : '#6b5c49') : (skinKey === 'ash' ? '#fb923c' : '#94a3b8');
      ctx.lineWidth = 1.5 + (i % 3);
      let x = (i * 53) % 512, y = 0;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 10; s++) { x += Math.sin(i * 11 + s * 3) * 28; y += 52; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
  }

  if (skinKey === 'voxel') {
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 4;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
  }

  if (stage > 0) {
    const crackMain = skinKey === 'ice' ? 'rgba(255,255,255,0.88)' : (skinKey === 'ash' ? 'rgba(253,186,116,0.92)' : (team === 0 ? 'rgba(54,40,30,0.82)' : 'rgba(248,113,113,0.85)'));
    const crackEdge = team === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.65)';
    for (let i = 0; i < stage * 7; i++) {
      let x = ((i * 97 + 41) % 440) + 36, y = ((i * 149 + 63) % 440) + 36;
      const pts = [{ x, y }];
      for (let s = 0; s < 4 + stage; s++) { x += Math.sin(i * 17 + s * 5.2) * 26; y += Math.cos(i * 13 + s * 6.8) * 26; pts.push({ x, y }); }
      ctx.strokeStyle = crackEdge; ctx.lineWidth = 4.5 + stage * 1.4;
      ctx.beginPath(); ctx.moveTo(pts[0].x + 1.5, pts[0].y + 1.5);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x + 1.5, pts[k].y + 1.5);
      ctx.stroke();

      ctx.strokeStyle = crackMain; ctx.lineWidth = 2.4 + stage * 0.9;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  cache[key] = tex;
  return tex;
}

export function makePieceMaterial(team, skinKey, stage = 0) {
  const map = getCrackTexture(skinKey, team, stage);
  if (skinKey === 'ice') return new THREE.MeshPhysicalMaterial({ map, roughness: 0.08, metalness: 0.1, clearcoat: 1.0, clearcoatRoughness: 0.05, transparent: true, opacity: 0.93, envMapIntensity: 1.75 });
  if (skinKey === 'chrome') return new THREE.MeshStandardMaterial({ map, roughness: 0.14, metalness: 0.96, envMapIntensity: 1.9 });
  if (skinKey === 'ash') return new THREE.MeshStandardMaterial({ map, roughness: 0.56, metalness: 0.32, emissive: 0xea580c, emissiveIntensity: 0.5 + stage * 0.2 });
  if (skinKey === 'voxel') return new THREE.MeshStandardMaterial({ map, roughness: 0.84, metalness: 0.1, envMapIntensity: 1.05 });
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.24, metalness: 0.22, clearcoat: 0.42, envMapIntensity: 1.5 });
}

export function buildPieceMesh(type, team, skinKey) {
  const mat = makePieceMaterial(team, skinKey, 0);
  const accentMat = new THREE.MeshStandardMaterial({
    color: team === 0 ? 0xfbbf24 : 0xf43f5e,
    roughness: 0.26, metalness: 0.82, emissive: team === 0 ? 0x78350f : 0x4c0519, emissiveIntensity: 0.38
  });
  const group = new THREE.Group(), parts = [], isVox = skinKey === 'voxel';

  const addPart = (geo, x, y, z, rx = 0, ry = 0, rz = 0, detachable = true, customMat = mat) => {
    const m = new THREE.Mesh(geo, customMat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    if (detachable) parts.push(m);
    return m;
  };

  addPart(isVox ? new THREE.BoxGeometry(0.98, 0.24, 0.98) : new THREE.CylinderGeometry(0.5, 0.56, 0.24, 24), 0, 0.12, 0, 0, 0, 0, false, mat);
  addPart(isVox ? new THREE.BoxGeometry(0.92, 0.06, 0.92) : new THREE.TorusGeometry(0.49, 0.035, 10, 26), 0, 0.24, 0, isVox ? 0 : Math.PI / 2, 0, 0, false, accentMat);

  if (type === 'pawn') {
    addPart(new THREE.BoxGeometry(0.28, 0.3, 0.28), -0.14, 0.39, 0);
    addPart(new THREE.BoxGeometry(0.28, 0.3, 0.28), 0.14, 0.39, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.52, 0.28, 0.52) : new THREE.CylinderGeometry(0.22, 0.32, 0.3, 20), 0, 0.67, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.5, 0.5, 0.5) : new THREE.SphereGeometry(0.29, 20, 18), 0, 0.99, 0);
  } else if (type === 'rook') {
    addPart(isVox ? new THREE.BoxGeometry(0.72, 0.52, 0.72) : new THREE.CylinderGeometry(0.38, 0.44, 0.52, 22), 0, 0.48, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.68, 0.3, 0.68) : new THREE.CylinderGeometry(0.42, 0.38, 0.3, 22), 0, 0.89, 0);
    for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) addPart(new THREE.BoxGeometry(0.22, 0.28, 0.22), dx, 1.15, dz);
  } else if (type === 'bishop') {
    addPart(isVox ? new THREE.BoxGeometry(0.62, 0.52, 0.62) : new THREE.CylinderGeometry(0.26, 0.4, 0.52, 20), 0, 0.48, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.52, 0.36, 0.52) : new THREE.CylinderGeometry(0.22, 0.3, 0.36, 20), 0, 0.92, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.46, 0.54, 0.46) : new THREE.ConeGeometry(0.29, 0.54, 20), 0, 1.35, 0);
    addPart(new THREE.SphereGeometry(0.09, 12, 10), 0, 1.67, 0, 0, 0, 0, true, accentMat);
  } else if (type === 'knight') {
    addPart(new THREE.BoxGeometry(0.68, 0.4, 0.72), 0, 0.42, 0);
    addPart(new THREE.BoxGeometry(0.38, 0.68, 0.6), 0, 0.86, team === 0 ? -0.04 : 0.04, team === 0 ? 0.32 : -0.32);
    addPart(new THREE.BoxGeometry(0.3, 0.28, 0.54), 0, 1.28, team === 0 ? 0.08 : -0.08, team === 0 ? -0.2 : 0.2);
  } else if (type === 'queen') {
    addPart(isVox ? new THREE.BoxGeometry(0.66, 0.62, 0.66) : new THREE.CylinderGeometry(0.28, 0.44, 0.62, 22), 0, 0.52, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.62, 0.46, 0.62) : new THREE.CylinderGeometry(0.26, 0.3, 0.46, 22), 0, 1.04, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.76, 0.32, 0.76) : new THREE.CylinderGeometry(0.42, 0.28, 0.32, 22), 0, 1.44, 0);
    addPart(new THREE.SphereGeometry(0.15, 14, 12), 0, 1.76, 0, 0, 0, 0, true, accentMat);
  } else {
    addPart(isVox ? new THREE.BoxGeometry(0.72, 0.64, 0.72) : new THREE.CylinderGeometry(0.3, 0.46, 0.64, 22), 0, 0.54, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.66, 0.5, 0.66) : new THREE.CylinderGeometry(0.28, 0.32, 0.5, 22), 0, 1.08, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.7, 0.32, 0.7) : new THREE.CylinderGeometry(0.36, 0.3, 0.32, 22), 0, 1.5, 0);
    addPart(new THREE.BoxGeometry(0.14, 0.42, 0.14), 0, 1.88, 0, 0, 0, 0, true, accentMat);
    addPart(new THREE.BoxGeometry(0.38, 0.14, 0.14), 0, 1.94, 0, 0, 0, 0, true, accentMat);
  }

  const hpPivot = new THREE.Group(); hpPivot.position.set(0, 2.38, 0);
  const border = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.19), new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }));
  border.position.z = -0.01;
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.14), new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.DoubleSide }));
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide });
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.09), fillMat);
  fill.position.z = 0.01; hpPivot.add(border, frame, fill); hpPivot.visible = false; group.add(hpPivot);

  return { group, mat, parts, hpPivot, fill, fillMat };
}
