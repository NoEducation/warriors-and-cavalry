// The fire of a fallen castle: a puff in the colour the vertex shader gave it. Used by PuffMesh.

#include "./varyings.glsl"
#include <fog_pars_fragment>

void main() {
  // Clouds thin out towards their rim, so no edges show where they overlap.
  float alpha = vColor.a * smoothstep(0.0, 0.85, vFacing);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vColor.rgb, alpha);
  #include <colorspace_fragment>
  #include <fog_fragment>
}
