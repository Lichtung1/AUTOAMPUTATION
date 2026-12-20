# AUTOAMPUTATION · MOYAMOYA

## Start here · December 2026 handoff

Read [AGENTS.md](AGENTS.md) for repository rules, [ART_DIRECTION.md](ART_DIRECTION.md) for the look and [the pitch](MOYAMOYA_PITCH.md) for the story. This page tracks what actually runs. The older clinic and airlock notes below describe previous builds.

**Playable endpoint** — Isolation 04. The monitor reports an occupied bed and a pulse of 72 BPM. The bed is empty.

### Pinned concept · MO fabrication

Explore the MO disc as a pattern for building physical things. Try a vertical reader when a horizontal tray would be too wide. After the merge, the printer might build a living creature. Keep the first prints practical so the last one breaks an expectation the player has learned. This is a future story idea.

### Physical assets

[Clinic prop library](blender/props/README.md) documents the seven editable Blender sources and the independent export workflow. The ward uses two settled wool variants. The bed cards, ECG, monitor text and changes to circulation remain live. The MO transport accepts one shared housing at Admissions, Ward 04, Records and Theatre 06. The new ceramic leaves follow the same pivots as the electrodes and capillaries.

### Walk the current build

1. **West → East.** Throw the breaker, follow the powered feeder and examine MO-06. The cabinet holds the operator manual. Reinstate the chipped interlock and fit it to the wall beside the main doors. The key is consumed and the disc stays in inventory.
2. **Admissions → Records.** Let the dark hall wake up. Check the register and take the left aisle through the wired-glass doors into Ward 04. The footboard cards and bay numbers are dark. Find the unmade bed at the back on the right. Insert MO-06 in the amber-lit bedside reader. The exam lamp and roller pump start when the disc seats. The reader ejects it automatically. Read the card on the footboard and enter the six-digit patient number at Admissions with MO-06 inserted. The drive releases the disc when you step back. Follow the right aisle lights to the bed lift and choose Records. The middle bridge is accessible. Isolation 04 remains sealed.
3. **Records → B1.** Insert MO-06 at the exchange rail. Connect the retained 72 BPM pulse to the last free circuit. The count reaches 256 and rolls over to 000. Follow the power failure back to the lift and descend to Patient Storage.
4. **B1 → Surgical Services.** Pass the two vessels marked 006. At the far terminal set the secondary address to 006 (00000110) and press Set. The first rejected address exposes the bit weights. The second shows how to add them. Stepping away retains the switch positions. Turn back and approach the surviving vessel. Watch the shell split, the ram brace against the girder and the pump assemble. The hoses grow across the aisle. Follow the amber aisle lights back to the terminal and call the bed lift. Turn down the aisle to see ten neighbouring vessels split, brace and connect to the mains in sequence. The lift takes you to B2.
5. **Surgical Services → Theatre 06.** Face the double doors and open them. Walk to the illuminated cabinet to the right of the C-arm. Insert MO-06. Compare the fixed intake film on the left to the advancing strip on the right. Use the arrow keys, Previous and Next buttons or a horizontal swipe. Wind back to compare the narrowing, collateral network and copper bypass.
6. **Theatre 06 → Admissions.** At Copper Bypass, choose Align C-arm. Read the channel marks on films 01–03 and follow the copper relay diagram on 04 to restore the three machine scales, then choose Expose. A miss leaves the settings intact. Films returns to the strip. Eject the disc with Escape or Eject MO-06. Walk back through the open doors and use the lift to return to Admissions. After a successful exposure the hall comes back in cold light. Follow the amber aisle lights to the register and check the pulse. The room, film artwork and transport live in `js/theatre.js`. The shared drive and lift are in `js/triage.js`.
7. **Admissions → Isolation 04.** Seat MO-06 in the main register. Select Release Isolation 04. Step back to reclaim the disc, then cross the hall to the open doors below the winding. The lift is available again after the release.

### Where to work

| Area | Source |
|---|---|
| Courtyard, rooms, access | `js/world.js`, `js/annex.js`, `js/access.js` |
| Admissions, lift, exchange | `js/triage.js` |
| B1 layout, terminal, isolation and return | `js/storage.js` |
| 006 opening, coolant, moving pump and hose growth | `js/pod.js` and `js/audio.js` |
| Editable B1 castings, export and preview | [B1 workflow](blender/B1.md), `blender/b1.blend`, `blender/b1.py` |

### Next session

- Decide what a second cartridge does before adding inventory logic. A useful test is whether a player can distinguish the entry record from an architectural record by handling them. Keep the current return trip playable.
- Prototype one physical change first. The strongest candidate is a second doorway to an earlier Admissions hall. Establish a sightline back to the original hall, then test walking both ways. Save further generations for after that works.
- Recheck the last hose interpolation change in the full B1 route. The isolated browser bench passed continuous motion and final joint positions. The desktop and emulated phone route passed before that last smoothing change. Audition the impact and pump with sound enabled separately. Real phone performance remains unverified.

### Build and verify

Work from the repository root. Check `git status --short` first. The handoff includes local edits and new Blender, GLB and test files. Preserve them. Leave `blender/world.blend`, the approach, West, East and CRT GLBs, and the separate Beth project untouched. No commit or Git bundle was requested.

Use the [staged B1 workflow](blender/B1.md) for model changes. The generator overwrites hand edits. B1 uses its own GLB and needs no world export. After changing runtime scripts or assets, refresh the embedded data and sizes, then check disk and HTTP loading.

```sh
python3 tools/embed_assets.py
node tools/paths.cjs
git diff --check
```

Use the project runner for browser reviews. Extend it for new views. Review the muted desktop and emulated phone frames under `previews/courtyard/` and `previews/courtyard/phone/`. Check the road, steps and threshold when reviewing the approach.

```sh
CHROME=/usr/bin/google-chrome node tools/shot.cjs --bench
CHROME=/usr/bin/google-chrome node tools/shot.cjs --basement
CHROME=/usr/bin/google-chrome node tools/shot.cjs
```

## Material Continuity

