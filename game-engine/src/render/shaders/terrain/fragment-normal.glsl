// Added after the fragment shader's normal is known (`normal_fragment_maps`): bends it over the bump's change per pixel,
// `tdBump` (Mikkelsen's method).
{
  vec3 bumpX = dFdx(-vViewPosition);
  vec3 bumpY = dFdy(-vViewPosition);
  vec3 r1 = cross(bumpY, normal);
  vec3 r2 = cross(normal, bumpX);
  float det = dot(bumpX, r1);
  vec3 slope = sign(det) * (tdBump.x * r1 + tdBump.y * r2);
  // Limited, so a fold in the ground seen edge-on cannot throw the light anywhere.
  float limit = 1.3 * abs(det) / max(length(slope), 1e-9);
  normal = normalize(abs(det) * normal - slope * min(1.0, limit));
}
