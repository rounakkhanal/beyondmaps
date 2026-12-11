import * as THREE from './runtime.js';
import { RoomEnvironment } from './runtime.js';
import { offsetMeters, bankElevation } from './ground.js';
import { sites } from '../data/sites.js';
import { createMaterialLibrary } from './materials.js';
import { buildSiteGroup } from './architecture.js';
import { buildForest } from './forest.js';
import { modelAnchors, replacementId } from './footprints.js';

const layouts = import.meta.glob('./layouts/*.json', { import: 'default' });
const distance = (a, b) =>
  Math.hypot((a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180), a[1] - b[1]) * 111320;
function usesLegacyFilter(filter) {
  if (!Array.isArray(filter)) return false;
  if (['any', 'all', 'none'].includes(filter[0])) return filter.slice(1).some(usesLegacyFilter);
  return (
    ['==', '!=', '>', '<', '<=', '>=', 'in', '!in', '!has'].includes(filter[0]) &&
    typeof filter[1] === 'string'
  );
}
function freeGeometry(root) {
  root?.traverse((object) => object.geometry?.dispose());
}
export function createHeritageLayer(map, engine, buildings, notify) {
  const scene = new THREE.Scene(),
    camera = new THREE.Camera();
  const localMatrix = new THREE.Matrix4(),
    axes = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const scaleVector = new THREE.Vector3();
  const originalFilters = new Map(buildings.map((id) => [id, map.getFilter(id) ?? null]));
  let renderer, materials, environment, activeSite, layout, model, forest, origin;
  let enabled = false,
    version = 0,
    dead = false,
    painted = false,
    scheduled = false,
    needsElevation = true;
  let groups = [],
    anchors = [],
    filterKeys = new Map(),
    lastElevation = 0;
  let idleHandle = null;
  function cancelWork() {
    if (idleHandle !== null) {
      if (window.cancelIdleCallback) window.cancelIdleCallback(idleHandle);
      else clearTimeout(idleHandle);
      idleHandle = null;
    }
  }
  function schedule(fn) {
    const run = () => {
      idleHandle = null;
      if (!dead) fn();
    };
    idleHandle = window.requestIdleCallback
      ? requestIdleCallback(run, { timeout: 350 })
      : setTimeout(run, 24);
  }
  function restore() {
    for (const [id, base] of originalFilters)
      if (filterKeys.has(id) && map.getLayer(id)) map.setFilter(id, base);
    filterKeys.clear();
  }
  function clear() {
    cancelWork();
    restore();
    for (const g of groups) {
      scene.remove(g.mesh);
      freeGeometry(g.mesh);
    }
    groups = [];
    anchors = [];
    painted = false;
    forest = null;
    model = null;
    layout = null;
    origin = null;
  }
  function matchBuildings() {
    scheduled = false;
    if (!painted || !enabled || dead) return;
    for (const [id, base] of originalFilters) {
      const layer = map.getLayer(id);
      if (!layer) continue;
      const raw = map.querySourceFeatures(layer.source, {
        sourceLayer: layer.sourceLayer || layer['source-layer'] || 'building',
      });
      const ids = [
        ...new Set(raw.map((f) => replacementId(f, anchors)).filter((v) => v !== null)),
      ].sort();
      const key = JSON.stringify(ids);
      if ((filterKeys.get(id) || '[]') === key) continue;
      const exclude = usesLegacyFilter(base)
        ? ['!in', '$id', ...ids]
        : ['!', ['in', ['id'], ['literal', ids]]];
      map.setFilter(id, ids.length ? (base ? ['all', base, exclude] : exclude) : base);
      filterKeys.set(id, key);
    }
  }
  function queueMatch() {
    if (scheduled || !painted) return;
    scheduled = true;
    queueMicrotask(matchBuildings);
  }
  function attach(mesh, location, bankPart = null) {
    scene.add(mesh);
    groups.push({ mesh, location, bankPart });
    needsElevation = true;
    map.triggerRepaint();
  }
  async function loadSite(site) {
    const token = ++version;
    clear();
    activeSite = site;
    if (!site) return;
    try {
      const spec = await layouts['./layouts/' + site.id + '.json']();
      if (dead || version !== token) return;
      layout = spec;
      const banks = spec.parts.filter((p) => p[0] === 'bridge' || p[0] === 'ghat');
      model = buildSiteGroup(
        spec.parts.filter((p) => !banks.includes(p)),
        materials,
      );
      attach(model, site.location);
      for (const part of banks) {
        const [type, east, north, ...dims] = part;
        const mesh = buildSiteGroup([[type, 0, 0, ...dims]], materials);
        attach(mesh, offsetMeters(site.location, east, north), part);
      }
      anchors = modelAnchors(spec.parts, site.location);
      let index = 0;
      function next() {
        if (version !== token || dead || index >= spec.satellites.length) return;
        const satellite = spec.satellites[index++];
        attach(buildSiteGroup(satellite.parts, materials), satellite.location);
        if (index < spec.satellites.length) schedule(next);
      }
      if (spec.satellites.length) schedule(next);
    } catch {
      if (token === version) {
        clear();
        notify('Landmark model unavailable');
      }
    }
  }
  function updateElevation() {
    origin = engine.MercatorCoordinate.fromLngLat(
      activeSite.location,
      map.queryTerrainElevation(activeSite.location) ?? 0,
    );
    const scale = origin.meterInMercatorCoordinateUnits();
    for (const { mesh, location, bankPart } of groups) {
      const elevation = bankPart
        ? bankElevation(bankPart, location, (ll) => map.queryTerrainElevation(ll))
        : (map.queryTerrainElevation(location) ?? 0);
      const pos = engine.MercatorCoordinate.fromLngLat(location, elevation);
      mesh.position.set(
        (pos.x - origin.x) / scale,
        (pos.z - origin.z) / scale,
        (pos.y - origin.y) / scale,
      );
    }
    needsElevation = false;
    lastElevation = performance.now();
  }
  function addForest() {
    if (
      !enabled ||
      !layout ||
      activeSite.id !== 'pashupatinath' ||
      forest ||
      map.getZoom() < 16 ||
      map.queryTerrainElevation(activeSite.location) == null
    )
      return;
    forest = buildForest(map, activeSite.location, materials, layout.exclusionZones);
    if (forest) attach(forest, activeSite.location);
  }
  return {
    id: 'heritage-models',
    type: 'custom',
    renderingMode: '3d',
    onAdd(_map, gl) {
      renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.98;
      const generator = new THREE.PMREMGenerator(renderer),
        room = new RoomEnvironment();
      environment = generator.fromScene(room, 0.04);
      scene.environment = environment.texture;
      room.dispose();
      generator.dispose();
      const sun = new THREE.DirectionalLight('#fff0d2', 1.85);
      sun.position.set(-78, 76, -59);
      const fill = new THREE.DirectionalLight('#c4d9ee', 0.32);
      fill.position.set(60, 38, 45);
      scene.add(fill);
      scene.add(sun, new THREE.HemisphereLight('#d4e4ee', '#594e37', 0.7));
      materials = createMaterialLibrary();
      camera.matrixAutoUpdate = false;
    },
    refresh(on, selected) {
      enabled = on && map.getZoom() >= 14;
      const center = map.getCenter().toArray();
      const nearest =
        selected ||
        sites.reduce((a, b) =>
          distance(a.location, center) < distance(b.location, center) ? a : b,
        );
      const wanted = enabled && distance(nearest.location, center) < 3000 ? nearest : null;
      if (activeSite?.id !== wanted?.id) loadSite(wanted);
      if (wanted && painted && !map.isMoving()) {
        queueMatch();
        addForest();
      }
      map.triggerRepaint();
    },
    terrainChanged() {
      needsElevation = true;
      addForest();
      map.triggerRepaint();
    },
    render(_gl, options) {
      if (!enabled || !model || map.getPitch() < 1 || map.getZoom() < 13.9) return;
      if (needsElevation || performance.now() - lastElevation > 1500) updateElevation();
      const scale = origin.meterInMercatorCoordinateUnits();
      localMatrix
        .makeTranslation(origin.x, origin.y, origin.z)
        .scale(scaleVector.set(scale, -scale, scale))
        .multiply(axes);
      camera.projectionMatrix
        .fromArray(options.defaultProjectionData.mainMatrix)
        .multiply(localMatrix);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      const t = Math.min(1, Math.max(0.02, (map.getZoom() - 13.6) / 2));
      for (const { mesh } of groups) mesh.scale.y = t * t * (3 - 2 * t);
      renderer.resetState();
      renderer.render(scene, camera);
      if (!painted) {
        painted = true;
        performance.mark('atlas-landmark-' + activeSite.id);
        notify('');
        queueMatch();
        queueMicrotask(() => {
          if (!dead) addForest();
        });
      }
    },
    onRemove() {
      dead = true;
      version++;
      clear();
      const textures = new Set();
      for (const mat of Object.values(materials || {})) {
        for (const v of Object.values(mat)) if (v?.isTexture) textures.add(v);
        mat.dispose();
      }
      textures.forEach((t) => t.dispose());
      environment?.dispose();
      renderer?.dispose();
    },
  };
}
