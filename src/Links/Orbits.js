import {createProgram} from './Flow.js';

const resolution = 108;
const vertex = `#version 300 es
precision highp float;
uniform float uClock;
uniform float uDpr;
uniform vec2 uViewport;
uniform vec3 uMarks[2];
out vec2 vLine;
out float vFront;
flat out float vRing;

const float TAU = 6.2831853;

vec3 projectOrbit(float a, float ring, float group) {
  float phase = uClock * (.38 + ring * .105) + ring * 1.93 + group * .44;
  float node = ring * 1.047 - .59 + uClock * (.15 - ring * .078) + sin(phase) * .16;
  float tilt = 1.05 + sin(phase * .74) * .225;
  float size = .58 + ring * .035;
  vec2 orbital = vec2(cos(a), sin(a)) * size;
  vec2 plane = vec2(orbital.x, orbital.y * cos(tilt));
  float z = orbital.y * sin(tilt) * .72;
  mat2 rotation = mat2(cos(node), sin(node), -sin(node), cos(node));
  return vec3((rotation * plane) / (1.0 - z * .42), z);
}

void main() {
  int markIndex = gl_InstanceID / 3;
  float ring = float(gl_InstanceID % 3);
  float group = float(markIndex);
  vec3 mark = uMarks[markIndex];
  const vec2 corners[6] = vec2[6](vec2(0,-1), vec2(1,-1), vec2(0,1), vec2(0,1), vec2(1,-1), vec2(1,1));
  vec2 corner = corners[gl_VertexID % 6];
  float t = float(gl_VertexID / 6) + corner.x;
  float angle = t * TAU / ${resolution}.0;
  vec3 projected = projectOrbit(angle, ring, group);
  vec3 neighbor = projectOrbit(angle + .009, ring, group);
  vec2 tangent = normalize(neighbor.xy - projected.xy + .000015);
  vec2 normal = vec2(-tangent.y, tangent.x);
  float sweep = angle - uClock * (1.04 + ring * .26) * (ring == 1.0 ? -1.0 : 1.0) + group * 1.17 + ring * 3.0;
  float pulse = pow(max(0.0, cos(sweep)), 24.0);
  float bead = pow(max(0.0, cos(sweep)), 450.0);
  float width = 1.35 + pulse * 1.05 + bead * 2.2;
  width *= mix(.81, 1.0, smoothstep(52.0, 100.0, mark.z));
  vec2 point = mark.xy + projected.xy * mark.z + normal * corner.y * width;
  vec2 clip = point / uViewport * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, -.40 - projected.z * .88, 1.0);
  vLine = vec2(corner.y, pulse + bead * .6);
  vFront = clamp(projected.z + .60, .12, 1.0);
  vRing = ring;
}
`;

const fragment = `#version 300 es
precision mediump float;
uniform float uDark;
in vec2 vLine;
in float vFront;
flat in float vRing;
out vec4 pixel;
void main() {
  float distance = abs(vLine.x);
  float core = 1.0 - smoothstep(.12, .61, distance);
  float halo = (1.0 - smoothstep(.09, .98, distance)) * .31;
  float pulse = clamp(vLine.y, 0.0, 1.0);
  vec3 frost = mix(vec3(.17,.43,.58), vec3(.025,.24,.38), pulse);
  vec3 blue = mix(vec3(.25,.67,.99), vec3(.80,.98,1.0), pulse);
  blue += vec3(.09, -.01, .00) * vRing * .5;
  float alpha = (core + halo) * (.28 + vFront * .19 + pulse * .45);
  if (alpha < .008) discard;
  pixel = vec4(mix(frost,blue,uDark), alpha);
}
`;

export function createOrbits(gl, markCount) {
  const program = createProgram(gl, vertex, fragment);
  const vao = gl.createVertexArray();
  const uniform = name => gl.getUniformLocation(program, 'u' + name);
  const marks = uniform('Marks[0]');
  const viewport = uniform('Viewport');
  const clock = uniform('Clock');
  const dark = uniform('Dark');
  return {
    draw(geometry, width, height, time, isDark) {
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform3fv(marks, geometry);
      gl.uniform2f(viewport, width, height);
      gl.uniform1f(clock, time);
      gl.uniform1f(dark, isDark);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, resolution * 6, 3 * markCount);
    },
    dispose() {
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}
