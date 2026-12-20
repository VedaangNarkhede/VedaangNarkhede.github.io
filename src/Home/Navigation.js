function makeProjector() {
  const projector = document.createElement('span');
  projector.className = 'nav-projector';
  projector.setAttribute('aria-hidden', 'true');
  const specks = [
    [48, -13, -23, 2.1, -.3], [53, 14, -30, 2.7, -1.7],
    [43, -6, -19, 2.35, -1.1], [57, 8, -20, 1.95, -.7],
    [51, 2, -27, 2.6, -2.2],
  ];
  for (const [origin, out, up, life, start] of specks) {
    const dot = document.createElement('i');
    dot.style.setProperty('--origin', origin + '%');
    dot.style.setProperty('--out', out + 'px');
    dot.style.setProperty('--up', up + 'px');
    dot.style.setProperty('--life', life + 's');
    dot.style.setProperty('--start', start + 's');
    projector.append(dot);
  }
  return projector;
}

export function initNavigation(host, signal) {
  const header = host.querySelector('.masthead');
  const topButton = host.querySelector('.home-top');
  const nav = header.querySelector('nav');
  const root = document.documentElement;
  const allLinks = [...nav.querySelectorAll('a[href^="#"]')];
  const targets = new Map(allLinks.map(link => [link, host.querySelector('#' + link.dataset.section)]));
  let links = allLinks;
  const projector = makeProjector();
  nav.append(projector);

  let headerHeight = 0;
  let current = -1;
  let frame = 0;
  let geometryChanged = true;

  function render() {
    frame = 0;
    if (!host.getClientRects().length || !header.getBoundingClientRect().height) return;
    if (geometryChanged) {
      links = allLinks.filter(link => {
        link.hidden = targets.get(link).hidden;
        return !link.hidden;
      });
      const height = header.offsetHeight;
      if (height !== headerHeight) {
        headerHeight = height;
        root.style.setProperty('--mast', height + 'px');
      }
    }
    topButton.hidden = scrollY < headerHeight;
    const viewport = root.clientHeight;
    const readingLine = headerHeight + Math.min(140, (viewport - headerHeight) * .25);
    let selected = 0;
    for (let i = 1; i < links.length; i++) {
      if (targets.get(links[i]).getBoundingClientRect().top <= readingLine) selected = i;
    }

    const finalBounds = targets.get(links.at(-1)).getBoundingClientRect();
    if (scrollY + viewport >= root.scrollHeight - 2 ||
        (finalBounds.top > headerHeight && finalBounds.bottom < viewport - 2)) {
      selected = links.length - 1;
    }
    if (current !== selected || geometryChanged) {
      const link = links[selected];
      const start = link.offsetLeft;
      const width = link.offsetWidth;
      projector.style.setProperty('--beam-x', (start + width / 2) + 'px');
      projector.style.setProperty('--beam-width', width + 'px');
      if (current !== selected || !link.hasAttribute('aria-current')) {
        for (const item of allLinks) item.removeAttribute('aria-current');
        link.setAttribute('aria-current', 'location');
        current = selected;
      }

      if (start < nav.scrollLeft || start + width > nav.scrollLeft + nav.clientWidth) {
        nav.scrollLeft = start - (nav.clientWidth - width) / 2;
      }
      geometryChanged = false;
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function remeasure() {
    geometryChanged = true;
    schedule();
  }
  const sizing = new ResizeObserver(remeasure);
  sizing.observe(header);
  sizing.observe(nav);
  for (const link of allLinks) sizing.observe(link);
  window.addEventListener('resize', remeasure, {signal});
  window.addEventListener('scroll', schedule, { passive: true, signal });
  window.addEventListener('pageshow', remeasure, {signal});
  document.addEventListener('visibilitychange', () => {
    root.toggleAttribute('data-page-hidden', document.hidden);
    if (!document.hidden) remeasure();
  }, {signal});
  root.toggleAttribute('data-page-hidden', document.hidden);
  render();
  const firstFrame = requestAnimationFrame(() => projector.classList.add('ready'));
  signal.addEventListener('abort', () => {
    sizing.disconnect();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(firstFrame);
  }, {once:true});
  return remeasure;
}
