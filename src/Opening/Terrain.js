function sampleTerrain(relief, columns, rows) {
  const canvas = document.createElement('canvas');
  const size = 129;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', {willReadFrequently: true});
  context.imageSmoothingQuality = 'high';
  context.drawImage(relief, 0, 0, size, size);
  const {data} = context.getImageData(0, 0, size, size);
  const last = size - 1;
  const points = new Float32Array(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const distance = 1 / (.105 + .805 * data[i * 4] / 255);
      points[i * 3] = (x / last - .5) * 3 * distance;
      points[i * 3 + 1] = (.52 - y / last) * 2 * distance;
      points[i * 3 + 2] = distance;
    }
  }

  const paths = new Float32Array(size);
  function measurePath(start, stride) {
    paths[0] = 0;
    let a = start * 3;
    for (let i = 1; i < size; i++) {
      const b = a + stride * 3;
      const distance = Math.hypot(points[b] - points[a], points[b + 1] - points[a + 1],
        points[b + 2] - points[a + 2]);
      paths[i] = paths[i - 1] + Math.min(.38, distance) + .055;
      a = b;
    }
  }
  function locate(fraction) {
    const target = fraction * paths[last];
    let a = 0, b = last;
    while (b - a > 1) {
      const middle = (a + b) >> 1;
      if (paths[middle] <= target) a = middle;
      else b = middle;
    }
    return (a + (target - paths[a]) / (paths[b] - paths[a])) / last;
  }

  const rowWidth = columns + 1;
  const nodes = new Uint16Array(rowWidth * (rows + 1) * 2);
  const vertical = new Float32Array(size * (rows + 1));
  for (let x = 0; x < size; x++) {
    measurePath(x, size);
    for (let y = 0; y <= rows; y++) vertical[y * size + x] = locate(y / rows);
  }
  const horizontalProfile = new Float32Array(size);
  for (const band of [.36, .55, .78]) {
    measurePath(Math.round(last * band) * size, 1);
    for (let x = 0; x < size; x++) horizontalProfile[x] += paths[x] / paths[last];
  }
  paths.set(horizontalProfile);
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      const stagger = (y % 2 === 1 && x > 0 && x < columns) ? .5 : 0;
      const u = (x + stagger) / columns;
      const horizontal = u * .70 + locate(u) * .30;
      const column = horizontal * last;
      const left = Math.min(last - 1, Math.floor(column));
      const start = vertical[y * size + left];
      const end = vertical[y * size + left + 1];
      const v = y / rows * .37 + (start + (end - start) * (column - left)) * .63;
      const node = (y * rowWidth + x) * 2;
      nodes[node] = Math.round(horizontal * 65535);
      nodes[node + 1] = Math.round(v * 65535);
    }
  }
  return nodes;
}

export function triangulate(columns, rows, relief) {
  const nodes = sampleTerrain(relief, columns, rows);
  const points = new Uint16Array(columns * rows * 12);
  let offset = 0;
  function put(column, row) {
    const node = (row * (columns + 1) + column) * 2;
    points[offset++] = nodes[node];
    points[offset++] = nodes[node + 1];
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      put(x, y);
      put(x, y + 1);
      if (y % 2 === 0) {
        put(x + 1, y);
        put(x + 1, y);
        put(x, y + 1);
        put(x + 1, y + 1);
      } else {
        put(x + 1, y + 1);
        put(x, y);
        put(x + 1, y + 1);
        put(x + 1, y);
      }
    }
  }
  return points;
}
