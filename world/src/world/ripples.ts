// A small repeating cell with individually timed impacts. Coordinates are in metres.
export const ripples = `
float impacts(vec2 p, float t) {
  vec2 cell = floor(p);
  float seed = fract(52.982 * fract(dot(cell,vec2(.06711,.005837))));
  float age = fract(t * 1.38 + seed);
  vec2 center = .31 + .38 * fract(seed * vec2(19.3,7.7));
  float radius = length(fract(p) - center);
  float ring = 1. - smoothstep(.008,.034,abs(radius - age*.31));
  return ring * (1.-age) * smoothstep(0.,.09,age);
}
`;