Both pocket doors open on approach at 4.65 m and stay open during a visit. The East filing cabinet holds a six-page manual. Turn pages with the arrow keys or the on-screen buttons. After rebuilding the machine, refresh its illustrated plates with `blender -b blender/continuity.blend -noaudio --python-exit-code 1 -P blender/manual_plates.py` before regenerating the embedded assets and script sizes.

The East booth restores the main door key from MO–06. The 20-second sequence follows the optical drive, CRT, counter-rotating rings and release cradle. The copper backplate repeats the three contacts on A-381. Its chipped ceramic face matches the recorded damage.

Examine the key and keep it or leave it in the cradle. With both items in Key Items, use N or the item switch to alternate between them. Installation removes the key from inventory. It seats in the fixed socket on the right pier and turns as the slabs retract. The cartridge stays available in triage. The steel shutter overlay, remote release and security feed are gone.

The walkthrough exercises cancelled collection, reinspection, installation and entry. See [East sequence](EAST_PUZZLE_CONCEPTS.md).

## Earlier build · Exterior opening

The default walk ends inside a closed airlock. Only the approach GLB streams over HTTP. The shared entry floor remains active, while the lobby, inner doors, relay panels, room lighting and story triggers are inactive. The old hospital short and full game remain accessible with `?hospital` and `?archive`.

The opening title fades on movement or after five seconds. The camera starts at −0.16 radians and eases toward level as the visitor approaches. The courtyard uses linear 5–48 m fog, darker slate lighting and two snow sampling scales. District setbacks, roof plants, masts and narrow windows sit inside the shorter visibility range.

Headless Chrome reached the airlock on desktop and an emulated landscape phone with one model request and no console errors. Checked the approach, treads and doorway at 1920 × 1080. The archived route reached the Horizon. Blender verified 222 exterior blades, and all non-approach GLBs are byte-identical to the preceding build.

## Earlier build · Snow and camera movement

A continuous snow bed covers the drains and rises around the bollards. Snow caps sit above the steps, ledges and exposed flat roofs. The approach uses cold blue-grey fog, a shadow map for the architecture and a snow surface that only receives shadows. Dithering starts at 1.0 and resolution at 480 lines.

The default view starts level. Mouse drag, Q/E and touch set manual pitch. An additive stair adjustment follows vertical travel and eases away on landings. Pointer motion skips scene picking. Falling flakes animate in the vertex shader with static buffers.

A 36-frame look sweep in headless Chrome at 480p reduced WebGL buffer updates from 104 to 55 and calls to the allocating camera ray function from 36 to zero. Neither run compiled shaders or uploaded textures during the sweep. Synchronized SwiftShader frame times still varied. This does not establish hardware frame rates.

Desktop and landscape phone emulation completed the short. The archived route reached the Horizon. Checked mouse drag, stair pitch in both directions, landing recovery, presets and resize. Facade, winding, path, audio, print, rig and view checks passed. Compared with f75aa6e, the room GLBs, shared lobby and security door buffers and world manifest are unchanged. Captures are local in `.tmp/flake/`, `.tmp/frostphone/` and `.tmp/frostarchive/`.

## Previous build · Exterior and render lines

Removed the two exterior sign assemblies. The circuit cross sits closer to the ribs with a slow cool pulse. Concrete shutters open automatically above the steps. The courtyard has a separate hard shadow map and distant industrial silhouettes. The selected resolution starts at 480p and caps at viewport height.

Desktop and 844 × 390 browser emulation covered preset switching and the stair trigger. The full archived route reached the Horizon. Compared the shared approach export against d2a3af8. The lobby and inner-door vertex, normal, UV and index buffers match exactly. All other scene GLBs are unchanged. Local captures are in `.tmp/exterior/`, `.tmp/yardphone/` and `.tmp/courtarchive/`. Physical phone performance remains unverified.

## Previous build · Hospital short

The default route uses the forecourt, raised lobby, deck and processing room. Match the overhead number and return to the same tray. The two camera cues and stair framing let the player finish without Q/E. The shadowed lobby uses a static 512² spotlight map. Keep the longer route available at `?archive` and the exact pre-cut build on `archive/full-route-5f56d52`.

The browser check rejects the discharged number, releases the selected patient, witnesses the drop once and confirms identity. The HTTP route requested only approach and intake. Landscape emulation at 844 × 390 exercised taps at the relay and tray, with keyboard navigation. Use explicit render dimensions to avoid losing a line to rounding and cap 1080p at 780 lines on that viewport. Hardware FPS and physical phones remain unverified.

The archived browser playthrough reached the Horizon. Facade geometry, local and HTTP rigs, CPU views, loading paths, audio and print checks passed. Local screenshots are in `.tmp/clinic-final/`, `.tmp/phone/` and `.tmp/legacy/`.

## Previous build · Dry concrete and buried service

The approach, steps and Clinic decks use matte jointed concrete. The portico has balanced fill. Removed the overhead feed, poles, floor bundles, glints and both mirror passes. The exterior GLB shrank from 3.49 MB to 1.76 MB.

Compared with 1e72849 in headless Chrome with SwiftShader at 960 × 540, averaging 12 synchronized frames after six warmups. Forecourt draws fell from 46 to 38 and mean frame time from 342 to 283 ms. Lobby draws fell from 60.2 to 47 and mean time from 322 to 288 ms. Hardware and phone performance remain unverified.

Facade, path, audio, print, file and HTTP rig checks and CPU views passed. The headless browser completed the route to the Horizon without console errors. Matched entrance views and route captures are local in .tmp/matte/.

## Previous build · Open entrance and performance pass

The front doors are fully retracted with white guide lights. All exterior CRTs and X-ray posters are gone. The exterior uses a lighter concrete finish with the original cast texture and UVs. The indoor route and its security override are unchanged.

Settings shows live FPS and identifies common software renderers. Try Performance mode and 300p on slower machines. The switch leaves resolution and the final display pass alone. The normal path now draws the large opaque surfaces first, culls hidden sections, uses smaller reflection and bloom targets, and updates screens and weather once per presented frame.

Measured the previous commit 0c5da2c and the new build in the same headless Chrome session at 960 × 540 on SwiftShader. Each sample averages twelve frames after six warmup frames, with a one-pixel readback to wait for rendering. These are synchronized software rendering times. Hardware FPS and physical phones remain unverified.

