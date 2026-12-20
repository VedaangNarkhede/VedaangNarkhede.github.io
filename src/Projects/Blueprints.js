import {writeProse} from '../Prose.js';
import {exhibit} from './Exhibit.js';
import catalog from './Catalog.json';
import {element, goToSection, link, tags} from './Elements.js';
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
  const index = element('nav','project-index');
  index.setAttribute('aria-label','Jump to a project');
  const cards = catalog.map(projectCard);
  for (const [i,item] of catalog.entries()) {
    const button = element('button','',item.name);
    button.type = 'button';
    button.addEventListener('click',() => goToSection(cards[i]), {signal:scope.signal});
    index.append(button);
  }
  region.append(heading,index,...cards);
  host.replaceChildren(region);
  host.setAttribute('aria-labelledby',title.id);
  const inset = () => parseFloat(getComputedStyle(region).getPropertyValue('--mast')) || 0;
  installSettling(region,cards,inset,scope.signal);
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
