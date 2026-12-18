> Historical design log. For the current route, workflow and outstanding work, start with [PROGRESS.md](PROGRESS.md). Earlier Git, browser and clinic instructions below belong to previous builds.


# Build choices

- The explicit multi-phase request sets the sequence. Each commit covers one playable step. The supplied .git mount is empty and read-only, so use git --git-dir=history.git log for this local history. No remote changes.
- Beth's local Babylon reports 8.56.2. Retain the loader sequence, texture primitives, generated audio core and floating stick. Drop environment generators, track content and first-person controls.
- Doors align north/south with amber thresholds. Start standing on the gurney. The player can step off once. The near wall is cut away for visibility.
- Chrome and Firefox fail before loading any page under sandbox restrictions. Use node tools/check.cjs for NullEngine scene construction, touch simulation and CPU projections to /tmp/*.ppm after each step. These omit shaders, lighting and DOM. Browser screenshots and real device testing remain outstanding.
- Preview all three kit states via ?kit=clinical, fabrication or vascular. Keep visual changes local and infrequent. Motion follows the OS preference at boot.
- Perfusion is a percentage. Each 25-point loss advances a stage. Support symptom names too. Zero stays playable. Sound is opt-in.
- A drawer interaction also takes its key. Unlock consumes it permanently for the run. Amber marks interaction and green marks the broadcast.
- The hall Numb recovers after 3.6 seconds. Contact takes 25 after a short grace period and allows escape. Re-entering restarts its position.
- The radio dial steps through three stations and off. Keep its optional memory bay inside the fourth room. No new rooms or story.
- The shifting maze is outside this slice. Test copper tradeoffs on the memory bay until THE COLLATERALS exists. Three units at spawn.
- Seven figure blocks hold the seven placeholder sheets for now. The band can override layers per page.
- Stack room extents in route order and draw three flat SVG views with the same position transform.
- One localStorage cassette slot shared across both areas. Continue restores inventory and room state at the room spawn. Only show the title choices when a save exists and no debug query is set.
- Distribute a static ZIP containing only the runtime and vendor licenses. The editable JSON, scripts, tests, build tool and commit history remain in the workspace. The bundle file is a portable copy of the local Git history.
- Interpret camera coverage as floor footprint on a landscape phone. ?cam= is a zoom multiplier. Chrome failed at startup when trying Beth, so I studied the local Beth QA contact sheet for contrast and pixel density.
- Bake floor-level lighting in a 256² secondary UV map per room. Use a second precomputed fault state only in the ward and ring hall. Keep sound gesture-enabled.
- Use a hand-editable PNG as the runtime source for each kit. Keep free-standing wires in silhouette, with flat runs painted onto the atlas. Retain capsule-sized movement bounds under the patient model. Use 128 px hero faces, 64 px prop cells, and a separate cached UV2 light map. The near wall is permanently cut down, with additional line-of-sight tests on the internal gate and partition.
- Continue with the next gameplay phase inside the existing slice. The Numb gets a short notice delay and a reversible movement slowdown during a grab. CUT is optional, with no additional item or weapon.
- Kept the additional Phase 5 staging within the existing ring hall. Reuse one figure model with a separately pivoting head across all seven placements.
- Default exposure is 0.72. Cap baked light at 75.5%, and clamp the final film pass at 79%. Test for visible low tones above 24 and check highlights separately. The earlier bright-pixel threshold missed deliberately dim doorways.
- The latest feedback takes priority over the earlier darkness target. Use 0.86 by default, maintain the highlight ceiling and ease the falloff. Tell the story with matching objects, medical numbers and behaviour. The stool radio offers a peaceful route, with combat entirely optional.
- Extend the ring hall north into a separate assembly room so the seven figures and existing memory bay keep their space. The puzzle uses pictures and numbers, including for sound-off play. The reuse of the ward equipment supplies the clues.
- The shifted barriers have permanent walkable gaps, plus a frequency clue on the plastic. No required copper spend. Preserve the vascular atlas filename for THE COLLATERALS.
- Use the gurney, number and returning sound as a visual ending prototype. Collecting all seven sheets changes the CRT and brings back the radio motif. The optional first-person view keeps walking active.
- Keep the opening ward closer to a functioning hospital. Concentrate damage along the edges and keep the warmer work light on the improvised tray.

## Interactive film pivot
The new PLAN.md supersedes the clinic prototype. Its seven existing room IDs remain valid for comparison. The old build, generated surfaces and mechanics remain recoverable from the clinic-before-pivot tag in history.git. Keep the original premise off screen. Use the same telephone interval in the hospital, plant and home.
The visitor can answer the telephone or walk past. Both choices reach the final image. The echo is an empty bench seen on a small screen. Retain generated room tone until the band supplies audio. The muted build has changes in light and screen content to carry those beats.

### Framing the walk
Keep one continuous perspective and vary how far ahead we see by room. Repeat the waiting room daylight as narrower bands on the carpet. Let the warm light reach back into Relay before the room itself appears. Leave the last floor unbounded in shadow.

### The missing reply
Keep the same pitches when the phone moves into the home. Remove the expected second strike on Return. Leave the wait for the screen image intact even if the phone goes unanswered.

### Motion
Use a five-pixel rest zone and a 52 ms acceleration time constant. Stop immediately on release for narrow doorways. Keep the pad drawing inset while measuring from the actual finger position.

### Visitor and lens
The visitor stands 1.816 m tall. Keep movement and sound on the controller. The adapter in js/visitor.js owns the mesh, joints and stride pose. A future GLB should use the same feet origin and negative Z forward axis. Widen the span by 10.5 percent and keep the existing pitch and room leads. The requested resolution reduction sets the default to 224 lines.

### Surface and air
Use the existing shader's noise dither for a fine stationary film texture. This keeps the frame quiet when standing still and avoids a new render pass. Linear fog follows the subject plane so the long lens leaves the foreground clear. Keep the texture sheet layout unchanged.

### Shadow and gait
A single texel underfoot used to collapse the projected length across a narrow stripe. Keep a constant reach per light setup, draw translucent ink over the lit floor, and sample a wider footprint for clothing. The shadow remains an approximate silhouette. Walk stays at 1.48 m/s and the held jog reaches 2.24 m/s. A second thumb on the right avoids adding a persistent button. Allow roughly 10 cm of settling from a full walk. Drive contacts and pose from the same distance phase.

### Rigged visitor
Use the supplied mannequin as-is and apply matte vertex colours by bind height. Rotate the mount by half a turn because Babylon imports the toes facing positive Z and the controller expects negative Z. The shared floor projection still casts for the whole visitor. Use 0.2 s fades between Babylon skeletal tracks sampled by distance. The library jog has a long airborne phase, so retime its support interval at the existing jog speed. Apply measured sole offsets only to the supplied travel clips. Filter the 46 animations down to three during import to limit memory. Fetch the pair once per page over HTTP. Use the generated embedded copy for local files.

### Clothed visitor and run
The animation library still supplies the skeleton and clips. js/wardrobe.js fits an original, atlas-textured skin to the supplied T pose without modifying the source pair. Sole samples on the foot bones now position the body and anchor the projected shadow. A smooth phase curve and a partial walk blend temper the original bounding jog. Keep walking at 1.48 m/s. Increase running to 2.82 m/s and allow either thumb extension or a second finger. Enter the extended range at 76 CSS pixels and leave below 60, so slight thumb motion does not alternate gaits.

### Architecture and listening
Keep the open-backed set and high camera. A critically damped follow settles independently in each room, with a small bias toward the doorway and limits near the sides. The corridor ledge intruded into the walkable silhouette, so the window sill now projects 18 cm. No wall transparency is needed for the sampled sightlines.

Use the visitor's floor position as the listener, with stereo left and right fixed to the frame. The phone has a filtered direct sound and an early wall reflection. The room send leaves a short diffuse tail over a crossing. Keep the final single strike and silence. Slow changes in key intensity and haze replace abrupt light failures and stop with reduced motion.

### Opening and coda
Use only the existing work and artist names, reversing their emphasis on the last card. The loader primes one AudioContext inside the first gesture, even during a slow load. Wait for the first scene before revealing it. Quiet moments use stillness and proximity, once per room visit. The last room stays navigable while the framing widens. After the return image has held for 9.5 seconds, allow a replay or a return to the room. Leave time for the shoe contacts after a late pickup.

### Imported cast
All 60 candidates had the same 36 skeletal clips. Kept 27_man_in_half_zip.glb as player.glb and 57_old_man_in_cardigan.glb as npc_cardigan.glb. Place one figure on the waiting room bench. Leave the other seats and the later rooms empty. Use the shorter airborne phase of Jog Relaxed and a full Walk stride. The original meshes, UVs and source files are preserved. Only the colour maps and the selected animations are used at runtime. Keep the earlier Godot source pair out of the playable archive.

### Extension
Keep the clinic legible in daylight. Carry the shape of the lead from the exam chair through the plant and back to the phone. Give the hardware the visitor's response before implying any physical change. All four threshold lines are placeholders for the band in data/rooms.json. They play once per walk and reset on replay.

Expose the acoustic ceiling around the cutaway and over the concrete piers so a high camera can still see the walker. Share one 128 px field across the active tubes and bake the distant banks' spill into the room. Limit each scene to two additional point lights. Hold the field still for reduced motion.

### Four spaces
The new duration is a listening score. Keep the door usable throughout each movement. The lintel goes from red to white as the room's score resolves. This leaves a shorter path for visitors who walk straight through. Keep the exam room separate so its empty chair can replace the seated figure in the composition.

The receiver repeats only the timing of the first six game footsteps. It never records audio. Grade the cast's diffuse PNGs offline with ImageMagick via tools/grade_cast.py. Leave rigging, animation and js/rig.js intact. Babylon StandardMaterial uses black specular and roughness 1 for the cast.

### Clean rendering and the examination
Retain the vendored PS1 file and loader order. Skip installing its shader hooks. Size the drawing buffer to device pixels with a 2,073,600 pixel ceiling, easing resolution down only after sustained slow frames on high-DPI displays. Babylon selects half-float or float HDR when supported. Use unfiltered albedo and interpolate the illumination field separately. A fixed directional frustum spans each whole room, avoiding shadow swimming as the camera follows the walker.

Make the examination a short event triggered by walking into the room. The lamp remembers the entrance mark, even if the visitor leaves it. It comes to rest on the chair, where the receiver repeats the recorded timing of the opening steps. Reduced motion keeps the lamp aimed at the chair. Walking past it is always possible.

### First-person procedure
Use the requested first-person viewpoint for all four acts. Retain the room keys and order them ward, circle, prep, veins. The timed test includes exploration pauses. There is no minimum five-minute wait. The opening and procedure are the only seated holds. A single local lamp flare precedes blackout. Reduced motion suppresses head bob and the cable arch.

Use the existing seated rig adapter with the player GLB and Sit Idle Lean. Keep the body hidden until the eye position has cleared it. The body persists on backtracking. Archive both GLBs unchanged. The temporary call uses patient four, matching the early working time motif. Both phrases are rendered offline so they remain audible from file URLs without a speech service.

### Keyboard and room readability
Remove all mouse look. Retain touch steering and right-thumb drag on phones. The waiting chair allows a wider horizontal arc than the operating chair. Ease the view down during the lift so turning around with the keyboard frames the seated body. A touch drag can override that adjustment.

Treat the fluorescents as broad baked pools supplemented by a cool hemisphere. Keep the CRTs as live coloured point lights. Raise the lower bound of the room light map to preserve wall detail. Printed plates, vent slats, crosshatching, drain slots and control markings come from 256 px procedural tiles. The print copy in data/labels.json is temporary.

## Continuous hospital

- The lower level is the entry floor. Two 24-tread flights share a four-metre gallery. Underneath, the two clinic routes reconnect around the observation bays. The terminal room stays open for backtracking.
- Use the five Blender collections as export units in a single Babylon scene. The system Blender glTF add-on failed on its NumPy import, so the repository exporter writes evaluated geometry to GLB directly. Runtime materials and live screens remain separate from the geometry. Beth supplied technical reference only.
- Keep collisions as editable bounds and use straight north-rising ramps. Wire paths, viewpoints and audio triggers remain authored in data/site.json. Q and E add optional keyboard inspection. A nearby lightbox brightens when faced directly.
- Reuse the visitor's captured step rhythm at the final receivers. No cast models are instantiated during this free-roaming pass. Keep the rig and original character assets intact.

## Observation and WebGL pass

- Preserve the original gallery at four metres. A central incline gains the 1.4 metres needed to clear the existing clinic roof. A separate return stair closes the circuit through monitoring and relay. The underpass remains independent.
- Keep js/ps1.js intact. The new post-process is an ordered 4 × 4 dither applied to the completed picture. No vertex wobble or affine distortion. Default to five bits per channel, strength 0.9 and 1.5× pixels. Pixel scale divides the native render dimensions after the existing 1080p cap. The menu controls the scale for the session without automatic resolution changes.
- Use 2.25 metres per second as the default walk speed. Preserve keyboard turning and vertical look. Live preferences reset on reload.
- Keep the original nine materials, add a dedicated acoustic grid set and use transparent untextured glass for the theatre viewing panes. The offscreen shader test runs on Linux with Mesa EGL and GLESv2.

## Night institute

- The two projects already have byte-identical ps1.js and pixel.js files. Leave them untouched. Use ps1Size for sizing and the same Bayer function, bias and rounding as the ordered mode of ps1.js in the final pass after ACES. Eight-bit mode bypasses quantization. Applying it once keeps the existing HDR pipeline and avoids double dithering.
- Default to 300 render lines, strength 1, five bits per channel and 2.85 m/s walking speed. The resolution slider now shows actual scan lines. Keep movement and caption triggers independent.
- The upper viewing crescent follows four shallow, curved tiers with a smoothed walking surface. Keep the existing return route and room names. The exterior maintenance ledges are architectural scenery.
- Keep reflections selective for phones. A shared 384-pixel mirror updates every third frame, fades on stairs and follows each main floor height. Broken highlights supplement the mirror at sources and cables. Reduced motion holds the highlight intensity steady.
- Evaluate the shadow target as a framing estimate across representative views. The CPU preview excludes the real renderer's bloom, tone mapping, shadows and reflection passes.

## Four-zone cut

- The new film supersedes the branching institute. The prior master remains in a13826d. The replacement was built separately and exported from blender/world.blend. Each collection shares the same metre scale. The Clinic stays resident for surveillance.
- Local retreat works within the surviving terrain. Intake closes behind the visitor. Approaching the table commits the procedure. Travel up the ladder uses the same forward input with a steep, speed-limited support volume. The shaft cuts through darkness. The lamp and core cut through white.
- Recovery beds sit in the transit bays. The junction shares the vault. The gallery is a viewing tier in the drum. These decisions keep a single route. The later references informed a helix, optical trees and paired falling slabs above a breach in the salt flat. The last chair stays empty.
- Organic rejects are abstract dark shapes. The visitor never sees a body. The terminal is the ending. No forced replay or title overlay.

## Clinic relay pass

The two required actions are routing the west bus and initializing the machine upstairs. The stairs remain open even before power, avoiding a dead-end lockout. A close, front-facing terminal accepts F or the on-screen button. Local reversal is allowed. The existing handoff still commits on table approach once both relays are closed. Progress lasts for the current visit.

The gallery spans the south chord of the rotunda. Two stairs let visitors return by the opposite side. The intake counter, empty rack bays and numbered terminal log carry the admission motif. The reduced default dither strength applies to the shared Settings control. All later-zone geometry and protected shader sources were checked by hash.

## Disposal and foundry

- Keep the table, hatch, slide and sump in one coordinate system. The falling viewpoint and automatic catch carry the physical motion. Head input stays live. There is no jump prompt, failure or alternate ending.
- Keep independent access to both sides of the furnace ring. Power enables the hoist, the seated deck unlocks traversal and the gate must clear before entry. All consoles share F and the contextual touch button.
- Use the stranded waiting chair above the sump as the memory error. Leave the Core and Horizon geometry intact. Use muted oxide streaks on the chute, with no explicit injury.
- Blender motion tags split the assemblies into independently transformable GLB batches. Collision uses landing and gate states so players cannot walk on the suspended deck.

## Winter approach
Keep a thawed central lane. Snowbanks have no collision, bollards use narrow proxies, and the district skyline stays outside the original walking bounds. Only the branches seen through the entry share the facade smoothing pass indoors. Use a single glance at the cross. Check at 600 lines without changing the live default or slider limits.

## Clinic portal
Use the first reference’s unequal curved crests and the second’s tall central blade. Keep the existing 4.6 m clear width and raise the cut to 4.9 m. A continuous planar recess preserves the direct sightline to the intake cross. The west feed carries an extra drop. Use segmented collision proxies along the wings.

## Curved prow
Keep the existing portal width, soffit height and stair ramp. Recess the opening by projecting the two asymmetric scrolls toward the visitor. Keep the crest layers physically separate and bend the sign in Babylon to follow the same quadratic as the Blender emblem. Tilt the initial view upward by 0.10 radians to include the skyline. Preserve the render line settings.

## Surgical Cathedral exterior
Replaced the symmetrical A-frame/scroll clinic exterior with stepped, asymmetric Brutalist massing authored via `build_surgical_cathedral()` directly onto `blender/world.blend` (`--surgical-cathedral`), leaving all six interior/downstream collections untouched. Built 30 closed manifold shells verified at exact 1-repeat-per-4-m UV scale by `blender/check_facade.py`: welded core monolith and portico soffit, overhanging lower and mid curved concrete drums/terraces, two vertical shear piers slicing proud through the curved portico lintel, a horizontally concave central tower holding the re-projected geometric split-circuit cross (`Z = 10.65 m`), and nine mutually non-overlapping asymmetric upper parabolic scoops and outer curved drum towers. Replaced doorway side panels with dark concrete and recessed metal louver grilles (zero glass blocks), mounted flat backlit clinical radiograph lightboxes (`XRAY:THORAX`, `XRAY:CRANIUM` in `js/signal.js`) on the west cheek and east pier face, scaled multi-tier stacked vintage CRT clusters (`feed:scale`) on the retaining walls with only primary CRTs (`scale >= 0.7`) emitting green bounce lights so the four balanced exterior architectural lights stay active across all forecourt angles, and seated inset snow mounds on the lower/mid curved concrete ledges.

## Clinic rotunda

The visible drum is a 15 m radius circular segment. It returns to the existing intake wall below the roof, keeping the intake ceiling and tree clear. The lower ledges carry the original cable drops. The six snow patches from the removed mid terraces sit on the new ledge. The two pairs of cast buttresses turn through 90° behind the retaining walls. The walking boundary stays unchanged.

BETH binds its standard concrete to `TEX.wall(3)` in `../Beth/js/world.js`. Bake the seed-3 concrete ramp, ties, pores and joints with zero random streaks and omit the rust overlay. Duplicate each texel in both axes to fit the 256-square asset format. Retain four metres per tile and BETH’s .05 specular colour and 16 power. Use low-relief normal and gloss maps for the local material pipeline. The shear finish stays dry. Splash darkens the base and weep adds short vertical stains in selected bays only. The saved maps and blend are authoritative. The historical cathedral builder and finish seed predate this change.

## Civic Clinic elevation

Use the supplied winter elevation for the exterior proportions. The original doorway, transom, medical graphics, stair run, weatherheads and cable connections fix the position of the new piers. Keep the original object name `Upper core drum` on the squared cross backing for continuity. The historical construction script does not reproduce the current master blend.

The major piers, recesses, curbs, plant rooms and battered buttresses are geometry. The fine vertical flutes use a 250 mm repeating profile in the albedo and normal maps derived from BETH’s concrete. Plain returns prevent tight stripes from aliasing at grazing angles. The dry recessed finish uses the same four-metre tile in shadow. Re-seat the existing upper snow on the parapets. Keep the low snow over the cable supports.

The two side floodlights are removed. Diffuse fill on the ribbed faces keeps them readable without catching bright point-light spill. The existing portal and CRT lights still illuminate the forecourt.

## Upper access and zone loading

The two staircases serve one deck. Either terminal operates the same relay. Require the player to reach the center pane, look down and witness the transfer before enabling it. This keeps both return paths available. The shrouded specimen lands on a receiving trolley in the lobby. The theatre table and its existing hatch are separate. The entrance seals behind the player once they have passed the trolley approach.

Intake must be visible from the locked side of the process. Start its load on approach to the corner stairs and gate the interior crossing until it is ready. Transit and theatre belong to a child of Zone1_Intake that loads on override. Start later loads at the gallery relay, shaft release and Core approach, with passage held until each load completes. Retain the clinic for the archive cameras without restoring its collision bounds. Direct room jumps prepare the necessary earlier groups for inspection.

Keep one static batch per collection and finish. Never merge across a moving part, UV seam, hard normal or collapsing page. Keep HTTP free of embedded model bytes and defer GLB decoding on disk. The 2× internal pixel cap limits supersampling on small viewports, so the highest requested line count can exceed the effective height. The original slider, 300-line default and 0.30 dither strength remain available.

## Forecourt weather and public lobby

- Keep the processing floor, glazing, chute, portals to later rooms and all downstream coordinates fixed. Move the approach and its markers 12 m south to make space for a double-height lobby. The exterior entrance stands open. The old entryW and entryE tracks now operate the inner blast doors.
- The approach model includes the lobby shell and closed blast leaves visible from spawn. Load the detailed Intake model on the approach at Y −30. Keep the procedure models behind the deck relay. The glass-side center bay triggers the fall without a pitch test, so a visitor using touch controls can see it. Use two slow amber pulses and a steady reduced-motion warning.
- Recast the blades on the edited Blender master with the dedicated clinic-fins option. Preserve the four-metre shear finish and let the exporter combine static blades with their existing concrete batches. The processing wall has a continuous recessed backing across gaps between service panels.
- Set the winter grade locally with exponential fog, diffuse fill and dimmer portal spill. Keep global exposure, the display shaders and later rooms unchanged. Widen the service block rows and stagger heights, setbacks and roof cores to give mist several depths to separate.

## Night exterior with interior security

The named image_1f6040.jpg was absent from the checkout. Use the saved Clinic night captures from the civic facade and first observation builds for contrast and spacing. Preserve the current 12 m lobby extension, distant service blocks and interior circulation. The narrower exterior rhythm supersedes the wide exterior blade spacing. Keep the larger indoor castings.

Mount the diagnostic frame just beyond the fin tips. Seat the radial fins inside the battered wall and slope each top across its width using the welded shoulder profile. Keep the static shear batches, four-metre UV repeat and shared BETH maps. Apply the night tint to the approach material instance. The fixed stars use a separate random sequence from the snow.

## Clear forecourt and frame cost

The public opening and the processing checkpoint are separate. Keep the street doors fully parked in their pockets from spawn. Add lit jambs and a track so the opening is obvious. Preserve the observation override on the inner pair. Remove all eight outdoor screens, cases, short feeder looms, two radiographs and their mounting frames. Preserve the utility poles, step cables, indoor displays and archive.

A synchronized browser probe showed high frame cost after loading had settled. Lighting, overdraw and full-screen effects warranted changes. Use static sections to cull the street when facing into the lobby and omit the hidden processing batches until the upstairs sightline or the override. Keep the lobby shell and collision independent. Maintain four spill lights in the theatre and Pit after a two-light trial left the table and kilns too dark.

Keep the display shaders, selected line count and nearest sampling. Performance mode is opt-in. Its settings switch controls shadows and the Babylon reflection, normal and specular maps for current and future streamed rooms. The frame rate stays in Settings. Label recognized software renderers so CPU fallback is visible to players.

## Underground service and matte paving

- Treat the request for buried power as removing the pole assemblies, hardware and their four collision proxies. The moving bundles continued indoors, so remove them along their whole length. Keep fixed equipment connections inside.
- Use a separate screed finish on the former wet Clinic decks and front steps, preserving UVs. Use dark basalt on the two planes below the Pit and Core. Keep the Horizon camera feeds independent of the removed reflections.
- The opposing pier faces shared a finish. Center their fill light while retaining directional shading across the building.

## Hospital short

- End at the first tray. Reuse the lobby for the final shot so that the next number and the visitor’s recorded step rhythm close the scene.
- Use a simple, recoverable number match. A wrong admission never repeats the drop or requires restarting.
- Landscape preserves the two stair silhouettes and room for two thumbs. Framing cues steer the view while leaving movement independent. Preserve manual look and reduced motion.
- Keep all seven exports and the full offline bundle for archival play. Only the first two GLBs are requested during a normal HTTP visit. The original Git branch preserves the exact preceding architecture.

## Courtyard and render lines

- Preserve the existing room fog and lighting by blending to the original values by the inside edge of the threshold. Restrict the new light rig to exterior meshes. Keep the lobby queue board and inner security leaves independent of the outer doors.
- Open once per visit and leave the slabs retracted. Use a dark overlap behind the joint to stop light leaks. Cache the exterior shadow map for static architecture.
- A selected preset is a ceiling. On a 390-pixel-high viewport, selecting 480 or above draws 390 lines. The canvas stays sharp when upscaled.

## Winter courtyard and stair framing

- The requested 1.0 dithering default supersedes 0.30. Keep the amount adjustable and preserve the 480-line default and viewport cap.
- Keep the old drain meshes buried in the Blender source and omit them from export. Use independent snow caps and preserve the original walk bounds. Keep the last 1.13 m of sheltered threshold dry.
- Camera tilt follows measured height change and never writes into manual aim. Ignore recent manual tilt for automatic movement assistance and disable the bias under reduced motion. Keep the existing one-shot story cues.
- Scope the cheaper material variants and the fog change to the exterior. The architectural shadow map excludes snow from its caster list to avoid self-shadowing across overlapping snow surfaces.

## Exterior opening

Treat the reset as reversible. Keep the original interior collections and routes. In the default build use a short, sealed vestibule on the existing approach floor, with a solid stop 0.25 m ahead of its back wall. Keep the exterior slabs open so the player can return to the courtyard. No interaction prompts or automatic restart.

Only the district changes scale and placement to fit the 48 m fog limit. The facade, blades and sloping wings keep their original geometry. Two rotated scales of the existing drift texture share one sampler. Keep the requested 1.0 dithering and 480-line startup preset.

## Exterior scope

Treat the default snow-to-airlock walk as the complete build. Preserve every texture set named in the approach GLB and the original GLB bytes. The local Blender export differed in checksum, so the checked-in model supplies both launch paths. Keep js/assets.js unchanged with tools/embed_assets.py --keep-assets during cleanup. Legacy embedded data remains unused.

## Material Continuity · approved direction

[East manufactures a physical interlock](EAST_PUZZLE_CONCEPTS.md) from MO–06. The player carries it to the concrete entrance and installs it. This supersedes automatic opening, remote relay repair, the steel shutter treatment and the security camera cut. Preserve West as the introduction to physical interaction.

The room may change dimensions to give the two moving induction heads, smoked-glass chamber and operator’s desk a clear shared sightline. Prioritize authored surfaces and mechanical movement. Show the result in the room and let the player handle it.

The final patient record reuses the same successful procedure with physical reinstatement omitted. Autoamputation can work exactly as intended. Corruption remains speculative.
