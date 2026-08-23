import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';

export const PALETTE = {
  paper: '#ece5d3',
  paperLight: '#f2ecdc',
  paperDeep: '#e0d6bd',
  sky: '#f2e6cd',
  ink: '#17140f',
  red: '#d1301f',
} as const;

/* ---------------- 缓动与补间 ---------------- */

export const easeInOut = (x: number): number =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

interface Tween {
  tag: string;
  t: number;
  dur: number;
  apply: (v: number) => void;
  from: number;
  to: number;
  done?: () => void;
}

/* ---------------- 相机装备:有界拖拽 + 惯性 + 视图姿态 ---------------- */

export class Rig {
  theta = 0;
  phi = 1.06;
  radius = 1560;
  target = new THREE.Vector3(0, 120, 0);
  enabled = true;

  private vTheta = 0;
  private vPhi = 0;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private dom: HTMLElement,
  ) {
    dom.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.vTheta = 0;
      this.vPhi = 0;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.theta = THREE.MathUtils.clamp(this.theta - dx * 0.0006, -0.62, 0.62);
      this.phi = THREE.MathUtils.clamp(this.phi - dy * 0.0005, 0.82, 1.56);
      this.vTheta = -dx * 0.0006;
      this.vPhi = -dy * 0.0005;
    });
    window.addEventListener('pointerup', () => {
      this.dragging = false;
    });
  }

  update(dt: number): void {
    if (!this.dragging && this.enabled && (Math.abs(this.vTheta) > 1e-4 || Math.abs(this.vPhi) > 1e-4)) {
      this.theta = THREE.MathUtils.clamp(this.theta + this.vTheta, -0.62, 0.62);
      this.phi = THREE.MathUtils.clamp(this.phi + this.vPhi, 0.82, 1.56);
      this.vTheta *= 0.92;
      this.vPhi *= 0.92;
    }
    const { target } = this;
    this.camera.position.set(
      target.x + this.radius * Math.sin(this.phi) * Math.sin(this.theta),
      target.y + this.radius * Math.cos(this.phi),
      target.z + this.radius * Math.sin(this.phi) * Math.cos(this.theta),
    );
    this.camera.lookAt(target);
  }
}

/* ---------------- 机关核心:双渲染器 + 补间循环 ---------------- */

export interface Machine {
  scene: THREE.Scene;
  cssScene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  rig: Rig;
  reduced: boolean;
  tween(tag: string, from: number, to: number, dur: number, apply: (v: number) => void, done?: () => void): void;
  killTweens(tag?: string): void;
  onFrame(cb: (dt: number, t: number) => void): void;
  makePanel(el: HTMLElement, pos: [number, number, number], rotY?: number, rotX?: number): CSS3DObject;
  resize(): void;
}

export function createMachine(root: HTMLElement): Machine {
  const w = root.clientWidth || window.innerWidth;
  const h = root.clientHeight || window.innerHeight;

  const camera = new THREE.PerspectiveCamera(45, w / h, 10, 20000);

  // WebGL 层:印刷天空房间
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h);
  root.appendChild(renderer.domElement);

  // CSS3D 层:全部 UI 结构件
  const cssRenderer = new CSS3DRenderer();
  const cssDom = cssRenderer.domElement;
  cssDom.style.position = 'absolute';
  cssDom.style.inset = '0';
  cssDom.style.pointerEvents = 'none';
  root.appendChild(cssDom);

  const scene = new THREE.Scene();
  const cssScene = new THREE.Scene();

  const rig = new Rig(camera, renderer.domElement);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const tweens: Tween[] = [];
  const frameCbs: ((dt: number, t: number) => void)[] = [];

  const machine: Machine = {
    scene,
    cssScene,
    camera,
    rig,
    reduced,
    tween(tag, from, to, dur, apply, done) {
      for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].tag === tag) tweens.splice(i, 1);
      if (machine.reduced || dur <= 0) {
        apply(to);
        done?.();
        return;
      }
      tweens.push({ tag, t: 0, dur, from, to, apply, done });
    },
    killTweens(tag) {
      for (let i = tweens.length - 1; i >= 0; i--) {
        if (!tag || tweens[i].tag === tag) tweens.splice(i, 1);
      }
    },
    onFrame(cb) {
      frameCbs.push(cb);
    },
    makePanel(el, pos, rotY = 0, rotX = 0) {
      const obj = new CSS3DObject(el);
      obj.position.set(pos[0], pos[1], pos[2]);
      obj.rotation.set(rotX, rotY, 0);
      cssScene.add(obj);
      return obj;
    },
    resize() {
      const w2 = root.clientWidth || window.innerWidth;
      const h2 = root.clientHeight || window.innerHeight;
      camera.aspect = w2 / h2;
      camera.updateProjectionMatrix();
      renderer.setSize(w2, h2);
      cssRenderer.setSize(w2, h2);
    },
  };

  // 初始尺寸:CSS3DRenderer 必须先 setSize 才会建立透视,否则面板平铺失焦
  machine.resize();

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    rig.update(dt);
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      tw.apply(tw.from + (tw.to - tw.from) * easeInOut(k));
      if (k >= 1) {
        tweens.splice(i, 1);
        tw.done?.();
      }
    }
    for (const cb of frameCbs) cb(dt, t);
    renderer.render(scene, camera);
    cssRenderer.render(cssScene, camera);
  });

  return machine;
}
