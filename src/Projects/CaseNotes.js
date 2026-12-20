import {element} from './Elements.js';
import {writeProse} from '../Prose.js';
import {evidenceSections} from './EvidenceSections.js';
import {supportsEvidenceSource} from './EvidenceLinks.js';
import './CaseNotes.css';

const rowFormat = new Intl.NumberFormat('en-US');

function sourceLink(href, label, githubOnly = false) {
  if (!href) return null;
  let url;
  try { url = new URL(href); } catch { return null; }
  if (!supportsEvidenceSource(url) || url.username || url.password || (githubOnly && url.origin !== 'https://github.com')) return null;
  const anchor = element('a', 'text-link', label);
  anchor.href = url.href;
  return anchor;
}

export function stageSources(nodes, evidence) {
  const sources = new Map();
  for (const node of nodes) {
    if (!node.source) continue;
    if (!sources.has(node.source)) sources.set(node.source, []);
    sources.get(node.source).push(node.label.replace(/\s+/g, ' '));
  }
  if (!sources.size) return sourceLink(evidence, 'Inspect source', true);
  if (evidence && !sources.has(evidence)) sources.set(evidence, ['Stage implementation']);
  const list = element('ul');
  for (const [href, labels] of sources) {
    const anchor = sourceLink(href, labels.join(' / '), true);
    if (!anchor) continue;
    const row = element('li');
    const filename = new URL(anchor.href).pathname.split('/').pop();
    anchor.append(' ', element('code', '', filename));
    row.append(anchor);
    list.append(row);
  }
  if (!list.childElementCount) return null;
  const details = element('details', 'stage-sources');
  details.append(element('summary', '', 'Source files'), list);
  return details;
}

function notesList(title, entries) {
  const section = element('section', 'notes-group');
  const list = element('dl', 'notes-list');
  for (const entry of entries) {
    const row = element('div');
    const detail = writeProse(element('dd'), entry.text);
    const source = sourceLink(entry.url, entry.label || 'Inspect source');
    if (source) detail.append(source);
    row.append(element('dt', '', entry.title), detail);
    list.append(row);
  }
  section.append(element('h3', '', title), list);
  return section;
}

function datasetList(title, entries, note) {
  const section = element('section', 'notes-group');
  const list = element('ul', 'dataset-list');
  for (const entry of entries) {
    const row = element('li');
    const metadata = element('div', 'dataset-meta');
    metadata.append(element('code', '', entry.file));
    const rows = typeof entry.rows === 'number' ? rowFormat.format(entry.rows) + ' rows' : entry.rows;
    if (rows) metadata.append(element('span', '', rows));
    const source = sourceLink(entry.url, entry.sourceLabel || 'View dataset');
    row.append(element('h4', '', entry.name), metadata, writeProse(element('p'), entry.usage));
    if (source) row.append(source);
    else if (entry.sourceLabel) row.append(element('span', 'source-status', entry.sourceLabel));
    for (const reference of entry.relatedSources ?? []) {
      const related = sourceLink(reference.url, reference.label);
      if (related) row.append(related);
    }
    list.append(row);
  }
  section.append(element('h3', '', title), list);
  if (note) section.append(writeProse(element('p', 'data-note'), note));
  return section;
}

function renderSection({kind,title,body,items,note}) {
  if (kind === 'notes') return notesList(title,items);
  if (kind === 'datasets') return datasetList(title,items ?? [],note);
  const section = element('section','notes-group');
  section.append(element('h3','',title),writeProse(element('p','notes-text'),body));
  return section;
}

export function buildCaseNotes(research) {
  if (!research) return null;
  const sections = evidenceSections(research);
  if (!research.intro && !sections.length) return null;
  const section = element('section', 'case-notes');
  const title = element('h2', '', 'Project evidence');
  title.id = 'case-evidence';
  title.tabIndex = -1;
  section.setAttribute('aria-labelledby', title.id);
  section.append(title);
  if (research.intro) section.append(writeProse(element('p','notes-intro'), research.intro));
  section.append(...sections.map(renderSection));
  return {section, title};
}
