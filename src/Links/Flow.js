const fieldVertices = `#version 300 es
out vec2 vUv;
void main() {
  vUv = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}`;

const fieldFragment = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 pixel;
uniform sampler2D uState;
uniform sampler2D uAux;
uniform vec2 uCell;
uniform float uDt;
uniform int uPass;
uniform vec4 uStroke[2];
uniform vec4 uJet[2];

vec4 at(sampler2D source, vec2 p, float lane) {
  vec2 uv = clamp(p, uCell * .55, 1.0 - uCell * .55);
  return texture(source, vec2((lane + uv.x) * .5, uv.y));
}

void main() {
  float lane = floor(vUv.x * 2.0);
  vec2 p = vec2(vUv.x * 2.0 - lane, vUv.y);
  vec2 dx = vec2(uCell.x, 0.0), dy = vec2(0.0, uCell.y);
  vec4 value = at(uState, p, lane);

  if (uPass == 0) {
    vec4 data = at(uState, p - value.xy * uDt, lane);
    vec2 velocity = data.xy * exp(-1.53 * uDt);
    float dye = max(0.0, data.z * exp(-2.05 * uDt) - uDt * .012);
    vec4 jet = uJet[int(lane)];
    if (jet.z > 0.0001) {
      vec4 stroke = uStroke[int(lane)];
      vec2 segment = stroke.zw - stroke.xy;
      float fraction = clamp(dot(p - stroke.xy, segment) / max(dot(segment, segment), .00001), 0.0, 1.0);
      vec2 axis = normalize(segment + vec2(.000015, .00001));
      vec2 normal = vec2(-axis.y, axis.x);
      vec2 delta = p - mix(stroke.xy, stroke.zw, fraction);
      float r = jet.w;
      float drop = exp(-dot(delta, delta) / (r * r));
      float edge = dot(delta, normal) / r;
      vec2 tip = p - stroke.zw;
      float tipFalloff = exp(-dot(tip, tip) / (r * r * 3.5));
      vec2 tumble = vec2(-tip.y, tip.x) * (jet.z * 14.0 * tipFalloff);
      velocity += jet.xy * drop * jet.z + tumble - normal * edge * drop * jet.z * .14;
      dye += jet.z * drop * (.22 + .79 * fraction) + jet.z * tipFalloff * .063;
    }
    vec2 edge = min(p, 1.0 - p);
    float boundary = smoothstep(.006, .105, min(edge.x, edge.y));
    pixel = vec4(clamp(velocity, -2.6, 2.6) * boundary, min(2.25, dye) * boundary, 0.0);
    return;
  }

  vec4 l = at(uState, p-dx, lane), r = at(uState, p+dx, lane);
  vec4 t = at(uState, p-dy, lane), b = at(uState, p+dy, lane);
  if (uPass == 1) {
    pixel = vec4(.5 * (r.y - l.y - b.x + t.x), 0.0, 0.0, 0.0);
  } else if (uPass == 2) {
    vec2 gradient = vec2(
      abs(at(uAux, p+dx, lane).x) - abs(at(uAux, p-dx, lane).x),
      abs(at(uAux, p+dy, lane).x) - abs(at(uAux, p-dy, lane).x)
    );
    vec2 force = vec2(gradient.y, -gradient.x) / max(length(gradient), .0006);
    float curl = at(uAux, p, lane).x;
    pixel = vec4(clamp(value.xy + force * curl * uDt * 19.0, -2.6, 2.6), value.z, 0.0);
  } else if (uPass == 3) {
    pixel = vec4(.5 * (r.x - l.x + b.y - t.y), 0.0, 0.0, 0.0);
  } else if (uPass == 4) {
    float divergence = at(uAux, p, lane).x;
    pixel = vec4((l.x + r.x + t.x + b.x - divergence) * .25, 0.0, 0.0, 0.0);
  } else {
    vec2 gradient = vec2(
      at(uAux, p+dx, lane).x - at(uAux, p-dx, lane).x,
      at(uAux, p+dy, lane).x - at(uAux, p-dy, lane).x
    );
    pixel = vec4(clamp(value.xy - gradient * .72, -2.6, 2.6), value.z, 0.0);
  }
}
`;

const wakeVertices = `#version 300 es
uniform vec3 uMarks[2];
uniform vec2 uViewport;
uniform vec2 uSpan;
out vec2 vUv;
flat out int vMark;
void main() {
  const vec2 quad[6] = vec2[6](vec2(0,0), vec2(1,0), vec2(0,1), vec2(0,1), vec2(1,0), vec2(1,1));
  vUv = quad[gl_VertexID];
  vMark = gl_InstanceID;
  vec3 mark = uMarks[vMark];
  vec2 xy = mark.xy + (vUv - .5) * mark.z * uSpan;
  vec2 clip = xy / uViewport * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, .65, 1.0);
}`;

const wakeFragment = `#version 300 es
precision highp float;
in vec2 vUv;
flat in int vMark;
out vec4 pixel;
uniform sampler2D uField;
uniform vec2 uCell;
uniform vec2 uFade;
uniform float uDark;

