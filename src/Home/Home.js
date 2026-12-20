import './Home.css';
import './Experience.css';
import './Navigation.css';
import './Sections.css';
import {mountTheme} from '../Theme.js';
import {profile} from './Profile.js';
import {initials} from './Elements.js';
import {renderSections} from './Sections.js';
import {initNavigation} from './Navigation.js';
import {initExperience} from './Experience.js';
import {mountCertifications} from './Certifications.js';

const layout = `
  <a class="home-skip" href="#/home/about">Skip to profile</a>
  <div class="home-atmosphere" aria-hidden="true"></div>
  <header class="masthead">
    <a class="brand" href="#/home/about"><span>.</span></a>
    <nav aria-label="Portfolio sections">
      <a href="#/home/about" data-section="about">About</a>
      <a href="#/home/skills" data-section="skills">Skills<span class="nav-shortening"> &amp; education</span></a>
      <a href="#/home/experience" data-section="experience">Experience</a>
      <a href="#/home/achievements" data-section="achievements">Achievements</a>
      <a href="#/home/certifications" data-section="certifications">Certifications</a>
      <a href="#/home/projects" data-section="projects">Projects</a>
      <a href="#/home/links" data-section="links">Profile links</a>
    </nav>
    <button data-theme-toggle type="button" aria-label="Switch color theme"></button>
  </header>
  <main class="home-main">
    <section class="home-width" id="about" aria-labelledby="name"></section>
    <div class="home-background home-width">
      <section id="skills"></section>
      <section id="education"></section>
    </div>
    <section id="experience" aria-labelledby="experience-title">
      <div class="work-pin home-width">
        <div class="work-top"><h2 id="experience-title">Experience<span>.</span></h2><div class="work-nav" role="group" aria-label="Choose an experience"></div></div>
        <div class="work-cards"></div>
      </div>
    </section>
    <section class="home-width" id="achievements"></section>
    <section class="home-width home-certifications" id="certifications"></section>
    <section id="projects" aria-label="Projects"></section>
    <section id="links" aria-label="Profile links"></section>
  </main>
  <footer class="home-footer home-width" aria-label="Contact details"></footer>
  <button type="button" class="home-top" aria-label="Back to top" title="Back to top" hidden><span aria-hidden="true">↑</span></button>`;

export function mountHome(host) {
  const controller = new AbortController();
  const {signal} = controller;
  host.classList.add('portfolio-home');
  host.innerHTML = layout;
  const brand = host.querySelector('.brand');
  brand.prepend(initials(profile.name));
  brand.setAttribute('aria-label', profile.name + ', home');
  renderSections(host, profile, signal);
  mountCertifications(host.querySelector('#certifications'),profile.certifications ?? [],signal);
  const releaseTheme = mountTheme(host.querySelector('[data-theme-toggle]'));
  const updateExperience = initExperience(host.querySelector('#experience'), host.querySelector('.masthead'), profile.experience, signal);
  const skillsLink = host.querySelector('a[data-section="skills"]');
  if (!profile.skills.length && profile.education.length) {
    skillsLink.dataset.section = 'education';
    skillsLink.href = '#/home/education';
    skillsLink.textContent = 'Education';
  } else if (!profile.education.length) skillsLink.textContent = 'Skills';
  const updateNavigation = initNavigation(host, signal);
  host.querySelector('.home-top').addEventListener('click', () => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({top:0, behavior:reduce ? 'instant' : 'smooth'});
    host.querySelector('#name').focus({preventScroll:true});
  }, {signal});
  host.querySelector('.home-skip').addEventListener('click', () => {
    host.querySelector('#name').focus({preventScroll:true});
  }, {signal});
  return {
    projects:host.querySelector('#projects'),
    links:host.querySelector('#links'),
    refresh() { updateNavigation(); updateExperience(); },
    dispose() {
      controller.abort();
      if (typeof releaseTheme === 'function') releaseTheme();
      host.replaceChildren();
      host.classList.remove('portfolio-home');
    }
  };
}
