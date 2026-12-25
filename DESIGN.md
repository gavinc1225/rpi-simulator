# RPI Simulator (first called Golden Hill): an unofficial, walkable RPI

## The brief, in the user's words
- Campus: Rensselaer Polytechnic Institute.
- Look and feel: "I want the look and feel of the game to resemble the actual vibe of the campus in the fall. The trees should be turning
  colors and the grass should be green and all the flowers and plants should be bloomed. [...] Since it's on a hill and the sunsets are
  always so illuminating I want the weather to cycle between the morning sun and then golden hour when the whole campus is illuminated by
  a orangey purple glow. [...] somewhat similar to the legend of zelda breath of the wild [...] Do not make the graphics overly intense as
  I still want it to run smoothly on a browser or phone. [...] smooth and relaxing with graphics that aren't too sharp or contrasting."
- "RPI feels like a historic brick college perched on a hill, with some bold modern buildings dropped in."
- What people do: "freely explore the map", "transportations such as a bike", "swing around like in a spiderman game", "go into buildings
  [...] where we have accurate footage or understanding", "animals and other students": "birds, squirrels, deer".
- Traditions: ignored for now. Phones: yes. Host: Vercel.

## Reading of it
- Soft two-tone light with a wide terminator, hue-keeping violet shade, strong warm haze. No outlines, no post-processing, no hard contrast.
- Clock: real time at RPI (America/New_York) with the real sun and moon over Troy, night included: indigo, never black. See "Time and light".
- Palette: brick #9a5140, limestone #e6dcc6, copper green #7fae98, slate #59616b, concrete #c2b39a, granite #a39a8b, lawn #79a848,
  foliage #d9702b #c24a30 #e5a93c #ecc654 #8fa04a, cherry #c8283c + white for accents.
- Interiors only where a photo was actually seen (first: Voorhees Computing Center nave).

## Data
- Origin (0,0,0): centre of '86 Field, 42.7303, -73.67986, 67.8 m above sea level. +x east, +z south, metres.
- Walkable core: x -1240..1448, z -800..1248 (the Hudson to Bryckwyck; Hoosick side to the far end of Prospect Park), 2 m grid; campus itself on a 1 m grid. Far terrain: 7.2 x 5.8 km.
- Heights, setbacks and trees measured from USGS LiDAR (2018 and 2022 surveys); ground from USGS 3DEP; footprints and paths from OSM.

## Accuracy pass (second round)
- Ground heights are drawn 1.2x (`VZ` in src/ground.js): a third-person camera flattens hills, and the user found the first version too flat. Buildings
  keep their measured heights. Set VZ to 1 for true scale, then nothing else needs to change.
- Exteriors in `src/campus.js` (Union, JEC, DCC, CII, J-Rowl, CBIS, footbridge) and `src/campus-west.js` (the rest) are modelled in each building's own
  measured frame with `src/kit.js`, from the tour video. `src/approach.js` follows the mapped walls, LiDAR levels and archive photographs.
- Check a change with `tools/tour.json`: same place, same direction, game beside video. Fix the biggest differences, repeat.
- Not in the video, so inferred: West Hall's far side, Blitman, apartments, downtown and Prospect Park detail. The banner on the footbridge
  is as filmed; the abutment medallions are left plain (no official seal).

## Movement, physics, camera (third round)
- Brief: "refined physics and mechanics for the actual character and his interactions with the objects", "more animations during the swinging and during
  movement", "running around and sprinting should slightly change the FOV and zoom", mechanics in the spirit of the Stanford simulator. Watched, not copied.
- **The camera never turns by itself.** Targets light up and a ring marks the one you would take; the view is only ever moved by the player.
- `src/collide.js`: every drawn building triangle, railing, wall, fence and glass pane is solid (184,000 in a 4 m grid); lamps, trunks and masts are cylinders.
  The body's path may not cross a triangle, at any speed. If something still walls a player in, they go back to the last open spot after 0.3 s.
