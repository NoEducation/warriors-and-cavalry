// Added after the vertex shader's `defaultnormal_vertex`: both faces of a blade are lit from the sky.
transformedNormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
