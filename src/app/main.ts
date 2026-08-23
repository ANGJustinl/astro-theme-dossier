import type { Post, Route } from './types';

/**
 * 机关启动:HTML 目录是页面本体(爬虫/无 JS),CSS3D+three 机关在可用时接管整页。
 */
export function bootMachine(): void {
  const root = document.getElementById('machine-root');
  const dataEl = document.getElementById('machine-data');
  if (!root || !dataEl) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let posts: Post[] = [];
  try {
    posts = JSON.parse(dataEl.textContent ?? '[]');
  } catch {
    return;
  }
  if (!posts.length) return;

  for (const p of posts) {
    const tpl = document.querySelector<HTMLTemplateElement>(
      `template.post-body[data-slug="${CSS.escape(p.slug)}"]`,
    );
    p.html = tpl?.innerHTML?.trim() || `<p>${p.description}</p>`;
  }

  void import('./boot')
    .then(({ createMachineUI }) => {
      try {
        createMachineUI(root, posts);
        document.documentElement.classList.add('app-live');
      } catch (err) {
        console.error('[dossier] 机关启动失败,保留平面目录:', err);
      }
    })
    .catch((err) => console.error('[dossier] 机关模块加载失败:', err));
}

export type { Route };
