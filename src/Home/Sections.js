import {plainProse,writeProse} from '../Prose.js';
import {element, initials, link} from './Elements.js';

function contactList(contacts, full = false) {
  const list = element('ul', full ? 'home-contact-details' : 'home-contact-links');
  for (const {label, value, href} of contacts) {
    const item = element('li');
    const anchor = link(href);
    anchor.append(element('span', 'home-contact-label', label));
    if (full) anchor.append(element('span', 'home-contact-value', value));
    else anchor.setAttribute('aria-label', label + ', ' + value);
    item.append(anchor);
    list.append(item);
  }
  return list;
}

function portrait(profile, signal) {
  const mount = element('div', 'home-portrait');
  const plate = element('div', 'home-portrait-plate');
  const monogram = element('span', 'home-portrait-initials', initials(profile.name));
  monogram.setAttribute('aria-hidden', 'true');
  if (profile.photo) {
    const photo = element('img');
    photo.alt = profile.photoAlt ?? profile.name;
    photo.width = 760;
    photo.height = 760;
    photo.decoding = 'async';
    photo.fetchPriority = 'high';
    photo.addEventListener('error', () => photo.replaceWith(monogram), {once:true});
    photo.src = profile.photo;
    plate.append(photo);
  } else plate.append(monogram);
  mount.append(plate);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      mount.classList.toggle('home-portrait-visible', entry.isIntersecting);
    });
    observer.observe(mount);
    signal.addEventListener('abort', () => observer.disconnect(), {once:true});
  } else mount.classList.add('home-portrait-visible');
  return mount;
}

function renderAbout(section, profile, signal) {
  const intro = element('div', 'home-intro');
  const name = element('h1', 'home-name', profile.name);
  name.id = 'name';
  name.tabIndex = -1;
  intro.append(element('p', 'home-discipline', profile.headline), name, writeProse(element('p', 'home-summary'), profile.summary));
  section.classList.add('home-overview');
  section.setAttribute('aria-labelledby', name.id);
  section.replaceChildren(intro, portrait(profile, signal), contactList(profile.contacts));
}

function sectionTitle(section, title) {
  const heading = element('h2', 'home-section-title', title);
  heading.id = section.id + '-title';
  section.setAttribute('aria-labelledby', heading.id);
  return heading;
}

function renderSkills(section, groups, signal) {
  const list = element('ul', 'home-skill-tree');
  for (const group of groups) {
    const row = element('li', 'home-skill-row');
    const labels = element('ul', 'home-skill-tags');
    for (const skill of group.items) labels.append(element('li', '', skill));
    row.append(element('h3', '', group.name), labels);
    list.append(row);
  }
  section.replaceChildren(sectionTitle(section, 'Skills'), list);
  if (!('IntersectionObserver' in window)) return;
  list.classList.add('home-tree-ready');
  const observer = new IntersectionObserver(entries => {

    let delay = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.style.setProperty('--branch-delay', Math.min(delay, 200) + 'ms');
      entry.target.classList.add('home-branch-visible');
      observer.unobserve(entry.target);
      delay += 55;
    }
  }, {threshold:0.12});
  for (const row of list.children) observer.observe(row);
  signal.addEventListener('abort', () => observer.disconnect(), {once:true});
}

function renderEducation(section, records) {
  const list = element('ol', 'home-education-list');
  for (const record of records) {
    const item = element('li', 'home-education-item');
    const axis = element('span', 'home-education-axis');
    axis.setAttribute('aria-hidden', 'true');
    const copy = element('div', 'home-education-copy');
    copy.append(element('p', 'home-dates', record.period), element('h3', '', record.school),
      element('p', 'home-degree', record.degree), writeProse(element('p', 'home-education-detail'), record.detail));
    item.append(copy, axis);
    list.append(item);
  }
  section.replaceChildren(sectionTitle(section, 'Education'), list);
}

function renderAchievements(section, records) {
  section.classList.add('home-achievements');
  const list = element('ol', 'home-awards');
  for (const record of records) {
    const item = element('li', 'home-award');
    const title = writeProse(element('h3', ''), record.title);
    item.append(element('p', 'home-award-period', record.period), title, writeProse(element('p', 'home-award-detail'), record.detail));
    if (record.url) {
      const anchor = link(record.url, 'Event website', 'home-award-link');
      anchor.setAttribute('aria-label', plainProse(record.title) + ' event website');
      item.append(anchor);
    }
    list.append(item);
  }
  section.replaceChildren(sectionTitle(section, 'Achievements'), list);
}

export function renderSections(host, profile, signal) {
  renderAbout(host.querySelector('#about'), profile, signal);
  renderSkills(host.querySelector('#skills'), profile.skills, signal);
  renderEducation(host.querySelector('#education'), profile.education);
  renderAchievements(host.querySelector('#achievements'), profile.achievements);
  for (const section of ['skills','education','achievements']) {
    host.querySelector('#' + section).hidden = profile[section].length === 0;
  }
  host.querySelector('.home-background').hidden = !profile.skills.length && !profile.education.length;
  host.querySelector('.home-footer').append(contactList(profile.contacts, true));
}
