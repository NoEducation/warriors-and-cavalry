// Added after the fragment shader's `color_fragment`: leaf and bark grain.
{
  // Grain finer than a pixel would only flicker, so it fades out with distance.
  float pixel = length(fwidth(vTreeSpot));
  if (vFoliage > 0.0) {
    float seen = 1.0 - smoothstep(0.35, 1.1, pixel * leafScale);
    float patches = 1.0 - smoothstep(0.35, 1.1, pixel * patchScale);
    diffuseColor.rgb *= mix(1.0, 0.7 + 0.6 * treeNoise(vTreeSpot * patchScale), patches);
    if (seen > 0.0) {
      // Hanging leaves: taller than wide. Each has its own shade, and dark gaps lie between them.
      vec2 leaf = leafAt(vTreeSpot * leafScale * vec3(1.0, 0.75, 1.0));
      diffuseColor.rgb *= mix(1.0, (0.7 + 0.75 * leaf.x) * (0.6 + 0.5 * leaf.y), seen);
    }
  } else {
    float seen = 1.0 - smoothstep(0.35, 1.1, pixel * barkScale);
    diffuseColor.rgb *= mix(1.0, 0.65 + 0.7 * treeNoise(vTreeSpot * vec3(barkScale, 3.0, barkScale)), seen);
    // White birch bark is crossed by short black scars.
    float scar = smoothstep(0.58, 0.68, treeNoise(vTreeSpot * vec3(7.0, 16.0, 7.0))) * smoothstep(0.2, 0.32, vColor.r);
    diffuseColor.rgb *= 1.0 - 0.8 * scar;
  }
}
