# Ward 04

Open `ward04.blend` in Blender. One unit is one metre. The scene links the bed, bedside monitor and washbasin collections from `props/`. Keep those files together.

- Edit the room meshes in place. Keep the assembly and material names on exported objects. Wall and curtain meshes marked with the custom property `block` produce axis-aligned collision boxes.
- Translate the empties named bed1 through bed6 on the horizontal plane to move whole bays. Keep their orientations fixed. The game places the headwalls, cards, exam reader, cables and screens relative to these anchors. Linked collection instances preview the standard arrangement. Editing individual instance offsets does not change the game.
- The north and south empties are the door pivots. The entrance, walkable floor extent and signs align with the existing triage level and are fixed in the game. Keep the opening in place.
- The game supplies the surface prints, lighting, animation and puzzle state. The Blender viewport shows base materials.

Save the scene, then run these commands from the repository root.

```sh
blender -b blender/ward04.blend -noaudio --python-exit-code 1 -P blender/export_ward.py
python3 tools/embed_assets.py
node tools/paths.cjs
CHROME=/usr/bin/google-chrome node tools/shot.cjs --triage --sequence --ward
```

The exporter writes `models/props/prop_ward04.glb` and `data/ward04.json`. If you change a linked prop, export its source separately with `blender/props/export.py` before embedding. The room export excludes linked geometry so the game can reuse the same meshes.

`build_ward.py` regenerates the initial scene and overwrites manual edits. Use it only to rebuild from scratch.

## Ward equipment and cloth

Move the recorder using its recorder empty. The cabinet supplies the collision box. The flange carries a scaled copy of the 006 pump from js/pod.js. The rollers start with the exam light. Bedside meters follow the bed empties.

Keep the curtain carriers at 2.578 m and preserve the pleated rest shape. The runtime in js/ward.js binds the six screens by their bed-relative positions. Each screen uses a 9 × 7 spring grid with pinned clips. The player pushes the folds across the rail direction. Reduced motion leaves them at rest. If you change the track lengths or offsets in Blender, update the binding in wardDrapes as well.

The ward lighting pass uses two cached spotlight shadow maps for stationary equipment, plus baked contact shading on the linoleum. The curtains and moving doors are excluded from those maps.
