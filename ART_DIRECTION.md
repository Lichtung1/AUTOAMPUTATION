# MOYAMOYA
## Quiet, bureaucratic transcendence

An unnamed civic hospital in an unspecified future. It is winter. Winnipeg is an architectural reference only. Keep real locations, health authorities, flags and dates off the equipment and out of the story. The staff are gone because the procedure worked. Everything that still needs attention is within reach of one person wearing gloves.

Use this guide for architecture, models, materials, shaders, lighting, interface, movement and environmental storytelling. The music supplies the devotional weight. The institution keeps its paperwork in order.

### PS2 and original Xbox target

Aim for the weight, readable silhouettes and tactile close-ups of a PS2 or original Xbox industrial environment. Keep the existing low-resolution rendering and point-filtered surface language. A player kneeling beside a machine should see how it works. Spend geometry on the load-bearing profile, recesses, moving joints and smooth bends. Let textures carry the small manufacturing details. Compare the floor and wall scale at arm’s length and while moving past at a grazing angle.

In B1, the flared piers carry the girders. The same enamel, recessed screen and keyboard connect the maintenance station to the East reader. Keep 006 still until approached. The ceiling strike throws dust, the drawbar lifts the rollers and the hose compresses under them. Uneven branches sag under their own weight before climbing to real headers. The mechanism is frightening because its purpose becomes legible as it moves.

For later psychedelic sequences, change the building itself. A repeated room with one familiar imperfection can establish a physical impossibility while the camera, lighting and controls stay trustworthy. Keep a sightline to the place the player came from.

### Interaction and detail

Take two lessons from the references. From *Myst*, let people infer a rule by looking carefully, testing it and seeing what changes. From *Half-Life 2*, give the equipment weight and let its operation visibly change the surrounding space. Keep the machines, rooms and story specific to this hospital.

Reserve the most detail for objects the player approaches, handles or studies. At the doorway, a breaker should have a recognizable silhouette. At arm’s length, the player should see its stops, the path of the lever, worn paint at the contact point and a legible circuit designation. A single deliberate machine can carry a room.

- Use geometry for things that change the outline, cast a useful shadow, show parallax or move. Use painted surfaces for fasteners, stamped legends, louvers, shallow recesses and repeated lamp faces. A lamp that changes state can live on a texture.
- Treat the default render resolution as a readability test. It is fine to spend more pixels and facets on a focal object. Match the neighboring materials through finish, local contrast, wear, light and scale. Reduce detail that shimmers or competes with a clue.
- Route a continuous feature through the scene. For example, the jacket markings, ferrules and amber pulse should all follow the same cable bend. Decide how a part was installed and how a technician would service it before decorating it.
- Review every proposed mechanism at three distances. From the entrance, what catches the eye? At the controls, what is possible? After stepping away, what evidence remains? Check this across rooms with sound muted.

### Techno-brutalist wayfinding

Treat each sign as part of the building. Set one destination in wide, clipped capitals inside a folded black steel channel. Use the same router-cut letters on the annexes, lift and exchange. Large ward numbers can span a joint in the steel and catch the pendant light. Keep amber for live information such as the lift direction or occupied circuits. Check that the destination reads on a phone before adding wear.

Let deep reveals under gallery fronts and bridge beams do the work of separating floors. The exchange should be the brightest point across the bridge. Keep the ceiling dark enough that a moving lamp is easy to follow along the handrail.

### What the building knows

In the fiction, a medical crisis outgrew the hospitals. People learned to administer **autoamputation** themselves. They replaced failing arterial tissue with copper, wire and semiconductors. Their consciousness passed into the distribution system. The facility is occupied in a way that requires no bodies. *Organ Without a Body.*

Keep this knowledge on the production side of the glass. The first clue is mundane. An empty cradle now holds the part pictured on a service slip. The player carries it outside and fits it to the wall beside the door. Leave the question of what else could be restored to the player.

Borrow the branching form of collateral vessels suggested by the name Moyamoya. Give every branch a service destination, a bend radius and a fastening point. A cable tray can divide around a beam and reunite beyond it. A trace can thicken into a puff of smoke. Keep the analogy in the routing, timing and accumulation.

### Noir Brutalism and optical technology

**The concrete shell** gives the building its weight. Use cold grey pours, salt at the base of a wall, rust below a fixing, deep reveals, battered buttresses, heavy overhangs and snow driven into the lee of a curb. Keep broad planes quiet. A doorway should look small in the weight of the wall.

**The retrofit** gives it its second use. Bolt precision optical drives, smoked glass, brushed metal, ceramic terminals, analog meters and CRTs onto the older structure. Preserve access to hinges, meter faces and service aisles. Show where a conduit enters the old concrete. Let cable weight determine slack. Keep labels square, replacement parts slightly mismatched and equipment maintained.