| 540p view | Previous mean | New mean | Previous draws | New draws |
| --- | ---: | ---: | ---: | ---: |
| Forecourt | 521 ms | 416 ms | 55 | 46 |
| Lobby | 641 ms | 397 ms | 76 | 60 |

The lobby measured 328 ms with Performance mode at 540p and 125 ms at the 300p preset. These results still show slow software rendering. The local comparison log is in `.tmp/compare.log`.

Verified 276 closed facade shells, the exported scene and its embedded copies. Both HDR harnesses, CPU views, paths, audio and GLES checks passed. The local HTTP browser route reached Horizon with all seven GLBs requested once and zero page or console errors. Reviewed the 540p front, oblique, threshold and deck views in `.tmp/optimized/` and checked the restored theatre and furnace lights.

## Earlier build · Night Clinic and continuous fluting

Restored the near-black winter sky, sparse fixed stars, dark blue fog, wet-road reflections and cool directional lighting. A spotlight marks the upper cross. The exterior concrete gets its own tint with the existing BETH maps. The lobby remains open from the forecourt.

Rebuilt the Blender master with 222 narrow exterior fins. The east lightbox sits on the fins. Each radial fin follows its buttress slope across the cap. Blender verified 276 closed exterior shells and 142 indoor blades. The cast exterior still uses one shear batch. The Intake GLB is unchanged. Checked the embedded GLBs, data and script sizes against the checkout.

The local 540p captures are in `.tmp/night-final/`. Compare `00-entry.png`, `00-left.png`, `00-right.png`, `00-fins.png` and `00-buttress.png`. The walking route passes between the existing bollards to reach both side angles. The open portico, west flight, deck window and relay are visible in `00-open.png`, `00-flight.png`, `00-drop.png` and `00-override.png`.

The local HTTP Playwright run reached Horizon with no page or console errors. It verified all four line presets, both indoor flights, the one-shot drop, the override, the inner blast doors and downstream gates. All seven GLBs loaded once. Paths, audio, both HDR rig modes, CPU views and the GLES print check passed.

## Earlier build · Overcast Clinic and interior observation route

Walk through the open MOYAMOYA / 04 portico. Take either lobby stair, approach the center pane and look down with E. After the impact, face either override and press F or tap the control. Descend and pass through the inner security doors.

The forecourt now has a slate overcast, reduced local spill and distant service blocks on staggered setbacks. The long sightline through the open entrance ends at the processing checkpoint. Both indoor flights reach the same 4.70 m deck.

Rebuilt world.blend and the embedded and streamed assets. Blender verified 130 closed facade shells, including 76 exterior blades, plus 142 interior blades. The exported models contain one static shear batch each for approach and Intake. Verified all seven embedded GLBs, the JSON, 66 textures and script sizes against the checkout.

The headless HTTP playthrough finished at Horizon with zero console or page errors. It tested the locked inner threshold, west ascent, one-shot drop, east override and descent, door travel and resealing, and downstream gates. Each of the seven scene models loaded once. Both HDR rig modes, CPU views, paths, audio and GLES checks passed. Physical device performance remains untested.

The 540p browser captures stay local under `.tmp/final/`. See `00-mist.png`, `00-entry.png`, `00-fins.png`, `00-open.png`, `00-flight.png`, `00-overlook.png`, `00-drop.png`, `00-override.png` and `01-sign.png`. The earlier preview links below document previous builds.

## Earlier build · Night institute

Open index.html in landscape. Walk with W/S, turn with A/D and look up/down with Q/E. Hold Shift to move faster. On touch screens walk with the left thumb and look with the right. Press Esc or tap Settings to adjust speed, turn rate, dither, channel depth, render lines, exposure, bloom and volume. Default speed is 2.85 m/s. The screen uses 300 lines and five bits per channel.

Look up beneath the intake lantern. Climb either stair, cross to the centre incline and follow it to the four curved tiers. Descend to the front rail and look down through the glass. Return through monitoring to the relay stair. Listen at the transformers and try the records office and west decon pod. The exam lamp and receiver banks remain accessible on foot from either direction. Direct entries include ?room=gallery, ?room=observation, ?room=control and ?room=relay.

Rebuilt the editable world and eleven GLBs. The automated route covered 417.2 simulated seconds, including both directions, the sloping upper approach, curved tiers, side rooms and CRT clearances. The CPU sheet at previews/hospital.png uses a 649 × 300 framing approximation. About 80% of pixels averaged below 48/255 luminance across 17 sample views. White security screens represent GPU-only camera feeds in the previews. Chrome exited during sandbox startup. The independent GLES test covers the actual final fragment shader. Check the assembled WebGL lighting, reflective floors, bloom and frame pacing on a physical phone next.

## Earlier build · Observation loop

Open index.html and enter in landscape. W/S walk at 2.25 m/s, A/D turn and Q/E tilt. Shift increases speed by half. Drag on the left to walk and on the right to look. Esc or Settings opens live session controls for movement, color depth and dither, render scale, exposure, bloom and audio level.

Climb either lobby stair. Take the center incline to the theatre glass, look down with E, then go through the monitoring room to the return stair. The base opens onto the relay room. Pass around the south end of the glass partition to rejoin the clinic. Visit records off the west lobby under the mezzanine and decon across the west clinic hall. Use ?room=observation, ?room=control, ?room=relay, ?room=decon or ?room=records for direct entry.

The previous export had zero corner normals. The Blender exporter now validates unit normals and the checks verify UV coverage, repeating nearest textures and all 30 PNGs. Removed the light shaft geometry. Added editable bevels, recessed frames and a new acoustic ceiling finish. See BLENDER.md for re-export.

The file and simulated HTTP checks each completed 481.6 seconds of travel, including a full circuit in each direction, with no runtime errors. Settings, audio, material and loader checks passed. The CPU contact sheet in previews/hospital.png shows framing only. White security screens are placeholders for unavailable live render targets in this preview. On Linux, python3 tools/check_print.py compiles and draws the final shader using surfaceless OpenGL ES. Chrome terminates in the sandbox at startup. Check the full WebGL pipeline, live controls and frame pacing on a physical landscape phone next.

