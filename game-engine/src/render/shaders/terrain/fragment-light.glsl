// Added after the lights are summed (`aomap_fragment`): the sun and the sky reach only as much of the ground as the baked
// light says.

reflectedLight.directDiffuse *= vColor.a;
reflectedLight.indirectDiffuse *= vRock.a;
