// Added after the vertex shader's `begin_vertex`: far arrows are drawn thicker, so the shaft stays legible.

float depth = -(modelViewMatrix * instanceMatrix[3]).z;
float pixel = 2.0 * depth / (projectionMatrix[1][1] * arrowBufferHeight);
transformed.xy *= clamp(pixel * ARROW_PIXEL_SCALE, 1.0, 7.0);
transformed.z *= clamp(pixel * 7.0, 1.0, 1.8);
transformed.z = max(transformed.z, -trailLength);
