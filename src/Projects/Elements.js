import {assetUrl} from '../Assets.js';

export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function tags(values) {
  const list = element('ul', 'tags');
  list.append(...values.map(value => element('li', '', value)));
  return list;
}

export function link(title, href, className) {
  const node = element('a', className, title);
  if (href.startsWith('#/')) node.href = href;
  else {
    const target = new URL(href);
    if (target.origin !== 'https://github.com') throw new Error('Unsupported source link');
    node.href = target.href;
  }
  return node;
}

export function projectImage(filename) {
  const url = assetUrl('Projects', 'Projects/' + filename);
  if (!url) throw new Error('Expected a local raster image filename');
  return url;
}

export function goToSection(node) {
  node.scrollIntoView({
    block: 'start',
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  });
}