## Earlier build · Continuous hospital

Open index.html in landscape and touch the title. Walk with the left thumb, look with the right. On desktop use W/S and A/D or the arrows, Q/E to tilt, Shift for a quicker pace and M for sound.

Walk under the entrance sign, around admissions and up either flight. Return down the opposite side. Pass beneath the gallery, follow either glazed wing, cross over between the chairs and follow the cables through the theatre. The final amber bank stays open. Return along the other wing. Listen near the wires and watch a lightbox change as you face it. Use ?room=gallery for the overlook and ?debug for p95 frame time.

The master is blender/world.blend. BLENDER.md covers hand edits and export. All 27 maps resolved when reopening the file. Re-exporting produced identical GLBs and data/world.json. Both embedded and simulated HTTP runs loaded 45 mesh batches, exercised touch, drove both stairways up and down and completed 376.8 seconds of simulated keyboard travel with backtracking. The checks include the underpass, rails, collision, announcements, inspection, growth and activation of both camera targets and the reflection texture. Audio and loader tests passed.

Ten CPU projections are in previews/hospital.png. White security screens stand in for GPU render targets. These projections omit real-time lights, glass reflections, particles and post-processing. Chrome and Firefox terminated during sandbox startup. Next check live WebGL, sound balance, glass sorting, frame time and touch feel on a landscape phone.

## Earlier build · Keyboard turns and room detail

Open index.html and tap or press a key. W and S move forward and back. A and D turn, as do the left and right arrows. Up and Down also walk. The seated opening and operating chair allow limited turns. Mouse look has been removed. On a landscape phone, walk with the left thumb and turn by dragging the right half. Use ?room=ward, ?room=circle, ?room=prep or ?room=veins for inspection.

Check the intake plate above the steel door, the numbered observation panes, the drain inside the hazard ring and the cable runs in the amber room. The procedural print sheet is in js/detail.js. ACES exposure, cool fill, fixture pools and CRT throw have been increased. Test the detachment by turning around with A or D after the chair lifts.

The paced headless route took 298.28 seconds, with movement and turn checks in each act, both seated arcs, both endings, backtracking and replay. The CPU previews use perspective-correct interpolation and omit GPU post effects, live point lights and HTML subtitles. Chrome and Firefox stopped before loading the page in this sandbox. Next verify exposure and frame pacing in a live browser on a landscape phone.

## Earlier build · First-person procedure

Open index.html in landscape, tap the title and listen. Use the left thumb for movement and drag the right half to turn. Walk up to the operating chair, wait for the lift, then turn around. The visitor should still be in the chair. Walk through the newly opened door to the telephone or the amber sets. Walk again starts a fresh appointment.

Direct links use ?room=ward, ?room=circle, ?room=prep and ?room=veins. Use ?debug for frame time and resolution. The intercom balance and picture effects should be checked on actual speakers and a phone before release.

Both embedded and simulated HTTP model paths completed the paced touch and keyboard route in 299.47 seconds. The checks covered the surge, blackout, chair, speech cues, return of movement, seated player model, shadow caster list, absence of detached steps, both final triggers, reentry into the theatre and replay. No unexpected warnings or errors in the automated runs. Audio and loader checks passed. Chrome and Firefox stopped before loading the page in this sandbox. Live WebGL, browser console, pointer lock and device FPS remain unverified. previews/rooms.png contains CPU framing projections without GPU effects or subtitles.

## Earlier build · Clean image and live examination

The canvas now starts at device resolution up to a 1080p pixel budget. Surface and character textures use nearest sampling. The Babylon pipeline applies ACES, restrained bloom, vignette and fine grain. A directional PCF shadow map replaces the stand-in silhouette. CRT light and the moving exam spot stay in the scene. Use ?grit=0 to disable film grain and ?exposure=1 to start at the default exposure.

On a landscape phone, open index.html?debug and walk through intake with audio on. After entering pre-op, step aside. Watch where the examination lamp goes and listen for your opening stride. The door is usable during the entire event. A direct jump with ?room=prep skips the opening footstep capture. The debug line reports FPS, p95 frame time and drawing buffer size over the last 60 active frames.

The scored touch route took 299.58 seconds. Headless checks passed for the walk, lamp, termination, replay, both model loading paths and simulated HDR / PCF capability selection. Run HDR=1 node tools/check.cjs and RIG=1 HDR=1 PROFILE=1 node tools/check.cjs. The latter measured 1.05–2.33 ms p95 CPU time across four rooms in NullEngine. The updated 844 × 390 CPU projections show composition only. They omit real shadows, post-processing, point lights and HTML. Chrome failed at sandbox socket setup before page load. Live browser console, GPU frame pacing and phone verification remain outstanding.

## Four-space route

Intake, exam, impossible corridor and domestic broadcast are the whole route. Portrait shows the rotate card. Unpack AUTOAMPUTATION.zip and run `python3 -m http.server 8000` there. Open the computer's LAN address at port 8000 sideways on the phone. Tap the title with sound enabled. Drag on the left. Listen as the doorway light changes from red to white. It is always possible to leave early. To hear the complete return, leave the television ringing. Room jumps are ?room=ward, prep, circle and veins.

The paced touch simulation took 299.58 seconds including listening stops. The direct route took 34.72 seconds to reach the phone. The last unattended call runs for 78 seconds from its trigger. Pickup advances the sequence. The four terminal fragments remain placeholders.

All room and return crossings passed, along with 785 camera samples, 723 shadow samples, both model loading paths, audio cadence playback, optional actions and replay. The CPU previews in previews/rooms.png omit WebGL point lighting, post effects and HTML text. Chrome stopped at sandbox socket setup. Next check live WebGL, typography, sound balance and performance on a physical phone.

## Earlier builds

The seven-space interactive film replaces the clinic prototype. Its design is in PLAN.md. The old version is tagged clinic-before-pivot in history.git.

## Image and movement

Walk from the waiting area to the final chair with the left thumb or WASD / arrows. The visitor has a natural gait, ordinary clothes and a hidden face at the starting angle. Sunlight, seats and glass recur across the walk. The only persistent control is sound. The old HUD, locks, combat, inventory and collection checks are removed.

