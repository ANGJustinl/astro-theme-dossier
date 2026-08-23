import { createMachine, type Machine } from './machine';
import { buildRoom } from './room';
import { MachineUI } from './views';
import type { Post, Route } from './types';

export function createMachineUI(root: HTMLElement, posts: Post[]): Machine {
  const machine = createMachine(root);
  buildRoom(machine);

  const ui = new MachineUI(machine, posts, (route: Route) => {
    const hash =
      route.view === 'home' ? '#/' : route.view === 'post' ? `#/post/${route.slug}` : `#/${route.view}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);
  });

  // 深链:#/post/slug · #/archives · #/tags · #/about
  const m = location.hash.match(/^#\/post\/([\w-]+)/);
  const view = location.hash.replace('#/', '').split('/')[0];
  const start: Route =
    m
      ? { view: 'post', slug: m[1] }
      : view === 'archives' || view === 'tags' || view === 'about'
        ? ({ view } as Route)
        : { view: 'home' };
  ui.go(start, { silent: true });

  window.addEventListener('hashchange', () => {
    const mm = location.hash.match(/^#\/post\/([\w-]+)/);
    const v = location.hash.replace('#/', '').split('/')[0];
    const next: Route =
      mm
        ? { view: 'post', slug: mm[1] }
        : v === 'archives' || v === 'tags' || v === 'about'
          ? ({ view: v } as Route)
          : { view: 'home' };
    if (
      next.view === (ui.route as { view: string }).view &&
      (next.view !== 'post' || (next as { slug?: string }).slug === (ui.route as { slug?: string }).slug)
    ) {
      return;
    }
    ui.go(next, { silent: true });
  });

  window.addEventListener('resize', () => machine.resize());
  return machine;
}
