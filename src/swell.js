// Metres above the mean waterline. The hull spring, wake ribbons and sea
// mesh all sample this same pair of travelling waves at the same match time.
// The chart, clearance checks and transitions to dry land use mean sea level.
const waves = [
  { x: 0.265, z: 0.384, rate: 1.44, height: 0.039 },
  { x: -0.43, z: 0.18, rate: 1.88, height: 0.026 },
];
const storm = 0.84;

export function swellAt(x, z, t, wet) {
  let level = 0;
  for (const wave of waves)
    level += wave.height * Math.sin(wave.x * x + wave.z * z + wave.rate * t);
  return level * (1 + storm * wet);
}

export const swellShader = `
float swellAt(vec2 p,float t,float wet){
  return (1.+${storm}*wet)*(
    ${waves.map(({ x, z, rate, height }) => `${height}*sin(dot(p,vec2(${x},${z}))+t*${rate})`).join("+\n    ")}
  );
}`;