The Node harness rendered entry and mid-room geometry for all seven spaces. A continuous simulated thumb walk and the full return passed, followed by optional taps and keyboard input. Chrome stopped at sandbox socket setup before page load. WebGL and device verification are outstanding. Next, sound and the telephone cues.

## Sound and the return

The first gesture enables generated sound. A double ring recurs at motor pitch in the plant. Picking up the home phone cuts the ring and returns the visitor's footsteps to the room. Letting it ring also reveals the image of the empty seats. The last room holds that image as the other lights fall. Walking away always works. There are no voice recordings yet.

## Playing and testing

Extract AUTOAMPUTATION.zip with its js/ and vendor/ folders. Open index.html sideways in a WebGL 2 browser. If local HTML is restricted, serve the extracted folder with `python3 -m http.server 8000` and visit the computer's LAN address from the phone. Drag on the left, follow the light under each opening, and stop whenever you wish. Optional actions appear on the right. On desktop use WASD or arrows, E to interact and M to mute.

Room jumps are ward, hall, prep, circle, line, veins and organ. ?room=hall also enables the debug readout. A reload starts a fresh walk. ?reset is safe. ?view=ortho, ?cam=, ?exposure= and ?grit=0 remain available. The old pages and perfusion parameters do nothing.

After editing, run `python3 tools/embed_assets.py`, `node tools/check.cjs` and `node tools/paths.cjs`. CPU room checks cover 21 views at 520×240 including the final hold. The sound harness checks Web Audio scheduling with test nodes. Static paths are checked for file, root and nested URLs. No browser or phone was available to verify shaders, audible levels, simultaneous gestures or frame rate.

Next, try the walk on a phone with headphones and again with audio muted. Check sightlines at the openings, pace of the last room and the interval between the two calls before deciding on music or voice.

### Seven compositions
Reframed all seven spaces. Check the corridor stripes, cold sill in Observation, overhead symmetry in Plant, warm threshold in Relay and the twilight around the last chair. Babylon CPU checks at 520 × 240 passed in both directions, including optional taps. See previews/rooms.png. Next is sound and motion verification.

### Audio and the phone
The sound button follows context state. Tap again after interruption. Listen for the muffled left corridor, slower motor cadence, clear domestic double ring and one unanswered strike in Return. Picking up there now plays the shoe contacts. The mock Web Audio tests in node tools/audio.cjs and the full room checks passed. Actual speaker output remains unverified. Next is movement.

### Playtest build
Open index.html sideways. Drag on the left, including near a corner. Stop under the closed door light. Walk through all six thresholds, leave the last phone alone for ten seconds, then backtrack. Try E or the optional phone button on a second visit. M toggles sound. Use ?debug for frame rate.

The 520 × 240 CPU frames showed no blank rooms or visibly missing textures. node tools/check.cjs passed forward and reverse crossings, optional responses, edge touches, cancellation, focus and movement at simulated 30, 60 and 120 Hz. node tools/paths.cjs passed file, root and nested paths. The PS1 script matches Beth. Chrome failed at startup on a sandbox socket restriction. Next check real WebGL output, speaker balance, first touch after phone lock and sustained frame rate on devices.

### Third-person silhouette
Replaced the body and shoes with tapered facets, added knee flex and shoulder counterrotation, and separated the rig from travel. At 485 × 224 the waiting room visitor reads at about 38 pixels tall. The full CPU walk, optional responses, movement timing and loader paths passed. Next review material and shadow contrast.

### 224-line visual build
The modular visitor has 544 triangles. Repainted the procedural sheet with muted pigment, woven cloth, mottled plaster and linoleum. Reduced fill, aligned key lighting with windows, strengthened shadows and added distance haze, noise dither and a softer edge vignette. The seven rooms, sound events, routes and walk speed are unchanged.

Open index.html in landscape. Check the silhouette against the first window, step into corridor shadow and follow the warm threshold into the living room. Compare ?grit=0 or ?cam=1.1. The CPU sheet in previews/rooms.png approximates lighting at 485 × 224. The room, audio and path tests passed, including input at 30/60/120 Hz, full traversal and all optional taps. No blank frames or missing surfaces in the previews. Chrome failed at sandbox socket setup, so real browser console, GPU and phone frame rate still need device checks.

### Grounded movement
Drag on the left and hold the empty right side with another finger to jog. On desktop hold Shift while moving. Release jog, change direction and stop under the striped light in ?room=hall. Check the quiet idle. Reduced motion suppresses idle sway, breathing and turn lean.

The 556-triangle rig adds separate forearm and ankle pivots. node tools/check.cjs passed the seven-room walk and return, 723 shadow positions in ward, hall and veins, foot support across 48 poses per gait, contact timing, turn and settle, plus touch and keyboard input. See previews/shadows.png for CPU crops before, on and beyond each light boundary. Audio and loader checks passed. Chrome failed at socket setup in this sandbox. Real WebGL shadows, browser console and phone feel remain device checks.

### Rigged visitor
The two mesh parts of AnimationLibrary_Godot_Standard now use the same 1.75 m mount and skeleton. Check models/CLIPS.md for the 46 names. The default mapping selects Idle_Loop, Walk_Loop and Jog_Fwd_Loop. Use PLAYER_RIG.clips in js/player.js to override. Open index.html in landscape, drag on the left, hold the right side to jog and release to settle. Keyboard uses WASD and Shift. Check the model in previews/rig.png and previews/rooms.png.

Both RIG=1 and RIG=http runs of node tools/check.cjs use the vendored Babylon glTF loader on NullEngine with simulated browser transport. They covered the two file sources, all rooms, twelve transitions, weights, contact heights and cadence, touch and keyboard, and an injected failure that warned and kept the procedural visitor. The lowest sampled shoe contacts stayed within 6 mm of floor level. Audio and path tests passed. Chrome was blocked before startup by sandbox socket restrictions. Live WebGL, browser console and phone performance remain unverified.

### Run and silhouette refinement
The supplied skeleton wears a new 588-triangle skin with a shaped shirt, collar, trousers, shoes and hair. The earlier mannequin tint and sole correction table are retired. The camera and route are unchanged.

