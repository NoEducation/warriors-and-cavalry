// Added after the fragment shader's `clipping_planes_fragment`, before any other work: leaves out most of a tree that
// covers a soldier, and less of the foot of its trunk, which shows where it stands. The holes follow the screen, so leaves behind leaves share them and
// the view is clear.
if (vThin > 0.0) {
  float part = vFoliage > 0.0 ? 1.0 : mix(0.6, 1.0, smoothstep(0.35, 0.8, vTreeSpot.y));
  ivec2 cell = ivec2(gl_FragCoord.xy) & 3;
  int mixed = cell.x ^ cell.y;
  int order = ((mixed & 1) << 3) | ((cell.y & 1) << 2) | (mixed & 2) | (cell.y >> 1);
  if ((float(order) + 0.5) / 16.0 > 1.0 - vThin * part * (1.0 - crownLeft)) discard;
}
