// Replaces the fragment shader's `color_fragment`: the ground's colour from its shares (how much of each ground lies around),
// and `tdBump` for the normal.
vec2 tdBump = vec2(0.0);
{
  vec2 p = vWorld.xz;
  vec3 base = vColor.rgb;
  float sand = 1.0 - dot(vSurface, vec4(1.0));
  vec3 ground = base;
  if (sand > 0.02) ground = mix(ground, tdSand(base, p), smoothstep(0.1, 0.8, sand));
  if (vSurface.x > 0.02) ground = mix(ground, tdGrass(base, p), smoothstep(0.1, 0.8, vSurface.x));
  if (vSurface.z > 0.02) ground = mix(ground, tdQuarry(base, p), smoothstep(0.2, 0.8, vSurface.z));
  if (vSurface.w > 0.02) ground = mix(ground, tdIron(base, p), smoothstep(0.2, 0.8, vSurface.w));

  float share = vSurface.y;
  if (share > 0.004) {
    // In front of the rock: dusty, trodden ground and fallen stones, thicker towards it.
    float ragged = 0.6 * tdNoise(p * 0.9 + 2.0) + 0.4 * tdNoise(p * 2.7);
    float foot = smoothstep(0.0, 0.5, share + 0.3 * (ragged - 0.5) * smoothstep(0.0, 0.15, share));
    ground = mix(ground, mix(ground, vRock.rgb * 1.15, 0.6), foot);
    float bumpA;
    float bumpB;
    float stone = max(tdStones(p, 1.9, 0.6 * foot, bumpA), tdStones(p.yx + 3.7, 3.4, 0.7 * foot, bumpB));
    ground = mix(ground, vRock.rgb * (1.1 + 0.3 * tdHash(floor(p * 1.9))), stone);
    float bump = max(bumpA, bumpB);
    tdBump = vec2(dFdx(bump), dFdy(bump));
    // The rock itself breaks through where its share, moved by noise, passes a half.
    float edge = 4.0 * share * (1.0 - share);
    float reach = share + 0.75 * edge * (ragged - 0.5);
    float through = smoothstep(0.36, 0.6, reach);
    if (through > 0.0) {
      vec2 rockBump;
      vec3 rockColor = tdRock(vRock.rgb, vWorld, vUp, rockBump);
      ground = mix(ground, rockColor, through);
      tdBump = mix(tdBump, rockBump, through);
    }
  }
  diffuseColor.rgb = ground;
}
