import './Links.css';
import github from './GitHub.svg';
import linkedin from './LinkedIn.svg';
import gmail from './Gmail.svg';
import {assetUrl} from '../Assets.js';
import {profile} from '../Home/Profile.js';
import {element, initials, link} from '../Home/Elements.js';

const brands = new Map([['github.com',github], ['linkedin.com',linkedin], ['gmail.com',gmail]]);

export function featuredContacts(contacts) {
  return contacts.filter(contact => {
    if (!URL.canParse(contact.href)) return false;
    const protocol = new URL(contact.href).protocol;
    if (protocol !== 'https:' && protocol !== 'mailto:') return false;
    return contact.showcase ?? (protocol === 'https:');
  });
}

function contactCard(contact, animatedHosts) {
  const anchor = link(contact.href,'','relay-card');
  const mark = element('span','mark');
  mark.setAttribute('aria-hidden','true');
  const label = element('span','relay-initials',initials(contact.label));
  const url = new URL(contact.href);
  const hostname = url.protocol === 'mailto:' ? url.pathname.split('@').at(-1).toLowerCase() : url.hostname.replace(/^www\./,'');
  const builtin = brands.get(hostname);
  const custom = assetUrl('Links', contact.logo);
  if (custom || builtin) {
    const image = element('img');
    image.alt = '';
    image.decoding = 'async';
    image.addEventListener('error', () => image.replaceWith(label), {once:true});
    if (!custom) {
      image.className = 'brand-silhouette';
      if (!animatedHosts.has(hostname)) {
        mark.dataset.brand = hostname;
        animatedHosts.add(hostname);
      }
    }
    image.src = custom || builtin;
    mark.append(image);
  } else mark.append(label);
  const name = element('span','relay-name');
  name.append(element('strong','',contact.label),element('small','',contact.value));
  const arrow = element('span','relay-arrow','↗');
  arrow.setAttribute('aria-hidden','true');
  anchor.append(mark,name,arrow);
  return anchor;
}

function enableRelay(stage) {
  const canvas = element('canvas');
  canvas.setAttribute('aria-hidden','true');
  stage.prepend(canvas);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let nearby = false;
  function loadRelay() {
    if (!nearby || reduced.matches) return;
    observer.disconnect();
    reduced.removeEventListener('change',loadRelay);
    import('./Relay.js').then(({startRelay}) => startRelay(stage)).catch(() => {});
  }
  const observer = new IntersectionObserver(entries => {
    nearby = entries.some(entry => entry.isIntersecting);
    loadRelay();
  }, {rootMargin:'120px'});
  observer.observe(stage);
  reduced.addEventListener('change',loadRelay);
}

export function mountLinks(host) {
  const contacts = featuredContacts(profile.contacts);
  host.hidden = !contacts.length;
  if (host.hidden) return;
  const section = element('div', 'contact-relay home-width');
  section.append(element('h2', 'relay-heading', 'Profile links'));
  const animatedHosts = new Set();
  for (let i = 0; i < contacts.length; i += 2) {
    const stage = element('div','relay-grid');
    for (const contact of contacts.slice(i, i + 2)) stage.append(contactCard(contact, animatedHosts));
    section.append(stage);
    if (stage.querySelector('[data-brand]')) enableRelay(stage);
  }
  host.replaceChildren(section);
}
