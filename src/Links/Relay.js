import {createFlow, createProgram, flowSpan} from './Flow.js';
import {createOrbits} from './Orbits.js';
import {vertex, fragment} from './Shaders.js';
import {makePoints, loadShape, orientation} from './Shape.js';

const wakeDuration = 1740;
const drawPeriod = 1000 / 60;
const simulationPeriod = 1000 / 30;

export async function startRelay(stage) {
  const canvas = stage.querySelector('canvas');
  const marks = [...stage.querySelectorAll('.mark[data-brand]')];
  if (!marks.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let pointCount = 0;
  let simulated = false;
  const gl = canvas.getContext('webgl2', {
    alpha: true, antialias: false, depth: true, powerPreference: 'low-power',
  });
  if (!gl) return;
  const shapes = await Promise.all(marks.map(mark => loadShape(mark.querySelector('img'), mark.dataset.brand)));
  const orbits = createOrbits(gl, marks.length);
  const flow = createFlow(gl, stage.clientWidth < 580, marks.length);
  const program = createProgram(gl, vertex, fragment);
  gl.useProgram(program);

  const pointMesh = gl.createVertexArray();
  gl.bindVertexArray(pointMesh);
  const points = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
  gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const stillField = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, stillField);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);

  const uniform = name => gl.getUniformLocation(program, 'u' + name);
  const basis = [orientation(-.40, .20), orientation(-.40, .20)];
  gl.uniformMatrix3fv(uniform('Basis[0]'), false, new Float32Array(basis.flat()));
  gl.uniform1i(uniform('Field'), 0);
  gl.uniform2fv(uniform('Span'), flowSpan);
  const loc = {
    marks: uniform('Marks[0]'), wake: uniform('Wake[0]'), strength: uniform('Strength'),
    viewport: uniform('Viewport'), dpr: uniform('Dpr'), dark: uniform('Dark'),
    clock: uniform('Clock'), fieldActive: uniform('FieldActive'),
  };
  const geometry = new Float32Array(6);
  const wakePositions = new Float32Array(8);
  const wakeStrengths = new Float32Array(2);
  const wakeFade = new Float32Array(2);
  const wakes = Array(marks.length).fill(null);
  let density = 0, raf = 0;
  let clock = 0, nextDraw = 0, lastDraw = 0, lastSimulation = 0;
  let width = 1, height = 1, dpr = 1;
  let visible = true, contextLost = false;
  let warmJob = 0, warmed = false;
  let bounds, pointer;

  function measure() {
    bounds = stage.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    dpr = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(720000 / (width * height)));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const count = width < 580 ? 6200 : 11800;
    if (count !== density) {
      density = count;
      const data = makePoints(shapes, density);
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      pointCount = data.length / 8;
    }
    for (const [index, mark] of marks.entries()) {
      const rect = mark.getBoundingClientRect();
      geometry.set([
        rect.left - bounds.left + rect.width / 2,
        rect.top - bounds.top + rect.height / 2,
        Math.min(rect.width * (width < 580 ? .82 : .95), rect.height * .96, 131),
      ], index * 3);
    }
    reset();
  }

  function draw(now) {
    if (!visible || document.hidden || contextLost) return;
    const dark = Number(document.documentElement.dataset.theme === 'dark');
    for (let i = 0; i < wakes.length; i++) {
      const wake = wakes[i];
      wakeStrengths[i] = wake?.strength ?? 0;
      if (wake) wakePositions.set([wake.drawFromX, wake.drawFromY, wake.drawX, wake.drawY], i * 4);
      wakeFade[i] = wake ? Math.min(1, Math.max(0, (wakeDuration - now + wake.updated) / 350)) : 0;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    const wet = Boolean(flow && lastSimulation && wakes.some(Boolean));
    if (wet) flow.draw(geometry, width, height, wakeFade, dark);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, stillField);
    if (wet) flow.bindField();
    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(pointMesh);
    gl.useProgram(program);
    gl.uniform3fv(loc.marks, geometry);
    gl.uniform2f(loc.viewport, width, height);
    gl.uniform1f(loc.dpr, dpr);
    gl.uniform1i(loc.fieldActive, Number(wet));
    gl.uniform1f(loc.clock, clock);
    gl.uniform4fv(loc.wake, wakePositions);
    gl.uniform2fv(loc.strength, wakeStrengths);
    gl.uniform1f(loc.dark, dark);
    gl.drawArrays(gl.POINTS, 0, pointCount);
    orbits.draw(geometry, width, height, clock, dark);
  }

  function frame(now) {
    raf = 0;
    if (!nextDraw || now >= nextDraw - .9) {
      const delta = lastDraw ? now - lastDraw : drawPeriod;
      lastDraw = now;
      if (!nextDraw || now - nextDraw > drawPeriod) nextDraw = now;
      nextDraw += drawPeriod;
      clock = (clock + Math.min(58, delta) / 1000) % 3600;
      const ease = 1 - Math.exp(-delta / 41);
      for (const [i, wake] of wakes.entries()) {
        if (!wake) continue;
        const elapsed = now - wake.updated;
        if (elapsed >= wakeDuration) {
          wakes[i] = null;
        } else {
          wake.drawX += (wake.tipX - wake.drawX) * ease;
          wake.drawY += (wake.tipY - wake.drawY) * ease;
          wake.drawFromX += (wake.fromX - wake.drawFromX) * ease;
          wake.drawFromY += (wake.fromY - wake.drawFromY) * ease;
          const target = wake.energy * Math.exp(-Math.max(0, elapsed - 35) / 185);
          wake.strength += (target - wake.strength) * ease;
        }
      }
      advanceFlow(now);
      draw(now);
    }
    schedule();
  }

  function advanceFlow(now) {
    if (!flow) return;
    if (!wakes.some(Boolean)) {
      if (lastSimulation) flow.clear();
      lastSimulation = 0;
      return;
    }
    if (lastSimulation && now - lastSimulation < simulationPeriod - .9) return;
    const elapsed = lastSimulation ? now - lastSimulation : simulationPeriod;
    lastSimulation = now;
    const impulses = wakes.map((wake, i) => wake ? stroke(wake, i) : null);
    flow.step(Math.min(elapsed / 1000, .057), impulses);
    simulated = true;
  }

  function stroke(wake, mark) {
    const n = mark * 3;
    const size = geometry[n+2];
    const spanX = size * flowSpan[0], spanY = size * flowSpan[1];
    const dx = wake.tipX - wake.fedX, dy = wake.tipY - wake.fedY;
    const distance = Math.hypot(dx, dy);
    if (distance < 1.35) return null;
    const amplitude = wake.energy * Math.min(.78, .15 + distance * .025);
    const result = {
      stroke: [
        (wake.fedX - geometry[n]) / spanX + .5, (wake.fedY - geometry[n+1]) / spanY + .5,
        (wake.tipX - geometry[n]) / spanX + .5, (wake.tipY - geometry[n+1]) / spanY + .5,
      ],
      jet: [
        dx / distance * 1.56, dy / distance * 1.56,
        amplitude, .026 + Math.min(distance / size, 1) * .027,
      ],
    };
    wake.fedX = wake.tipX;
    wake.fedY = wake.tipY;
    return result;
  }

  function schedule() {
    if (!raf && visible && !document.hidden && !contextLost && !reduced.matches) raf = requestAnimationFrame(frame);
  }

  function warmFlow() {
    if (!flow || warmed || warmJob || !window.requestIdleCallback || reduced.matches) return;
    warmJob = requestIdleCallback(() => {
      warmJob = 0;
      if (!visible || document.hidden || contextLost || reduced.matches) return;
      warmed = true;
      if (simulated) return;
      flow.step(simulationPeriod / 1000, [null, null]);
      flow.clear();
      gl.viewport(0, 0, 1, 1);
      gl.colorMask(false, false, false, false);
      flow.draw(geometry, width, height, wakeFade, 0);
      gl.colorMask(true, true, true, true);
    });
  }

  function reset() {
    cancelAnimationFrame(raf);
    raf = 0;
    nextDraw = lastDraw = 0;
    pointer = undefined;
    wakes.fill(null);
    if (flow && lastSimulation && !contextLost) flow.clear();
    lastSimulation = 0;
    draw(performance.now());
    schedule();
    warmFlow();
  }

  function proximity(mark, x, y) {
    const offset = mark * 3;
    const screenX = (x - geometry[offset]) / geometry[offset + 2];
    const screenY = (y - geometry[offset + 1]) / geometry[offset + 2];
    const radius = Math.hypot(screenX, screenY);
    if (radius >= .87) return 0;
    const proximity = Math.min(1, Math.max(0, (.87 - radius) / .47));
    return proximity * proximity * (3 - 2 * proximity);
  }

  function move(event) {
    if (reduced.matches || contextLost || event.pointerType === 'touch') return;
    const box = bounds ?? (bounds = stage.getBoundingClientRect());
    const x = event.clientX - box.left, y = event.clientY - box.top;
    const now = performance.now();
    const previous = pointer;
    pointer = {x, y, time: now};
    if (!previous) return;

    const dx = x - previous.x, dy = y - previous.y;
    const distance = Math.hypot(dx, dy);
    if (distance < .1) return;
    const speed = Math.min(1, distance / Math.max(10, now - previous.time) * 1.1);
    for (let i = 0; i < wakes.length; i++) {
      const weight = Math.max(proximity(i, x, y), proximity(i, previous.x, previous.y) * .82);
      if (weight < .015) continue;
      const size = geometry[i * 3 + 2];
      const span = Math.min(3.4, size * .53 / distance);
      const trailingX = x - dx * span, trailingY = y - dy * span;
      const ahead = Math.min(1.2, size * .20 / distance);
      const tipX = x + dx * ahead, tipY = y + dy * ahead;
      let wake = wakes[i];
      if (!wake || now - wake.updated > 350) {
        const fedDistance = Math.min(1, size * .31 / distance);
        wake = {
          drawFromX: trailingX, drawFromY: trailingY, drawX: tipX, drawY: tipY,
          strength: wake?.strength ?? 0, fedX: x - dx * fedDistance, fedY: y - dy * fedDistance,
        };
        wakes[i] = wake;
      }
      wake.fromX = trailingX;
      wake.fromY = trailingY;
      wake.tipX = tipX;
      wake.tipY = tipY;
      wake.energy = weight * (.30 + .70 * speed);
      wake.updated = now;
    }
  }

  stage.addEventListener('pointermove', move, {passive: true});
  stage.addEventListener('pointerleave', event => { move(event); pointer = undefined; });
  addEventListener('scroll', () => { bounds = undefined; pointer = undefined; }, {passive: true});
  addEventListener('themechange', () => draw(performance.now()));
  reduced.addEventListener('change', reset);
  document.addEventListener('visibilitychange', reset);
  const screen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; reset(); });
  screen.observe(stage);
  const resize = new ResizeObserver(measure);
  resize.observe(stage);
  canvas.addEventListener('webglcontextlost', () => {
    contextLost = true;
    delete stage.dataset.ready;
    reset();
  });
  addEventListener('pagehide', event => {
    if (event.persisted) return;
    cancelAnimationFrame(raf);
    if (warmJob) cancelIdleCallback(warmJob);
    screen.disconnect();
    resize.disconnect();
    gl.deleteBuffer(points);
    gl.deleteTexture(stillField);
    gl.deleteVertexArray(pointMesh);
    flow?.dispose();
    orbits.dispose();
    gl.deleteProgram(program);
  });
  measure();
  stage.dataset.ready = 'true';
}
