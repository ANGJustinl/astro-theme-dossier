import * as THREE from 'three';
import type { CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import type { Machine } from './machine';
import type { Post, Route } from './types';

/* ---------------- 姿态表 ---------------- */

const POSES = {
  home: { theta: 0, phi: 1.06, radius: 1560, target: new THREE.Vector3(0, 120, 0) },
  post: { theta: 0, phi: 1.549, radius: 2062, target: new THREE.Vector3(0, 150, 700) },
  archives: { theta: 0, phi: 1.2, radius: 1420, target: new THREE.Vector3(0, 20, 320) },
  tags: { theta: 0, phi: 1.12, radius: 1380, target: new THREE.Vector3(0, 150, 380) },
  about: { theta: 0.12, phi: 1.1, radius: 1320, target: new THREE.Vector3(0, 170, 420) },
} as const;

const READ_KEY = 'dossier-read';
const READ_RATIO = 0.7;

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function readSet(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

interface Panel {
  obj: CSS3DObject;
  el: HTMLElement;
  shownOpacity: number;
}

/* ============================================================
   档案机关:全部 UI 结构件 + 运镜编排 + 路由
   ============================================================ */

export class MachineUI {
  private panels: Record<string, Panel> = {};
  private cardEls: HTMLElement[] = [];
  private kbIndex = -1;
  private searchOpen = false;
  route: Route = { view: 'home' };
  private currentSlug = '';

  constructor(
    private machine: Machine,
    private posts: Post[],
    private onNavigate: (route: Route) => void,
  ) {
    this.buildDesk();
    this.buildHeader();
    this.buildWall();
    this.buildSheet();
    this.buildArchives();
    this.buildTags();
    this.buildAbout();
    this.buildSearch();
    this.buildFooter();
    this.bindKeys();
  }

  /* ---------------- 结构件 ---------------- */

  private mount(
    key: string,
    html: string,
    pos: [number, number, number],
    rotY = 0,
    rotX = 0,
    cls = 'panel',
  ): Panel {
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = html;
    el.style.opacity = '0';
    el.style.visibility = 'hidden';
    const obj = this.machine.makePanel(el, pos, rotY, rotX);
    const p: Panel = { obj, el, shownOpacity: 1 };
    this.panels[key] = p;
    return p;
  }

  private show(key: string, dur = 500): void {
    const p = this.panels[key];
    p.el.style.visibility = 'visible';
    this.machine.tween(`op-${key}`, parseFloat(p.el.style.opacity || '0'), p.shownOpacity, dur, (v) => {
      p.el.style.opacity = String(v);
    });
  }

  private hide(key: string, dur = 400): void {
    const p = this.panels[key];
    this.machine.tween(`op-${key}`, parseFloat(p.el.style.opacity || '1'), 0, dur, (v) => {
      p.el.style.opacity = String(v);
    });
    window.setTimeout(() => {
      if (parseFloat(p.el.style.opacity || '0') < 0.02) p.el.style.visibility = 'hidden';
    }, dur + 60);
  }

  private dim(key: string, to: number, dur = 500): void {
    const p = this.panels[key];
    p.el.style.visibility = 'visible';
    this.machine.tween(`op-${key}`, parseFloat(p.el.style.opacity || '0'), to, dur, (v) => {
      p.el.style.opacity = String(v);
    });
  }

  private slide(key: string, toY: number, dur = 550): void {
    const p = this.panels[key];
    const from = p.obj.position.y;
    this.machine.tween(`y-${key}`, from, toY, dur, (v) => {
      p.obj.position.y = v;
    });
  }

  private buildDesk(): void {
    const el = document.createElement('div');
    el.className = 'desk-plane';
    el.style.opacity = '0.9';
    this.machine.makePanel(el, [0, -545, 150], 0, -Math.PI / 2);
  }

  private buildHeader(): void {
    const sectors = [...new Set(this.posts.map((p) => p.sector))];
    void sectors;
    this.mount(
      'header',
      `
      <div class="m-header">
        <div class="m-brand"><span class="m-mark"></span><span>巨构档案馆<em>MEGASTRUCT ARCHIVE · DOSSIER MACHINE</em></span></div>
        <nav class="m-nav">
          <button data-route="home">案卷墙</button>
          <button data-route="archives">归档抽屉</button>
          <button data-route="tags">街区卡鼓</button>
          <button data-route="about">关于</button>
          <button data-action="search">⌕ 检索</button>
        </nav>
        <div class="m-progress" aria-hidden="true"></div>
      </div>`,
      [0, 470, -40],
      0,
      -0.05,
    );
    this.panels.header.el.style.visibility = 'visible';
    this.panels.header.el.style.opacity = '1';
    for (const btn of this.panels.header.el.querySelectorAll<HTMLButtonElement>('[data-route]')) {
      btn.addEventListener('click', () => this.go({ view: btn.dataset.route as Route['view'] }));
    }
    this.panels.header.el
      .querySelector<HTMLButtonElement>('[data-action="search"]')
      ?.addEventListener('click', () => this.toggleSearch());
  }

  private buildWall(): void {
    const wrap = document.createElement('div');
    wrap.className = 'm-wall';
    const read = readSet();
    const byNewest = [...this.posts].sort((a, b) => (a.date < b.date ? 1 : -1));

    byNewest.forEach((post, i) => {
      const card = document.createElement('article');
      card.className = 'm-card' + (read.has(post.slug) ? ' read' : '');
      card.tabIndex = 0;
      card.innerHTML = `
        <span class="c-no">FILE ${esc(post.no)}</span>
        <h3 class="c-title">${esc(post.title)}</h3>
        <p class="c-desc">${esc(post.description)}</p>
        <span class="c-meta">${esc(post.date)} · ${esc(post.sector)} · ${post.minutes} MIN</span>
        <span class="c-stamp">已调阅</span>`;
      card.addEventListener('click', () => this.go({ view: 'post', slug: post.slug }));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this.go({ view: 'post', slug: post.slug });
      });
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        card.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`);
      });
      card.addEventListener('pointerleave', () => card.style.setProperty('--ry', '0deg'));
      wrap.appendChild(card);
      this.cardEls.push(card);
    });

    const obj = this.machine.makePanel(wrap, [0, 120, 0]);
    this.panels.wall = { obj, el: wrap, shownOpacity: 1 };
    wrap.style.opacity = '1';
  }

  private buildSheet(): void {
    this.mount('sheet', `<article class="m-sheet"><div class="sheet-scroll"></div></article>`, [
      0,
      450,
      700,
    ]);
  }

  private fillSheet(post: Post, prev?: Post, next?: Post): void {
    const scroll = this.panels.sheet.el.querySelector<HTMLElement>('.sheet-scroll')!;
    scroll.innerHTML = `
      <header class="m-org"><span>巨构档案馆 MEGASTRUCT ARCHIVE</span><span>ARCHIVE FILE · ${esc(post.no)}</span></header>
      <h1 class="m-title">${esc(post.title)}</h1>
      <dl class="m-filemeta">
        <div><dt>NO.</dt><dd>${esc(post.no)}</dd></div>
        <div><dt>SECTOR</dt><dd>${esc(post.sector)} · ${esc(post.tags[0] ?? '')} ${esc(post.sectorEn)}</dd></div>
        <div><dt>STATUS</dt><dd class="m-status">PUBLIC · 已公开</dd></div>
        <div><dt>DATE</dt><dd>${esc(post.date)} · ${post.minutes} MIN</dd></div>
      </dl>
      <div class="prose">${post.html ?? `<p>${esc(post.description)}</p>`}</div>
      <nav class="m-pn">
        ${
          prev
            ? `<button data-slug="${esc(prev.slug)}" class="pn-prev">← PREV · ${esc(prev.title)}</button>`
            : '<span class="pn-prev pn-off">已是第一卷</span>'
        }
        ${
          next
            ? `<button data-slug="${esc(next.slug)}" class="pn-next">NEXT · ${esc(next.title)} →</button>`
            : '<span class="pn-next pn-off">已是最新卷</span>'
        }
      </nav>
      <div class="m-stamp">已归档</div>`;

    for (const btn of scroll.querySelectorAll<HTMLButtonElement>('.m-pn button')) {
      btn.addEventListener('click', () => this.go({ view: 'post', slug: btn.dataset.slug! }));
    }

    // 阅读进度 + 70% 归档
    const progress = this.panels.header.el.querySelector<HTMLElement>('.m-progress');
    let marked = readSet().has(post.slug);
    scroll.scrollTop = 0;
    scroll.addEventListener('scroll', () => {
      const max = scroll.scrollHeight - scroll.clientHeight;
      const ratio = max > 0 ? scroll.scrollTop / max : 1;
      if (progress) progress.style.width = `${Math.min(1, ratio) * 100}%`;
      if (!marked && ratio > READ_RATIO) {
        marked = true;
        try {
          const list = readSet();
          list.add(post.slug);
          localStorage.setItem(READ_KEY, JSON.stringify([...list]));
        } catch {
          /* 静默 */
        }
      }
    });
  }

  private buildArchives(): void {
    const byYear = new Map<number, Post[]>();
    for (const p of [...this.posts].sort((a, b) => (a.date < b.date ? 1 : -1))) {
      const y = new Date(p.date).getFullYear();
      byYear.set(y, [...(byYear.get(y) ?? []), p]);
    }
    const html = [...byYear.entries()]
      .map(
        ([year, list]) => `
        <section class="m-year">
          <h3>${year}<span>${list.length} 卷</span></h3>
          ${list
            .map(
              (p) => `
            <button class="m-row" data-slug="${esc(p.slug)}">
              <span class="r-no">${esc(p.no)}</span>
              <span class="r-date">${esc(p.date)}</span>
              <span class="r-title">${esc(p.title)}</span>
              <span class="r-sector">${esc(p.sector)}</span>
            </button>`,
            )
            .join('')}
        </section>`,
      )
      .join('');
    this.mount('archives', `<div class="m-drawer"><h2 class="m-drawer-title">归档抽屉 ARCHIVES</h2>${html}</div>`, [
      0,
      -780,
      320,
    ]);
    this.bindRows(this.panels.archives.el);
  }

  private buildTags(): void {
    const sectors = new Map<string, { tag: string; en: string; posts: Post[] }>();
    for (const p of this.posts) {
      const key = p.sector;
      const entry = sectors.get(key) ?? { tag: p.tags[0] ?? '未分类', en: p.sectorEn, posts: [] };
      entry.posts.push(p);
      sectors.set(key, entry);
    }
    const html = [...sectors.entries()]
      .map(
        ([code, s], i) => `
        <section class="m-sector" style="--arc:${((i % 3) - 1) * 2.5}deg">
          <header><b>${esc(code)}</b><span>${esc(s.tag)}区</span><em>${esc(s.en)}</em><i>${s.posts.length} 卷</i></header>
          ${s.posts
            .map(
              (p) => `
            <button class="m-row" data-slug="${esc(p.slug)}">
              <span class="r-no">${esc(p.no)}</span>
              <span class="r-date">${esc(p.date)}</span>
              <span class="r-title">${esc(p.title)}</span>
              <span class="r-sector">${p.minutes} MIN</span>
            </button>`,
            )
            .join('')}
        </section>`,
      )
      .join('');
    this.mount('tags', `<div class="m-tags"><h2 class="m-drawer-title">街区卡鼓 SECTORS</h2><div class="m-sector-grid">${html}</div></div>`, [
      0,
      620,
      380,
    ]);
    this.bindRows(this.panels.tags.el);
  }

  private buildAbout(): void {
    this.mount(
      'about',
      `
      <div class="m-about">
        <header class="m-org"><span>巨构档案馆 MEGASTRUCT ARCHIVE</span><span>ABOUT</span></header>
        <h1 class="m-title">关于本馆</h1>
        <div class="prose">
          <p>巨构档案馆是一台档案机关:成熟博客的全部界面 —— 目录、检索、归档、标签、文章 —— 都是这台机器上的 3D 结构件,切换视图即运镜,全程无缝可逆。</p>
          <h2>设计纪律</h2>
          <ul>
            <li>色彩:纸白 70% / 墨黑 25% / 海报红 5%</li>
            <li>3D 负责旅行与氛围;正文只在正对镜头的平面上出现</li>
            <li>发现、筛选、快速阅读优先于视觉奇观</li>
            <li>无 JS 时完整静态页面照常可读</li>
          </ul>
          <h2>操作</h2>
          <p>拖拽空白处倾斜机关 · <code>/</code> 检索 · 方向键选卷 · <code>Enter</code> 开卷 · <code>Esc</code> 返回 · 文章内 <code>←→</code> 换篇</p>
        </div>
      </div>`,
      [0, 640, 420],
    );
  }

  private buildSearch(): void {
    this.mount(
      'search',
      `
      <div class="m-search">
        <input type="text" maxlength="30" placeholder="检索案卷 — 标题 / 摘要 / 街区 / 编号 (Enter 开卷)" />
        <div class="m-results"></div>
        <div class="m-search-foot">ESC 关闭</div>
      </div>`,
      [0,
        940,
        480],
      0,
      -0.1,
    );
    const input = this.panels.search.el.querySelector<HTMLInputElement>('input')!;
    const results = this.panels.search.el.querySelector<HTMLElement>('.m-results')!;
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      const hits = q
        ? this.posts.filter((p) =>
            `${p.title} ${p.description} ${p.tags.join(' ')} ${p.sector} ${p.no}`.toLowerCase().includes(q),
          )
        : [];
      results.innerHTML = hits.length
        ? hits
            .map(
              (p) => `
            <button data-slug="${esc(p.slug)}">
              <span class="r-no">${esc(p.no)}</span>
              <span class="r-title">${esc(p.title)}</span>
              <span class="r-sector">${esc(p.sector)}</span>
            </button>`,
            )
            .join('')
        : q
          ? '<p class="m-none">没有命中案卷。</p>'
          : '';
      for (const btn of results.querySelectorAll<HTMLButtonElement>('button')) {
        btn.addEventListener('click', () => {
          this.toggleSearch(false);
          this.go({ view: 'post', slug: btn.dataset.slug! });
        });
      }
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const first = results.querySelector<HTMLButtonElement>('button');
        if (first) {
          this.toggleSearch(false);
          this.go({ view: 'post', slug: first.dataset.slug! });
        }
      }
    });
  }

  private buildFooter(): void {
    this.mount(
      'footer',
      `<div class="m-footer">巨构档案馆 MEGASTRUCT ARCHIVE · STATIC BUILD · 红白黑三色印刷 · CSS3D + THREE</div>`,
      [0, -470, 60],
      0,
      0.12,
    );
    this.panels.footer.shownOpacity = 0.85;
  }

  private bindRows(root: HTMLElement): void {
    for (const btn of root.querySelectorAll<HTMLButtonElement>('.m-row')) {
      btn.addEventListener('click', () => this.go({ view: 'post', slug: btn.dataset.slug! }));
    }
  }

  /* ---------------- 运镜编排 ---------------- */

  go(route: Route, opts: { silent?: boolean } = {}): void {
    if (!opts.silent) this.onNavigate(route);
    this.route = route;
    this.machine.killTweens('rig');
    const { rig } = this.machine;

    // 头部导航激活态
    for (const btn of this.panels.header.el.querySelectorAll<HTMLButtonElement>('[data-route]')) {
      btn.classList.toggle('active', btn.dataset.route === route.view);
    }

    if (route.view === 'post') {
      const idx = this.posts.findIndex((p) => p.slug === route.slug);
      const post = this.posts[idx];
      if (!post) return this.go({ view: 'home' }, opts);
      const flip = this.currentSlug !== '' && this.currentSlug !== post.slug;
      this.currentSlug = post.slug;
      this.fillSheet(post, this.posts[idx - 1], this.posts[idx + 1]);
      rig.enabled = false;
      this.dim('wall', 0.14, 600);
      this.hide('archives', 350);
      this.hide('tags', 350);
      this.hide('about', 350);
      const sheet = this.panels.sheet;
      sheet.el.style.visibility = 'visible';
      if (flip) {
        // 翻页:旧内容旋出已由替换完成,新纸从侧方旋入
        sheet.obj.rotation.y = 0.28;
        this.machine.tween('sheet-ry', 0.28, 0, 420, (v) => {
          sheet.obj.rotation.y = v;
        });
      }
      this.machine.tween('sheet-y', sheet.obj.position.y, 150, 560, (v) => {
        sheet.obj.position.y = v;
      });
      this.show('sheet', flip ? 420 : 520);
    } else {
      rig.enabled = true;
      this.hide('sheet', 380);
      if (route.view === 'home') {
        this.dim('wall', 1, 560);
        this.hide('archives');
        this.hide('tags');
        this.hide('about');
      } else if (route.view === 'archives') {
        this.dim('wall', 0.2, 560);
        this.hide('tags');
        this.hide('about');
        this.slide('archives', -30, 620);
        this.show('archives', 620);
      } else if (route.view === 'tags') {
        this.dim('wall', 0.2, 560);
        this.hide('archives');
        this.hide('about');
        this.slide('tags', 140, 620);
        this.show('tags', 620);
      } else if (route.view === 'about') {
        this.dim('wall', 0.2, 560);
        this.hide('archives');
        this.hide('tags');
        this.slide('about', 170, 620);
        this.show('about', 620);
      }
    }

    // 相机运镜
    const pose = POSES[route.view];
    const t0 = rig.theta;
    const p0 = rig.phi;
    const r0 = rig.radius;
    const tg0 = rig.target.clone();
    const dur = route.view === 'post' ? 760 : 640;
    this.machine.tween('rig', 0, 1, dur, (k) => {
      rig.theta = t0 + (pose.theta - t0) * k;
      rig.phi = p0 + (pose.phi - p0) * k;
      rig.radius = r0 + (pose.radius - r0) * k;
      rig.target.lerpVectors(tg0, pose.target, k);
    });
  }

  toggleSearch(force?: boolean): void {
    this.searchOpen = force ?? !this.searchOpen;
    if (this.searchOpen) {
      this.show('search', 360);
      this.slide('search', 430, 360);
      const input = this.panels.search.el.querySelector<HTMLInputElement>('input');
      input!.value = '';
      this.panels.search.el.querySelector<HTMLElement>('.m-results')!.innerHTML = '';
      input!.focus();
    } else {
      this.hide('search', 300);
      this.slide('search', 940, 300);
    }
  }

  /* ---------------- 键盘 ---------------- */

  private bindKeys(): void {
    window.addEventListener('keydown', (e) => {
      const inSearch = this.searchOpen;
      const inInput = document.activeElement?.tagName === 'INPUT';

      if (e.key === 'Escape') {
        if (this.searchOpen) return this.toggleSearch(false);
        if (this.route.view !== 'home') this.go({ view: 'home' });
        return;
      }
      if (inInput && !(e.key === '/' )) return;

      if (e.key === '/' && !inSearch) {
        e.preventDefault();
        this.toggleSearch(true);
        return;
      }
      if (this.route.view !== 'home' || this.searchOpen) {
        if (this.route.view === 'post') {
          const idx = this.posts.findIndex((p) => p.slug === this.currentSlug);
          if (e.key === 'ArrowLeft' && idx > 0) this.go({ view: 'post', slug: this.posts[idx - 1].slug });
          if (e.key === 'ArrowRight' && idx < this.posts.length - 1)
            this.go({ view: 'post', slug: this.posts[idx + 1].slug });
        }
        return;
      }

      // 案卷墙键盘导航
      const visible = this.cardEls;
      const focusAt = (i: number) => {
        this.kbIndex = (i + visible.length) % visible.length;
        for (const c of visible) c.classList.remove('kb-focus');
        visible[this.kbIndex].classList.add('kb-focus');
      };
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        focusAt(this.kbIndex + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        focusAt(this.kbIndex - 1);
      } else if (e.key === 'Enter' && this.kbIndex >= 0) {
        visible[this.kbIndex].click();
      }
    });
  }
}
