const maskSize = 128;
const depth = .155;
export async function loadShape(image, brand) {
  await image.decode();
  const mask = document.createElement('canvas');
  mask.width = mask.height = maskSize;
  const ctx = mask.getContext('2d', {willReadFrequently: true});
  const isGitHub = brand === 'github.com';
  const isGmail = brand === 'gmail.com';
  const span = isGitHub || isGmail ? 107 : 96;
  const imageHeight = span * (isGmail ? 1 : 512 / (isGitHub ? 496 : 448));
  const visibleHeight = isGitHub || isGmail ? imageHeight : span;
  ctx.drawImage(image, (maskSize - span) * .5, (maskSize - visibleHeight) * .5, span, imageHeight);
  const pixels = ctx.getImageData(0, 0, maskSize, maskSize).data;
  const alpha = new Uint8Array(maskSize * maskSize);
  const face = [], wall = [];
  for (let i = 0; i < alpha.length; i++) alpha[i] = Number(pixels[i * 4 + 3] >= 128);
  for (let i = 0; i < alpha.length; i++) {
    if (!alpha[i]) continue;
    face.push(i);
    if (!alpha[i - 1] || !alpha[i + 1] || !alpha[i - maskSize] || !alpha[i + maskSize]) wall.push(i);
  }
  return {face, wall, clearance: distanceToEdge(alpha)};
}

function distanceToEdge(mask) {
  const side = maskSize;
  const distance = Float32Array.from(mask, inside => inside ? side : 0);
  const diagonal = Math.SQRT2;
  for (let y = 1; y < side - 1; y++) {
    for (let x = 1; x < side - 1; x++) {
      const i = y * side + x;
      distance[i] = Math.min(distance[i], distance[i-1]+1, distance[i-side]+1,
        distance[i-side-1]+diagonal, distance[i-side+1]+diagonal);
    }
  }
  for (let y = side - 2; y > 0; y--) {
    for (let x = side - 2; x > 0; x--) {
      const i = y * side + x;
      distance[i] = Math.min(distance[i], distance[i+1]+1, distance[i+side]+1,
        distance[i+side-1]+diagonal, distance[i+side+1]+diagonal);
    }
  }
  return distance;
}

export function makePoints(shapes, count) {
  const data = new Float32Array(count * shapes.length * 8);
  let seed = 944713;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (const [mark, shape] of shapes.entries()) {
    const {clearance} = shape;
    for (let i = 0; i < count; i++) {
      const sample = random();
      const surface = sample < .55;
      const rim = !surface && sample < .92;
      const dust = sample > .965;
      const pool = rim ? shape.wall : shape.face;
      const cell = pool[Math.floor(random() * pool.length)];
      const x = (cell % maskSize + random()) / maskSize - .5;
      const y = (Math.floor(cell / maskSize) + random()) / maskSize - .5;
      const z = surface ? depth - .028 * random() : rim ? (random() * 2 - 1) * depth : -depth;
      const spread = dust ? 1.16 + random() * .25 : 1;
      const margin = Math.max(0, clearance[cell] - 1.4) / maskSize;
      const normal = Math.atan2(clearance[cell+maskSize] - clearance[cell-maskSize],
        clearance[cell+1] - clearance[cell-1]);
      data.set([
        x * spread, y * spread, z * spread, random(),
        dust ? 1.42 : surface ? .94 : rim ? .40 : .12, mark, margin, normal,
      ], (mark * count + i) * 8);
    }
  }
  return data;
}

export function orientation(yaw, pitch) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const u = Math.cos(pitch), v = Math.sin(pitch);
  return [c, v * s, -u * s, 0, u, v, s, -v * c, u * c];
}
