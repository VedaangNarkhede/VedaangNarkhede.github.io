import './App.css';
import './Home/Home.css';
import {mountTheme} from './Theme.js';
import {showAperture} from './Opening/Aperture.js';
import {name as ownerName} from './Home/Profile.json';

const home = document.getElementById('home');
const reader = document.getElementById('reader');
const entrance = document.getElementById('entrance');
const sections = new Set(['about', 'skills', 'education', 'experience', 'achievements', 'certifications', 'projects', 'links']);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const title = document.title;
let homeReady;
let release = () => {};
let revision = 0;
let view = '';
history.scrollRestoration = 'manual';

function frame() {
  return new Promise(resolve => requestAnimationFrame(resolve));
}

function prepareHome() {
  if (!homeReady) {
    homeReady = Promise.all([import('./Home/Home.js'), import('./Projects/Blueprints.js'), import('./Links/Links.js')])
      .then(async ([{mountHome}, {mountProjects}, {mountLinks}]) => {
        const page = mountHome(home);
        mountProjects(page.projects);
        mountLinks(page.links);
        const portrait = home.querySelector('#about img');
        await Promise.allSettled([portrait?.decode(), document.fonts.ready]);
        await frame();
        page.refresh();
        return page;
      });
  }
  return homeReady;
}

function address() {
  const path = location.hash.slice(1);
  const project = /^\/project\/([a-z0-9-]+)\/?$/.exec(path);
  if (project) return {type:'reader', id:project[1]};
  const section = path.split('/')[2];
  return {type:!path || !view ? 'entrance' : 'home', section:sections.has(section) ? section : 'about'};
}

function moveToSection(section, smooth) {
  const behavior = smooth && !motion.matches ? 'smooth' : 'instant';
  const target = document.getElementById(section);
  if (!target || target.hidden || section === 'about') window.scrollTo({top:0, behavior});
  else target.scrollIntoView({behavior, block:'start'});
}

function enterPortfolio(section) {
  const veil = document.createElement('div');
  veil.className = 'portfolio-arrival';
  veil.setAttribute('aria-hidden','true');
  document.body.append(veil);
  setTimeout(() => veil.remove(), 750);
  history.replaceState(null, '', '#/home/' + section);
  navigate();
}

function readerFrame() {
  const bar = document.createElement('header');
  bar.className = 'reader-bar';
  const back = document.createElement('a');
  back.href = '#/home/projects';
  back.textContent = '← Project blueprints';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  const unbind = mountTheme(toggle);
  bar.append(back,toggle);
  const content = document.createElement('main');
  reader.replaceChildren(bar,content);
  return {content, unbind};
}

function showError() {
  const region = document.createElement('main');
  region.className = 'route-error';
  const heading = document.createElement('h1');
  heading.textContent = 'This page could not be loaded.';
  const retry = document.createElement('button');
  retry.textContent = 'Reload page';
  retry.type = 'button';
  retry.addEventListener('click', () => location.reload());
  region.append(heading,retry);
  reader.hidden = false;
  reader.replaceChildren(region);
}

async function navigate() {
  const token = ++revision;
  const route = address();
  const previous = view;
  view = route.type;
  release();
  release = () => {};
  reader.replaceChildren();
  reader.hidden = route.type !== 'reader';
  home.hidden = route.type === 'reader';
  home.inert = route.type === 'entrance';
  document.documentElement.toggleAttribute('data-entering', home.inert);
  document.title = title;
  try {
    if (route.type === 'entrance') {
      const shell = showAperture(entrance);
      release = () => shell.remove();
      window.scrollTo({top:0, behavior:'instant'});
      const opening = import('./Opening/Opening.js');
      const ready = prepareHome();
      const {mountOpening} = await opening;
      if (token !== revision) return;
      release = mountOpening(shell, {ready, name:ownerName, onEnter:() => enterPortfolio(route.section)});
      await ready;
    } else if (route.type === 'reader') {
      window.scrollTo({top:0, behavior:'instant'});
      const {content, unbind} = readerFrame();
      release = unbind;
      const {mountProject} = await import('./Projects/Blueprints.js');
      if (token !== revision) return;
      const dispose = await mountProject(content,route.id);
      if (token !== revision) return dispose();
      release = () => { unbind(); dispose(); };
      const heading = content.querySelector('h1');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({preventScroll:true});
      }
    } else {
      const page = await prepareHome();
      if (token !== revision) return;
      page.refresh();
      await frame();
      if (token !== revision) return;
      const bookmark = previous === 'reader' && history.state?.portfolioReturn;
      if (bookmark && Number.isFinite(bookmark.top)) {
        window.scrollTo({top:bookmark.top, behavior:'instant'});
        home.querySelector('a[href="' + CSS.escape(bookmark.href) + '"]')?.focus({preventScroll:true});
        return;
      }
      moveToSection(route.section, previous === 'home');
      if (previous !== 'home') {
        const section = document.getElementById(route.section);
        const heading = (section.hidden ? document.getElementById('about') : section).querySelector('h1,h2');
        if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); }
      }
    }
  } catch (error) {
    if (token !== revision) return;
    console.error('Portfolio navigation failed', error);
    release();
    release = () => {};
    home.hidden = true;
    document.documentElement.removeAttribute('data-entering');
    showError();
  }
}

window.addEventListener('hashchange', navigate);
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const href = event.target.closest('a')?.getAttribute('href');
  if (view === 'home' && href?.startsWith('#/project/')) {
    history.replaceState({portfolioReturn:{top:scrollY,href}}, '');
  }
  if (href?.startsWith('#/home/') && href === location.hash) {
    event.preventDefault();
    moveToSection(address().section,true);
  }
});
navigate();
