/**
 * 文章页:阅读进度红条 / 纸张微倾 / 阅读完成标记(localStorage) / ←→ 换篇。
 */

const READ_KEY = 'dossier-read';
const READ_RATIO = 0.7;

export function bootPost(): void {
  const sheet = document.querySelector<HTMLElement>('.sheet');
  const progress = document.querySelector<HTMLElement>('.progress');
  const slug = sheet?.dataset.slug ?? '';
  const prev = document.querySelector<HTMLAnchorElement>('.nav-sheet.prev:not([aria-hidden])');
  const next = document.querySelector<HTMLAnchorElement>('.nav-sheet.next:not([aria-hidden])');

  // ---- 纸张指针微倾(极轻,±1.6°) ----
  if (sheet && window.matchMedia('(hover: hover)').matches) {
    sheet.addEventListener('pointermove', (e) => {
      const r = sheet.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      sheet.style.setProperty('--ry', `${(x * 3.2).toFixed(2)}deg`);
    });
    sheet.addEventListener('pointerleave', () => {
      sheet.style.setProperty('--ry', '0deg');
    });
  }

  // ---- 阅读进度 + 完成标记 ----
  let marked = false;
  try {
    marked = (JSON.parse(localStorage.getItem(READ_KEY) ?? '[]') as string[]).includes(slug);
  } catch {
    marked = false;
  }

  const onScroll = () => {
    if (!progress) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? window.scrollY / max : 1;
    progress.style.width = `${Math.min(1, ratio) * 100}%`;
    if (!marked && ratio > READ_RATIO) {
      marked = true;
      try {
        const list = new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? '[]') as string[]);
        list.add(slug);
        localStorage.setItem(READ_KEY, JSON.stringify([...list]));
      } catch {
        /* 隐私模式等场景静默跳过 */
      }
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---- ←→ 换篇 ----
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' && prev) location.href = prev.href;
    if (e.key === 'ArrowRight' && next) location.href = next.href;
  });
}

bootPost();
