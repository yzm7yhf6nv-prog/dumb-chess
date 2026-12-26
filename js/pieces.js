import * as THREE from 'three';

const cache = {};

export function getCrackTexture(skinKey, team, stage) {
  const key = `${skinKey}_${team}_${stage}`;
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 256);

  if (skinKey === 'ice') {
    grad.addColorStop(0, team === 0 ? '#e0f2fe' : '#0284c7');
    grad.addColorStop(0.5, team === 0 ? '#38bdf8' : '#0c4a6e');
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
    grad.addColorStop(0, team === 0 ? '#fffdf7' : '#475569');
    grad.addColorStop(0.55, team === 0 ? '#d6c7b2' : '#1e293b');
    grad.addColorStop(1, team === 0 ? '#9a8970' : '#090c14');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  if (skinKey === 'voxel') {
    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 4;
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
  }

  if (stage > 0) {
    ctx.strokeStyle = skinKey === 'ice' ? 'rgba(255,255,255,0.96)' : (skinKey === 'ash' ? 'rgba(254,215,170,0.98)' : (team === 0 ? 'rgba(38,20,12,0.96)' : 'rgba(251,113,133,0.96)'));
    ctx.lineWidth = 2.2 + stage * 1.2;
    for (let i = 0; i < stage * 14; i++) {
      let x = ((i * 73 + 29) % 228) + 14;
      let y = ((i * 119 + 41) % 228) + 14;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 5 + stage; s++) {
        x += Math.sin(i * 17 + s * 5) * 18;
        y += Math.cos(i * 13 + s * 7) * 20;
        ctx.lineTo(x, y);
      }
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
  if (skinKey === 'ice') return new THREE.MeshPhysicalMaterial({ map, roughness: 0.07, metalness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.04, transparent: true, opacity: 0.92, envMapIntensity: 1.65 });
  if (skinKey === 'chrome') return new THREE.MeshStandardMaterial({ map, roughness: 0.12, metalness: 0.96, envMapIntensity: 1.85 });
  if (skinKey === 'ash') return new THREE.MeshStandardMaterial({ map, roughness: 0.58, metalness: 0.3, emissive: 0xea580c, emissiveIntensity: 0.52 + stage * 0.22 });
  if (skinKey === 'voxel') return new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0.08, envMapIntensity: 1.0 });
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.22, metalness: 0.2, clearcoat: 0.35, envMapIntensity: 1.4 });
}

export function buildPieceMesh(type, team, skinKey) {
  const mat = makePieceMaterial(team, skinKey, 0);
  const accentMat = new THREE.MeshStandardMaterial({
    color: team === 0 ? 0xfbbf24 : 0xf43f5e,
    roughness: 0.28, metalness: 0.78, emissive: team === 0 ? 0x78350f : 0x4c0519, emissiveIntensity: 0.35
  });
  const group = new THREE.Group();
  const parts = [];
  const isVox = skinKey === 'voxel';

  const addPart = (geo, x, y, z, rx = 0, ry = 0, rz = 0, detachable = true, customMat = mat) => {
    const m = new THREE.Mesh(geo, customMat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true;
    group.add(m);
    if (detachable) parts.push(m);
    return m;
  };

  addPart(isVox ? new THREE.BoxGeometry(0.98, 0.24, 0.98) : new THREE.CylinderGeometry(0.5, 0.56, 0.24, 22), 0, 0.12, 0, 0, 0, 0, false, mat);
  addPart(isVox ? new THREE.BoxGeometry(0.92, 0.06, 0.92) : new THREE.TorusGeometry(0.49, 0.035, 10, 24), 0, 0.24, 0, isVox ? 0 : Math.PI / 2, 0, 0, false, accentMat);

  if (type === 'pawn') {
    addPart(isVox ? new THREE.BoxGeometry(0.58, 0.58, 0.58) : new THREE.CylinderGeometry(0.22, 0.38, 0.6, 20), 0, 0.52, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.54, 0.54, 0.54) : new THREE.SphereGeometry(0.3, 18, 16), 0, 0.98, 0);
  } else if (type === 'rook') {
    addPart(isVox ? new THREE.BoxGeometry(0.74, 0.82, 0.74) : new THREE.CylinderGeometry(0.38, 0.44, 0.82, 20), 0, 0.62, 0);
    for (const [dx, dz] of [[-0.25, 0], [0.25, 0], [0, -0.25], [0, 0.25]]) addPart(new THREE.BoxGeometry(0.24, 0.26, 0.24), dx, 1.14, dz);
  } else if (type === 'bishop') {
    addPart(isVox ? new THREE.BoxGeometry(0.64, 0.9, 0.64) : new THREE.CylinderGeometry(0.22, 0.4, 0.9, 20), 0, 0.66, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.48, 0.56, 0.48) : new THREE.ConeGeometry(0.3, 0.56, 18), 0, 1.34, 0);
    addPart(new THREE.SphereGeometry(0.09, 10, 8), 0, 1.66, 0, 0, 0, 0, true, accentMat);
  } else if (type === 'knight') {
    addPart(new THREE.BoxGeometry(0.7, 0.42, 0.74), 0, 0.44, 0);
    addPart(new THREE.BoxGeometry(0.4, 0.7, 0.62), 0, 0.86, team === 0 ? -0.04 : 0.04, team === 0 ? 0.32 : -0.32);
    addPart(new THREE.BoxGeometry(0.32, 0.3, 0.56), 0, 1.28, team === 0 ? 0.08 : -0.08, team === 0 ? -0.2 : 0.2);
  } else if (type === 'queen') {
    addPart(isVox ? new THREE.BoxGeometry(0.68, 1.08, 0.68) : new THREE.CylinderGeometry(0.24, 0.44, 1.08, 22), 0, 0.74, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.78, 0.36, 0.78) : new THREE.CylinderGeometry(0.42, 0.28, 0.36, 20), 0, 1.44, 0);
    addPart(new THREE.SphereGeometry(0.15, 12, 10), 0, 1.76, 0, 0, 0, 0, true, accentMat);
  } else {
    addPart(isVox ? new THREE.BoxGeometry(0.74, 1.16, 0.74) : new THREE.CylinderGeometry(0.26, 0.46, 1.16, 22), 0, 0.78, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.7, 0.34, 0.7) : new THREE.CylinderGeometry(0.36, 0.3, 0.34, 20), 0, 1.5, 0);
    addPart(new THREE.BoxGeometry(0.14, 0.42, 0.14), 0, 1.88, 0, 0, 0, 0, true, accentMat);
    addPart(new THREE.BoxGeometry(0.38, 0.14, 0.14), 0, 1.94, 0, 0, 0, 0, true, accentMat);
  }

  const scarMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), new THREE.MeshBasicMaterial({ color: 0x09080c }));
  scarMesh.position.set(0.28, 0.72, 0.18); scarMesh.scale.setScalar(0.01); scarMesh.visible = false; group.add(scarMesh);

  const hpPivot = new THREE.Group(); hpPivot.position.set(0, 2.38, 0);
  const border = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.19), new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }));
  border.position.z = -0.01;
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.14), new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.DoubleSide }));
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide });
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.09), fillMat);
  fill.position.z = 0.01; hpPivot.add(border, frame, fill); hpPivot.visible = false; group.add(hpPivot);

  return { group, mat, parts, scarMesh, hpPivot, fill, fillMat };
}
