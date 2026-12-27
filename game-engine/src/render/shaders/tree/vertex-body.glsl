// Added after the vertex shader's `begin_vertex`: the sway in the wind.

vTreeSpot = position;
vFoliage = foliage;
vThin = 0.0;
#ifdef USE_INSTANCING
  // Gusts cross the forest; the leaves of one tree flutter a little out of step.
  vec2 stem = instanceMatrix[3].xz;
  vThin = texelFetch(treeFade, ivec2(floor(stem)), 0).r;
  float gust = sin(treeWind * 1.2 - stem.x * 0.35 - stem.y * 0.2) + 0.35 * sin(treeWind * 3.1 + stem.y * 1.7 + position.x * 4.0);
  transformed.xz += treeSway * foliage * foliage * gust * vec2(1.0, 0.5);
#endif
