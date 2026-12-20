// One civil time for all the cached theatres. Retain the same uniform
// objects when switching islands or crossing from clear to overcast.
export const twilight = { value: 0 },
  portTime = { value: 0 };

export const afternoon = {
  sun: [-0.62, 0.343, -0.78],
  direct: [0xffd6a3, 0xe6edf3],
  key: [2.42, 1.08],
  fill: [0.31, 0.49],
  sky: 0xb4d7ff,
  bounce: [0x948679, 0x657079],
  mist: [0xa3b9c8, 0x8ca4b1],
  density: [0.00387, 0.0079],
};

export const sundown = {
  sun: [-0.79, 0.107, -0.612],
  direct: [0xff9954, 0xf0c6a8],
  key: [1.65, 0.76],
  fill: [0.57, 0.53],
  sky: 0x88aff0,
  bounce: [0x7f788a, 0x69748b],
  mist: [0x677ca0, 0x516681],
  density: [0.00418, 0.00775],
};

// Static work lamps throw light downwards. Small inset lamps wash only
// their local surroundings, and high aviation markers are signals, not
// floodlights illuminating a city block.
export function throwOf(height, size, color) {
  const red = color.r > 0.8 && color.g < 0.4;
  if (red && height > 8) return null;
  const high = height > 2.8 && height < 10;
  const reach = high && !red ? height * 1.75 + 1.2 : 1.42 + size * 1.61;
  return {
    reach,
    strength: high ? 0.61 + size * 0.48 : 0.34 + size * 0.38,
    down: high && !red,
  };
}

// Fog scatters opaque surfaces towards its own colour. Applying that mix
// to each additive sprite stacks the fog itself, leaving floating white
// dots in an otherwise opaque rain bank. Only transmit the lamp's light.
export function glowInMist(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <fog_fragment>",
    `
    #if defined(USE_FOG) && defined(FOG_EXP2)
      float haze=fogDensity*fogDepth;
      gl_FragColor.a*=exp(-haze*haze);
    #endif
    `,
  );
}