Drag normally on the left to walk. Extend the drag to run, then pull back to walk. A second finger held on the right also works with a short steering drag. On keyboard use Shift with movement. Try ?room=hall to see the shoes meet their shadows and release mid-stride. The headless tests exercise the short drag, one-thumb extension, Shift, stopping, foot clearance, cadence and scene changes. The real browser and physical phone remain unverified because Chrome failed at sandbox socket setup.

### Camera, light and room tone
On a landscape phone with headphones, walk along the right window in ?room=hall. Run toward the far threshold, reverse, and stop. Listen for a muffled ring to the left and the change in reflection as you approach the occupied door. In ?room=veins walk past the table during the ring to hear the stereo crossing. Compare the dry carpeted room with the longer industrial tail.

The camera audit checked head, body and foot sightlines at 1,412 positions in seven spaces. The headless room walk, return crossings, audio automation, loader paths, fallback and rigged scene checks passed. Reviewed the 224-line CPU previews and six exit frames. The character files and rig are unchanged. Chrome could not start under sandbox socket restrictions. Check live WebGL, headphone balance and phone speaker response on device.

### Opening, pauses and ending
Open index.html sideways and tap the title or press a key. Try pausing for two seconds by the lit corridor door, beside the chair facing the observation glass and next to the hospital chair at home. Each responds without a prompt. Walking past all three still gives the full ending.

In Return, cross into the phone light and leave it unanswered for about 14 seconds. The camera eases out and the air fades. Walk again restarts at the original waiting-room position. Stay here or Escape keeps the last room open for backtracking. Reduced motion skips the camera settle, television dip and card transitions.

The headless checks covered early and ready-state opening gestures, audio handoff and recovery, three pauses, optional pickup, the unanswered ending, both card choices, seven scenes and return crossings. The rig and character files are unchanged. Chrome failed at sandbox socket initialization, so the rendered browser cards, live console and physical audio output still need a device check.

### PSX character pack
The half-zip visitor uses Idle Relaxed, Walk and Jog Relaxed. The cardigan figure uses Sit Idle in the first room. Open index.html sideways, walk past the seats, then extend the drag or hold Shift to run. See previews/ward.png and previews/rig.png for CPU framing checks.

Verified both transport simulations with the vendored Babylon loader, continuous intermediate weights, sampled foot placement, nearest texture sampling and anisotropy, all transitions, ending and replay. Audio, path and fallback checks passed with no unexpected console errors. Live browser and phone verification remain outstanding due to the Chrome socket restriction. Only the two selected GLBs remain.

### The procedure
All seven interiors now use tiled finishes, architectural trim and local screen light. Look for the exam chair lead, the narrow exit to the 30 m plant, the wall of receivers and the return of the waiting room on the domestic screen. Four temporary clinical fragments appear on the walk. No input is required to read them.

Unzip AUTOAMPUTATION.zip and serve its folder with `python3 -m http.server 8000`. Open the computer's LAN address on port 8000 in landscape and tap the title. Drag upward on the left, steer through each lit threshold and leave the last call unanswered. Try ?room=prep, ?room=circle and ?room=organ for quick comparisons.

The NullEngine touch walk, backtracking, four thresholds, 1,399 camera samples, 723 shadow samples, signal updates, audio, loader paths and both rig transport simulations passed. previews/rooms.png contains CPU projections at 485 × 224 including the final fade. They omit live GPU lighting, post-processing and DOM text. Both browsers stopped before page load in this sandbox. Next check live WebGL, text placement and audio balance on a landscape phone.

## Four-zone film — current build

The seven Blender collections export to 103 runtime batches. The one-way journey now runs from the clinic steps through the lamp cut, two iron flights, service ladder, fibre bridge and disappearing causeway to the archived intake terminal. DESIGN.md and BLENDER.md describe the current layout and supersede prior routes.

Open index.html in landscape. Drag left to travel and right to look, or use W/S, A/D and Q/E. Go around the central intake desk, approach the operating table, continue forward up the ladder, and cross the bridge. Look back after reaching the terminal. Esc or Settings opens the live controls. Use ?room=prep, pit, core or horizon for quick checks.

Verified Blender export and embed, local and simulated HTTP Babylon loads, scripted touch and keyboard travel, reverse stair travel, settings, page removal, camera targets, loader paths and audio scheduling. Offscreen GLES passed quantization and all 17 wash thresholds. Ten approximate CPU views are in previews/hospital.png. The eight nocturnal views averaged 79.5% below 48/255 luminance, ranging from 72% to 90%. The salt flat deliberately breaks this pattern.

Still pending on hardware — actual live surveillance images, reflections, PCF, bloom, exposure and frame pacing in WebGL and landscape phone touch. Chrome could not start under the sandbox socket restrictions. CPU projections use substitutes for render targets and cannot certify GPU output or browser console behaviour.

## Clinic relay pass — current

The Clinic now uses recessed concrete, dark steel, a split circuit mark and recessed terminal faces. Two accessible staircases meet on the gallery. The table only responds after both consoles. Default dither strength is 0.30. The prior hospital montage predates this pass. Use previews/clinic.png for the updated CPU projections.

On a landscape phone, drag left to walk and right to look. In the west bay face the console and tap Route power. Return to the junction, climb the east flight and tap Initialize ring at the upper rail. Look down at the table, descend the other stair and follow the central passage to the active table. On desktop use W/S, A/D, Q/E and F. Try ?room=power or ?room=gallery for direct inspection. Debug starts use the same unpowered initial state.

Babylon NullEngine checks exercise early table and gallery visits, power by button, keyboard ignition, both staircases, settings and traversal through the unchanged Pit handoff to the archive. File and mocked HTTP loads passed. Blender validated relative map links. The protected shader sources and all three later-zone GLBs match their original hashes. Loader, audio and offscreen GLES checks passed including strength 0.30. Chrome failed to start due to sandbox socket restrictions. Inspect actual bloom, screen readability, shadows, live phone input and frame pacing on hardware next.

## Disposal run and three-tier foundry — current

