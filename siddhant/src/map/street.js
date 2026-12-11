import { startRevolution } from './orbit.js';
import { addRelief, styleBuildings } from './relief.js';
import { sites } from '../data/sites.js';
import { destination, pitchFor, reducedMotion, valleyBounds } from './camera.js';

const distribution = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.0/dist/';
function loadEngine(signal) {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  if (!document.querySelector('#maplibre-css')) {
    const css = Object.assign(document.createElement('link'), {
      id: 'maplibre-css',
      rel: 'stylesheet',
      href: distribution + 'maplibre-gl.css',
    });
    document.head.append(css);
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const finish = (error) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      script.onload = null;
      script.onerror = null;
      script.remove();
      if (error) reject(error);
      else resolve(window.maplibregl);
    };
    const cancel = () => finish(new Error('Map request cancelled'));
    const timer = setTimeout(() => finish(new Error('Map engine unavailable')), 12000);
    script.onload = () => finish(window.maplibregl ? null : new Error('Map engine unavailable'));
    script.onerror = () => finish(new Error('Map engine unavailable'));
    signal.addEventListener('abort', cancel, { once: true });
    script.src = distribution + 'maplibre-gl.js';
    document.head.append(script);
  });
}

export async function createStreetMap(container, hooks) {
  const engine = await loadEngine(hooks.signal);
  if (hooks.signal.aborted) return;
  let mode = 'auto',
    site = null,
    place = null,
    previous = null,
    ready = false,
    disposed = false;
  let importing = false,
    sceneFailed = false,
    scene = null,
    retrySceneAt = 0;
  const map = new engine.Map({
    container,
    style: 'https://tiles.openfreemap.org/styles/liberty',
    bounds: valleyBounds,
    fitBoundsOptions: { padding: 20 },
    maxBounds: [
      [85, 27.4],
      [85.7, 27.95],
    ],
    maxPitch: 68,
    pixelRatio: Math.min(devicePixelRatio, 1.75),
    attributionControl: { compact: true },
    transformCameraUpdate: (next) =>
      mode === 'auto' && !site ? { pitch: pitchFor(mode, next.zoom) } : {},
  });
  const markers = [];
  const cleanMarkers = () => {
    for (const m of markers.splice(0)) m.remove();
  };
  function showMarkers() {
    cleanMarkers();
    const local = site && site.places.length > 0;
    (local ? site.places : sites).forEach((item, i) => {
      const button = document.createElement('button');
      button.className = 'live-pin';
      button.textContent = i + 1;
      button.title = item.name;
      button.setAttribute('aria-label', item.name);
      button.classList.toggle('active', item.id === (local ? place?.id : site?.id));
      button.onclick = (e) => {
        e.stopPropagation();
        if (local) hooks.onPlace(item.id);
        else hooks.onSite(item.id);
      };
      markers.push(new engine.Marker({ element: button }).setLngLat(item.location).addTo(map));
    });
  }
  const timeout = setTimeout(() => {
    if (!ready && !disposed) hooks.onStatus('offline');
  }, 14000);
  let locked = false,
    flight = false,
    adjusting = false,
    ground = null,
    pendingFrame = 0;
  let cancelOrbit = null,
    orbitTimer = 0,
    orbitActive = false,
    tourPanning = false;
  function stopTourMotion() {
    clearTimeout(orbitTimer);
    if (tourPanning) {
      tourPanning = false;
      map.stop();
    }
  }
  function stopOrbit() {
    stopTourMotion();
    cancelOrbit?.();
    cancelOrbit = null;
    if (orbitActive) {
      orbitActive = false;
      hooks.onOrbit(false);
    }
  }
  function userInput() {
    locked = false;
    flight = false;
    stopOrbit();
    hooks.onInteraction();
  }
  const resettle = () => {
    if (!disposed && locked && site && !flight && !orbitActive) settle(true);
  };
  const resize = new ResizeObserver(() => {
    map.resize();
    cancelAnimationFrame(pendingFrame);
    pendingFrame = requestAnimationFrame(resettle);
  });
  resize.observe(container);
  for (const event of ['pointerdown', 'wheel', 'keydown'])
    container.addEventListener(event, userInput, { passive: true });
  map.on('movestart', (e) => {
    if (e.originalEvent) userInput();
  });
  function maybeReveal() {
    if (ready || !map.getStyle()?.layers?.length) return;
    const visible = map
      .queryRenderedFeatures()
      .some((f) => f.layer?.source && f.layer.type !== 'background');
    if (!visible) return;
    ready = true;
    clearTimeout(timeout);
    map.off('render', maybeReveal);
    performance.mark('atlas-street-ready');
    hooks.onStatus('ready');
    showMarkers();
    updateScene();
  }
  map.on('render', maybeReveal);
  map.on('error', (e) => {
    if (!ready && !map.getStyle()?.layers?.length) hooks.onStatus('offline');
  });
  map.on('webglcontextlost', () => {
    ready = false;
    hooks.onStatus('offline');
  });
  map.on('webglcontextrestored', () => map.on('render', maybeReveal));
  const extrusions = [];
  map.on('style.load', () => {
    try {
      addRelief(map);
    } catch {
      hooks.onScene('Terrain unavailable');
    }
    for (const layer of map.getStyle().layers || []) {
      if (layer.type === 'fill-extrusion') {
        extrusions.push(layer.id);
        map.setLayoutProperty(layer.id, 'visibility', 'none');
      }
    }
    if (!extrusions.length) {
      const sources = map.getStyle().sources;
      const source = Object.keys(sources).find((key) => sources[key].type === 'vector');
      if (source) {
        const id = 'atlas-buildings';
        map.addLayer(
          {
            id,
            type: 'fill-extrusion',
            source,
            'source-layer': 'building',
            minzoom: 14,
            layout: { visibility: 'none' },
            paint: {
              'fill-extrusion-color': '#cbbda3',
              'fill-extrusion-height': ['to-number', ['get', 'render_height'], 8],
              'fill-extrusion-base': ['to-number', ['get', 'render_min_height'], 0],
            },
          },
          map.getStyle().layers.find((l) => l.type === 'symbol')?.id,
        );
        extrusions.push(id);
      }
    }
    for (const id of extrusions) styleBuildings(map, id);
  });
  let showBuildings = false;
  async function updateScene() {
    if (!ready || disposed) return;
    const enabled = mode !== '2d' && map.getPitch() > 1;
    if (enabled !== showBuildings) {
      showBuildings = enabled;
      for (const id of extrusions)
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', enabled ? 'visible' : 'none');
    }
    scene?.refresh(enabled, site);
    if (
      !enabled ||
      (!site && map.getZoom() < 13.6) ||
      importing ||
      scene ||
      (sceneFailed && performance.now() < retrySceneAt)
    )
      return;
    importing = true;
    try {
      const { createHeritageLayer } = await import('../three/heritage.js');
      if (disposed) return;
      scene = createHeritageLayer(map, engine, extrusions, hooks.onScene);
      map.addLayer(scene, map.getStyle().layers.find((l) => l.type === 'symbol')?.id);
      scene.refresh(mode !== '2d', site);
    } catch {
      scene = null;
      sceneFailed = true;
      retrySceneAt = performance.now() + 60000;
      hooks.onScene('Landmark models unavailable · Street map available');
    } finally {
      importing = false;
    }
  }
  let lastSceneUpdate = 0;
  map.on('move', () => {
    if (orbitActive || adjusting) return;
    if (performance.now() - lastSceneUpdate > 90) {
      lastSceneUpdate = performance.now();
      updateScene();
    }
  });
  function targetCamera() {
    const point = place?.location ?? site.location;
    const sample = map.queryTerrainElevation(point);
    return destination(
      site,
      place,
      mode,
      { width: container.clientWidth, height: container.clientHeight },
      sample,
    );
  }
  function settle(force = false) {
    if (!site || !locked || adjusting || orbitActive || flight) return;
    const camera = targetCamera();
    // Resolve a late DEM tile once it changes the target height; preserve the visitor's bearing.
    if (
      force ||
      (Number.isFinite(camera.elevation) &&
        (ground == null || Math.abs(camera.elevation - ground) > 1.5))
    ) {
      ground = camera.elevation;
      adjusting = true;
      try {
        map.jumpTo({ ...camera, bearing: map.getBearing() });
      } finally {
        adjusting = false;
      }
    }
  }
  map.on('moveend', () => {
    tourPanning = false;
    if (adjusting || orbitActive || disposed) return;
    const arrived = flight;
    flight = false;
    if (arrived && site && locked) {
      settle(true);
      hooks.onArrive(site.id);
    }
    updateScene();
  });
  map.on('sourcedata', (e) => {
    if (e.sourceId === 'atlas-dem' && e.sourceDataType !== 'metadata') {
      scene?.terrainChanged();
      settle();
    }
  });
  function travel() {
    stopOrbit();
    // End any previous flight before installing the next arrival handler state.
    flight = false;
    map.stop();
    locked = true;
    ground = null;
    const camera = targetCamera();
    flight = true;
    if (reducedMotion()) map.jumpTo(camera);
    else
      map.flyTo({ ...camera, duration: place ? 1000 : 1950, curve: 1.23, freezeElevation: false });
    if (!map.isMoving() && flight) {
      flight = false;
      settle(true);
      hooks.onArrive(site.id);
    }
  }
  function beginOrbit() {
    if (!site || disposed) return;
    stopOrbit();
    flight = false;
    map.stop();
    locked = true;
    const camera = targetCamera();
    const bearing = map.getBearing();
    // The orbit is explicitly started by the visitor. Automatic tour motion respects reduced motion.
    orbitActive = true;
    hooks.onOrbit(true);
    const paint = (degrees) => {
      if (!site || disposed) return;
      const sample = map.queryTerrainElevation(camera.center);
      map.jumpTo({
        ...camera,
        pitch: Math.max(45, camera.pitch),
        bearing: bearing + degrees,
        ...(Number.isFinite(sample) ? { elevation: sample } : {}),
      });
    };
    paint(0);
    cancelOrbit = startRevolution(paint, () => {
      stopOrbit();
      settle(true);
    });
  }
  return {
    tour(on) {
      stopTourMotion();
      if (on && !reducedMotion())
        orbitTimer = setTimeout(() => {
          if (!disposed && site && !flight && mode !== '2d' && !orbitActive) {
            tourPanning = true;
            map.easeTo({ bearing: map.getBearing() + 15, duration: 4600, easing: (t) => t });
          }
        }, 500);
    },
    orbit: beginOrbit,
    stopOrbit,
    rotate(degrees) {
      stopOrbit();
      flight = false;
      map.stop();
      map.easeTo({ bearing: map.getBearing() + degrees, duration: reducedMotion() ? 0 : 300 });
    },
    zoom(change) {
      userInput();
      map.zoomTo(map.getZoom() + change, { duration: reducedMotion() ? 0 : 280 });
    },
    reframe() {
      if (site) travel();
    },
    sync(nextSite, nextPlace, nextMode) {
      const changed = site?.id !== nextSite?.id || place?.id !== nextPlace?.id;
      const modeChanged = mode !== nextMode;
      if (!site && nextSite)
        previous = {
          center: map.getCenter(),
          zoom: map.getZoom(),
          pitch: map.getPitch(),
          bearing: map.getBearing(),
        };
      site = nextSite;
      place = nextPlace;
      mode = nextMode;
      if (changed) showMarkers();
      if (site && (changed || modeChanged)) travel();
      else if (!site && previous) {
        stopOrbit();
        locked = false;
        flight = false;
        const camera = previous;
        previous = null;
        map.easeTo({ ...camera, duration: reducedMotion() ? 0 : 800 });
      } else if (modeChanged)
        map.easeTo({ pitch: pitchFor(mode, map.getZoom()), duration: reducedMotion() ? 0 : 550 });
      updateScene();
    },
    reset() {
      stopOrbit();
      locked = false;
      flight = false;
      previous = null;
      site = null;
      place = null;
      mode = 'auto';
      showMarkers();
      map.fitBounds(valleyBounds, {
        padding: 20,
        bearing: 0,
        pitch: 0,
        duration: reducedMotion() ? 0 : 900,
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopOrbit();
      cancelAnimationFrame(pendingFrame);
      clearTimeout(timeout);
      resize.disconnect();
      for (const event of ['pointerdown', 'wheel', 'keydown'])
        container.removeEventListener(event, userInput);
      cleanMarkers();
      map.remove();
    },
  };
}
