// Added after the fragment shader's `color_fragment`: mottled dirt and fine weave, and shade on what faces the ground.
{
  // Fades out when a figure is only a few pixels tall, so distant armies do not shimmer.
  float close = 1.0 - smoothstep(0.004, 0.02, max(max(fwidth(vWorn.x), fwidth(vWorn.y)), fwidth(vWorn.z)));
  float blotch = wornNoise(vWorn * 26.0 + 40.0) - 0.5;
  float grain = wornNoise(vWorn * vec3(150.0, 230.0, 150.0) + 90.0) - 0.5;
  diffuseColor.rgb *= 1.0 + close * (0.34 * blotch + 0.2 * grain);
  diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(-0.9, 0.25, vUnder));
}
