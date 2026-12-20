import layouts from './Layouts.json';
import {name as ownerName} from '../Home/Profile.json';
import {buildReader} from './Chapters.js';
import {createDiagram} from './Diagram.js';
import {goToSection} from './Elements.js';
import {applyLayout} from './Parts.js';
import {installSettling} from './Settling.js';
import './Reader.css';
import './Diagram.css';

const files = import.meta.glob('./Cases/*.json', {import:'default'});

export async function mountReader(host, record, next) {
  const name = record.id[0].toUpperCase() + record.id.slice(1);
  const data = await files['./Cases/' + name + '.json']();
  if (!host.isConnected) return () => {};
  const item = {...record,...data};
  const view = buildReader(item,next);
  host.replaceChildren(view.root);
  document.title = item.name + ' · ' + ownerName;
  const scope = new AbortController();
  const {signal} = scope;
  const {parts} = view;
  const compact = matchMedia('(max-width:780px) and (orientation:portrait), (max-width:560px)');
  const inset = () => compact.matches ? view.visual.offsetHeight : 0;
  let currentPart, engine, frame = 0, active = -1;
  let needsSizing = true;
  function update() {
    frame = 0;
    const top = inset(), room = Math.max(1,innerHeight - top);
    if (needsSizing) {
      needsSizing = false;
      view.root.style.setProperty('--diagram-inset', top + 'px');
      view.root.style.setProperty('--visual-height', view.visual.offsetHeight + 'px');
    }
    const line = top + room * .5;
    let progress = 0;
    for (const chapter of view.sections.slice(1)) {
      const fraction = .5 + (line - chapter.getBoundingClientRect().top) / (room * .66);
      progress += Math.max(0, Math.min(1, fraction));
    }
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) progress = view.sections.length - 1;
    const index = Math.round(progress);
    const part = parts.find(section => index <= section.end);
    if (part !== currentPart) {
      engine?.destroy();
      currentPart = part;
      engine = createDiagram(view.diagram,applyLayout(part,layouts.projects?.[item.id]?.[part.id]));
      view.diagramTitle.textContent = parts.length > 1 ? part.title : 'System design';
    }
    engine.update(Math.max(0, Math.min(part.end - part.start, progress - part.start)));
    if (index !== active) {
      active = index;
      view.count.textContent = (index + 1) + ' / ' + view.sections.length;
      view.links.forEach((button,i) => {
        if (i === index) button.setAttribute('aria-current','step');
        else button.removeAttribute('aria-current');
      });
    }
  }
  function schedule() {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(update);
  }
  view.expand.addEventListener('click',() => {
    view.dialog.showModal();
    view.scroll.append(view.diagram);
    schedule();
  },{signal});
  view.close.addEventListener('click',() => view.dialog.close(),{signal});
  view.dialog.addEventListener('close',() => {
    view.slot.append(view.diagram);
    schedule();
  },{signal});
  view.links.forEach((button,i) => button.addEventListener('click',() => goToSection(view.sections[i]),{signal}));
  const resize = new ResizeObserver(() => {
    needsSizing = true;
    schedule();
  });
  resize.observe(view.visual);
  resize.observe(view.root);
  window.addEventListener('resize',schedule,{signal});
  window.addEventListener('scroll',schedule,{passive:true,signal});
  installSettling(view.root,view.sections,inset,signal);
  update();
  return () => {
    scope.abort();
    resize.disconnect();
    cancelAnimationFrame(frame);
    engine?.destroy();
    if (view.dialog.open) view.dialog.close();
    view.root.remove();
  };
}
