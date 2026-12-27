// Added before the tree shadows' fragment shader.

/** One texel per tile: how thin its tree is (see `TreeFade`). */
uniform sampler2D treeFade;
#include "./varyings.glsl"
