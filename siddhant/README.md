# Kathmandu Valley Heritage Atlas

## Run the demo

Extract the project, open a terminal in the folder containing `package.json`, and run the following command with Node.js installed.

```sh
npm start
```

Open [localhost:4173](http://localhost:4173). The included production build runs without installing dependencies. A static web server can also serve the contents of `dist/`.

The map opens with the guide collapsed. Choose a site from the map or the site selector. **Guide** opens visitor information. **Theatre** (T) expands the map inside the page. **Fullscreen** (F) expands the player to the display. Desktop F11 also works through the browser. Exiting a presentation view restores the previous guide layout.

**Try the aerial view.** Select Swayambhunath or Changu Narayan, let the camera settle and press **360° orbit** for one 18-second pass. Use the curved arrows for a manual turn, the bullseye to reframe, and the home button for the valley. The tour pauses at each destination before advancing. Direct map interaction stops the tour or orbit.

The connected map uses hillshaded elevation tiles, atmospheric sky and progressively rising building extrusions. If map services are unavailable, selecting a site opens a local architectural study. All seven studies support rotation and orbit. Pashupatinath also has Roofline, Riverbank and Ghats presets. **Map** returns to the coordinate view. Online hills and streets require internet access.

## Edit the source

Use Node.js 22.12+ or a newer supported LTS release for development. The delivered build was tested on Node.js 26.

```sh
npm ci
npm run dev
```

| Edit | Location |
| --- | --- |
| Patan text, coordinates, visitor notes and verification status | `src/data/patan-durbar.json` |
| Order of sites in the guide | `src/data/sites.js` |
| Site and viewpoint selection | `src/ui/selection.js` |
| Desktop and mobile layout | `src/main.jsx`, `src/ui/`, `src/styles.css` |
| Zoom-to-tilt curve and valley extent | `src/map/camera.js` |
| Street map, elevation and camera transitions | `src/map/street.js` |
| Placement of buildings inside a landmark | `src/three/layouts/<site-id>.json` |
| Detailed landmark geometry, materials and placement on terrain | `src/three/architecture.js`, `materials.js`, `heritage.js`, `ground.js` |
| Offline Pashupatinath study and its preset views | `src/three/study.js` |

Geographic coordinates use longitude, latitude. Layout coordinates use metres east and north of the site's anchor. Preserve stable site and place IDs when renaming a landmark. The visitor records retain the v4 descriptions and are marked for local review. Current opening hours, fees and access guidance need review by the content team.

## Build and verify

```sh
npm test
npm run build
node scripts/browser-smoke.mjs
```

The browser regression uses desktop Edge on Windows. Set `BROWSER_EXE` to a Chromium-based browser executable on another system. The regression blocks external requests, exercises the built app and uses a controlled street-map fixture for the recovery case. Set `ATLAS_LIVE_CHECK=1` to try the actual provider afterward. The benchmark records local model interaction latency. The Performance timeline exposes `atlas-street-ready` and `atlas-landmark-<site-id>` for measuring a connected run.

The v4 HTML snapshot is included for comparison. Implementation and field-validation status are recorded in [plan.md](plan.md).