The Clinic retains the two-relay puzzle, geometric cross, nearest-sampled terminal feeds and 0.30 default dither. The surgical carriers now separate over a real opening. Follow the ribbed chute, hang between grab rails above the counter-rotating drums and pull up beside the empty chair. On the first flight go left for main power, cross the furnace ring to the east winch, then take the middle stair and cross to the bulkhead. Its panel is on the right. Continue forward up the shaft. Use ?room=pit to begin directly on the landing.

Extract AUTOAMPUTATION.zip and open index.html. On a landscape phone drag left for travel and right to look, and tap the nearby console action. Desktop uses W/S, A/D, Q/E and F. The involuntary drop and catch need no input. Settings remain available.

Checked Blender export, linked maps, embedding, local and mocked HTTP Babylon loads, touch and keyboard controls, both furnace routes, one-shot view guidance and override, rotating mesh transforms, locked gap and gate, ascent, Core, disappearing archive floor and camera targets. Loader, audio scheduling and offscreen GLES checks passed. The Core and Horizon GLB hashes and both protected shader hashes are unchanged. Inspected CPU frames and corrected the ledge sightline, booth opening, gantry loop, crane visibility and occluded ladder. See previews/descent.png.

Browser verification is pending. Python HTTPServer and the Playwright runner were denied loopback sockets (EPERM). Direct headless Chrome and Firefox failed at startup. Playwright is also absent here. The runner's input sequence was separately exercised in NullEngine. Run node tools/playthrough.cjs with Playwright and Chromium installed on a host permitting loopback, then inspect the captures. WebGL console errors, bloom, reflection targets, frame pacing and physical phone input remain unverified.

## Clinic winter forecourt
Updated the editable master, approach and intake GLBs, finishes, embedded assets, weather and exterior cue. Open index.html in landscape, set Render lines to 600, walk up the center, inspect the right-hand drain and salted treads, then enter. Reduced motion suppresses the flakes and glance.

Blender evaluated normals matched across sampled adjacent curved panels. File and simulated HTTP Babylon routes passed through the archive, including touch, settings and keyboard checks. The extended input route reached the porch and intake in NullEngine. Paths, audio and EGL print checks passed. Inspected the 600-line CPU projections from WINTER=1 HDR=1 node tools/check.cjs including the arrival. See previews/winter.png.

Pending verification on a browser-capable host and phone. The local server was denied loopback sockets (EPERM) and browser startup failed here. Run node tools/playthrough.cjs with Playwright Chromium to inspect actual WebGL exposure, flakes, reflections and threshold at 600 lines.

## Monolithic entrance
Replaced the previous forecourt arch with one closed shear-wall shell. Updated feeds, soffit, snow seating, salt maps, sign, view target, spill and return shutter. Open index.html in landscape. Walk across the court behind the bollards, look up from either side, then enter down the center. Inspect the junctions at 600 lines.

Run blender -b blender/world.blend -noaudio --python-exit-code 1 -P blender/check_facade.py before export. Checked closure, normals orientation, nonadjacent crossings and UV distances. Inspected WINTER=1 HDR=1 node tools/check.cjs projections in previews/portal.png. Both NullEngine loading modes completed the archive. The keyboard test crossed the forecourt and reached the Core after moving its lateral route clear of the bollards. Paths, audio and EGL print tests passed. The protected shaders and all other zone GLBs match prior hashes.

Pending WebGL and phone review. The server returned EPERM on loopback, Chrome could not initialize its socket and Playwright is absent here. Run node tools/playthrough.cjs on a browser host to check actual bloom, wiring and joints.

## Curved prow and foreground shells
Rebuilt the exterior in world.blend, re-exported and embedded the approach GLB. Adjusted the cross, curved lightbox, supply runs, spill and opening gaze. In landscape, cross the court behind the bollards to see the layers separate. Walk down the center of the steps and tilt up under the sign.

Blender checked nine closed sections for intersections and verified the main shell UV scale. File and simulated HTTP NullEngine routes reached the archive. The keyboard route passed both side viewpoints, the threshold and the ascent. Paths, audio and EGL print checks passed. Inspected spawn and both three-quarter views in previews/prow.png from WINTER=1 HDR=1 node tools/check.cjs. Both shader hashes and all other zone GLBs are unchanged.

Browser review remains open. The Playwright runner could not bind loopback (EPERM) and Chrome failed at socket initialization. The projections do not validate GPU shadows, bloom or phone performance.

## Surgical Cathedral exterior — current
Reworked the Zone 1 (Clinic) exterior architecture in `blender/build_world.py` (`--surgical-cathedral`), `blender/world.blend`, `blender/check_facade.py`, `js/signal.js`, `js/look.js`, and `data/site.json`, then re-exported `models/w_approach.glb` and embedded `js/assets.js` and `js/sizes.js`. Replaced the symmetrical A-frame/scroll layout with heavy overlapping lower and mid curved concrete drums/terraces, crisp vertical shear piers slicing cleanly through the curved horizontal portico lintel, a horizontally concave central emblem tower holding the glowing geometric split-circuit cross, and asymmetric staggered upper parabolic scoops and outer curved drum towers. Added dark recessed metal louver grilles flanking the `MOYAMOYA / 04` doorway (zero glass blocks), recessed clinical radiograph lightboxes (`SCAN 04A` / `SCAN 04B`), stacked multi-size vintage CRTs on the retaining walls, draped drum and step cable bundles into catch-basin floor grates, re-terminated overhead utility drops with soffit-clipped conduit, and inset snow mounds on the upper concrete ledges.

Verified all 30 closed manifold facade shells (9 mutually non-overlapping upper crown fins, exact 1:4 UV scale) with `blender/check_facade.py`. Verified unchanged SHA-256 hashes for `js/ps1.js`, `js/pixel.js`, and all six non-approach GLBs (`w_intake`, `w_transit`, `w_theatre`, `w_pit`, `w_core`, `w_horizon`). Passed `node tools/paths.cjs`, `node tools/audio.cjs`, `python3 tools/check_print.py`, and both file and HTTP NullEngine full-route checks (`HDR=1 RIG=1` and `HDR=1 RIG=http`). Ran headless Chrome WebGL walkthrough captures over loopback HTTP (0 console/page errors), inspected spawn, crown, 3/4 west, 3/4 east, drainage, salt, porch, intake, observation gallery, pit kilns, and neural core frames, fixed curved-drum architectural lighting, radiograph ABGR colors, and upper-ledge snow overhang, and saved verified WebGL captures to `previews/clinic-spawn.png` and `previews/cathedral.png`. Physical landscape phone touch feel and real-time device frame pacing remain pending hardware check.

