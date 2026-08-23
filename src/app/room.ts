import * as THREE from 'three';
import { PALETTE } from './machine';

/** 印刷天空房间:纸色天空 / 红日 / 至上主义墨条 / 纸面地板 / 雾 —— 机关所在的空间 */
export function buildRoom(machine: {
  scene: THREE.Scene;
  onFrame(cb: (dt: number, t: number) => void): void;
}): void {
  const { scene } = machine;

  scene.background = new THREE.Color(PALETTE.sky);
  scene.fog = new THREE.Fog(PALETTE.sky, 2600, 7000);

  // 光照(给地板微弱体积感)
  scene.add(new THREE.HemisphereLight(0xf6ecd6, 0xcfc4a8, 1.1));

  // 红日 + 墨环
  const sunDir = new THREE.Vector3(-0.55, 0.28, 0.75).normalize();
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(340, 48),
    new THREE.MeshBasicMaterial({ color: PALETTE.red, fog: false }),
  );
  sun.position.copy(sunDir).multiplyScalar(5200);
  sun.lookAt(0, 0, 0);
  scene.add(sun);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(348, 390, 48),
    new THREE.MeshBasicMaterial({ color: PALETTE.ink, fog: false, side: THREE.DoubleSide }),
  );
  ring.position.copy(sunDir).multiplyScalar(5190);
  ring.lookAt(0, 0, 0);
  scene.add(ring);

  // 漂移墨条
  const bars: { holder: THREE.Group; phase: number; base: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const holder = new THREE.Group();
    const len = 900 + i * 380;
    const bar = new THREE.Mesh(
      new THREE.PlaneGeometry(len, 70 + (i % 2) * 40),
      new THREE.MeshBasicMaterial({ color: PALETTE.ink, fog: false, side: THREE.DoubleSide }),
    );
    holder.add(bar);
    const a = (i / 4) * Math.PI * 2 + 0.6;
    const r = 4600 + i * 500;
    holder.position.set(Math.cos(a) * r, 1300 + i * 620, Math.sin(a) * r);
    holder.lookAt(0, holder.position.y * 0.55, 0);
    holder.rotation.z = (i - 1.5) * 0.12;
    scene.add(holder);
    bars.push({ holder, phase: i * 1.7, base: holder.rotation.z });
  }

  // 纸面地板:大板分缝网格(Canvas 贴图)
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e7dfc9';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.strokeStyle = 'rgba(23,20,15,0.20)';
  ctx.lineWidth = 2;
  for (let v = 0; v <= 1024; v += 64) {
    ctx.beginPath(); ctx.moveTo(v, 0); ctx.lineTo(v, 1024); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, v); ctx.lineTo(1024, v); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18000, 18000),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -560;
  scene.add(floor);

  // 地平线红杠(远景环绕)
  const horizon = new THREE.Mesh(
    new THREE.RingGeometry(8200, 8260, 96),
    new THREE.MeshBasicMaterial({ color: PALETTE.red, fog: false, side: THREE.DoubleSide }),
  );
  horizon.rotation.x = -Math.PI / 2;
  horizon.position.y = -548;
  scene.add(horizon);

  machine.onFrame((_dt, t) => {
    for (const b of bars) b.holder.rotation.z = b.base + Math.sin(t * 0.1 + b.phase) * 0.05;
  });
}
