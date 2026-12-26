import * as THREE from 'three';
import { MAPS } from './config.js';

export function createSkyDome() {
  const uniforms = {
    uTime: { value: 0 },
    uTop: { value: MAPS.classic.cTop.clone() },
    uMid: { value: MAPS.classic.cMid.clone() },
    uBot: { value: MAPS.classic.cBot.clone() },
    uGlow: { value: MAPS.classic.cGlow.clone() }
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(110, 40, 28),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uTop, uMid, uBot, uGlow;
        varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.52, h));
          col = mix(col, uTop, smoothstep(0.52, 1.0, h));
          float wave = 0.5 + 0.5 * sin(vDir.x * 7.0 + uTime * 0.55) * cos(vDir.z * 6.0 - uTime * 0.42);
          float band = smoothstep(0.15, 0.85, h) * (1.0 - smoothstep(0.75, 1.0, h));
          col += uGlow * wave * band * 0.28;
          float n = (hash(gl_FragCoord.xy + uTime * 19.0) - 0.5) * 0.03;
          gl_FragColor = vec4(col + n, 1.0);
        }
      `
    })
  );
  return { mesh, uniforms };
}
