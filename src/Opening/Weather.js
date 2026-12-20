import {vertexSource, fragmentSource} from './WeatherShaders.js';
import {triangulate} from './Terrain.js';
import reliefUrl from './Art/Relief.png';

function shader(gl, type, code) {
  const result = gl.createShader(type);
  gl.shaderSource(result, code);
  gl.compileShader(result);
  return result;
}

function buildProgram(gl) {
  const vertex = shader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = shader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  const ok = gl.getProgramParameter(program, gl.LINK_STATUS);
  const information = ok ? '' : [vertex, fragment].map(item => gl.getShaderInfoLog(item)).join('\n');
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (ok) return program;
  gl.deleteProgram(program);
  throw new Error(information || 'The relief program did not link.');
}

function bindTexture(gl, unit, image) {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  upload(gl, unit, image);
  return texture;
}

function upload(gl, unit, image) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
}

function ease(value) {
  return value * value * (3 - 2 * value);
}

export async function createScan(canvas, picture, signal) {
  const relief = new Image();
  relief.src = reliefUrl;
  await Promise.all([picture.decode(), relief.decode()]);
  signal.throwIfAborted();
  const gl = canvas.getContext('webgl2', {
    alpha: false, depth: true, stencil: false, antialias: false,
    powerPreference: 'low-power',
  });
  if (!gl) throw new Error('WebGL2 is unavailable.');
  const program = buildProgram(gl);
  const points = canvas.clientWidth < 680 ? triangulate(64, 48, relief) : triangulate(92, 66, relief);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.UNSIGNED_SHORT, true, 0, 0);
  gl.enableVertexAttribArray(0);
  gl.enable(gl.DEPTH_TEST);
  gl.useProgram(program);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const surface = bindTexture(gl, 0, picture);
  const depthTexture = bindTexture(gl, 1, relief);
  const locations = new Map(['photograph', 'relief', 'viewport', 'framing', 'camera', 'lens', 'progress', 'flight', 'midnight']
    .map(name => [name, gl.getUniformLocation(program, name)]));
  gl.uniform1i(locations.get('photograph'), 0);
  gl.uniform1i(locations.get('relief'), 1);
  let loadedSource = picture.currentSrc;
  let width, height;

  function resize() {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(1.45, devicePixelRatio || 1, Math.sqrt(720000 / (width * height)));
    const pixelWidth = Math.max(1, Math.floor(width * dpr));
    const pixelHeight = Math.max(1, Math.floor(height * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    gl.viewport(0, 0, pixelWidth, pixelHeight);
    gl.uniform2f(locations.get('viewport'), pixelWidth, pixelHeight);
    if (picture.complete && picture.naturalWidth && picture.currentSrc !== loadedSource) {
      upload(gl, 0, picture);
      loadedSource = picture.currentSrc;
    }
  }

  function frame() {
    const frameWidth = width;
    const frameHeight = height;
    const size = Math.max(frameWidth / picture.naturalWidth, frameHeight / picture.naturalHeight);
    const scaledWidth = picture.naturalWidth * size / frameWidth;
    const scaledHeight = picture.naturalHeight * size / frameHeight;
    gl.uniform4f(locations.get('framing'), 2 * scaledWidth, -2 * scaledHeight,
      2 * (1 - scaledWidth) * .58 - 1, 1 - 2 * (1 - scaledHeight) * .58);
  }

  const vertexCount = points.length / 2;
  resize();
  return {
    resize,
    draw(progress, dark, flight = 0) {
      const travel = ease(progress);
      const drift = Math.sin(progress * Math.PI) ** 2;
      const dive = flight * flight * (3.0 - 2.0 * flight);
      frame();
      gl.uniform3f(locations.get('camera'), .149 - travel * .043 + drift * .022 + dive * .027,
        .084 - travel * .040 - drift * .017 - dive * .28, .113 - travel * .149 - dive * .58);
      gl.uniform1f(locations.get('lens'), 1.15 - travel * .024 + drift * .027 + dive * .89);
      gl.uniform1f(locations.get('progress'), progress);
      gl.uniform1f(locations.get('midnight'), Number(dark));
      gl.uniform1f(locations.get('flight'), flight);
      const white = ease(Math.min(1, Math.max(0, (flight - .80) / .175)));
      gl.clearColor(.04 + .96 * white, .085 + .915 * white, .124 + .876 * white, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
    },
    dispose() {
      gl.deleteTexture(surface);
      gl.deleteTexture(depthTexture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