### The continuity system

The [Material Continuity sequence](EAST_PUZZLE_CONCEPTS.md) connects the MO Disc, the Continuity Reader and the restored entry interlock. Repeat the three contacts across the CRT, copper backplate and ceramic key face.

The reader stands to the left of an open, full-height rotor. Let the circular silhouette break the grid of the room. Use grey-green enamel on the operator console and stator, black steel in the recesses and worn copper on the contact bands. Route heavy leads into the ceiling and the West feeder trench.

Stay with the operator. The disc seats. Two rings turn in opposite directions and their index marks line up. The etched plate brightens and the entire recorded object returns between the contacts in one beat. Keep the concrete slabs closed until the player fits the key.

Keep this arrangement consistent across installations. The recorded subject changes. Preserve an incidental flaw in each returned object to show that the machine remembers its history.

Give the dark optical surface a narrow spectrum at grazing angles. Keep the rest of the reader restrained. Use machined edges, a keyed shell, retaining clips, tactile controls, clean label stock and wear concentrated where fingers or rails touch.

### What reads on the walk

| Sightline | First read | Change that carries the story |
| --- | --- | --- |
| Road to courtyard | One institution still lit in the snow | The two service entrances remain legible against the much larger facade. |
| West Transformer Bay · the body | Tungsten under steel hoods, lever, battery leads, heavy contacts | The lever seats, the needle settles and the supply lamps hold. |
| Courtyard | Three drain covers, oxidized steel edges, dark insulated cable | A slow dirty-amber rise travels from West to East. Keep post lights steady and the walk continuous. |
| East Telemetry Booth · the mind | Yellow note, empty cradle, opposing heads | The heads retract. A machined interlock sits in the light. |
| Return to the entrance | An empty keyed collar on the right pier | The interlock seats and turns. A widening seam in the slabs makes the next move clear. |

### Image and light

- Model silhouette, mass and contact shadow first. Start with 128×128 to 256×256 textures, nearest filtering and consistent real-world texel density. Give a working faceplate its own UV space when the interaction needs it. Check at 300 render lines.
- Keep crisp facets, matte zinc, worn enamel, softened rubber and visible fasteners. Avoid uniform black, high-resolution dirt overlays, indiscriminate gloss and exaggerated pixel breakup.
- Give each pool of light a fixture. West has tungsten and weight. East has a cold cyan-white overhead and restrained rack spill. Leave enough separation between a black cable and its shadow to read the route before power arrives.
- Let a slow change in a meter, shutter, lamp or paper trace mark a completed operation. Keep the final state readable after the player looks away and back.

### Interface lettering

Use the local Fira Sans Compressed face for action labels and instrument headings, Fira Sans Condensed for item details and Fira Mono for fixed-width readings. An actionable prompt resembles a cream service ticket with an amber edge and a dark key or tap label. A passive status uses a dark ground without a key. Preserve the custom title artwork.

### Copy on the equipment

Use the spare, procedural register of an institutional maintenance manual. Identify a device, measured value or completed operation. Reserve direct instructions for controls. Keep labels short enough for the actual CRT.

| Location | Suitable copy |
| --- | --- |
| Rack legend | `LOOP 06 / RETURN` |
| Capacity | `255 / 256` → `256 / 256` |
| Procedure record | `RETURN ACCEPTED` |
| Calibration record | `VARIANCE REMOVED` |
| Service drawing | `COPPER CONDUIT` · `COMMON RETURN` |

Use words such as *tangle*, *static* and *smoke* when an instrument could plausibly report them. Keep exposition, threats, occult messages and contemporary cyberpunk language off the equipment.

### Exclusions

No literal anatomy, watching eyes, blood, gore, corpses or body-horror props. No NPCs, monsters, jump scares, staged disaster, ominous graffiti or horror slogans. No magenta, acid green, hot pink, neon paths, holograms or sleek science-fiction displays.

### Muted mobile review

Run `CHROME=/usr/bin/google-chrome node tools/shot.cjs`. Review the desktop and phone frames in `previews/courtyard/` and `previews/courtyard/phone/`. The phone pass emulates a landscape viewport in Chromium. A physical phone remains useful for judging contrast and touch comfort.

1. Start at the normal camera height with sound muted. Find the powered room from the walkway.
2. Pause at each threshold. Identify the main apparatus from its silhouette before reading any label.
3. Operate the equipment. Look away, then back. Confirm that the new state and next destination are still apparent. Check that a prompt or thumb cannot cover the essential change.
4. At East, put the cartridge down, pick it up again and read both sides. Load it. Watch the heads move and inspect the returned part. Confirm the entrance is still closed.
5. Walk back to the steps. Fit the interlock. Check the seam, slab travel and threshold. Reopen Key Items in triage to inspect the disc. Keep the sound off until the whole sequence makes sense.
