// Added after the vertex shader's `begin_vertex`. Projects in model space so the grain follows the building when it turns.
// Uses the dominant face for walls and paving, but measures along the actual slope for pitched roofs.

vec3 n = abs(normal);
vec2 p = n.x > n.z ? position.zy : position.xy;
if (n.y > max(n.x, n.z)) p = position.xz;
if ((surface == 2.0 || surface == 3.0) && n.y > 0.1)
  p = vec2(position.x, position.z * normal.y - position.y * normal.z);
vFinish = vec3(p, surface);
vHeight = position.y;
