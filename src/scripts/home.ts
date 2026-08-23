/**
 * 案卷目录交互:指针微倾 / 检索 / 街区筛选 / 键盘导航 / 已读印章。
 * 全部渐进增强 —— 无 JS 时目录与文章照常可用。
 */

const READ_KEY = 'dossier-read';

function readSet(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

function slugOf(card: HTMLElement): string {
  return (card as HTMLAnchorElement).getAttribute('href')?.replace(/\/posts\/|\/$/g, '') ?? '';
}

export function bootHome(): void {
  const cards = [...document.querySelectorAll<HTMLAnchorElement>('.card')];
  const input = document.querySelector<HTMLInputElement>('.toolbar input');
  const chips = [...document.querySelectorAll<HTMLButtonElement>('.chips button')];
  const count = document.querySelector<HTMLElement>('[data-count]');
  const empty = document.querySelector<HTMLElement>('[data-empty]');

  // ---- 已读印章 ----
  const read = readSet();
  for (const c of cards) if (read.has(slugOf(c))) c.classList.add('read');

  // ---- 指针微倾(每卡独立,±3.5°) ----
  if (window.matchMedia('(hover: hover)').matches) {
    for (const c of cards) {
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        c.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`);
        c.style.setProperty('--rx', `${(-y * 5).toFixed(2)}deg`);
      });
      c.addEventListener('pointerleave', () => {
        c.style.setProperty('--rx', '0deg');
        c.style.setProperty('--ry', '0deg');
      });
    }
  }

  // ---- 检索 + 筛选 ----
  let tag = '';
  let query = '';

  const apply = () => {
    let shown = 0;
    for (const c of cards) {
      const q = query.trim().toLowerCase();
      const hit =
        (tag === '' || c.dataset.sectorTag === tag) &&
        (q === '' || (c.dataset.text ?? '').includes(q));
      if (hit) shown += 1;
      if (hit && c.classList.contains('hide')) {
        c.removeAttribute('data-gone');
        // 双 rAF 触发从 hide 态回正
        requestAnimationFrame(() =>
          requestAnimationFrame(() => c.classList.remove('hide')),
        );
      } else if (!hit && !c.classList.contains('hide')) {
        c.classList.add('hide');
        window.setTimeout(() => {
          if (c.classList.contains('hide')) c.setAttribute('data-gone', '');
        }, 260);
      }
    }
    if (count) count.textContent = `${shown} / ${cards.length} 案卷`;
    if (empty) empty.hidden = shown > 0;
  };

  input?.addEventListener('input', () => {
    query = input.value;
    apply();
  });
  for (const chip of chips) {
    chip.addEventListener('click', () => {
      tag = chip.dataset.tag ?? '';
      for (const x of chips) x.classList.toggle('active', x === chip);
      apply();
    });
  }

  // ---- 键盘导航:/ 聚焦检索,↑↓ 选卷,Enter 打开,Esc 清空 ----
  let kbIndex = -1;
  const visible = () => cards.filter((c) => !c.classList.contains('hide'));
  const focusCard = (i: number) => {
    const list = visible();
    if (!list.length) return;
    kbIndex = (i + list.length) % list.length;
    for (const c of cards) c.classList.remove('kb-focus');
    const target = list[kbIndex];
    target.classList.add('kb-focus');
    target.scrollIntoView({ block: 'nearest' });
  };

  window.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== input) {
      e.preventDefault();
      input?.focus();
      return;
    }
    if (e.key === 'Escape' && document.activeElement === input) {
      input.value = '';
      query = '';
      apply();
      input.blur();
      return;
    }
    if (document.activeElement === input) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusCard(kbIndex + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusCard(kbIndex - 1);
    } else if (e.key === 'Enter') {
      visible()[kbIndex]?.click();
    }
  });

  apply();
}

bootHome();
