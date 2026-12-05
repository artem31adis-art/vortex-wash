export const vertex = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

export const field = layers => `#version 300 es
precision highp float;
uniform vec2 u_buffer, u_size, u_pointer, u_drag;
uniform float u_time, u_presence;
uniform vec3 u_ground, u_metal, u_core;
out vec4 color;

void main() {
  vec2 uv = vec2(gl_FragCoord.x / u_buffer.x, 1.0 - gl_FragCoord.y / u_buffer.y);
  vec2 centered = (uv - .5) * vec2(u_size.x / u_size.y, 1.0);
  vec2 delta = uv * u_size - u_pointer;
  float radius = clamp(u_size.x * .27, 150.0, 430.0);
  float pull = exp(-dot(delta, delta) / (radius * radius)) * u_presence;
  float twist = -1.02 * pull;
  float sine = sin(twist), cosine = cos(twist);
  vec2 bend = mat2(cosine, sine, -sine, cosine) * delta - delta;
  vec2 p = centered + (bend * .56 - u_drag * pull) / u_size.y;
  p = mat2(.88, .48, -.48, .88) * p;
  float drift = u_time * .31;
  float broad = 0.0;
  float highlights = 0.0;
  for (int i = 0; i < ${layers}; ++i) {
    float lane = float(i) / float(${layers} - 1);
    float across = p.x + lane * .38;
    float fold = sin(across * 3.35 + lane * 2.1 + drift) * (.145 + lane * .085)
               + sin(p.x * 6.15 - lane * 3.0 - drift * .69) * .058;
    float distance = abs(p.y + p.x * (.11 + lane * .15) - fold - (lane - .5) * .54);
    float strength = .55 + .45 * sin(lane * 14.0 + p.x * 2.4 - drift * .6);
    broad += strength / (1.0 + distance * distance * 510.0);
    highlights += strength / (1.0 + distance * distance * 12400.0);
  }
  float vignette = 1.0 - smoothstep(.22, 1.13, length(centered * vec2(.64, 1.12)));
  vec3 light = u_metal * broad * (3.4 / float(${layers}))
             + u_core * highlights * (.91 / float(${layers}));
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
  color = vec4(u_ground + (1.0 - exp(-light)) * vignette + dither / 255.0, 1.0);
}`;

export const lens = `#version 300 es
precision highp float;
uniform sampler2D u_field;
uniform vec2 u_buffer, u_size, u_pointer;
uniform float u_presence;
uniform vec4 u_glass[4];
uniform float u_radius[4];
uniform vec3 u_core;
out vec4 color;

float roundedBox(vec2 offset, vec2 halfSize, float radius) {
  vec2 corner = abs(offset) - halfSize + radius;
  return length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - radius;
}

vec3 lightAt(vec2 point) {
  vec2 uv = point / u_size;
  return texture(u_field, vec2(uv.x, 1.0 - uv.y)).rgb;
}

void main() {
  vec2 point = vec2(gl_FragCoord.x / u_buffer.x, 1.0 - gl_FragCoord.y / u_buffer.y) * u_size;
  vec3 result = lightAt(point);
  for (int i = 0; i < 4; ++i) {
    vec4 bounds = u_glass[i];
    if (bounds.z <= 0.0) continue;
    vec2 offset = point - bounds.xy;
    vec2 halfSize = bounds.zw;
    float radius = u_radius[i];
    float edge = -roundedBox(offset, halfSize, radius);
    if (edge < 0.0) continue;

    vec2 samplePoint = bounds.xy + offset * .981;
    vec2 normal = vec2(0.0);
    float bevelDepth = min(25.0, radius + 3.0);
    if (edge < bevelDepth) {
      float d = -edge;
      normal = normalize(vec2(
        roundedBox(offset + vec2(1.0, 0.0), halfSize, radius) - d,
        roundedBox(offset + vec2(0.0, 1.0), halfSize, radius) - d
      ) + vec2(.0001));
      float bevel = 1.0 - smoothstep(0.0, bevelDepth, edge);
      samplePoint -= normal * 28.0 * bevel * bevel;
    }

    float softness = mix(2.4, 8.0, smoothstep(1.0, 23.0, edge));
    vec2 dx = vec2(softness, 0.0), dy = dx.yx;
    vec3 through = lightAt(samplePoint) * .40
      + (lightAt(samplePoint + dx) + lightAt(samplePoint - dx)
       + lightAt(samplePoint + dy) + lightAt(samplePoint - dy)) * .15;
    float topLight = max(0.0, dot(normal, normalize(vec2(-.37, -.93))));
    float reflection = exp(-abs(edge - 2.6) * .51) * (.019 + topLight * .098);
    float nearPointer = exp(-length(point - u_pointer) / 88.0) * u_presence;
    reflection += exp(-abs(edge - 5.2) * .38) * nearPointer * .075;
    float innerShade = 1.0 - .18 * exp(-abs(edge - 11.0) * .18) * max(normal.y, 0.0);
    result = mix(result, through * innerShade * 1.12 + u_core * reflection, smoothstep(0.0, 2.0, edge));
    break;
  }
  color = vec4(result, 1.0);
}`;
