import {assetUrl} from '../Assets.js';
import {element} from './Elements.js';
import './Certifications.css';

const categories = [['course','Courses'],['hackathon','Hackathons']];

function certificateCard({title,issuer,year,image,alt}) {
  const card = element('li','certificate-card');
  const link = element('a','certificate-image');
  link.href = image;
  link.target = '_blank';
  link.rel = 'noopener';
  link.setAttribute('aria-label','Open certificate for '+title+' in a new tab');
  const img = element('img');
  img.src = image;
  img.alt = alt || title+' certificate';
  img.loading = 'lazy';
  img.decoding = 'async';
  link.append(img);
  const caption = element('div','certificate-caption');
  caption.append(element('h4','',title),element('p','',[issuer,year].filter(Boolean).join(' · ')));
  card.append(link,caption);
  return card;
}

function gallery(label, certificates, signal) {
  const panel = element('section','certificate-gallery');
  const heading = element('h3','',label);
  const bar = element('div','certificate-bar');
  const track = element('ul','certificate-track');
  track.setAttribute('aria-label',label+' certificates');
  track.append(...certificates.map(certificateCard));
  bar.append(heading);
  panel.append(bar,track);
  if (certificates.length === 1) return panel;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = element('div','certificate-controls');
  const previous = element('button','','←');
  const next = element('button','','→');
  const pause = element('button','','Pause');
  const count = element('span','certificate-count');
  previous.setAttribute('aria-label','Previous '+label.toLowerCase()+' certificate');
  next.setAttribute('aria-label','Next '+label.toLowerCase()+' certificate');
  pause.setAttribute('aria-label','Pause '+label.toLowerCase()+' autoplay');
  controls.append(previous,count,next,pause);
  bar.append(controls);

  let visible = false;
  let paused = motion.matches;
  let timer;
  const length = certificates.length;
  const index = () => Math.min(length-1,Math.round(track.scrollLeft/(track.clientWidth || 1)));
  function show(step) {
    const proposed = index()+step;
    const target = (proposed+length)%length;
    const wraps = target !== proposed;
    track.scrollTo({left:target*track.clientWidth,behavior:motion.matches || wraps ? 'instant' : 'smooth'});
  }
  function update() {
    count.textContent = (index()+1)+' / '+length;
  }
  function sync() {
    clearInterval(timer);
    if (!visible || paused || motion.matches || document.hidden) return;
    timer = setInterval(() => {
      if (!track.matches(':focus-within') && !track.matches(':hover') && !panel.closest('[hidden],[inert]')) show(1);
    },4600);
  }
  function setPaused(value) {
    paused = value;
    pause.hidden = motion.matches;
    pause.textContent = paused ? 'Play' : 'Pause';
    pause.setAttribute('aria-label',(paused ? 'Play ' : 'Pause ')+label.toLowerCase()+' autoplay');
    sync();
  }
  function browse(step) {
    show(step);
    sync();
  }
  track.addEventListener('scroll',update,{passive:true,signal});
  track.addEventListener('pointerup',sync,{signal});
  previous.addEventListener('click',() => browse(-1),{signal});
  next.addEventListener('click',() => browse(1),{signal});
  pause.addEventListener('click',() => setPaused(!paused),{signal});
  document.addEventListener('visibilitychange',sync,{signal});
  motion.addEventListener('change',() => setPaused(motion.matches),{signal});
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  },{threshold:.45});
  observer.observe(panel);
  signal.addEventListener('abort',() => {observer.disconnect(); clearInterval(timer);},{once:true});
  setPaused(paused);
  update();
  return panel;
}

export function mountCertifications(section, records, signal) {
  const certificates = records.map(record => ({...record,image:assetUrl('Certificates',record.image)}))
    .filter(record => record.image);
  section.hidden = !certificates.length;
  if (section.hidden) return;
  const title = element('h2','home-section-title','Certifications');
  title.id = 'certifications-title';
  const shelf = element('div','certificate-shelf');
  for (const [category,label] of categories) {
    const group = certificates.filter(record => record.category === category);
    if (group.length) shelf.append(gallery(label,group,signal));
  }
  section.setAttribute('aria-labelledby',title.id);
  section.append(title,shelf);
}
