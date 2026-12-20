import {writeProse} from '../Prose.js';
export function createInspector(container, svg, nodes, uid) {
  const tip = document.createElement('div');
  tip.hidden = true;
  tip.id = uid + '-note';
  tip.className = 'bp-note';
  tip.setAttribute('role', 'tooltip');
  const title = document.createElement('strong');
  const text = document.createElement('span');
  tip.append(title, text);
  container.append(tip);
  const entries = new Map(nodes.map(entry => [entry.node, entry]));
  const listeners = new AbortController();
  let active = null, pinned = false, timer;
  function on(target, event, handler, capture = false) {
    target.addEventListener(event, handler, {capture, signal: listeners.signal});
  }
  function close() {
    clearTimeout(timer);
    active?.removeAttribute('aria-describedby');
    active?.removeAttribute('data-inspected');
    active = null;
    pinned = false;
    tip.hidden = true;
    delete container.dataset.inspecting;
  }
  function place() {
    if (!active) return;
    const area = container.getBoundingClientRect(), anchor = active.getBoundingClientRect();
    const clip = container.closest('.zoom-scroll')?.getBoundingClientRect() ?? area;
    const left = Math.max(clip.left, area.left, 0) - area.left + 5;
    const right = Math.min(clip.right, area.right, innerWidth) - area.left - 5;
    const top = Math.max(clip.top, area.top, 0) - area.top + 4;
    const bottom = Math.min(clip.bottom, area.bottom, innerHeight) - area.top - 4;
    tip.style.maxWidth = Math.max(95, Math.min(252, right - left)) + 'px';
    const rect = tip.getBoundingClientRect();
    const x = (anchor.left + anchor.right) / 2 - area.left - rect.width / 2;
    const below = anchor.bottom - area.top + 5;
    const y = below + rect.height <= bottom ? below : anchor.top - area.top - rect.height - 5;
    tip.style.left = Math.max(left, Math.min(right - rect.width, x)) + 'px';
    tip.style.top = Math.max(top, Math.min(bottom - rect.height, y)) + 'px';
  }
  function show(node, pin = false) {
    if (!entries.has(node) || node.getAttribute('aria-hidden') === 'true') return;
    clearTimeout(timer);
    if (active !== node) {
      close();
      const {model} = entries.get(node);
      active = node;
      title.textContent = model.label;
      writeProse(text,model.detail || 'Component note pending.');
      active.setAttribute('aria-describedby', tip.id);
      active.dataset.inspected = '';
      container.dataset.inspecting = '';
      tip.hidden = false;
    }
    if (pin) pinned = true;
    place();
  }
  function toggle(node) {
    if (active === node && pinned) close();
    else show(node, true);
  }
  function leave() {
    if (!pinned) timer = setTimeout(close, 100);
  }
  const block = event => event.target.closest?.('.bp-block');
  on(svg, 'pointerover', e => {
    if (e.pointerType !== 'touch' && !pinned) show(block(e));
  });
  on(svg, 'pointerout', e => {
    const node = block(e);
    if (node && node !== e.relatedTarget?.closest?.('.bp-block') && node !== document.activeElement) leave();
  });
  on(tip, 'pointerenter', () => clearTimeout(timer));
  on(tip, 'pointerleave', leave);
  on(svg, 'focusin', e => show(block(e)));
  on(svg, 'focusout', () => close());
  on(svg, 'click', e => { if (block(e)) toggle(block(e)); });
  on(svg, 'keydown', e => {
    if (block(e) && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      toggle(block(e));
    }
  });
  on(document, 'keydown', e => {
    if (active && e.key === 'Escape') { e.preventDefault(); close(); }
  });
  on(document, 'pointerdown', e => {
    if (active && !active.contains(e.target) && !tip.contains(e.target)) close();
  }, true);
  on(document, 'scroll', place, true);
  on(window, 'resize', place);
  return {
    update() {
      if (active?.getAttribute('aria-hidden') === 'true') close();
      else place();
    },
    destroy() { close(); listeners.abort(); tip.remove(); }
  };
}
