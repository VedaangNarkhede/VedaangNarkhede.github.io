import './Opening.css';
import {thaw} from './Rime.js';
import largePass from './Art/Pass.webp';
import smallPass from './Art/PassMobile.webp';
import fern from './Art/Fern.webp';
import channels from './Art/Channels.webp';
import melt from './Art/Melt.webp';

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function makeStage(stage, name) {
  const scene = node('div', 'pass-scene');
  scene.setAttribute('aria-hidden', 'true');
  const cover = node('picture', 'pass-photo');
  const source = node('source');
  source.media = '(max-width: 680px)';
  source.srcset = smallPass;
  const photo = node('img');
  photo.alt = '';
  photo.fetchPriority = 'high';
  cover.append(source, photo);
  photo.src = largePass;
  const canvas = node('canvas', 'pass-canvas');
  const snow = node('div', 'pass-snow');
  snow.append(node('i'), node('i'));
  const frost = node('div', 'pass-rime');
  scene.append(cover, canvas, snow, frost);
  const title = node('div', 'pass-title');
  const enter = node('button', 'pass-enter', 'Enter');
  enter.type = 'button';
  enter.disabled = true;
  title.append(node('small', '', 'Engineering portfolio'), node('h1', '', name), enter);
  stage.prepend(scene, title);
  return {stage, photo, canvas, frost, enter};
}

function decode(source) {
  const image = new Image();
  image.src = source;
  return image.decode();
}

export function mountOpening(shell, {onEnter, ready, name, signal} = {}) {
  if (signal?.aborted) return () => {};
  const scope = new AbortController();
  const events = {signal:scope.signal};
  const {stage, photo, canvas, frost, enter} = makeStage(shell, name);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer, frame = 0, progress = 0, flight = 0, phaseStart = 0, deadline;
  let readyToReveal = false, pausedAt = 0, loaderTimer = 0;
  let animations = [];
  const theme = () => document.documentElement.dataset.theme === 'dark';
  const step = () => stage.dataset.step;

  function stopFrame() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function clearRime() {
    for (const effect of animations) effect.cancel();
    animations = [];
    frost.replaceChildren();
  }

  function dispose() {
    if (scope.signal.aborted) return;
    scope.abort();
    stopFrame();
    clearTimeout(deadline);
    clearTimeout(loaderTimer);
    clearRime();
    sizing.disconnect();
    themeChanges.disconnect();
    renderer?.dispose();
    renderer = null;
    stage.remove();
  }

  function settle() {
    stopFrame();
    clearRime();
    stage.dataset.step = 'ready';
    progress = 1;
    renderer?.draw(1, theme());
    enter.disabled = false;
  }

  function arrive() {
    if (step() !== 'flight') return;
    stage.dataset.step = 'arrived';
    stopFrame();
    onEnter?.();
  }

  function draw(now) {
    frame = 0;
    if (scope.signal.aborted || document.hidden) return;
    if (step() === 'reveal') {
      progress = Math.min(1, (now - phaseStart) / 6200);
      if (progress >= 1) return settle();
      renderer?.draw(progress, theme());
    } else if (step() === 'flight') {
      flight = Math.min(1, (now - phaseStart) / 2160);
      renderer?.draw(1, theme(), flight);
      if (flight >= 1) {
        frame = requestAnimationFrame(arrive);
        return;
      }
    } else return;
    frame = requestAnimationFrame(draw);
  }

  function startFlight() {
    if (step() !== 'ready') return;
    stage.dataset.step = 'flight';
    enter.disabled = true;
    if (motion.matches) return arrive();
    phaseStart = performance.now();
    frame = requestAnimationFrame(draw);
  }

  async function prepare() {
    await photo.decode();
    if (motion.matches || scope.signal.aborted) return;
    const weather = import('./Weather.js').then(async ({createScan}) => {
      if (scope.signal.aborted) return;
      const scan = await createScan(canvas, photo, scope.signal);
      if (scope.signal.aborted || step() !== 'loading') return scan.dispose();
      renderer = scan;
      renderer.draw(0, theme());
      stage.dataset.relief = 'true';
    });
    await Promise.allSettled([weather, ...[fern, channels, melt].map(decode)]);
  }

  function reveal() {
    clearTimeout(deadline);
    if (scope.signal.aborted || document.hidden || step() !== 'loading') return;
    if (motion.matches) return settle();
    stage.dataset.step = 'reveal';
    phaseStart = performance.now();
    thaw(frost, photo, (target, frames, timing) => {
      animations.push(target.animate(frames, timing));
    });
    frame = requestAnimationFrame(draw);
  }

  function redraw() {
    if (!renderer || document.hidden) return;
    renderer.resize();
    renderer.draw(progress, theme(), flight);
  }

  const sizing = new ResizeObserver(redraw);
  sizing.observe(stage);
  const themeChanges = new MutationObserver(redraw);
  themeChanges.observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
  photo.addEventListener('load', redraw, events);
  enter.addEventListener('click', startFlight, events);
  canvas.addEventListener('webglcontextlost', () => {
    renderer = null;
    delete stage.dataset.relief;
  }, events);
  function visibility() {
    stage.toggleAttribute('data-paused', document.hidden);
    if (document.hidden) {
      pausedAt = performance.now();
      stopFrame();
      for (const effect of animations) effect.pause();
      return;
    }
    if (step() === 'loading' && readyToReveal) return reveal();
    if (step() === 'reveal' || step() === 'flight') {
      if (pausedAt) phaseStart += performance.now() - pausedAt;
      for (const effect of animations) effect.play();
      stopFrame();
      frame = requestAnimationFrame(draw);
    }
    pausedAt = 0;
    redraw();
  }
  document.addEventListener('visibilitychange', visibility, events);
  motion.addEventListener('change', () => {
    if (!motion.matches) return;
    if (step() === 'reveal') settle();
    if (step() === 'flight') arrive();
  }, events);
  signal?.addEventListener('abort', dispose, {once:true, signal:scope.signal});
  const visualBudget = new Promise(resolve => { deadline = setTimeout(resolve, 6500); });
  const visuals = Promise.race([prepare().catch(() => {}), visualBudget]);
  const loaderPaint = new Promise(resolve => requestAnimationFrame(() => {
    if (scope.signal.aborted || motion.matches) return resolve();
    loaderTimer = setTimeout(resolve, 950);
  }));
  Promise.allSettled([ready, visuals, loaderPaint]).then(() => {
    readyToReveal = true;
    reveal();
  });
  return dispose;
}
