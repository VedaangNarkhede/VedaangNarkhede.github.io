const tileSize = 8;
const bitmapScale = 2;
const pad = 2;

function smooth(min, max, value) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

export function completedFace(progress, chapter) {
  return chapter === 0 ? 1 : smooth(.83, .97, progress - chapter + 1);
}

function faceBitmap(box, dark) {
  const image = document.createElement('canvas');
  image.width = (box.w + pad * 2) * bitmapScale;
  image.height = (box.h + pad * 2) * bitmapScale;
  const ctx = image.getContext('2d');
  ctx.scale(bitmapScale, bitmapScale);
  ctx.translate(pad, pad);
  const {w, h, kind} = box;
  ctx.beginPath();
  if (kind === 'decision') {
    ctx.moveTo(11, 0);
    ctx.lineTo(w - 11, 0);
    ctx.lineTo(w, h / 2);
    ctx.lineTo(w - 11, h);
    ctx.lineTo(11, h);
    ctx.lineTo(0, h / 2);
    ctx.closePath();
  } else {
    const radius = /input|output|source|sink/i.test(kind) ? h / 2 : 9;
    ctx.roundRect(0, 0, w, h, radius);
  }
  const glass = ctx.createLinearGradient(0, 0, w, h);
  glass.addColorStop(0, dark ? '#264753' : '#f5ffff');
  glass.addColorStop(1, dark ? '#152b3c' : '#c3dfdf');
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = dark ? '#537d87' : '#6b989c';
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = dark ? '#e6fcfa' : '#173c42';
  box.lines.forEach((line, i) => {
    ctx.fillText(line, w / 2, h / 2 + (i - (box.lines.length - 1) / 2) * 15 + 4.5);
  });
  return image;
}

export function createParticleField(container, boxes) {
  const canvas = document.createElement('canvas');
  canvas.className = 'bp-particles';
  canvas.setAttribute('aria-hidden', 'true');
  container.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let view = [0, 0, 680, 520], progress = 0, w = 0, h = 0, pixelRatio = 1;
  let visible = false, raf = 0, last = 0, time = 0;
  let state = 324781;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function orbit() {
    return {
      u: random(), v: random(), phase: random() * 6.28,
      speed: .24 + random() * .34, size: .85 + random() * 1.3
    };
  }
  const ambient = Array.from({length: 26}, orbit);
  const faces = boxes.filter(box => box.chapter > 0).map(box => {
    const tiles = [];
    const width = box.w + 2 * pad, height = box.h + 2 * pad;
    for (let y = 0; y < height; y += tileSize) {
      for (let x = 0; x < width; x += tileSize) {
        const tile = orbit();
        tiles.push({...tile, x, y,
          w: Math.min(tileSize, width - x), h: Math.min(tileSize, height - y),
          delay: .28 * (.67 * x / width + .33 * y / height) + .06 * random(),
          resident: random() < .055
        });
      }
    }
    return {box, tiles, bitmaps: []};
  });

  function draw() {
    if (!ctx || !w || !h) return;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scale = Math.min(w / view[2], h / view[3]);
    const tx = (w - view[2] * scale) / 2 - view[0] * scale;
    const ty = (h - view[3] * scale) / 2 - view[1] * scale;
    const dark = document.documentElement.dataset.theme === 'dark';
    ctx.fillStyle = dark ? '#91f2e4' : '#166f77';
    for (const p of ambient) {
      const phase = p.phase + time * p.speed;
      const x = w * (p.u + .055 * Math.cos(phase));
      const y = h * (p.v + .085 * Math.sin(phase * .82));
      ctx.globalAlpha = .4 + .18 * Math.sin(phase);
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, 2 * Math.PI);
      ctx.fill();
    }
    if (!reduced.matches) for (const face of faces) {
      const {box, tiles, bitmaps} = face;
      const step = progress - box.chapter + 1;
      if (step < -.15 || step >= .97) continue;
      const image = bitmaps[Number(dark)] ??= faceBitmap(box, dark);
      const faceOpacity = 1 - completedFace(progress, box.chapter);
      for (const tile of tiles) {
        const engaged = smooth(tile.delay - .035, tile.delay + .11, step);
        if (!tile.resident && !engaged) continue;
        const travel = smooth(tile.delay, .59 + .68 * tile.delay, step);
        const phase = tile.phase + time * tile.speed;
        const startX = w * (tile.u + .075 * Math.cos(phase));
        const startY = h * (tile.v + .09 * Math.sin(phase * .87));
        const endX = (box.left + tile.x + tile.w / 2 - pad) * scale + tx;
        const endY = (box.top + tile.y + tile.h / 2 - pad) * scale + ty;
        const arc = Math.sin(travel * Math.PI) * Math.min(w, h) * .16;
        const x = startX + (endX - startX) * travel + arc * Math.cos(phase);
        const y = startY + (endY - startY) * travel + arc * Math.sin(phase);
        const material = smooth(.44, 1, travel);
        if (material > 0) {
          const size = .28 + .72 * material;
          const pw = tile.w * scale * size, ph = tile.h * scale * size;
          ctx.globalAlpha = material * faceOpacity;
          ctx.drawImage(image, tile.x * bitmapScale, tile.y * bitmapScale,
            tile.w * bitmapScale, tile.h * bitmapScale, x - pw / 2, y - ph / 2, pw, ph);
        }
        const spark = (1 - material) * ((tile.resident ? .30 : 0) + engaged * .59);
        if (spark > .015) {
          ctx.globalAlpha = spark;
          const size = tile.size * (1 + travel * .8);
          ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (last && now - last < 30) return;
    time += last ? Math.min(.1, (now - last) / 1000) : 0;
    last = now;
    draw();
  }
  function playback(on) {
    visible = on;
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    if (ctx && visible && !reduced.matches) raf = requestAnimationFrame(tick);
    else if (visible) draw();
  }
  const resize = new ResizeObserver(([entry]) => {
    w = entry.contentRect.width;
    h = entry.contentRect.height;
    pixelRatio = Math.min(1.5, devicePixelRatio || 1);
    canvas.width = Math.round(w * pixelRatio);
    canvas.height = Math.round(h * pixelRatio);
    if (visible) draw();
  });
  resize.observe(container);
  return {
    playback,
    update(position, frame) {
      progress = position;
      view = frame;
      if (visible && reduced.matches) draw();
    },
    destroy() { cancelAnimationFrame(raf); resize.disconnect(); canvas.remove(); }
  };
}

