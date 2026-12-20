import {writeProse} from '../Prose.js';
import {element, projectImage} from './Elements.js';

export function exhibit(spec) {
  if (!spec) return null;
  const figure = element('figure','exhibit');
  if (spec.type === 'image') {
    const image = element('img');
    image.loading = 'lazy';
    image.decoding = 'async';
    image.src = projectImage(spec.image);
    image.alt = spec.alt;
    figure.append(image);
  } else if (spec.type === 'code') {
    figure.append(element('pre','',spec.code));
  } else if (spec.type === 'flow') {
    const flow = element('div','mini-flow');
    const input = element('div', 'ports');
    input.append(...spec.inputs.map(name => element('span','',name)));
    flow.append(input,element('i','','↓'),element('strong','',spec.process),element('i','','↓'),element('span','',spec.output));
    figure.append(flow);
  } else return null;
  figure.append(writeProse(element('figcaption',''), spec.caption));
  return figure;
}
