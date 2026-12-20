export function installSettling(container, slides, inset, signal) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0;
  let frame = 0;
  let held = false;
  function cancel() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function interacting() {
    return held || reduced.matches || document.hidden || container.closest('[hidden], [inert]') ||
      container.querySelector('dialog[open], [data-inspecting]') || window.getSelection()?.isCollapsed === false;
  }
  function align() {
    if (interacting()) return;
    const top = inset();
    const bounds = slides.map(slide => slide.getBoundingClientRect());
    const visible = bounds.map(rect => Math.max(0, Math.min(innerHeight,rect.bottom) - Math.max(top,rect.top)));
    if (visible.filter(size => size > 1).length < 2) return;
    const index = visible.indexOf(Math.max(...visible));
    if (visible[index] < (innerHeight - top) * .48) return;
    const rect = bounds[index];
    const distance = rect.top > top ? rect.top - top : Math.min(0, rect.bottom - innerHeight);
    if (Math.abs(distance) < 3) return;
    const start = scrollY;
    const end = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, start + distance));
    const begin = performance.now();
    function move(now) {
      if (interacting()) return cancel();
      const t = Math.min(1, (now - begin) / 360);
      window.scrollTo({top:start + (end - start) * (1 - (1 - t) ** 3), behavior:'instant'});
      frame = t < 1 ? requestAnimationFrame(move) : 0;
    }
    frame = requestAnimationFrame(move);
  }
  function arm() {
    clearTimeout(timer);
    if (!frame && !interacting()) timer = setTimeout(align, 1750);
  }
  window.addEventListener('scroll', arm, {passive:true, signal});
  window.addEventListener('wheel', cancel, {passive:true, signal});
  window.addEventListener('keydown', cancel, {signal});
  window.addEventListener('pointerdown', () => {held = true; cancel();}, {signal});
  function release() {
    held = false;
    arm();
  }
  window.addEventListener('pointerup', release, {signal});
  window.addEventListener('pointercancel', release, {signal});
  window.addEventListener('pagehide', cancel, {signal});
  reduced.addEventListener('change', cancel, {signal});
  document.addEventListener('visibilitychange', cancel, {signal});
  signal.addEventListener('abort', cancel, {once:true});
}
