// Added after the vertex shader's `begin_vertex`: gusts roll over the field; only what stands high moves, and stubble (a nearly
// flat model) hardly at all.

vec3 field = (modelMatrix * vec4(position, 1.0)).xyz;
float tall = length(modelMatrix[1].xyz) * position.y * position.y;
float gust = sin(wind * 1.6 - field.x * 1.7 - field.z * 0.8) + 0.45 * sin(wind * 3.7 + field.z * 5.0 + field.x * 3.0);
transformed.x += WHEAT_SWAY_X * tall * gust;
transformed.z += WHEAT_SWAY_Z * tall * gust;
