// Added after the vertex shader's `project_vertex`.

vTile = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xz;
