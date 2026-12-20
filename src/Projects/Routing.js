const clearance = 6;
const sides = {north:[0,-1], south:[0,1], east:[1,0], west:[-1,0]};

function facing(box, other) {
  const dx = other.x - box.x;
  const dy = other.y - box.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'east' : 'west';
  return dy > 0 ? 'south' : 'north';
}

function placePorts(boxes, edges) {
  const byId = new Map(boxes.map(box => [box.id,box]));
  const banks = new Map();
  function register(box, other, side) {
    const key = box.id + ':' + side;
    const port = {box, other, side};
    if (!banks.has(key)) banks.set(key, []);
    banks.get(key).push(port);
    return port;
  }
  const links = edges.map(([from,to,options]) => {
    const a = byId.get(from), b = byId.get(to);
    return {
      source: register(a, b, options?.out ?? facing(a,b)),
      target: register(b, a, options?.into ?? facing(b,a)),
      via: Array.isArray(options) ? options : options?.via
    };
  });
  for (const ports of banks.values()) {
    const {box,side} = ports[0];
    const [dx,dy] = sides[side];
    const axis = dx ? 'y' : 'x';
    ports.sort((a,b) => a.other[axis] - b.other[axis]);
    const span = Math.min(15*(ports.length-1), (dx ? box.h : box.w)*.52);
    ports.forEach((port,index) => {
      const offset = ports.length === 1 ? 0 : span*(index/(ports.length-1)-.5);
      port.x = box.x + dx*box.w/2 + Math.abs(dy)*offset;
      port.y = box.y + dy*box.h/2 + Math.abs(dx)*offset;
      port.tip = {x:port.x + dx*clearance, y:port.y + dy*clearance};
      port.axis = dx ? 0 : 1;
    });
  }
  return links;
}

function makeTracks(boxes, links) {
  const bounds = boxes.map(b => ({
    left:b.left-clearance, right:b.right+clearance,
    top:b.top-clearance, bottom:b.bottom+clearance
  }));
  const ports = links.flatMap(e => [e.source.tip,e.target.tip]);
  const sorted = values => [...new Set(values)].sort((a,b) => a-b);
  const xs = sorted([3,677,...bounds.flatMap(b=>[b.left,b.right]),...ports.map(p=>p.x)]);
  const ys = sorted([3,517,...bounds.flatMap(b=>[b.top,b.bottom]),...ports.map(p=>p.y)]);
  const index = p => ys.indexOf(p.y)*xs.length+xs.indexOf(p.x);
  const point = i => ({x:xs[i%xs.length],y:ys[Math.floor(i/xs.length)]});
  const tracks = Array.from({length:xs.length*ys.length},()=>[]);
  const occupied = new Set();
  function connect(i,j,axis) {
    const a = point(i), b = point(j);
    if (bounds.some(r => axis === 0
      ? a.y>r.top && a.y<r.bottom && b.x>r.left && a.x<r.right
      : a.x>r.left && a.x<r.right && b.y>r.top && a.y<r.bottom)) return;
    const length = b.x-a.x+b.y-a.y;
    const key = i*tracks.length+j;
    tracks[i].push({to:j,axis,length,key});
    tracks[j].push({to:i,axis,length,key});
  }
  for(let i=0;i<tracks.length;i++) {
    if(i%xs.length<xs.length-1)connect(i,i+1,0);
    if(i+xs.length<tracks.length)connect(i,i+xs.length,1);
  }

  return function route({source,target,via}) {
    if(via) return [source,...via.map(([x,y])=>({x,y})),target];
    const dx=target.x-source.x, dy=target.y-source.y;
    const facingEachOther=sides[source.side][0]===-sides[target.side][0] &&
      sides[source.side][1]===-sides[target.side][1];
    if(facingEachOther && ((source.axis===0 && dy===0 && dx*sides[source.side][0]>0) ||
       (source.axis===1 && dx===0 && dy*sides[source.side][1]>0))) {
      const obstructed=boxes.some(box=>box!==source.box && box!==target.box && (source.axis===0
        ? source.y>box.top-clearance && source.y<box.bottom+clearance &&
          Math.max(source.x,target.x)>box.left-clearance && Math.min(source.x,target.x)<box.right+clearance
        : source.x>box.left-clearance && source.x<box.right+clearance &&
          Math.max(source.y,target.y)>box.top-clearance && Math.min(source.y,target.y)<box.bottom+clearance));
      if(!obstructed)return [source,target];
    }
    const start=index(source.tip)*2+source.axis, goal=index(target.tip);
    const previous=new Int32Array(tracks.length*2).fill(-1);
    const distances=new Float64Array(previous.length).fill(Infinity);
    const open=new Set([start]);
    let best=Infinity, finish=-1;
    distances[start]=0;
    while(open.size) {
      let state=-1, cost=Infinity;
      for(const candidate of open) {
        if(distances[candidate]<cost){cost=distances[candidate];state=candidate;}
      }
      if(cost>=best)break;
      open.delete(state);
      const i=Math.floor(state/2), axis=state%2;
      if(i===goal) {
        const score=cost+(axis===target.axis ? 0 : 24);
        if(score<best){best=score;finish=state;}
      }
      for(const edge of tracks[i]) {
        const next=2*edge.to+edge.axis;
        const score=cost+edge.length+(edge.axis===axis?0:24)
          +(occupied.has(edge.key)?edge.length*2.5:0);
        if(score>=distances[next])continue;
        distances[next]=score;previous[next]=state;open.add(next);
      }
    }
    if(finish<0)return null;
    const points=[target];
    for(let state=finish;state>=0;state=previous[state]) {
      const i=Math.floor(state/2);
      points.push(point(i));
      if(previous[state]>=0){
        const j=Math.floor(previous[state]/2);
        occupied.add(Math.min(i,j)*tracks.length+Math.max(i,j));
      }
    }
    points.push(source);
    return points.reverse();
  };
}

function roundedPath(points) {
  const turns=[];
  for(const p of points) {
    const a=turns.at(-2), b=turns.at(-1);
    if(b && b.x===p.x && b.y===p.y)continue;
    if(a && ((a.x===b.x && b.x===p.x && (b.y-a.y)*(p.y-b.y)>0) ||
      (a.y===b.y && b.y===p.y && (b.x-a.x)*(p.x-b.x)>0)))turns.pop();
    turns.push(p);
  }
  let d='M '+turns[0].x+' '+turns[0].y;
  for(let i=1;i<turns.length-1;i++) {
    const a=turns[i-1], b=turns[i], c=turns[i+1];
    const before=Math.hypot(a.x-b.x,a.y-b.y), after=Math.hypot(c.x-b.x,c.y-b.y);
    const radius=Math.min(9,before/2,after/2);
    d+=' L '+(b.x+(a.x-b.x)*radius/before)+' '+(b.y+(a.y-b.y)*radius/before);
    d+=' Q '+b.x+' '+b.y+' '+(b.x+(c.x-b.x)*radius/after)+' '+(b.y+(c.y-b.y)*radius/after);
  }
  return d+' L '+turns.at(-1).x+' '+turns.at(-1).y;
}

export function routeDiagram(boxes, edges) {
  const links=placePorts(boxes,edges);
  const route=makeTracks(boxes,links);
  return links.map(link => {
    const points = route(link);
    return points ? roundedPath(points) : null;
  });
}
