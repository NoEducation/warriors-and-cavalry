# Lifelike figures and even ground

Status: direction approved by the owner on 2026-12-22, with the dark autumn dusk kept. The first samples (a Spearman, an
Archer, a peasant, a deer and the grass) are shown to the owner before the rest is remade.

## Intent

Soldiers, peasants and animals look like boxes and tubes. They should read as real people and animals, with the level of
detail of the owner's reference picture. The ground should look like grass and lie nearly level; it rises only for real
mountains.

## Approaches

1. **Better bodies and grass built in code (chosen).** Keeps the rule that models are built in code, and the existing
   instancing. Close to the reference, but not equal to hand-sculpted models.
2. Downloaded, skinned models. Closest to the reference, but breaks that rule and costs far more per figure.
3. Only better colours and patterns. Cheap, but the outlines stay boxy.

## Design

- **People:** smooth-shaded bodies in natural proportions, the same height as today. Legs bend at the knee and arms at
  the elbow. Shaped faces, hands and boots; layered clothes: hoods with a cape, padded coats with a skirt, belts, straps.
  Each soldier kind keeps its outline, its gear and its side's colours.
- **Animals:** deer and wolves with a deep chest, a narrow waist, a real neck and muzzle, ears, and legs with a bending
  lower half.
- **Shadows:** a soft dark patch on the ground under each figure and animal, like the trees have.
- **Grass:** blades in tufts near the camera, swaying in the wind, in dusk greens and straw, with a few flowers and bare
  patches. They thin out with distance into ground of the same colour. None under buildings, on farms or on roofs.
- **Ground:** beaches stay; the plain rises at most 0.7 above them; mountains leave the plain where the height noise is
  already high. Mountains keep their height.

## Constraints

- Light, sky, fog and the pixel look do not change.
- Rules, footprints, reach and speeds do not change. Maps do: every seed gives a different relief, and
  `SELF_TEST_EXPECTED` changes with it. Players of different builds are already kept apart by `BUILD_ID`.
- Land share, the rock limit (15 %), quarry and iron sites, and start spots stay within their present tests.
- Drawing stays instanced: one draw call per part. Frame time is compared before and after.

## Non-goals

Downloaded models, skinned meshes, new unit or animal kinds, brighter light, real-time shadow maps, saved-map migration.