- `src/player.js`: foot, swing, wall (run or climb), hang, mantle (ledge or vault), glide, bike. A swing hangs from a pivot above and ahead of you, not from
  the lit hold itself, so a low or distant hold still gives a round arc clear of the ground. Letting go gives a boost and a flip.
- `src/rig.js` the body and its options, `src/anim.js` poses, gaits and flips, `src/fx.js` line, wind streaks, dust, landing shadow, glider.
- Zoom, field of view, tilt and wind all scale with "Speed effects" in Settings (Off, Soft, Full).
- `src/ui.js`: menu, rebinding (two keys or mouse buttons per action), character panel. Saved in this browser only.

## Athletic fields (third round)
- `src/fields.js`: ECAV Stadium and arena, Ned Harkness Field and Track, Renwyck Field, Upper Renwyck Field, Houston Field House. Names follow the user's map.
- Plans from OpenStreetMap, heights from LiDAR, looks from published photographs and the drone footage in `drone-footage/` (summer 2020: Field House 1:22, ECAV 1:36, midfield 1:43). The area has its own sharp ground layer (`AREA`, 8 pixels a metre).
- Inferred: line layouts on Harkness and Renwyck, stair positions inside the ECAV stands, arena sides never photographed, benches, fence gaps, scoreboard text.

## Landmarks (user's list, all found in the map)
See src/styles.js for every building and what its look is based on: "photo" or "video" (seen), or "assumed" (not seen yet).

## Budgets
60 to 100 draw calls, 0.8 to 1.6 M triangles on Medium (9 to 18 ms a frame on the test PC, slowest at the Approach); Low / Medium / High / Auto.

## Round 4: time, light, aiming mark, gait, glider

Asked for on 2026-12-22: "synced to the local time at RPI so it realistic ... all hours of the day on scale including night time", time and date top left
("simple font ... modern and elegant"), "a smaller diamond crosshair but keep the animation effects" because the box was "too close to the original one".

- **Time and light.** `src/time.js`: clock, sun and moon position, and how busy campus is by hour.
  `src/look.js` turns sun height into a palette (`applyLight`), so every date works. Light never arrives flatter than 11 degrees (sun) or 14 (moon), or December
  would lie in shade all day. Hours for lit windows, students and floodlights are guesses, not RPI schedules.
- **No time picker.** The light and the clock always follow the current time at RPI (user's decision, 2026-12-22: "do not let the user choose the time"). `clock.set()` is for tests only.
- **Aiming mark** (`src/hud.js`, `css/hud.css`): always in the exact centre of the view; `aim()` in player.js scores holds round that same point. Keep the two together.
- **Gait** (`gait()` in anim.js): modelled on the user's `running-animation.mp4` (a trailer for Epic's Game Animation Sample; watched only, no assets used). A first,
  almost bounce-free version was rejected as worse: too upright, floating. What matters: full stride about .57 s, body tipped 20 degrees forward, foot lands just
  ahead of the hip on a bent knee, hips sink softly over it (about 3 cm of head travel), long push behind, heel folds up, shoulders wind against the hips and
  the arms follow late: elbow high and wide behind, hand folding to the middle in front. Feet are placed and the legs solved from them; the knee never locks (SOFT).
- **Glider** (`src/glider.js`): comes out of the backpack, unfolds overhead in half a second and carries almost at once; folds back in. Arms are solved from
  shoulder to grip. Sinks 1.2 to 1.6 m/s. The longer a direction is held the harder it pulls (`S.flow`): about 15 m/s after 5 s, 23 after 10, 40 after 20, 44 at most.
- **Maps** (`src/map.js`, `css/map.css`): both are aerial pictures of the game's own 3D models, rendered from above in 1 MB tiles while you play (cap 120 on desktop,
  30 on phones), always in fixed daylight, then tinted by the hour. A new light uniform in look.js must also be set in its `light` table. Beyond the walkable
  edge the ground is blurry and treeless. A click drops a pin; travel only happens on "Go here", because dragging makes slips easy.

## Round 5: reported spots, houses, cars, Mueller Center

