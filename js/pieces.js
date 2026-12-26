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
    if (team === 0) { grad.addColorStop(0, '#57534e'); grad.addColorStop(0.5, '#e7e5e4'); grad.addColorStop(1, '#292524'); }
    else { grad.addColorStop(0, '#1c1917'); grad.addColorStop(0.5, '#c2410c'); grad.addColorStop(1, '#0c0a09'); }
  } else {
    if (team === 0) { grad.addColorStop(0, '#c4b59e'); grad.addColorStop(0.4, '#fffcf5'); grad.addColorStop(1, '#9a8970'); }
    else { grad.addColorStop(0, '#0f172a'); grad.addColorStop(0.4, '#475569'); grad.addColorStop(1, '#090c14'); }
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  if (stage > 0) {
    ctx.strokeStyle = skinKey === 'ice' ? 'rgba(255,255,255,0.96)' : (skinKey === 'ash' ? 'rgba(251,146,60,0.96)' : (team === 0 ? 'rgba(38,20,12,0.96)' : 'rgba(251,113,133,0.96)'));
    ctx.lineWidth = 2.0 + stage * 1.1;
    for (let i = 0; i < stage * 12; i++) {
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
  if (skinKey === 'ice') return new THREE.MeshPhysicalMaterial({ map, roughness: 0.1, metalness: 0.1, clearcoat: 1.0, clearcoatRoughness: 0.05, transparent: true, opacity: 0.92, envMapIntensity: 1.4 });
  if (skinKey === 'chrome') return new THREE.MeshStandardMaterial({ map, roughness: 0.16, metalness: 0.92, envMapIntensity: 1.6 });
  if (skinKey === 'ash') return new THREE.MeshStandardMaterial({ map, roughness: 0.76, metalness: 0.2, emissive: stage > 1 ? 0xea580c : 0x5c110b, emissiveIntensity: 0.45 + stage * 0.18 });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.28, metalness: 0.2, envMapIntensity: 1.25 });
}

export function buildPieceMesh(type, team, skinKey) {
  const mat = makePieceMaterial(team, skinKey, 0);
  const group = new THREE.Group();
  const parts = [];

  const addPart = (geo, x, y, z, rx = 0, ry = 0, rz = 0, detachable = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    group.add(m);
    if (detachable) parts.push(m);
    return m;
  };

  addPart(new THREE.CylinderGeometry(0.48, 0.54, 0.24, 18), 0, 0.12, 0, 0, 0, 0, false);

  if (type === 'pawn') {
    addPart(new THREE.CylinderGeometry(0.22, 0.36, 0.58, 16), 0, 0.5, 0);
    addPart(new THREE.SphereGeometry(0.29, 14, 12), 0, 0.96, 0);
  } else if (type === 'rook') {
    addPart(new THREE.CylinderGeometry(0.37, 0.42, 0.78, 16), 0, 0.6, 0);
    addPart(new THREE.BoxGeometry(0.24, 0.24, 0.24), -0.24, 1.1, 0);
    addPart(new THREE.BoxGeometry(0.24, 0.24, 0.24), 0.24, 1.1, 0);
    addPart(new THREE.BoxGeometry(0.24, 0.24, 0.24), 0, 1.1, -0.24);
    addPart(new THREE.BoxGeometry(0.24, 0.24, 0.24), 0, 1.1, 0.24);
  } else if (type === 'bishop') {
    addPart(new THREE.CylinderGeometry(0.22, 0.39, 0.88, 16), 0, 0.64, 0);
    addPart(new THREE.ConeGeometry(0.28, 0.54, 14), 0, 1.32, 0);
  } else if (type === 'knight') {
    addPart(new THREE.CylinderGeometry(0.33, 0.4, 0.42, 14), 0, 0.42, 0);
    addPart(new THREE.BoxGeometry(0.36, 0.68, 0.58), 0, 0.84, team === 0 ? -0.04 : 0.04, team === 0 ? 0.32 : -0.32);
    addPart(new THREE.BoxGeometry(0.3, 0.28, 0.52), 0, 1.24, team === 0 ? 0.08 : -0.08, team === 0 ? -0.2 : 0.2);
  } else if (type === 'queen') {
    addPart(new THREE.CylinderGeometry(0.24, 0.42, 1.04, 18), 0, 0.72, 0);
    addPart(new THREE.CylinderGeometry(0.39, 0.26, 0.34, 16), 0, 1.4, 0);
    addPart(new THREE.SphereGeometry(0.14, 10, 8), 0, 1.72, 0);
  } else {
    addPart(new THREE.CylinderGeometry(0.26, 0.44, 1.12, 18), 0, 0.76, 0);
    addPart(new THREE.CylinderGeometry(0.34, 0.28, 0.32, 16), 0, 1.46, 0);
    addPart(new THREE.BoxGeometry(0.12, 0.38, 0.12), 0, 1.84, 0);
    addPart(new THREE.BoxGeometry(0.34, 0.12, 0.12), 0, 1.89, 0);
  }

  const scarMesh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshBasicMaterial({ color: 0x09080c }));
  scarMesh.position.set(0.28, 0.72, 0.18);
  scarMesh.scale.setScalar(0.01);
  scarMesh.visible = false;
  group.add(scarMesh);

  const hpPivot = new THREE.Group();
  hpPivot.position.set(0, 2.34, 0);
  const border = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.19), new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }));
  border.position.z = -0.01;
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.14), new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.DoubleSide }));
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide });
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.09), fillMat);
  fill.position.z = 0.01;
  hpPivot.add(border, frame, fill);
  hpPivot.visible = false;
  group.add(hpPivot);

  return { group, mat, parts, scarMesh, hpPivot, fill, fillMat };
}