## Circular Clinic exterior

Edited the master blend and exported the approach. The nine crown pieces are gone. A level circular drum carries the original cross above its snow ledge. Four broad quarter-turn buttresses descend to the flanks of the forecourt. The new concrete uses BETH’s seed-3 wall tile with localized runoff and a damp base. All 13 facade shells passed the manifold, crossing and UV checks. The checker now also verifies drum contact, buttress separation and intake clearance. The six other GLBs are unchanged. The embedded meshes and textures match the files on disk, and the manifest differs only by the added weep finish.

Reviewed [spawn](previews/clinic-spawn.png), [approach](previews/clinic-approach.png), [left](previews/clinic-left.png) and [right](previews/clinic-right.png) at 300 render lines. The first pass exposed a ledge across the cross and a soffit cutting into the intake vault. Lowered the ledge and cut back the new shell, then verified the unobstructed cross and branching ceiling. Inspected the road, stairs, CRTs, drainage and threshold at 600 lines.

Ran the Playwright route over loopback with a temporary copy of tools/playthrough.cjs using system Chrome and SwiftShader. Added camera views before travel and rendered on capture between deterministic key sequences. Reviewed the route frames through power, gallery, hatch, chute, catch rails, breaker, winch, bridge, gate, ladder and Core. No page or console errors. A separate landscape touch-emulated Chrome run opened the scene and rendered 12 animation frames in 3.78 seconds on software graphics under concurrent test load. Physical device performance remains unverified.

Path and audio checks, both HDR rig runs, CPU views through the archive, and the GLES quantization and wash tests passed. The rig runs covered the early gallery interlock, continuous drop, breaker, hoist seating, crossing, bulkhead, ascent and archive.

## Winnipeg civic facade

Replaced the circular upper shell and middle skirt in the master blend. Added the square parapets, service penthouses, ribbed piers, recessed cross bay and rectangular lintel. Four fluted parabolic buttresses widen toward the ground. Updated the approach GLB, finish maps, exterior lighting and embedded assets. Checked the embedded files against their sources. Collision bounds, markers and the six other GLBs are unchanged.

Reviewed [spawn](previews/clinic-spawn.png), [approach](previews/clinic-approach.png), [left](previews/clinic-left.png) and [right](previews/clinic-right.png) over local HTTP in headless Chrome. Fixed bright spill on the buttresses, floating upper snow and aliasing on the entrance pier returns. Inspected the paving, steps, CRTs and threshold at 600 render lines. A front-only Playwright run used the real movement controls from spawn to both sides of the forecourt and up the steps to the threshold. No missed waypoints, page errors or console errors.

Kept verification focused on the front as requested. The file and HTTP HDR harness runs stopped at the threshold after touch and live Settings checks. Path, audio and GLES display checks passed. No downstream playthrough or physical-device test in this pass.

All 54 closed facade shells passed the Blender checks, including ground contact, clearance and UV scale. The WINTER HDR views passed from the road through arrival.

## Observation deck and streamed route

Edited world.blend and rebuilt the scene. Added projecting blades, two corner flights, upper walks, deck glazing, cold strip lighting, receiving tray, animated chute and sliding entrance. Moved the observation trigger to the center glass after the first browser run showed the sill obscuring the landing. Lowered the sill and verified the fall and the persistent specimen. Numbered signs mark the forecourt, deck, intake, procedure, shaft and index.

The 540-line browser captures cover the [facade](previews/access/00-entry.png), [blades](previews/access/00-crown.png), [stairs](previews/access/00-stair.png), [walk](previews/access/00-walk.png), [deck](previews/access/00-overlook.png), [drop](previews/access/00-drop.png), [tray](previews/access/00-tray.png), [Intake sign](previews/access/01-sign.png) and [hall](previews/access/01-intake.png).

All 96 facade shells passed Blender checks. Verified the seven embedded GLBs, 69 textures and JSON against their source files. Combined GLB size fell from 20,175,276 to 19,273,148 bytes including the new geometry. The HTTP cold start loads the 3,609,452-byte approach model. Its 19 static finish batches and 10 moving door batches remain separate.

Paths, audio, both HDR rig modes, CPU views and the GLES display checks passed. The Playwright route used the west stairs, center window, east override and east descent. It checked the locked entrance, relay, moving leaves, west power, gallery, continuous hatch descent, breaker, hoist, bridge, bulkhead, Core and Horizon. Checked tower shadows, ground, steps, threshold, processing floor and downstream captures. No page or console errors.

All four render presets produced the requested internal heights in the 1080 × 540 browser test. A separate file URL run used landscape touch emulation, reduced motion and device scale 3. Selecting [540p](previews/access/quality.png) rendered 960 × 540. Nine frame intervals took 4.43 seconds with CPU SwiftShader. Hardware frame pacing and a physical phone remain unverified.

## Exterior cleanup

Retired the hospital and archive routes. The exterior now loads only w_approach.glb. Verified the original model checksum, collision bounds, Blender facade, script paths, audio, shader and NullEngine checks. Desktop and landscape phone emulation reached the sealed airlock over HTTP. Inspected road, steps, opening slabs and return frames.

### Admissions superstructure

Edit the fixed gallery fronts, haunches, bridge and lift supports in `blender/registry.blend`. Keep the object materials named `shear` and `weep`. The game reuses the hospital textures at a four-metre repeat. The moving car, rails, signs, thresholds and collision stay in `js/triage.js`. Keep the deck at 10.14 m and the lift axis at (5, 19) in Blender plan coordinates.

```sh
blender -b blender/registry.blend -noaudio --python-exit-code 1 -P blender/export_registry.py
python3 tools/embed_assets.py --keep-assets
node tools/paths.cjs
CHROME=/usr/bin/google-chrome node tools/shot.cjs --triage
```

Only run `blender/registry.py` to regenerate the original master. It overwrites hand edits.