- **Spot reports.** `src/spot.js` copies the position (key P). Reports so far: Spot 2 (walkway from the CII to the JEC bridge, Sage Dining Hall: `src/plaza.js`), Spot 4 (brick court east of the JEC, stair, oval planter, bronze: `src/court.js`), Spot 5 (Mueller Center), Spot 6 (Big Apple Pizzeria and The Kebab Zone, 14th St and College Ave: `src/shops.js`; fronts after one public photo of each, sizes from the aerial photo and LiDAR; the pizzeria's door, 14th St side and back are guesses), Spot 7 (Highland Avenue).
- **Missing houses.** OpenStreetMap had nothing on 891 of 2,488 built lots. `tools/add_outlines.py` added 1,007 buildings; 22 outlines on vacant lots were left out. Mistake to avoid: outer rings must have positive signed area; stored the other way round, walls and eaves turn inside out and look like giant slabs. Check new data on a copy before it goes live.
- **Too tall.** Trees over roofs fooled the LiDAR; `build_houses.py` caps home heights by recorded floor area. 340 trees stood inside walls and were dropped in `build_cars.py`.
- **Pi Kappa Alpha Fraternity**: 1730 Highland (tan) and 1728 (dark brown), confirmed by the user. `src/highland.js` builds 1738, 1730, 1728, 1726 and 1724 by hand from the user's July 2025 street screenshot; backs, west sides and the far charcoal house's details are guesses.
- **Mueller Center.** Outside from two visitor photos, the 2024 aerial and LiDAR; the round relief on the name wall is plain on purpose (no official seal). Inside: levels and equipment types from RPI's page and reviews, weight room look from one visitor photo; walls, desk, stair position and machine rows are guesses.
- **Cars.** `tools/build_cars.py`, `src/cars.js`: made block by block near the player, drawn only in range and in view, like students.
- **Speed.** Judge by draw calls and triangles, or on battery; timings on the plugged-in laptop drift by a factor of three. New houses cost 1-3% triangles, up to 7 calls. Auto quality reaches `lite` when the processor is slowed 20 times.
- **Google Street View** refuses the automated browser since 2026-12-22 (403 on the picture tiles). Ask the user for a screenshot instead of a link.

## Round 6: the stamp passport

- **For**: current students first, prospective ones too. The user wrote the eight stamps and their tasks; traditions are now in.
- **Never interrupts**: a prompt appears near a stamp, nothing opens by itself. The memorial is quiet: no pop-up, just the page. It gets the red postmark like the others (user, 24 December 2026).
- **Facts**: every claim was read on the page it links to. The 163 steps come from the restoration architects only; the West Hall cables from Wikipedia, worded as folklore. Archives: 28 names on the World War plaque of 29 who died.
- **Not known**: which of the four tablets on the Approach's lamp wall is the World War one (the photo is too small to read), so the game does not say. The Field House's seating plan and entrance are guessed from one 2014 photo; the visiting team is nobody in particular.
- **Invented for play**: the cables behind West Hall (tagged NOT LOAD-BEARING), the outdoor ballot table (the real polls are inside the Union, Commons and the DCC), the ballot's candidates.
- **Rewards**: the GM Week mug for voting, a top hat for all eight. Cosmetic only; nothing on the map is ever locked.
- `GONE` in `src/plants.js` lists mapped trees that are not there (Spot 8: one grew through the footbridge over 15th Street).

## Round 7: the red blueprint

- **Asked for**: a loading screen with RPI's history as a polytechnic, a simple blueprint look with an engineering or computing twist, in RPI red, carried through the whole interface; "super minimalistic and simple", not tacky.
- **The idea**: the sheet is the real campus, from the game's own data. A pen plotter draws it from the river uphill, and how far it has come is the loading progress, so there is no separate bar. On Start the paper lifts away and the lines hang over the real campus for a moment.
- **History**: eight dates, one at a time, each marked on the plan. The Brooklyn Bridge and the first Ferris wheel appear at the plan's own scale.
- **Look**: one red (`--red`), one warm white (`--ink`), drafting letters for the interface, Alegreya Sans for the passport's stories. Square corners, no gradients, no decoration that does not carry information. The passport is the reverse print: red contour lines on white.
- **No flight behind the title any more**: nothing is rendered until Start, which spares the battery.

## Round 8: quieter in the game

- **Asked for**: the red menus were too much. Translucent black panels with small red details, after mitsimulator.vercel.app; smaller key hints; nothing that intrudes on the view. The red title screen stays.
- **Look**: `--panel` (half-clear black) for things over the game, `--glass` for open menus, warm white text, `--rose` for headings and key letters, solid red only for the one main button. No blur behind panels: it is slow on phones.
- **Hints**: on the ground only "H controls" stays. The full list shows for the first 14 seconds of the very first visit, and each other move explains itself three times. Settings has Small, All and Hidden.
- **A swing that finds nothing says nothing.** The user tried a small message there and had it removed.

## Round 9: skateboard, and bikes from the racks

- **Asked for**: a skateboard instead of the bike; random tricks on a double jump; Shift to push or pedal for speed; bikes only from a bike rack, and B to get off.
- **Riding** (`roll()` in `src/player.js`): without Shift an easy pace, about 5 m/s on the board and 8 on the bike. With Shift every push adds speed, to about 13 and 17. Hills count. Pulling back is a powerslide. C held and let go is a bigger ollie, which leaves time for the longer tricks.
- **Tricks** (`TRICKS` in `src/ride.js`): 28, each a line of turns. One is picked that fits the time left in the air and is not one of the last five. The board is the same from both ends, so half turns land clean. Spin directions follow skateboarding usage for a rider with the left foot in front. "The 'Tute Screw" is named after the real RPI tradition (archives.rpi.edu) and turns either way.
- **Feet and hands are solved onto the deck, pedals and grips**, so they never float. The grabbing hand reaches the deck by bending at the hips, not by squatting lower.
- **Racks** (`src/racks.js`): 14 places from OpenStreetMap plus the JEC court rack from a visitor's photo. Row direction is taken from the nearest wall. The style of rack, the number of bikes and their colours are made up, and the roof over the covered rack at Folsom is left out. A bike stays where it is left and is back in its rack once you are 190 m away.

## Round 10: the phone version

- **Asked for:** the joystick got stuck until a reload; buttons and joystick smaller and fainter; "keep the screen as minimal and clear as possible".
- **Why it stuck.** Joystick and look each waited for the "finger up" of one finger and refused every new touch until then. Phones sometimes swallow that event.
  `src/touch.js` now lets the newest finger take over, and one `release()` lets go of everything: first finger on an empty screen, blur, page hidden, a panel opening.
  `src/map.js` follows the same rule. `tools/touch_test.js` checks it with real multi-touch: 68 of 68, against 30 of 68 on the old code.
- **Buttons.** Line icons in thin rings: Jump and Swing 54 px, the others 44 px. Words show for the first 12 seconds of the first visit; the Controls list explains each icon.
  Swing fades when nothing is in reach. Joystick ring 84 px, knob travel 42 px, full speed at 36 px, sprint past 52 px: change these together.
- **Rest of the screen.** Map 76 px without a place name, one-line clock without the date, Menu and Passport as plain text. Only in phone media queries; desktop is unchanged.
- **View.** Upright phones see 78 degrees instead of 70, from slightly further back, never more than 92. From an aspect of 1.3 nothing changes.
- **Reset character** (menu, on every tab): for when someone is stuck. Straight back to the start on the '86 Field, from anywhere, indoors included, without a fade that could wait
  for something. `player.go()` also clears broken numbers and puts the body back to standing. A bike you were on stays where you were.
- **Known:** a tap on the round map right after flicking it does nothing (Chrome sends no click). In Voorhees the camera can end up inside a bookcase. Not yet tried on a real phone.

## Round 11: fixed camera distance, a faster board, held tricks

- **Asked for:** no zooming in or out, a fixed distance "similar to fortnite"; every push on the board should keep adding speed, with a higher top speed, hills still counting; and after a
  charged jump, holding Space should extend the trick ("instead of spinning 360 degrees they could accomplish a 720").
- **Camera** (`FAR` in `src/player.js`): 5 m on foot, 6 on the board and bike, 6.5 swinging, 7.5 gliding. Neither the wheel nor the speed changes it. It still comes closer when a wall is
  in the way. Speed shows as a slightly wider view, which "Speed effects" turns off.
- **Board** (`roll()`): each push in a row is stronger than the last. About 23 m/s on the flat (it was 13) after some 15 pushes, 17 up College Avenue, 32 at the very most downhill. Rolling
  down a hill no longer slows you when you let go.
- **Held tricks** (`stretch()` in `src/ride.js`, used by the board and by flips on foot): the middle of a trick repeats while Space is held and there is air left to land it, so it always
  finishes in time. A full charged ollie gives a 720 or a triple kickflip, a higher drop more. Grabs are held longer instead. `title()` names the result.
- A second jump never cuts a rise short: it used to slow a charged jump down.

## Round 12: cars, falls, clean roads, real running, a new character

- **Asked for:** fewer, better cars that are there on time; a fall when you hit one, off the board too; simple crisp roads instead of accurate ones; running that finally looks right; a character with hair
  that moves and more unusual outfits (lateforclassgame.com as inspiration, nothing copied). The other students stay as they are, which also sets friends apart from them later.
- **Cars** (`src/carmodel.js`, `src/cars.js`): sedan, SUV, pickup, hatchback; about 1,400 triangles close by, 440 from a distance with the same outline and colours. Parked cars at about 0.4 of before, traffic
  14 instead of 26 (8 on phones). Blocks are made in every direction before they are in view: no parked car first shows closer than 296 m. Drivers need .35 s to see you and give way at junctions.
- **Falls** (`down` in `src/player.js`, `fallen()` in `src/anim.js`): `push()` in `src/collide.js` reports how fast you and a car came together. Over 4.2 m/s you fall, or over 2.5 if the car was moving. Walking never
  does it. The board flies off and returns to the pack. Only boxes with a speed (index 9 and 10) are cars: bikes and racks just stop you.
- **Roads** (`src/roads.js`, `src/ground.js`, `src/marks.js`): `tidy()` straightens the mapped lines and gives them standard widths before anything reads them. Edges, kerbs, sidewalks and the yellow line come from a
  picture of distances (1 m a pixel) that the shader cuts, so they are sharp at any zoom. Parking lines, crossings, stop lines and joints are flat strips in one draw call. Street parking has no marks: they looked lost.
- **Running** (`src/gait.js`, made by `tools/build_gait.py`): real motion capture from CMU, clips 35_01 walk, 09_01 jog, 104_48 sprint. Joint angles stay as captured; three rounds of writing them by hand failed. 141_01 looks like a
  sprint but was recorded at half the stated frame rate.
  The captured sprint is only 4.2 m/s, so played at 9 it was a fast jog. The user asked for strides that open up, time in the air and a leg that folds more behind (example: newgrounds.com/art/view/pupup/run-studies).
  `gait()` now throws the hips in a true arc between steps and lets them sink on landing (about 9 cm in all jogging, 11 sprinting), `kick` lifts the heel and then the knee, and stride length does most of the work:
  174 steps a minute jogging, 202 sprinting (it was 212 and 252).
  The hands close into loose fists as the pace picks up (`fist()` in `src/rig.js`, asked for by the user) and open again at a walk.
- **Character** (`src/rig.js`, `src/hair.js`, `src/shape.js`): same 16 bones and one draw call. 8 tops, 6 bottoms, 3 shoes, 10 hairstyles. Hair is locks on a scalp; tips trail a spring that follows the head's movement and
  turning. Under a hat, hair is cut at height 1.70, so a new hat must sit there or lower.
- **Known:** frame time is as before on a desktop and about .5 ms more at phone quality, both measured on the laptop. Shoes sink a few centimetres into stairs. The backpack hides the jersey number. A skirt folds stiffly on the bike. Not yet tried on a real phone.

## Spots, 24 December 2026: softball field, sport courts, tennis courts
Three empty places the user pointed out south of the AS&RC. `src/sports.js` puts the map data right and draws the playing surfaces: one drawing per place, used both in the painted ground (far off, the map) and in a sharp picture laid over it within 230 m. The picture is drawn before the ground, so the ground hidden under it costs nothing. `src/softball.js` and `src/courts.js` hold what stands there.
- **Doris Robison Field**: plan from the user's 2026 aerial; looks from rpiathletics.com photos of March 2024, just after the rebuild (charcoal dugouts with red rails, red padded wall, white press box, RPI in the outfield). 2010 photos only for the scoreboard and the brick wing of the pool building, now a long grey gable with a chimney. Guessed: the three red strips are batting cages and a bullpen; the scoreboard still looks as in 2010. The backstop net is left out (poles and top cable only), because it hid the field.
- **Mueller Center Sport Courts**, on the old Warren Hall Lot: layout measured from the user's drone photo by flattening it to a plan. Guessed: the south-west gate, and which direction some lamp heads face.
- **Sharp tennis courts**: six courts at their mapped positions, colours from the user's aerial; nets, fence, benches and shed from 2010 photos on rpiathletics.com.
- Fences: rail kind 3 is chain link (diamonds close to, a faint veil further off).

## Spot, 24 December 2026: the Freshman Hill fountain
`src/fountain.js`, in the bank behind Commons Dining Hall. Built from the user's photo: a long low wall of thin grey stone, a higher wall with a pale cap, a slate pillar at its east end, a round bush, a yellow-green hedge and a picnic table. Sizes scaled from the table (1.8 m). The Polytechnic (2005-2007) describes an upper basin and a waterfall behind Commons and calls it the Haviland fountain; the label on the map uses the user's name for it. Guessed: how the water falls (it isn't clear in the photo), the back, and the exact position, which follows the step in the ground. Cost: one draw call, about 660 triangles, hidden beyond 150 m. Stone pattern `PAT.ledge` is new in `kit.js`.

## Spot, 24 December 2026: the walkway from the Darrin Center to the Jonsson Center, closed for work
`src/works.js`. The Darrin end copies a photo by a student: a 1.8 m fence with black screening (the chain link is left out: the user wanted it less detailed), orange feet, a slim cone with "WALK PATH TO DCC/JEC" and an arrow to the stair down to the court, which is the way round. The yellow and black tape was asked for by the user and is not in the photo.
Background: The Polytechnic's February 2026 interviews with Mark Hampton (JEC Bridge repairs went deeper than expected and were delayed by the cold; this walkway, its "twin", was to be closed after graduation and replaced over the summer) and RPI's notice of a new DCC stairway craned in on 24 November 2026. No source gives a reopening date.
Guessed: the Jonsson end (orange mesh, "Bridge closed" sign) and everything between the fences. The tall fence stops you unless you jump; the orange mesh is low enough that the player climbs it by themselves, as with any parapet. Rail kind 4 is orange safety mesh. When it reopens, take `WORKS` out of `src/campus.js`.

## Visitor counter, 24 December 2026
"1,204 visitors · 3 online" on the title screen and in the menu, and a small, faint "3 online" by the clock in the game. `src/visitors.js` asks `api/players.js` (a Vercel function), which keeps the numbers in an Upstash Redis store. A visitor is a browser, counted once; 505 earlier visitors were added from Vercel Analytics. Online means a page in view, heard from in the last five minutes; it asks every three.
No personal data: a total and one random number per browser, dropped after five minutes. Without the store, or offline, the line stays empty. Work on localhost isn't counted (`?count` turns it on), and test copies of the site on Vercel keep a separate count. Hidden on the title screen of a phone held sideways, where it pushed the map credit off the page.
