# Optional 3D Face Builder CLI

While `ascii-persona` auto-rigs any 2D portrait photo directly in the browser using MediaPipe 478 landmarks, power users who want full 3D head rotation (side profiles) can convert a portrait into a rigged `.glb` head mesh using an open-source FLAME reconstructor such as **EMOCA** or **DECA**.

## Workflow

1. Run your preferred FLAME-based 3D reconstructor on a portrait image to generate a textured `.obj` head mesh.
2. Map the FLAME jaw and eyelid blendshapes to standard ARKit names (`jawOpen`, `viseme_aa`, `viseme_O`, `viseme_E`, `eyeBlinkLeft`, `eyeBlinkRight`) and export as `.glb`.
3. Drag and drop the resulting `.glb` file directly into the `ascii-persona` browser window.
