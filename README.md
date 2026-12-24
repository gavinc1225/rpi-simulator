# RPI Simulator

An unofficial, walkable RPI on a fall evening. Plain ES modules and a vendored three.js: no build step.

    python3 tools/serve.py 5390     # then open http://127.0.0.1:5390/

WASD walk, Shift sprint, Space jump (again in the air: flip), hold C and let go for a big jump, hold the left mouse button or R to swing, X glider,
Shift beside a wall in the air to run along it, B skateboard (Shift pushes, Space twice is a random trick, hold it for more turns), E enter a building or take a bike from a bike rack (B gets off), M map, H controls. Every key can be changed in Menu > Controls. On phones: left thumb
walks, right thumb looks, buttons for the rest. Stuck? Menu, then Reset character.

- `DESIGN.md` the brief and the decisions. `src/styles.js` every building's materials, and whether a photo of it was seen.
- `tools/build_world.py <rawdir>` rebuilds `data/` from OpenStreetMap, USGS elevation and LiDAR.
- Then, in this order (work on a copy of `data/world.json.gz`, the running game reads it live): `tools/add_outlines.py` adds the buildings OpenStreetMap lacks, `tools/build_houses.py` adds year, class, floor area and roof colour from public records, `tools/build_cars.py` lays out parking bays and curb spots. Each file's header says what it needs.
- `src/interior.js` (Voorhees Computing Center), `src/gym.js` (Mueller Center) and `src/rink.js` (Houston Field House, with a hockey game on) are the buildings you can enter; the list is `rooms` in `src/main.js`, and each is built the first time someone walks in.
- The stamp passport (J): `src/stamps.js` holds the eight stamps (place, task, story, sources, photo credit), `src/passport.js` watches for them and draws the booklet, `src/keepsakes.js` adds the ballot table and the joke cables, `img/stamps/` the photos with their `CREDITS.md`. Stamps are saved in the visitor's browser only.
- The title screen (`src/sheet.js`, `css/sheet.css`) is a red blueprint of the campus that a pen plotter draws while the game loads. `tools/build_plan.py` makes the drawing, `img/plan.svg`, from `data/`; run it again when the map data changes. The history notes are the `NOTES` list; their sources are below.
- `TOUR.md` where the walking-tour video is, minute by minute; `tools/tour.json` + `tools/tour_check.js` put the game's camera at the same spots.
- `?q=low|medium|high` forces a quality level, `?debug` exposes `window.game`.

Live at https://rpi-simulator.vercel.app. Vercel publishes every push to `main` (static, nothing to build; `.vercelignore` lists what stays off the site), and gives other branches their own preview address.

## Credits and licences

- Walking and running: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, funded by NSF EIA-0196217), turned into `src/gait.js` by `tools/build_gait.py`.
- Stamp photos: Wikimedia Commons, credited one by one in `img/stamps/CREDITS.md` and beside each photo in the game.
- History notes on the title screen: [RPI Archives](https://archives.rpi.edu/institute-history) and its [timeline](https://archives.rpi.edu/institute-history/timeline-rpi-history) (1824, 1835, 1850, 1893, 1907), [Greene Building](https://archives.rpi.edu/institute-history/building-histories/greene-building) (1931), [Wikipedia on RPI](https://en.wikipedia.org/wiki/Rensselaer_Polytechnic_Institute) ("oldest technological university in the English-speaking world", first civil engineering degrees in the US), [Washington Roebling](https://en.wikipedia.org/wiki/Washington_Roebling) (1883), [RPI News](https://news.rpi.edu/2024/04/05/rensselaer-polytechnic-institute-and-ibm-unveil-worlds-first-ibm-quantum-system-one) (2024). Sizes of the [bridge](https://en.wikipedia.org/wiki/Brooklyn_Bridge) and the [wheel](https://www.guinnessworldrecords.com/world-records/first-ferris-wheel/).
- Lettering: Routed Gothic by Darren Embry (SIL OFL, `vendor/drafting-LICENSE.md`), cut down to the letters used and renamed "GH Drafting" as its licence asks.
- Extra building outlines: Microsoft Global ML Building Footprints, ODbL. Property facts (no owners): New York State tax parcels. Aerial photo colours: NYS orthoimagery 2024.
Map data © OpenStreetMap contributors (ODbL; `data/world.json.gz` is a derived database under the same licence). Elevation and LiDAR: USGS 3DEP
(public domain). Font: Alegreya Sans (SIL OFL). three.js and parts of the campus toolkit: MIT. Not affiliated with Rensselaer.
