export const vertexSource = `#version 300 es
  layout(location = 0) in vec2 sourceUV;
  uniform sampler2D relief;
  uniform vec4 framing;
  uniform vec3 camera;
  uniform float lens;
  out vec2 photoUV;

  void main() {
    photoUV = sourceUV;
    float distanceFromEye = 1. / mix(.105, .91, texture(relief, sourceUV).r);
    vec2 framedRay = sourceUV * framing.xy + framing.zw;
    vec2 projected = framedRay * distanceFromEye * lens - camera.xy;
    float w = distanceFromEye + camera.z;
    gl_Position = vec4(projected, w - .15, w);
  }
`;

export const fragmentSource = `#version 300 es
  precision highp float;
  uniform sampler2D relief;
  uniform sampler2D photograph;
  uniform vec2 viewport;
  uniform float progress;
  uniform float midnight;
  uniform float flight;
  in vec2 photoUV;
  out vec4 color;

  float swell(vec2 point, float time) {
    return .56 + .23 * sin(point.x * 5.1 + point.y * 3.3 + time)
      + .13 * sin(point.x * 11.8 - point.y * 7.9 + time * .62)
      + .08 * sin(point.x * 25.5 + point.y * 22.4 - time * .48);
  }

  float hash(vec2 seed) {
    return fract(sin(dot(seed, vec2(127.1, 311.7))) * 43758.5453);
  }

  float snowStreaks(vec2 uv, float t, float density) {
    vec2 tile = floor(uv);
    float seed = hash(tile);
    vec2 p = fract(uv) - vec2(.25 + .5 * seed, .15 + .70 * hash(tile + 9.7));
    float shape = exp(-p.x * p.x * 19.0 - p.y * p.y * 360.0);
    return shape * step(1.0 - density, seed) * (.45 + .55 * hash(tile + floor(t) * .03));
  }

  void main() {
    vec3 land = texture(relief, photoUV).rgb;
    vec3 original = texture(photograph, photoUV).rgb;
    float proximity = pow(max(.001, land.x), .72);
    vec3 daylight = original * mix(vec3(.91, .97, 1.02), vec3(.56, .71, .91), midnight)
      + mix(vec3(.010, .022, .040), vec3(.012, .033, .072), midnight);

    vec2 center = (photoUV - vec2(.48, .43)) * vec2(2.52, 3.15);
    float centerHaze = exp(-dot(center, center));
    vec2 wind = vec2(progress * 1.07, -progress * .19);
    float highShape = (photoUV.y - .39 - .055 * sin(photoUV.x * 4.0)) * 5.7;
    float nearShape = (photoUV.y - .68 - .08 * photoUV.x) * 7.6;
    float highBank = exp(-highShape * highShape)
      * swell(photoUV * vec2(2.5, 4.2) - wind, progress * 1.95) * (1.0 - proximity * .43);
    float nearBank = exp(-nearShape * nearShape)
      * swell(photoUV * vec2(5.3, 5.8) - wind * 1.57, progress * 2.31);
    float valley = 1.0 - smoothstep(.27, 1.17, abs(photoUV.x - .47) * 2.31);
    float clearing = 1. - smoothstep(0., .85, progress);
    float mist = highBank * (.165 + clearing * .48) + nearBank * valley * (.058 + clearing * .58);
    mist += centerHaze * mix(.10, .019, midnight);
    vec3 fog = mix(vec3(.80, .89, .95), vec3(.38, .53, .73), midnight);
    vec3 scene = mix(daylight, fog, clamp(mist, 0., .72));
    scene *= 1.0 - smoothstep(.52, 1.14, photoUV.y) * mix(.092, .24, midnight);

    if (flight > 0.0) {
      vec2 screen = gl_FragCoord.xy / viewport;
      vec2 p = (screen - vec2(.50, .47)) * vec2(viewport.x / viewport.y, 1.0);
      float radius = length(p);
      float windUp = smoothstep(.015, .28, flight);
      float storm = smoothstep(.25, .78, flight);
      float edge = smoothstep(.19, .57, radius);
      vec2 outward = vec2(log(max(.018, radius)), atan(p.y, p.x));
      vec2 firstLayer = outward * vec2(8.0, 18.0) - vec2(flight * (11.0 + flight * 9.0), flight * 3.2);
      vec2 secondLayer = outward * vec2(14.0, 30.0) - vec2(flight * 32.0, -flight * 5.0);
      float windSnow = snowStreaks(firstLayer, flight, .35 + .54 * storm) * (.73 * edge * windUp + .52 * storm);
      windSnow += snowStreaks(secondLayer + 8.11, flight, .38 + .60 * storm) * (.22 * windUp + .67 * storm);
      vec2 movingFog = screen * vec2(2.1, 4.4) - vec2(flight * 3.9, -flight * .56);
      float bank = swell(movingFog, flight * 4.0);
      float veil = storm * (.36 + .54 * bank);
      scene = mix(scene, vec3(.94, .972, .995), clamp(veil + windSnow, 0.0, .97));
      scene = mix(scene, vec3(1.0), smoothstep(.80, .975, flight));
    }
    color = vec4(scene, 1.);
  }
`;

