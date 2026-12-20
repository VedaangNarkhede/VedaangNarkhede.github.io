export const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 aParticle;
layout(location=1) in vec4 aMaterial;
uniform mat3 uBasis[2];
uniform vec3 uMarks[2];
uniform vec4 uWake[2];
uniform vec2 uStrength;
uniform vec2 uViewport;
uniform float uDpr;
uniform float uClock;
uniform highp sampler2D uField;
uniform vec2 uSpan;
uniform bool uFieldActive;
out vec4 vLight;

void main() {
  int group = int(aMaterial.y);
  vec3 mark = uMarks[group];
  float seed = aParticle.w;
  float phase = uClock * (1.42 + seed * 1.51) + seed * 192.0;
  float current = uClock * 2.75 + aParticle.x * 9.0 + aParticle.y * 13.0;
  float dust = step(1.2, aMaterial.x);
  float traveller = smoothstep(.25, .81, seed);
  float room = min(.092, aMaterial.z * .92);
  vec2 tangent = vec2(-sin(aMaterial.w), cos(aMaterial.w));
  vec2 circulation = vec2(cos(current), sin(current * .93 + .8));
  circulation *= room * (.53 + traveller * .55);
  vec2 slide = tangent * sin(phase * .85) * (.007 + traveller * .022);
  vec2 freeDrift = vec2(cos(phase), sin(phase * .76)) * .064;
  vec3 p = aParticle.xyz + vec3(mix(circulation + slide, freeDrift, dust),
    sin(phase * .68 + aParticle.x * 5.0) * (.018 + traveller * .036 + dust * .031));
  vec3 world = uBasis[group] * p;
  float perspective = 1.0 / (1.0 - world.z * .48);
  vec2 point = mark.xy + world.xy * mark.z * perspective;
  float glow = 0.0;
  float strength = uStrength[group];
  if (strength > .001 && seed > .12) {
    vec4 wake = uWake[group];
    vec2 trail = wake.zw - wake.xy;
    float reach = length(trail);
    vec2 direction = trail / max(1.0, reach);
    vec2 lateral = vec2(-direction.y, direction.x);
    float along = clamp(dot(point - wake.xy, trail) / max(dot(trail, trail), 1.0), 0.0, 1.0);
    vec2 nearest = mix(wake.xy, wake.zw, along);
    float distanceToTrail = length(point - nearest) / mark.z;
    float influence = 1.0 - smoothstep(.07, .51, distanceToTrail);
    float pull = strength * influence * smoothstep(.12, .71, seed);
    vec2 toPath = (nearest - point) * .29;
    float curl = sin(seed * 10.0 + distanceToTrail * 9.0 - uClock * 7.0);
    vec2 local = clamp((point - mark.xy) / (mark.z * uSpan) + .5, .004, .996);
    vec3 water = vec3(0.0);
    if (uFieldActive) {
      water = texture(uField, vec2((float(group) + local.x) * .5, local.y)).xyz;
    }
    vec2 sweep = trail * .43 + toPath + lateral * curl * mark.z * .07;
    point += (sweep + water.xy * mark.z * uSpan * .13) * pull;
    world.z += pull * seed * .12;
    glow = pull;
  }
  vec2 clip = point / uViewport * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, -.40 - world.z * .88, 1.0);
  float scale = clamp(mark.z / 105.0, .7, 1.08);
  float glint = pow(max(.0, sin(phase * .93 + current * .24)), 4.0) * (.38 + .62 * traveller);
  gl_PointSize = clamp((1.10 + .58 * pow(seed, 3.0) + glint * .91 + glow * .84) * perspective * scale * uDpr, 1.0, 5.0);
  float light = clamp((world.z + .28) * 1.65 + aMaterial.x * .23 + glint * .30, 0.0, 1.0);
  vLight = vec4(light, glow, seed, mix(.48 + glint * .48, .25 + glint * .51, dust));
}`;

export const fragment = `#version 300 es
precision mediump float;
in vec4 vLight;
uniform float uDark;
out vec4 pixel;
void main() {
  float distance = length(gl_PointCoord - .5) * 2.0;
  float coverage = 1.0 - smoothstep(.32, .98, distance);
  if (coverage < .08) discard;
  float cold = clamp(vLight.x + vLight.y * .70, 0.0, 1.0);
  vec3 frost = mix(vec3(.12, .35, .48), vec3(.01, .21, .31), cold);
  vec3 midnight = mix(vec3(.11, .36, .56), vec3(.66, .90, 1.0), cold);
  vec3 color = mix(frost, midnight, uDark);
  color = mix(color, vec3(.74, .93, 1.0), vLight.y * .46);
  pixel = vec4(color, coverage * (.68 + vLight.z * .32) * vLight.w);
}`;
