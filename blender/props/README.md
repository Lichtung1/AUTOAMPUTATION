# Clinic prop library

Open the individual Blender file to edit. One Blender unit is one metre. Z is up. Each object carries an `assembly` name and a Blender-space `pivot` offset. New parts can inherit both properties and the material by duplicating a nearby component. Keep the original material names. Only visible-in-render meshes are exported.

| Source | Assembly and placement |
| --- | --- |
| hospital_bed | The frame origin is on the floor. The head is +X. View either the made or loose collection, with the removable guard or IV stand respectively. Both variants share the frame, fixed guard and mattress. |
| bedside_monitor | The screen faces −X. Keep the opening clear for the live ECG. |
| washbasin | The drain lies above the origin. The mirror faces +X. |
| admission_terminal | The origin is the screen centre. The keyboard and printer share that datum. |
| mo_reader | The origin is the centre of the cartridge mouth. Leave a 222 × 48 mm opening clear along +Y. |
| egg_006 | The two leaves hinge independently. The closed front and rear versions are parked to the right in Blender. Each exports about its own base. |
| surgical_c_arm | The column and table pedestal stay fixed. The arm rotates around local X at 1.62 m. The carriage carries the pads, rails and handle through the slide and lift settings. |
| theatre_station | The cabinet faces +X. Its rotating feed wheel uses its own spindle pivot. Lamp, instrument trolley and aspirator are separate assemblies placed by js/theatre.js. |

Save changes and export from the repository root. Substitute the source filename as needed.

```sh
blender -b blender/props/hospital_bed.blend -t 4 --python-exit-code 1 -P blender/props/export.py
blender -b -t 2 --factory-startup --python-exit-code 1 -P blender/props/check.py
python3 tools/embed_assets.py
node tools/paths.cjs
CHROME=/usr/bin/google-chrome node tools/shot.cjs --triage --sequence
```

The exporter evaluates modifiers, joins by moving assembly and finish, and bakes short-range ambient occlusion into vertex colours for rigid hardware. The runtime assigns worn surfaces, the cloth weave and the live ceramic maps. Preserve the loom UVs for blanket edits. The initial simulation comes from `blender/bake_ward.py` and `data/ward_cloth.json`.

`build.py` is the original construction script. Running it regenerates the seven editable files and exports, overwriting manual changes. For routine work use `export.py` alone. Blender 4.0.2 was used with its glTF add-on and the project's local Python dependencies.
