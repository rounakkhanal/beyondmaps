# Kathmandu Valley Atlas · Phased delivery

## Map presentation and camera revision

1. Restore valley relief. Reinstate the earlier atlas's DEM hillshade, warm directional light, sky and 1.2× terrain. Display neighborhood buildings progressively during the approach.
2. Give the map the screen. Add independent guide collapse, theatre and native fullscreen controls. Keep site switching, home, camera rotation and tour controls reachable with the guide closed. Restore the previous layout on exit.
3. Frame each monument. Set a footprint-based viewing distance per site, sample ground elevation, and use the actual map viewport for selection, tour and resize. Check the two hilltop anchors and cancel camera corrections on user input.
4. Implement one cancellable 360° aerial pass. Keep the selected site at the pivot, support manual rotation, and stop automatic movement on interaction or site change. Verify the controls, camera targets and build in the packaged preview.

### Implementation and acceptance

The live map now initializes shaded relief at the valley overview and fades native building height and opacity over zoom levels 13.5–15.7. The landmark renderer applies a matching vertical reveal during the approach. The visual settings follow the earlier atlas, including separate hillshade and terrain tile sources.

Each site has an editable framing span in metres and a pitch. Selection, tours, reframe and 360° orbit share the same target. A late elevation sample can correct a locked landing, and user gestures release that lock. The two hilltop sites use a 48° approach. Swayambhunath is anchored to the mapped main structure and Changu Narayan to the temple coordinates. [Swayambhunath map feature](https://mapcarta.com/32899366) · [Changu Narayan reference](https://en.wikipedia.org/wiki/Changu_Narayan_Temple)

The theatre and fullscreen views retain the site selector, zoom, rotation, reframe, home, tour and orbit controls. The entire guide can be closed, including on a phone. All seven local site studies support an explicit orbit when live services are unavailable.

The release check includes seven unit tests, real browser fullscreen entry and exit at 1280 × 800 and 390 × 844, panel restoration, manual interruption, a timed tour arrival and a complete 18-second orbit. Camera and terrain event tests use a simulated provider. An attempt to render the real provider from this workstation returned unavailable. Visual inspection of streamed hills and final physical-device framing remains a field check.

## Phase 1 — Establish the editable project

**Implemented and checked.** The v4 snapshot is the comparison baseline. The active app uses React and Vite. Each of the seven sites has its own visitor record, permanent ID and model layout. Presentation, map controls, terrain placement and mesh construction are separate modules. The catalog test reverses the input order and resolves every layout by ID. Patan's copy lives in `src/data/patan-durbar.json`.

The workspace blocked creation of the Git metadata directory. The source archive includes the v4 snapshot, package lockfile and editable project. Git history has not been initialized.

## Phase 2 — Complete the visitor journey

**Implemented and checked locally.** Visitors can select any of the seven sites before the live map is available. Site, place and camera mode are shared between the guide and map. Retrying the provider preserves selection. Auto, 2D and 3D have explicit controls. The responsive guide supports keyboard navigation, focused headings, Escape, and restoration of focus. Reduced motion uses immediate camera changes and disables the tour orbit.

Browser checks covered Patan → retry, Pashupatinath → West Gate → back, return to the valley, and the three local model views. A controlled provider verified that the live camera receives Patan's actual coordinates after recovery and restores the prior valley camera when the visitor closes the site.

## Phase 3 — Refine the 3D benchmark

**Implementation complete; field comparison pending.** The live renderer loads the nearby or selected model on demand. It retains the detailed original temple meshes, satellite shrines and forest. City buildings stay in the native vector layer. A rendered landmark can suppress a matching simple footprint with a stable feature ID. Courtyard holes and multi-part buildings stay in the native layer. Bridges use their two bank elevations and ghat steps use separate landward and waterside samples. Geometry and material resources are released when their owning scene is removed.

The local Pashupatinath study provides three repeatable views. It uses a simplified representation with the same main layout and can be rotated without a GPU map or network. The study shows two gilded roofs, riverside steps, bridges and the shrine row. Published references describe the two-tier pagoda and riverside ghats. The offline view is illustrative. Locally verified reference photos and a connected terrain run are still needed to judge scale, river alignment and ground contact. [Kathmandu Valley World Heritage property report](https://whc.unesco.org/document/180606#page=101) · [Nepal Tourism Board](https://ntb.gov.np/en/pashupatinath)

## Phase 4 — Verify and package

**Build and local regression checks passed.** The ZIP includes source, a prebuilt demo, test scripts, this plan and launch instructions. Vite serves the application entry and the optional 3D runtime through their development URLs. Both development and production reference the pinned Three.js distribution. Five Node tests cover catalog identity, navigation, camera pitch, building replacement and terrain placement. Headless Edge exercised the built app at two viewport sizes with external requests blocked. A separate attempt to load the real street provider returned unavailable from the test environment.

| Local measurement | 1280 × 800 | 390 × 844 |
| --- | ---: | ---: |
| DOM content loaded after navigation | 304 ms | 94 ms |
| Local 3D rotation to second animation frame, p95 of 20 actions | 36 ms | 33 ms |

Both runs used the same Windows host and headless Edge with GPU acceleration disabled. The narrow run followed the desktop run and could reuse cached assets. DOM timing measures document startup. Rotation timing includes two frame callbacks and measures the offline architectural study. Physical-phone GPU and network performance remain unmeasured.

### On-site acceptance

1. On the presentation laptop and a representative phone, start at the valley extent with an empty cache. Record first usable street-map time and time to Pashupatinath's first rendered model.
2. Repeat the same orbit at Pashupatinath using a browser performance trace. Check frame times, landmark stability on zoom, courtyard openings, and building overlap at the temple.
3. Compare the roofline, riverbank and ghat views with locally verified photographs. Record discrepancies in the corresponding site's layout or visitor record.
