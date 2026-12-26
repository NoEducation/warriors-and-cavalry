// Added after the fragment shader's `color_fragment`.
diffuseColor.rgb *= finishShade(vFinish.xy, vFinish.z);
