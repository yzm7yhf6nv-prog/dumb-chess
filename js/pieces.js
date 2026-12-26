import * as THREE from 'three';

const cache = {};

export function getCrackTexture(skinKey, team, stage) {
  const key = `${skinKey}_${team}_${stage}`;
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 0);

  if (skinKey === 'ice') {
    if (team === 0) { grad.addColorStop(0, '#38bdf8'); grad.addColorStop(0.45, '#f0f9ff'); grad.addColorStop(1, '#0284c7'); }
    else { grad.addColorStop(0, '#0c4a6e'); grad.addColorStop(0.45, '#38bdf8'); grad.addColorStop(1, '#082f49'); }
  } else if (skinKey === 'chrome') {
    if (team === 0) { grad.addColorStop(0, '#94a3b8'); grad.addColorStop(0.5, '#ffffff'); grad.addColorStop(1, '#475569'); }
    else { grad.addColorStop(0, '#1e1b4b'); grad.addColorStop(0.5, '#818cf8'); grad.addColorStop(1, '#09090b'); }
  } else if (skinKey === 'ash') {
    if (team === 0) { grad.addColorStop(0, '#7c2d12'); grad.addColorStop(0.5, '#fb923c'); grad.addColorStop(1, '#292524'); }
    else { grad.addColorStop(0, '#1c1917'); grad.addColorStop(0.5, '#ef4444'); grad.addColorStop(1, '#0c0a09'); }
  } else if (skinKey === 'voxel') {
    if (team === 0) { grad.addColorStop(0, '#86efac'); grad.addColorStop(0.5, '#ecfccb'); grad.addColorStop(1, '#16a34a'); }
    else { grad.addColorStop(0, '#1e293b'); grad.addColorStop(0.5, '#475569'); grad.addColorStop(1, '#0f172a'); }
  } else {
    if (team === 0) { grad.addColorStop(0, '#c4b59e'); grad.addColorStop(0.4, '#fffcf5'); grad.addColorStop(1, '#9a8970'); }
    else { grad.addColorStop(0, '#0f172a'); grad.addColorStop(0.4, '#475569'); grad.addColorStop(1, '#090c14'); }
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  if (skinKey === 'voxel') {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 4;
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
  }

  if (stage > 0) {
    ctx.strokeStyle = skinKey === 'ice' ? 'rgba(255,255,255,0.96)' : ((skinKey === 'ash') ? 'rgba(254,215,170,0.98)' : (team === 0 ? 'rgba(38,20,12,0.96)' : 'rgba(251,113,133,0.96)'));
    ctx.lineWidth = 2.2 + stage * 1.15;
    for (let i = 0; i < stage * 13; i++) {
      let x = ((i * 73 + 29) % 228) + 14;
      let y = ((i * 119 + 41) % 228) + 14;
      ctx.beginPath();
      ctx.moveTo(x, y);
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
  if (skinKey === 'ice') return new THREE.MeshPhysicalMaterial({ map, roughness: 0.08, metalness: 0.1, clearcoat: 1.0, clearcoatRoughness: 0.04, transparent: true, opacity: 0.92, envMapIntensity: 1.5 });
  if (skinKey === 'chrome') return new THREE.MeshStandardMaterial({ map, roughness: 0.14, metalness: 0.94, envMapIntensity: 1.7 });
  if (skinKey === 'ash') return new THREE.MeshStandardMaterial({ map, roughness: 0.65, metalness: 0.25, emissive: 0xea580c, emissiveIntensity: 0.55 + stage * 0.2 });
  if (skinKey === 'voxel') return new THREE.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0.05, envMapIntensity: 0.9 });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.26, metalness: 0.22, envMapIntensity: 1.3 });
}

