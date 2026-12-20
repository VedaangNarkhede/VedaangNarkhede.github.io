import {plainProse,writeProse} from '../Prose.js';
import {exhibit} from './Exhibit.js';
import {element, goToSection, link, projectImage, tags} from './Elements.js';
import {buildCaseNotes, stageSources} from './CaseNotes.js';
import {getDiagramParts} from './Parts.js';

function chapterBlock(chapter, index, nodes) {
  const article = element('article','chapter');
  article.append(element('p','eyeline','Stage ' + String(index + 1).padStart(2,'0')),
    element('h2','',chapter.title),writeProse(element('p',''), chapter.body));
  if (chapter.result) article.append(writeProse(element('p','outcome'), chapter.result));
  if (chapter.image || chapter.sample) {
    const figure = element('figure', chapter.image ? 'detail-photo' : 'sample');
    if (chapter.image) {
      const anchor = element('a');
      anchor.href = projectImage(chapter.image);
      anchor.setAttribute('aria-label', 'Open full-size image: ' + plainProse(chapter.caption));
      const img = element('img');
      img.loading = 'lazy';
      if (chapter.imageSize) [img.width, img.height] = chapter.imageSize;
      img.src = anchor.href;
      img.alt = plainProse(chapter.caption);
      anchor.append(img);
      figure.append(anchor);
    } else figure.append(element('pre','',chapter.sample));
    figure.append(writeProse(element('figcaption',''), chapter.caption));
    article.append(figure);
  }
  const sources = stageSources(nodes, chapter.evidence);
  if (sources) article.append(sources);
  return article;
}

export function buildReader(item, next) {
  const root = element('div','blueprints bp-reader');
  const heading = element('header','bp-heading');
  const identity = element('div');
  identity.append(element('p','eyeline',item.discipline),element('h1','',item.name));
  const summary = element('div');
  summary.append(writeProse(element('p',''), item.summary),tags(item.stack));
  const notes = buildCaseNotes(item.research);
  if (notes) {
    const jump = element('button','action','View project evidence');
    jump.type = 'button';
    jump.addEventListener('click', () => {
      notes.title.focus({preventScroll:true});
      goToSection(notes.section);
    });
    summary.append(jump);
  }
  heading.append(identity,summary);
  if (item.liveUrl) {
    const destination = new URL(item.liveUrl);
    if (destination.protocol === 'https:' && !destination.username && !destination.password) {
      const live = element('a','action','Open live app');
      live.href = destination.href;
      summary.append(' ',live);
    }
  }

  const reading = element('div','reading');
  const visual = element('aside','visual');
  const bar = element('div','visual-head');
  const diagramTitle = element('span','','System design');
  const count = element('span');
  const expand = element('button','','Enlarge');
  expand.type = 'button';
  bar.append(diagramTitle,count,expand);
  const hint = element('p','component-hint','Hover, tap or focus a component for details.');
  const slot = element('div','diagram-slot');
  const diagram = element('div','diagram');
  slot.append(diagram);
  const nav = element('nav','chapter-nav');
  nav.setAttribute('aria-label','Jump to a stage');
  const links = item.chapters.map((ch,i) => {
    const button = element('button','',String(i + 1).padStart(2,'0'));
    button.type = 'button';
    button.setAttribute('aria-label',ch.title);
    button.title = ch.title;
    return button;
  });
  nav.append(...links);
  visual.append(bar,hint,slot,nav);
  const parts = getDiagramParts(item);
  const stageNodes = item.chapters.map(() => []);
  for (const part of parts) {
    for (const node of part.nodes) stageNodes[part.start + node.chapter].push(node);
  }
  const sections = item.chapters.map((chapter, i) => chapterBlock(chapter, i, stageNodes[i]));
  const narrative = element('section','narrative');
  narrative.setAttribute('aria-label','Project walkthrough');
  narrative.append(...sections);
  reading.append(visual,narrative);

  const footer = element('footer','bp-end');
  footer.append(link('All projects','#/home/projects'));
  if (item.repo) footer.append(link('Project repository',item.repo));
  if (next.id !== item.id) footer.append(link('Next · ' + next.name, '#/project/' + encodeURIComponent(next.id),'action'));
  const dialog = element('dialog','zoom');
  dialog.setAttribute('aria-label','Enlarged system diagram');
  const dialogHeader = element('div','zoom-head');
  const close = element('button','','Close');
  close.type = 'button';
  const scroll = element('div','zoom-scroll');
  scroll.tabIndex = 0;
  scroll.setAttribute('aria-label','Pan enlarged diagram');
  dialogHeader.append(element('strong','',item.name),close);
  dialog.append(dialogHeader,hint.cloneNode(true),scroll);
  root.append(heading);
  if (item.exhibit?.type === 'code') root.append(exhibit(item.exhibit));
  root.append(reading);
  if (notes) root.append(notes.section);
  root.append(footer,dialog);
  return {root, visual, diagram, diagramTitle, count, slot, expand, close, dialog, scroll, sections, links, parts};
}
