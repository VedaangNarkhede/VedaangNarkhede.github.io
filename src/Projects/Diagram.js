import { blockShape, diagramBlock } from './Block.js';
import { routeDiagram } from './Routing.js';
import { completedFace, createParticleField } from './Particles.js';
import { createInspector } from './Inspector.js';

const NS = 'http://www.w3.org/2000/svg';
const width = 680, height = 520;
let diagramInstance = 0;

function element(type, attributes, parent) {
  const node = document.createElementNS(NS, type);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent?.append(node);
  return node;
}

export { diagramBlock };

function ease(value){const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);}

export function createDiagram(container, project) {
  const uid='flow-'+(++diagramInstance);
  const svg=element('svg',{class:'bp-diagram',viewBox:'0 0 680 520',role:'group',
    'aria-labelledby':uid+'-title','aria-describedby':uid+'-description'},container);
  element('title',{id:uid+'-title'},svg).textContent=project.name+' system diagram';
  const defs=element('defs',{},svg);
  const arrow=element('marker',{id:uid+'-arrow',viewBox:'0 0 8 8',refX:7.6,refY:4,markerWidth:5,markerHeight:5,orient:'auto'},defs);
  element('path',{d:'M0 0 8 4 0 8 2 4Z',class:'bp-arrow'},arrow);
  const glass=element('linearGradient',{id:uid+'-glass',x1:0,y1:0,x2:1,y2:1,gradientUnits:'objectBoundingBox'},defs);
  element('stop',{offset:'0%',class:'bp-glass-hi'},glass);
  element('stop',{offset:'100%',class:'bp-glass-lo'},glass);
  const wires=element('g',{'aria-hidden':'true'},svg), plates=element('g',{},svg);
  const boxes=project.nodes.map(diagramBlock), byId=new Map(boxes.map(b=>[b.id,b]));
  const particles = createParticleField(container, boxes);
  element('desc',{id:uid+'-description'},svg).textContent=project.edges.map(([from,to])=>
    byId.get(from).label+' feeds '+byId.get(to).label+'.').join(' ');
  const routes = routeDiagram(boxes, project.edges);
  const edges=[];
  for (const [index,[from,to]] of project.edges.entries()) {
    const d=routes[index];
    if (!d) continue;
    const a=byId.get(from),b=byId.get(to);
    const g=element('g',{class:'bp-link'},wires);
    const path=element('path',{d,class:'bp-wire','marker-end':'url(#'+uid+'-arrow)'},g);
    const pulse=element('circle',{r:2.7,class:'bp-pulse'},g);
    element('animateMotion',{dur:Math.max(1.25,path.getTotalLength()/90)+'s',repeatCount:'indefinite',path:d,calcMode:'paced'},pulse);
    edges.push({g,chapter:Math.max(a.chapter,b.chapter)});
  }
  const nodes=boxes.map(b=>{
    const g=element('g',{transform:'translate('+b.x+' '+b.y+')'},plates);
    const node=element('g',{class:'bp-block',role:'button','aria-label':b.label},g);
    const [tag,geometry] = blockShape(b);
    element(tag,{...geometry,transform:'translate(1.4 4)',class:'bp-shadow'},node);
    element(tag,{...geometry,fill:'url(#'+uid+'-glass)',class:'bp-face'},node);
    const label=element('text',{class:'bp-label','text-anchor':'middle'},node);
    b.lines.forEach((line,k)=>element('tspan',{x:0,y:(k-(b.lines.length-1)/2)*15+4.5},label).textContent=line);
    return {node,model:b,chapter:b.chapter};
  });
  const inspector = createInspector(container, svg, nodes, uid);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const compact=matchMedia('(max-width: 780px)');
  const lastChapter=Math.max(...boxes.map(b=>b.chapter));
  function framing(chapter, narrow) {
    const visibleBoxes=boxes.filter(b=>b.chapter<=chapter);
    const latest=Math.max(...visibleBoxes.map(b=>b.chapter));
    const focus=narrow && chapter!==lastChapter ? visibleBoxes.filter(b=>b.chapter>=latest-1) : visibleBoxes;
    const l=Math.min(...focus.map(b=>b.left)),r=Math.max(...focus.map(b=>b.right));
    const t=Math.min(...focus.map(b=>b.top)),b=Math.max(...focus.map(b=>b.bottom));
    const w=Math.min(width,Math.max(narrow?285:365,r-l+65));
    const h=Math.min(height,Math.max(narrow?154:225,b-t+62));
    return [Math.max(0,Math.min(width-w,(l+r-w)/2)),Math.max(0,Math.min(height-h,(t+b-h)/2)),w,h];
  }
  const views=[false,true].map(narrow=>Array.from({length:lastChapter+1},(_,i)=>framing(i,narrow)));
  let visible=false,position=0;
  function sync(){
    const motion=visible&&!document.hidden&&!reduced.matches;
    particles.playback(visible && !document.hidden);
    if(motion)svg.unpauseAnimations();else svg.pauseAnimations();
    update(position);
  }
  function update(progress){
    position=Math.max(0,Math.min(lastChapter,progress));
    const frames=views[Number(compact.matches)];
    const lo=Math.floor(position),hi=Math.min(lastChapter,lo+1);
    const amount=reduced.matches?Math.round(position-lo):ease(position-lo);
    const view = frames[lo].map((a,i)=>a+(frames[hi][i]-a)*amount);
    svg.setAttribute('viewBox',view.join(' '));
    particles.update(position, view);
    for(const {node,chapter} of nodes){
      const v=reduced.matches ? Number(Math.round(position)>=chapter) : completedFace(position,chapter);
      node.setAttribute('opacity',v);
      const available = v > .53;
      if (!available && document.activeElement === node) node.blur();
      node.setAttribute('aria-hidden', String(!available));
      node.setAttribute('tabindex', available ? '0' : '-1');
    }
    for(const e of edges){
      const v=e.chapter===0?1:ease((progress-e.chapter+1-.4)/.55);
      e.g.setAttribute('opacity',reduced.matches?(v>=.5?1:0):v);
      e.g.setAttribute('visibility',v>0?'visible':'hidden');
    }
    inspector.update();
  }
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
  observer.observe(container);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  sync();
  return {update,destroy(){observer.disconnect();document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',sync);particles.destroy();inspector.destroy();svg.remove();}};
}
