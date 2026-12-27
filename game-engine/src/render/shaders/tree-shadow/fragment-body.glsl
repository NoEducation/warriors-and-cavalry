// Added after the fragment shader's `color_fragment`: light falls through thinned crowns onto the soldiers below.

diffuseColor.a *= 1.0 - texture2D(treeFade, vTile / vec2(textureSize(treeFade, 0))).r;
