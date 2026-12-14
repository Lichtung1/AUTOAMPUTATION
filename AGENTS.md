# MOYAMOYA_GAME

Read PLAN.md, DESIGN.md and BLENDER.md first. Update PROGRESS.md and log assumptions in DECISIONS.md.

- Treat js/ps1.js, js/pixel.js and ../Beth as strictly read-only. Keep local Babylon, relative file and HTTP paths, nearest sampling, ACES, bloom, live Settings and 0.30 default dithering.
- Edit blender/world.blend directly. Preserve UVs, names, motion groups, markers and collision proxies. Never overwrite hand edits with a seed. Export with `blender -b blender/world.blend -noaudio --python-exit-code 1 -P blender/export_world.py`, then `python3 tools/embed_assets.py`. Commit matching assets. Never stage models/_incoming/.
- Use distinctive low-poly silhouettes and crisp maps. No glass blocks, DNA badge, luminous floor cables or faceted light cones. Keep the Clinic and Pit readable in mid-tone shadow. Preserve black Core and pale Horizon.
- Weld curved walls to planar returns in one shell. No nested arch. Run blender/check_facade.py in Blender. Vary cable gauge and sag, terminate at pins and clip conduit into the soffit. Keep runoff vertical, salt low and snow outside. Preserve render-line settings. Inspect road, steps and threshold at high resolution.
- Keep the route compact. Test power before gallery, continuous hatch descent, breaker before hoist, seated bridge before crossing and bulkhead before shaft. No combat, objective HUD or forced reading. Keep placeholder copy in data.
- Preserve W/S, A/D, Q/E, F and landscape touch. Dampen one-shot view cues, yield to input, respect reduced motion and avoid strobes.
- For changes, run the checks in BLENDER.md. A headless browser playthrough and visual inspection of the captured frames are mandatory. Fix and rerun on collision, framing, lighting or console failures. Report any blocked browser or device checks explicitly. NullEngine and CPU projections are supplementary.