float density(vec2 uv) {
  vec2 p = clamp(uv, uCell * .6, 1.0 - uCell * .6);
  return texture(uField, vec2((p.x + float(vMark)) * .5, p.y)).z;
}

void main() {
  float dye = density(vUv);
  if (dye < .011) discard;
  vec2 stepSize = uCell * 1.25;
  float slope = density(vUv + stepSize) - density(vUv - stepSize);
  float rim = clamp(abs(slope) * 1.78 + dye * .33, 0.0, 1.0);
  float thickness = 1.0 - exp(-max(0.0,dye - .009) * 3.65);
  vec3 frost = mix(vec3(.12, .40, .59), vec3(.80, .94, 1.0), rim);
  vec3 midnight = mix(vec3(.25, .52, .85), vec3(.67, .94, 1.0), rim);
  vec3 color = mix(frost, midnight, uDark);
  pixel = vec4(color, thickness * (.52 + rim * .39) * uFade[vMark]);
}
`;

export const flowSpan = [2.95, 1.92];

export function createProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

export function createFlow(gl, compact, markCount) {
  if (!gl.getExtension('EXT_color_buffer_float')) return null;
  const domainWidth = compact ? 72 : 96;
  const domainHeight = compact ? 48 : 64;
  const width = domainWidth * 2;
  const height = domainHeight;
  const cell = new Float32Array([1 / domainWidth, 1 / height]);
  const sim = createProgram(gl, fieldVertices, fieldFragment);
  const ink = createProgram(gl, wakeVertices, wakeFragment);
  const vao = gl.createVertexArray();
  const strokes = new Float32Array(8);
  const jets = new Float32Array(8);
  const locations = (program, names) => Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, 'u' + name)]));
  const simLoc = locations(sim, ['State', 'Aux', 'Cell', 'Dt', 'Pass', 'Stroke[0]', 'Jet[0]']);
  const inkLoc = locations(ink, ['Marks[0]', 'Viewport', 'Span', 'Field', 'Cell', 'Fade', 'Dark']);
  const clearColor = new Float32Array(4);

  function target() {
    const texture = gl.createTexture();
    const frame = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Relay field framebuffer is incomplete.');
    return {texture, frame};
  }

  const velocity = [target(), target()];
  const pressure = [target(), target()];
  const curl = target();
  const divergence = target();
  let current = 0;
  let index = 0;
  const targets = [...velocity, ...pressure, curl, divergence];

  function clearTargets() {
    for (const {frame} of targets) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.clearBufferfv(gl.COLOR, 0, clearColor);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function bind(source, slot) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
  }

  function pass(id, source, output, aux) {
    gl.uniform1i(simLoc.Pass, id);
    bind(source, 0);
    bind(aux || source, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, output.frame);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  clearTargets();
  gl.useProgram(sim);
  gl.uniform1i(simLoc.State, 0);
  gl.uniform1i(simLoc.Aux, 1);
  gl.uniform2fv(simLoc.Cell, cell);
  gl.useProgram(ink);
  gl.uniform1i(inkLoc.Field, 0);
  gl.uniform2fv(inkLoc.Cell, cell);
  gl.uniform2fv(inkLoc.Span, flowSpan);

  return {
    step(dt, impulses) {
      gl.bindVertexArray(vao);
      gl.useProgram(sim);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.viewport(0, 0, width, height);
      jets.fill(0);
      for (const [group, impulse] of impulses.entries()) {
        if (!impulse) continue;
        strokes.set(impulse.stroke, group * 4);
        jets.set(impulse.jet, group * 4);
      }
      gl.uniform1f(simLoc.Dt, dt);
      gl.uniform4fv(simLoc['Stroke[0]'], strokes);
      gl.uniform4fv(simLoc['Jet[0]'], jets);
      pass(0, velocity[current], velocity[1-current]);
      pass(1, velocity[1-current], curl);
      pass(2, velocity[1-current], velocity[current], curl);
      pass(3, velocity[current], divergence);
      for (let i = 0; i < 5; i++) {
        pass(4, pressure[index], pressure[1-index], divergence);
        index = 1-index;
      }
      pass(5, velocity[current], velocity[1-current], pressure[index]);
      current = 1-current;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    draw(marks, viewportWidth, viewportHeight, fade, dark) {
      gl.bindVertexArray(vao);
      gl.useProgram(ink);
      gl.disable(gl.DEPTH_TEST);
      gl.uniform3fv(inkLoc['Marks[0]'], marks);
      gl.uniform2f(inkLoc.Viewport, viewportWidth, viewportHeight);
      gl.uniform2fv(inkLoc.Fade, fade);
      gl.uniform1f(inkLoc.Dark, dark);
      bind(velocity[current], 0);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, markCount);
    },
    bindField() { bind(velocity[current], 0); },
    clear: clearTargets,
    dispose() {
      for (const {texture, frame} of targets) {
        gl.deleteTexture(texture);
        gl.deleteFramebuffer(frame);
      }
      gl.deleteVertexArray(vao);
      gl.deleteProgram(sim);
      gl.deleteProgram(ink);
    },
  };
}
