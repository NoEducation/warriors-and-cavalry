// Added after the vertex shader's `begin_vertex`: plants sway in gusts and shrink away with distance from the focus.

vec2 plant = instanceMatrix[3].xz;
float standing = grassGrow * (1.0 - smoothstep(0.72, 1.0, distance(plant, grassFocus) / grassReach));
float gust = sin(grassWind * 1.6 - plant.x * 0.9 - plant.y * 0.5) + 0.4 * sin(grassWind * 3.7 + plant.y * 2.1 + plant.x * 1.3);
transformed *= standing;
transformed.xz += 0.16 * gust * position.y * position.y * standing;
