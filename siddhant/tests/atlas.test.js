import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { initialView, navigation } from '../src/ui/selection.js';
import { startRevolution } from '../src/map/orbit.js';
import { destination, pitchFor } from '../src/map/camera.js';
import { replacementId, modelAnchors } from '../src/three/footprints.js';
import { offsetMeters, bankElevation } from '../src/three/ground.js';
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
test('each catalog resolves the same layout after reordering', () => {
  const files = readdirSync(new URL('../src/data/', import.meta.url))
    .filter((p) => p.endsWith('.json'))
    .reverse();
  assert.equal(files.length, 7);
  for (const file of files) {
    const site = read('../src/data/' + file);
    assert.equal(site.id + '.json', file);
    assert.ok(site.location[0] > 85 && site.location[1] > 27);
    assert.ok(site.description && site.nepaliName);
    assert.ok(read('../src/three/layouts/' + site.id + '.json').parts.length);
    assert.equal(new Set(site.places.map((p) => p.id)).size, site.places.length);
  }
});
test('navigation retains site, exits place before site, and restores auto on home', () => {
  let v = navigation(initialView, { type: 'site', id: 'pashupatinath' });
  v = navigation(v, { type: 'place', id: 'west-gate' });
  v = navigation(v, { type: 'mode', value: '2d' });
  assert.equal(v.placeId, 'west-gate');
  assert.equal(navigation(v, { type: 'back' }).siteId, 'pashupatinath');
  assert.deepEqual(navigation(v, { type: 'home' }), initialView);
});
test('auto tilt rises and falls with zoom, manual modes remain fixed', () => {
  assert.equal(pitchFor('auto', 11), 0);
  assert.equal(pitchFor('auto', 18), 60);
  assert.ok(Math.abs(pitchFor('auto', 14.3) - 30) < 1e-8);
  assert.equal(pitchFor('2d', 18), 0);
  assert.equal(pitchFor('3d', 11), 60);
});
test('hide only identified complete solid footprints within the loaded model', () => {
  const ll = [85.34865, 27.71065],
    ring = [
      [-2, -2],
      [2, -2],
      [2, 2],
      [-2, 2],
      [-2, -2],
    ].map(([x, y]) => offsetMeters(ll, x, y));
  const anchors = modelAnchors([['pashupatiTemple', 0, 0]], ll);
  const feature = { id: 42, geometry: { type: 'Polygon', coordinates: [ring] } };
  assert.equal(replacementId(feature, anchors), 42);
  assert.equal(replacementId({ ...feature, id: undefined }, anchors), null);
  assert.equal(
    replacementId(
      { ...feature, geometry: { type: 'Polygon', coordinates: [ring, ring] } },
      anchors,
    ),
    null,
  );
  assert.equal(
    replacementId(
      { ...feature, geometry: { type: 'MultiPolygon', coordinates: [[ring], [ring]] } },
      anchors,
    ),
    null,
  );
  assert.equal(replacementId(feature, []), null);
});
test('bridge deck uses bank elevation and ghat steps clear the lower ground', () => {
  const origin = [85.34, 27.71],
    elev = ([lng]) => (lng < origin[0] ? 100 : 99);
  assert.equal(bankElevation(['bridge', 0, 0, 20, 3, 0], origin, elev), 100);
  assert.equal(bankElevation(['ghat', 0, 0, 36, 6, 2, 0], origin, elev), 103.5);
});

test('hilltop shots keep the monument as their target and fit the actual viewport', () => {
  for (const id of ['swayambhunath', 'changu-narayan']) {
    const site = read('../src/data/' + id + '.json');
    const small = destination(site, null, '3d', { width: 405, height: 270 }, 1610);
    const wide = destination(site, null, 'auto', { width: 1280, height: 800 }, 1610);
    assert.deepEqual(small.center, site.location);
    assert.equal(small.elevation, 1610);
    assert.ok(wide.zoom > small.zoom);
    assert.equal(small.pitch, 48);
    assert.equal(destination(site, null, '2d', { width: 600, height: 600 }, null).pitch, 0);
  }
});
test('orbit completes a full turn and can be cancelled between frames', () => {
  let next,
    done = 0,
    stopped = 0;
  const angles = [];
  const clock = {
    duration: 100,
    request: (cb) => {
      next = cb;
      return 1;
    },
    cancel: () => stopped++,
  };
  startRevolution(
    (d) => angles.push(d),
    () => done++,
    clock,
  );
  for (const t of [0, 25, 50, 75, 100]) next(t);
  assert.equal(angles[0], 0);
  assert.equal(angles.at(-1), 360);
  assert.equal(done, 1);
  const end = startRevolution(
    (d) => angles.push(d),
    () => done++,
    clock,
  );
  next(200);
  end();
  next(250);
  assert.equal(angles.at(-1), 0);
  assert.equal(stopped, 1);
  assert.equal(done, 1);
});
