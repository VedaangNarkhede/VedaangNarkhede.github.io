import {writeProse} from '../Prose.js';
import {element, link} from './Elements.js';

export function initExperience(section, header, records, signal) {
  section.hidden = !records.length;
  if (section.hidden) return () => {};
  const pin = section.querySelector('.work-pin');
  const workList = pin.querySelector('.work-cards');
  const nav = pin.querySelector('.work-nav');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const record of records) {
    const article = element('article', 'work-card');
    article.tabIndex = -1;
    const rail = element('div', 'rail');
    rail.setAttribute('aria-hidden','true');
    const initials = (record.company.replace(/[^A-Za-z ]/g,'').match(/[A-Z]/g) || [record.company[0]]).slice(0,2).join('');
    rail.append(element('i', 'track'),element('span', 'seal', initials));
    const meta = element('div', 'work-meta');
    const heading = element('h3');
    heading.append(record.url ? link(record.url, record.company) : record.company);
    meta.append(element('time', 'period', record.period), heading, writeProse(element('p','work-context'), record.context), element('p','work-role',record.role));
    const contribution = element('div', 'work-done');
    const items = element('ul');
    for (const item of record.work) items.append(writeProse(element('li', ''), item));
    contribution.append(element('p', 'work-label', 'My work'), items);
    article.append(rail, meta, contribution);
    workList.append(article);
  }
  const cards = [...workList.children];
  const count = element('span', 'count');
  const previous = element('button', '', '↑');
  const next = element('button', '', '↓');
  previous.setAttribute('aria-label','Previous experience');
  next.setAttribute('aria-label','Next experience');
  nav.append(count, previous, next);
  nav.hidden = cards.length < 2;
  let index = -1;
  let attached = false;
  let mastHeight = 0;
  let trackSize = 0;
  let frame = 0;
  function select(indexToShow) {
    if (index === indexToShow) return;
    index = indexToShow;
    cards.forEach((card,i) => {
      card.classList.toggle('active',i === index);
      card.inert = attached && i !== index;
    });
    previous.disabled = index <= 0;
    next.disabled = index >= cards.length - 1;
    count.textContent = (index + 1) + ' / ' + cards.length;
  }
  function renderPosition() {
    frame = 0;
    const rect = section.getBoundingClientRect();
    if (!rect.height) return;
    section.classList.toggle('onstage',rect.bottom > mastHeight && rect.top < innerHeight);
    if (attached) {
      const progress = Math.max(0, Math.min(1,(mastHeight - rect.top) / trackSize));
      select(Math.round(progress * (cards.length - 1)));
    } else if (cards.length) {
      const line = mastHeight + Math.min(170, innerHeight / 3);
      select(cards.reduce((current,card,i) => card.getBoundingClientRect().top <= line ? i : current, 0));
    }
  }
  function requestPosition() {
    if (!frame) frame = requestAnimationFrame(renderPosition);
  }
  function measure() {
    if (signal.aborted || !header.offsetHeight) return;
    mastHeight = header.offsetHeight;
    const available = innerHeight - mastHeight;
    const tallest = Math.max(0,...cards.map(card => card.offsetHeight));
    const style = getComputedStyle(pin);
    const needed = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) + pin.querySelector('.work-top').offsetHeight + tallest;
    attached = !reduced.matches && cards.length > 1 && needed <= available + 1;
    section.classList.toggle('pinned',attached);
    trackSize = Math.round(available * .83) * (cards.length - 1);
    section.style.height = attached ? (available + trackSize + 2) + 'px' : '';
    index = -1;
    renderPosition();
  }
  function jump(delta) {
    const target = Math.max(0,Math.min(cards.length - 1,index + delta));
    if (attached) {
      const start = section.getBoundingClientRect().top + scrollY - mastHeight;
      window.scrollTo({top:start + target * trackSize / (cards.length - 1),behavior:reduced.matches ? 'instant' : 'smooth'});
    } else cards[target]?.scrollIntoView({block:'start',behavior:reduced.matches ? 'instant' : 'smooth'});
  }
  previous.addEventListener('click',() => jump(-1));
  next.addEventListener('click',() => jump(1));
  addEventListener('scroll',requestPosition,{passive:true,signal});
  let resizeFrame = 0;
  function queueMeasure() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(measure);
  }
  const sizes = new ResizeObserver(queueMeasure);
  sizes.observe(header);
  addEventListener('resize',queueMeasure,{signal});
  reduced.addEventListener('change',queueMeasure,{signal});
  document.fonts.ready.then(measure);
  measure();
  signal.addEventListener('abort', () => {
    sizes.disconnect();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(resizeFrame);
  }, {once:true});
  return queueMeasure;
}
