// Added before the trees' vertex shader.

attribute float foliage;
uniform float treeWind;
uniform float treeSway;
/** One texel per tile: how thin its tree is (see `TreeFade`). */
uniform sampler2D treeFade;
#include "./varyings.glsl"
