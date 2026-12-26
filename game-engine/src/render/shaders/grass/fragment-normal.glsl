// Replaces the fragment shader's `normal_fragment_begin`: the normal is not turned round on a blade's back face.

vec3 normal = normalize(vNormal);
vec3 nonPerturbedNormal = normal;
