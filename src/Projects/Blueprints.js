import {writeProse} from '../Prose.js';
import {exhibit} from './Exhibit.js';
import catalog from './Catalog.json';
import {element, link, tags} from './Elements.js';
import {projectDomains, projectDomain} from './Domains.js';
import {installSettling} from './Settling.js';
import './Blueprints.css';

function projectCard(item) {
  const card = element('article','dossier');
  const sheet = element('div','dossier-sheet');
  const abstract = element('div','abstract');
  const brief = element('dl','brief');
  const fields = [['Question',item.question],['Approach',item.approach],['Output',item.result]];
  for (const [name,text] of fields) {
    const row = element('div');
    row.append(element('dt','',name),writeProse(element('dd',''), text));
    brief.append(row);
  }
  abstract.append(element('h3','',item.name),writeProse(element('p',''), item.summary),brief,tags(item.stack),
    link('Explore system','#/project/' + encodeURIComponent(item.id),'action'));
  sheet.append(abstract);
  const preview = exhibit(item.exhibit);
  if (preview) sheet.append(preview);
  card.append(element('div','folder-tab',item.discipline),sheet);
  return card;
}

export function mountProjects(host) {
  host.hidden = !catalog.length;
  if (host.hidden) return;
  const scope = new AbortController();
  const region = element('div','blueprints bp-overview');
  const heading = element('div','bp-heading');
  const title = element('h2','','Project ');
  title.id = 'projects-title';
  title.append(element('em','','blueprints'));
  heading.append(title,element('p','','Browse the work, then open a project to follow the engineering decisions from input to output.'));
  const filters = element('div','project-filters');
  filters.setAttribute('role','group');
  filters.setAttribute('aria-label','Filter projects by domain');
  const cards = catalog.map(projectCard);
  const visibleCards = [...cards];
  const status = element('p','project-filter-status');
  status.setAttribute('role','status');
  const empty = element('p','project-empty','No projects in this category yet.');
  empty.hidden = true;
  const buttons = new Map();
  function applyFilter(value) {
    visibleCards.length = 0;
    cards.forEach((card,i) => {
      card.hidden = value !== 'all' && projectDomain(catalog[i]) !== value;
      if (!card.hidden) visibleCards.push(card);
    });
    for (const [key,button] of buttons) button.setAttribute('aria-pressed',String(key === value));
    status.textContent = visibleCards.length + (visibleCards.length === 1 ? ' project' : ' projects');
    empty.hidden = visibleCards.length !== 0;
  }
  for (const [value,label] of [['all','All Projects'],...projectDomains]) {
    const button = element('button','',label);
    button.type = 'button';
    button.addEventListener('click',() => applyFilter(value), {signal:scope.signal});
    buttons.set(value,button);
    filters.append(button);
  }
  applyFilter('all');
  region.append(heading,filters,status,empty,...cards);
  host.replaceChildren(region);
  host.setAttribute('aria-labelledby',title.id);
  const inset = () => parseFloat(getComputedStyle(region).getPropertyValue('--mast')) || 0;
  installSettling(region,visibleCards,inset,scope.signal);
  return () => {scope.abort(); region.remove();};
}

export async function mountProject(host, id) {
  const item = catalog.find(record => record.id === id);
  if (!item) {
    const message = element('section','blueprints bp-reader');
    message.append(element('h1','','Project unavailable'),link('Return to projects','#/home/projects','action'));
    host.replaceChildren(message);
    return () => message.remove();
  }
  const {mountReader} = await import('./Reader.js');
  return mountReader(host,item,catalog[(catalog.indexOf(item) + 1) % catalog.length]);
}
