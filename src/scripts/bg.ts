/** 背景场景视差:指针驱动 --px/--py,滚动驱动 --sy(轻量 rAF 节流) */
export function bootBackground(): void {
  const root = document.documentElement;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let raf = 0;
  let tx = 0;
  let ty = 0;

  const apply = () => {
    raf = 0;
    root.style.setProperty('--px', tx.toFixed(3));
    root.style.setProperty('--py', ty.toFixed(3));
    root.style.setProperty('--sy', String(Math.min(2000, window.scrollY)));
  };

  window.addEventListener('pointermove', (e) => {
    tx = (e.clientX / window.innerWidth) * 2 - 1;
    ty = (e.clientY / window.innerHeight) * 2 - 1;
    if (!raf) raf = requestAnimationFrame(apply);
  });

  window.addEventListener(
    'scroll',
    () => {
      if (!raf) raf = requestAnimationFrame(apply);
    },
    { passive: true },
  );
}

bootBackground();