export function buildPieceMesh(type, team, skinKey) {
  const mat = makePieceMaterial(team, skinKey, 0);
  const group = new THREE.Group();
  const parts = [];
  const isVox = skinKey === 'voxel';

  const addPart = (geo, x, y, z, rx = 0, ry = 0, rz = 0, detachable = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    group.add(m);
    if (detachable) parts.push(m);
    return m;
  };

  addPart(isVox ? new THREE.BoxGeometry(0.96, 0.24, 0.96) : new THREE.CylinderGeometry(0.48, 0.54, 0.24, 20), 0, 0.12, 0, 0, 0, 0, false);

  if (type === 'pawn') {
    addPart(isVox ? new THREE.BoxGeometry(0.56, 0.56, 0.56) : new THREE.CylinderGeometry(0.22, 0.36, 0.58, 18), 0, 0.5, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.52, 0.52, 0.52) : new THREE.SphereGeometry(0.29, 16, 14), 0, 0.96, 0);
  } else if (type === 'rook') {
    addPart(isVox ? new THREE.BoxGeometry(0.72, 0.78, 0.72) : new THREE.CylinderGeometry(0.37, 0.42, 0.78, 18), 0, 0.6, 0);
    for (const [dx, dz] of [[-0.24, 0], [0.24, 0], [0, -0.24], [0, 0.24]]) addPart(new THREE.BoxGeometry(0.24, 0.24, 0.24), dx, 1.1, dz);
  } else if (type === 'bishop') {
    addPart(isVox ? new THREE.BoxGeometry(0.62, 0.88, 0.62) : new THREE.CylinderGeometry(0.22, 0.39, 0.88, 18), 0, 0.64, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.46, 0.54, 0.46) : new THREE.ConeGeometry(0.28, 0.54, 16), 0, 1.32, 0);
  } else if (type === 'knight') {
    addPart(new THREE.BoxGeometry(0.68, 0.42, 0.72), 0, 0.42, 0);
    addPart(new THREE.BoxGeometry(0.38, 0.68, 0.6), 0, 0.84, team === 0 ? -0.04 : 0.04, team === 0 ? 0.32 : -0.32);
    addPart(new THREE.BoxGeometry(0.32, 0.28, 0.54), 0, 1.24, team === 0 ? 0.08 : -0.08, team === 0 ? -0.2 : 0.2);
  } else if (type === 'queen') {
    addPart(isVox ? new THREE.BoxGeometry(0.66, 1.04, 0.66) : new THREE.CylinderGeometry(0.24, 0.42, 1.04, 20), 0, 0.72, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.76, 0.34, 0.76) : new THREE.CylinderGeometry(0.39, 0.26, 0.34, 18), 0, 1.4, 0);
    addPart(new THREE.BoxGeometry(0.26, 0.26, 0.26), 0, 1.72, 0);
  } else {
    addPart(isVox ? new THREE.BoxGeometry(0.72, 1.12, 0.72) : new THREE.CylinderGeometry(0.26, 0.44, 1.12, 20), 0, 0.76, 0);
    addPart(isVox ? new THREE.BoxGeometry(0.68, 0.32, 0.68) : new THREE.CylinderGeometry(0.34, 0.28, 0.32, 18), 0, 1.46, 0);
    addPart(new THREE.BoxGeometry(0.14, 0.4, 0.14), 0, 1.84, 0);
    addPart(new THREE.BoxGeometry(0.36, 0.14, 0.14), 0, 1.89, 0);
  }

  const scarMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), new THREE.MeshBasicMaterial({ color: 0x09080c }));
  scarMesh.position.set(0.28, 0.72, 0.18); scarMesh.scale.setScalar(0.01); scarMesh.visible = false; group.add(scarMesh);

  const hpPivot = new THREE.Group(); hpPivot.position.set(0, 2.34, 0);
  const border = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.19), new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }));
  border.position.z = -0.01;
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.14), new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.DoubleSide }));
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide });
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.09), fillMat);
  fill.position.z = 0.01; hpPivot.add(border, frame, fill); hpPivot.visible = false; group.add(hpPivot);

  return { group, mat, parts, scarMesh, hpPivot, fill, fillMat };
}
