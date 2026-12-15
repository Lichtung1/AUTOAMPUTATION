# Editing the four-zone world

Open **blender/world.blend** in Blender 4.0 or later with **textures/** beside **blender/**. Frame an object from the Outliner and switch to Material Preview. The relative image links supply albedo, normal and inverted gloss. Runtime emissions, fog, video, particles and camera transitions are finished in Babylon.

| Collection | North Y in metres | Editing landmarks |
| --- | --- | --- |
| approach | −41 to −12 | Front steps rise 0.72 m to the open portico. Includes the visible lobby shell and inner doors at Y 2.85 |
| intake | −12 to 20 | Lobby flights at X ±8.56 climb from Y −8 to 0 and reach Z 4.70. Observation window at 3.37, tray at 4.98, branching column at 9 |
| transit | 20 to 48 | Vault, west power bay at Y 30, paired gallery stairs at X ±7.5 from Y 39 to 48 |
| theatre | 48 to 72 | Table and lamp at 60, observation console at X −1.82, Y 53.32 on the 4.95 m deck |
| pit | 58 to 124 | Slide below table, landing at −18 m, furnace loop at −14 m, crane bridge at −10 m |
| core | 397 to 438 | Suspended deck and index at 437 |
| horizon | 598 to 642 | Paired floor pages and terminal at 639 |

The Clinic and Pit physically overlap vertically. Both layers render as the hatch opens. Only the Core and Horizon use separated origins. X runs east, Y north and Z up. Game positions use east, height, north. Top-level collection names select render layers in js/world.js. Keep the original clinic loaded for the final cameras.

The default build streams only approach. Its `airlock` section closes the vestibule for this mode only. Keep the shared lobby floor. The hospital short (`?hospital`) loads only approach and intake over HTTP. The raised lobby ceiling is in approach. The upper returns, fins, rafters, light strips and indicator frame are in intake. The live number face sits at game position (0, 7.93, −1.96). Keep the other collections in the master for the archived route.

## Editing

Save changes directly in the blend. The historical construction script predates the Clinic refit. Keep world.blend as the master. To regenerate just the blades on the refitted master, run `blender -b blender/world.blend -noaudio --python-exit-code 1 -P blender/build_world.py -- --clinic-fins`. This replaces the marked fins. Run `blender -b blender/world.blend -noaudio --python-exit-code 1 -P blender/check_facade.py` before export. The theatre_moon batch contains the switchable lenses. Keep the power and gallery screen markers aligned with the console glass. Their positions also set interaction range. Keep one collection per mesh and one active UV map. Convert curves to meshes. The exporter evaluates modifiers, checks normals and groups static geometry by collection and finish. Identical positions share an index only where the normal and UV also agree. The bounds index stores half-open ranges for each collection in the walk, ramp and solid arrays. Geometry-only GLBs carry finish names. Babylon binds the maps. Add new missing texture sets with `python3 tools/finish_textures.py`. Existing maps are preserved.

Custom property `role` marks walkable tops (walk), north-rising bounds (ramp) and obstacle boxes (solid). Bounds in data/world.json follow Blender axis order. Use several short boxes for curves. Wireframe proxies have `proxy` enabled and export only bounds. Empties supply screen, sign, light and speaker markers. Each horizon half-tile has a unique integer `page` from 0 to 35. Keep pairs in increasing north order. Moving a landmark also requires updating data/site.json and corresponding travel tests. Adjust the page edge calculation in js/beats.js or ladder speed interval in js/player.js if those dimensions change.

The optional Blender string property `section` separates static finish batches across sightlines. Keep the `lobby` slab, lintel, door pockets and walls visible when the outdoor facade drops out of view. The `processing` section becomes visible during the climb, before reaching the observation window. These tags leave collisions and motion tracks independent.

## Machinery

The inner security leaves use `entryW` and `entryE`. The observation mechanism uses `chuteW`, `chuteE`, `specimen` and `alarm`. Author the specimen at rest on the tray. The runtime lifts it to the start of its fall.

The exporter preserves Blender's custom string property `motion` in separate finish batches. Keep `left` and `right` on the two hatch assemblies, `east` and `west` on the grinder drums, `lift` on the cargo platform and `gate` on the sliding bulkhead. The drum pivots are in js/world.js. The gate, deck and eye paths are driven by js/foundry.js and data/site.json. Do not bake the animation into the static environment or apply collision to the moving mesh bounds. The walk proxy below the suspended lift becomes available after seating. Keep the five terminal screen markers aligned with their front panels.

## Export from the project root

```sh
blender -b blender/world.blend -noaudio --python-exit-code 1 -P blender/export_world.py
python3 tools/embed_assets.py
node tools/paths.cjs
node tools/audio.cjs
HDR=1 RIG=1 node tools/check.cjs
HDR=1 RIG=http node tools/check.cjs
VIEWS=1 HDR=1 node tools/check.cjs
python3 tools/check_print.py
node tools/playthrough.cjs
PHONE=1 node tools/playthrough.cjs .tmp/phone
HOSPITAL=1 node tools/playthrough.cjs .tmp/hospital
ARCHIVE=1 node tools/playthrough.cjs .tmp/legacy
```

The Blender source package needs the project checkout for embedding and runtime tests. Both launch modes use js/assets.js for textures and data. File URLs additionally use js/geometry.js for embedded GLBs. HTTP streams the GLBs relative to index.html. Keep both generated scripts and js/sizes.js with the exported models.

The exterior loads first. In the preserved routes, walking north past Y −30 loads Intake before reaching the portico. The override releases transit and theatre. The theatre relay prepares the Pit, the bulkhead prepares the Core and the Core approach prepares the Horizon. Only enabled zones supply walking bounds. Preserve the Clinic and Pit overlap during the descent and the Clinic render layer for the Horizon cameras.

The NullEngine checks exercise the archived route. Jump with ?archive&room=exterior, ward, circle, junction, power, gallery, prep, pit, core or horizon. CPU framing checks write .tmp/eyes-*.ppm and approximate surveillance by projecting the same cameras. They omit GPU shadow filtering, bloom and live texture updates. The Linux GLES test checks the final display shader separately.

The last check needs Node Playwright, its Chromium browser and loopback access. It starts a local HTTP server, holds the real keys and steps the simulation deterministically. Set CHROME to an installed Chrome executable if needed. It captures the deck sequence and zone transitions under .tmp/browser or a directory supplied as the first argument. Inspect the Clinic loop, hatch opening, slide, drums and rails, chair, kilns, deck, gate and shaft at actual resolution. Check frame pacing separately in normal real-time play.
