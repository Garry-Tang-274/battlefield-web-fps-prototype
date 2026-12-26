import { twilight } from "./daylight.js?rev=20261226-r1";

// All cached maps share the window materials, but only one island is on
// screen. Two positions, a squared service radius and an elapsed time per
// terminal. Supply starts falling at the switchyard, then down each street.
export const MAX_LINES = 9;
const FADE = 0.23,
  TRAVEL = 0.0036;
export const powerUniforms = {
  lineCount: { value: 0 },
  feeders: { value: new Float32Array(MAX_LINES * 4) },
};

// Choose the nearest feeder *including the ones still live*. Otherwise a
// cut can dim both sides of the boundary or consume the bypassed third site.
// Test once in the vertex shader, never per fragment or per shadow sample.
export const powerVertex = `
  uniform int lineCount;
  uniform vec4 feeders[${MAX_LINES}];
  float linePower(vec2 site){
    if(lineCount==0)return 1.;
    float best=feeders[0].z;
    float age=0.;
    for(int i=0;i<${MAX_LINES};i++){
      if(i>=lineCount)break;
      vec2 delta=site-feeders[i].xy;
      float d=dot(delta,delta);
      if(d<best){
        best=d;
        age=feeders[i].w;
      }
    }
    return 1.-smoothstep(0.,${FADE},age-sqrt(best)*${TRAVEL});
  }
`;

// Track cuts in simulation time. Pausing freezes a cascade; returning to
// the menu or replaying the same map does not carry one into the next round.
export function districtPower() {
  let previous;
  const cutAt = new Float64Array(MAX_LINES);
  const brightness = new Float32Array(MAX_LINES);
  const {
    lineCount,
    feeders: { value: lines },
  } = powerUniforms;
  return (g) => {
    const round = g && g.phase !== "menu" && g.blackout;
    lineCount.value = 0;
    if (previous !== round) {
      previous = round;
      cutAt.fill(-1);
    }
    if (!round) return null;
    const points = g.world.points;
    const radius = points.length <= 3 ? 48 : 76;
    let outage = false;
    for (let i = 0; i < points.length; i++) {
      const q = points[i],
        off = q.panel.state === "off";
      if (!off) cutAt[i] = -1;
      else if (cutAt[i] < 0) cutAt[i] = g.time;
      const age = !off
        ? 0
        : g.phase === "ended"
          ? 1
          : Math.min(1, g.time - cutAt[i]);
      lines[4 * i] = q.x;
      lines[4 * i + 1] = q.z;
      lines[4 * i + 2] = radius * radius;
      lines[4 * i + 3] = age;
      const f = Math.min(1, age / FADE);
      brightness[i] = 1 - f * f * (3 - 2 * f);
      outage ||= off;
    }
    if (!twilight.value) return null;
    if (outage) lineCount.value = points.length;
    return brightness;
  };
}

// Ground markers, bridge/runway edges, emergency red and railway green run
// on their own circuits. Never connect vehicle lamps or moving machinery.
export function onMains(o, height) {
  const { g, b } = o.material.color;
  if (height < 2 || g <= 0.4 || (g > 0.95 && b < 0.85)) return false;
  for (let part = o; part; part = part.parent)
    if (part.userData.dynamic) return false;
  return true;
}
