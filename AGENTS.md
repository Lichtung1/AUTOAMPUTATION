# MOYAMOYA exterior

- Start with index.html, game.css, js/loader.js, js/main.js and js/world.js.
- Entrance and movement use js/access.js, js/player.js and js/camera.js.
- Rendering uses js/look.js, js/textures.js and js/settings.js. Keep js/ps1.js and js/pixel.js read-only.
- Sound uses js/audio.js and js/beats.js.
- Edit blender/world.blend directly. Preserve the approach geometry, UVs, collision bounds and sliding slabs.
- Export with `blender -b blender/world.blend -noaudio --python-exit-code 1 -P blender/export_world.py` then `python3 tools/embed_assets.py`.
- Keep models/w_approach.glb, textures/, data/world.json, js/geometry.js and js/sizes.js in sync.
- Verify file and HTTP paths with `node tools/paths.cjs`. For browser checks and screenshots, run `CHROME=/usr/bin/google-chrome node tools/shot.cjs`. It runs the playthrough and saves frames to `previews/courtyard/`. Extend this script for additional views. Inspect the road, steps and threshold.
- Do not read or grep js/assets.js, vendor/, .git/ or unrelated directories unless explicitly asked.

## Visual Style & Mood Rules

- Read [ART_DIRECTION.md](ART_DIRECTION.md) before visual, UI or narrative changes. The facility is empty because the procedure succeeded. Keep the biological metaphor in infrastructure and timing. Verify progression with sound muted at phone size.

- Put mood and cinematic atmosphere first.
- Prioritize tactile surface work and readable hero objects. Use 128×128 to 256×256 textures and nearest-neighbor filtering as a baseline. Paint repeated shallow detail and reserve geometry for silhouette, depth and moving parts. Avoid muddy high-resolution grime and flat, unshaded programmer art.
- Use Winnipeg only as an architectural reference. Keep the location fictional and unnamed. Ground the architecture in monolithic cold-grey concrete, battered buttresses, thick cantilevered overhangs, deep shadow reveals and wind-shaped winter snowdrifts.
- Give industrial hardware physical levers, analog dials, glowing indicator lamps and volumetric cables that hang with natural weight and slack.

## Physical props
- Author substantial new physical props in Blender. Keep the editable source alongside the other independent assets in `blender/props/`. Use the shared palette, real bevels, metric UVs, and separate assemblies for moving parts. Preserve pivots, clearances, collision bounds and the existing printed display surfaces.
- Keep interactive screens, card text, lighting, animation and growing biological effects in the game. Reuse the exported hardware through `js/props.js`. See [prop workflow](blender/props/README.md) for export and verification.
