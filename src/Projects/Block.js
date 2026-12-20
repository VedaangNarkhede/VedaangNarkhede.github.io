export function diagramBlock(model) {
  const words = model.label.trim().split(/\s+/);
  const lines = [''];
  for (const word of words) {
    const last = lines.length - 1;
    const joined = (lines[last] + ' ' + word).trim();
    if (joined.length > 13 && lines[last]) lines.push(word);
    else lines[last] = joined;
  }
  const w = Math.min(118, Math.max(74, Math.max(...lines.map(s => s.length)) * 7 + 17));
  const h = Math.max(40, 16 * lines.length + 16);
  return {...model, lines, w, h, left:model.x-w/2, right:model.x+w/2, top:model.y-h/2, bottom:model.y+h/2};
}

export function blockShape({kind,w,h}) {
  const x = w/2;
  const y = h/2;
  if (kind === 'decision') {
    return ['polygon',{points:[[-x+11,-y],[x-11,-y],[x,0],[x-11,y],[-x+11,y],[-x,0]].join(' ')}];
  }
  if (kind === 'output' || kind === 'sink') {
    return ['polygon',{points:[[-x+8,-y],[x-8,-y],[x,-y+8],[x,y-8],[x-8,y],[-x+8,y],[-x,y-8],[-x,-y+8]].join(' ')}];
  }
  const rx = kind === 'input' || kind === 'source' ? y : 8;
  return ['rect',{x:-x,y:-y,width:w,height:h,rx}];
}
