// Real browser interactions with external requests blocked. No network connection required.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { serve } from './serve.mjs';

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const server = serve(0);
await once(server, 'listening');
console.log('Local preview listening');
const base = 'http://127.0.0.1:' + server.address().port;
const profile = await mkdtemp(path.join(tmpdir(), 'ktm-browser-'));
const browser = spawn(
  process.env.BROWSER_EXE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  [
    '--headless',
    '--disable-gpu',
    '--disable-background-networking',
    '--no-proxy-server',
    '--disable-renderer-backgrounding',
    '--no-first-run',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profile,
    'about:blank',
  ],
  { windowsHide: true, stdio: 'ignore' },
);
let ws;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    await delay(100);
    try {
      port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0];
    } catch {}
  }
  assert.ok(port, 'Browser debugger started');
  console.log('Browser started');
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  ws = new WebSocket(
    pages.find((p) => p.type === 'page' && p.url === 'about:blank').webSocketDebuggerUrl,
  );
  await once(ws, 'open');
  console.log('Browser debugger ready');
  const pending = new Map();
  let id = 0,
    allowFixture = false;
  const exceptions = [];
  const cmd = (method, params = {}) =>
    new Promise((res, rej) => {
      const key = ++id;
      const timer = setTimeout(() => rej(Error(method + ' timed out')), 25000);
      pending.set(key, {
        res: (v) => {
          clearTimeout(timer);
          res(v);
        },
        rej,
      });
      ws.send(JSON.stringify({ id: key, method, params }));
    });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) p.rej(Error(m.error.message));
      else p.res(m.result);
    }
    if (m.method === 'Runtime.exceptionThrown')
      exceptions.push(
        m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text,
      );
    if (m.method === 'Fetch.requestPaused') {
      const { requestId, request } = m.params;
      if (allowFixture && request.url.endsWith('/maplibre-gl.js')) {
        readFile(new URL('../tests/street-fixture.txt', import.meta.url)).then((bytes) =>
          cmd('Fetch.fulfillRequest', {
            requestId,
            responseCode: 200,
            responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }],
            body: bytes.toString('base64'),
          }),
        );
      } else cmd('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' });
    }
  };
  const js = async (expression) => {
    const reply = await cmd('Runtime.evaluate', {
      expression,
      userGesture: true,
      returnByValue: true,
      awaitPromise: true,
    });
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception?.description);
    return reply.result.value;
  };
  const wait = async (expr) => {
    for (let i = 0; i < 100; i++) {
      if (await js('Boolean(' + expr + ')')) return;
      await delay(50);
    }
    throw Error('Timeout: ' + expr);
  };
  const click = async (selector) => {
    await js('document.querySelector(' + JSON.stringify(selector) + ').click()');
    await delay(50);
  };
  const pointerClick = async (selector) => {
    const [x, y] = await js(
      '(()=>{const r=document.querySelector(' +
        JSON.stringify(selector) +
        ').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()',
    );
    await cmd('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: 'left',
      clickCount: 1,
    });
    await cmd('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: 'left',
      clickCount: 1,
    });
    await delay(150);
  };
  await cmd('Page.bringToFront');
  await cmd('Page.enable');
  await cmd('Runtime.enable');
  await cmd('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] });
  await cmd('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
  });
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    await cmd('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await js('setTimeout(()=>location.replace(' + JSON.stringify(base) + '),0);true');
    await delay(350);
    await wait("document.querySelector('.map-status button')");
    assert.equal(await js("document.querySelector('aside').hidden"), true);
    await click('.guide-toggle');
    assert.equal(await js("document.querySelector('aside').hidden"), false);
    await click('.theatre-toggle');
    assert.equal(await js("document.querySelector('aside').hidden"), true);
    assert.equal(
      await js("document.querySelector('.map-pane').getBoundingClientRect().height===innerHeight"),
      true,
    );
    await click('.theatre-toggle');
    assert.equal(await js("document.querySelector('aside').hidden"), false);
    console.log('Testing layout', width, height);
    await pointerClick('.fullscreen-toggle');
    console.log(
      'Fullscreen state',
      await js(
        "[!!document.fullscreenElement,document.fullscreenEnabled,document.querySelector('.presentation-notice')?.textContent,document.querySelector('.fullscreen-toggle').textContent]",
      ),
    );
    await wait('document.fullscreenElement');
    assert.equal(await js("document.querySelector('aside').hidden"), true);
    await pointerClick('.fullscreen-toggle');
    await wait('!document.fullscreenElement');
    assert.equal(await js("document.querySelectorAll('.listing button').length"), 7);
    assert.equal(await js('document.documentElement.scrollWidth===innerWidth'), true);
    await click('#site-patan-durbar');
    assert.equal(await js("document.querySelector('h1').textContent"), 'Patan Durbar Square');
    await wait("document.querySelector('.study canvas')");
    await click('.study-close');
    await click('.map-status button');
    await wait("document.querySelector('.map-status button')");
    assert.equal(await js("document.querySelector('h1').textContent"), 'Patan Durbar Square');
    await click('.back');
    assert.equal(await js('document.activeElement.id'), 'site-patan-durbar');
    await click('#site-pashupatinath');
    await click('#place-west-gate');
    assert.equal(await js("document.querySelector('.map-title b').textContent"), 'West Gate');
    await js("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
    await delay(40);
    assert.equal(await js('document.activeElement.id'), 'place-west-gate');
    await click('.open-study');
    await wait("document.querySelector('.study canvas')?.width>1");
    const initial = await js("document.querySelector('.study canvas').toDataURL()");
    const times = [];
    for (let i = 0; i < 20; i++) {
      times.push(
        await js(
          'new Promise(resolve=>{const t=performance.now();document.querySelector(\'[aria-label="Rotate right"]\').click();requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(performance.now()-t)));})',
        ),
      );
    }
    const changed = await js("document.querySelector('.study canvas').toDataURL()");
    assert.notEqual(initial, changed);
    for (const n of [2, 3]) {
      await click('.study-actions div:first-child button:nth-child(' + n + ')');
    }
    const p95 = times.sort((a, b) => a - b)[Math.ceil(times.length * 0.95) - 1];
    console.log(
      JSON.stringify({
        width,
        height,
        sites: 7,
        modelViews: 3,
        rotationToSecondFrameP95ms: Math.round(p95),
        overviewDomMs: Math.round(
          await js("performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd"),
        ),
      }),
    );
    if (process.env.ATLAS_REVIEW_IMAGE && width === 1280) {
      await click('.study-actions button');
      await delay(80);
      const shot = await cmd('Page.captureScreenshot');
      await writeFile(process.env.ATLAS_REVIEW_IMAGE, Buffer.from(shot.data, 'base64'));
    }
    await click('.study-close');
    assert.ok(await js("document.activeElement.matches('.open-study')"));
    await click('.home');
    assert.equal(await js("document.querySelector('h1').textContent"), 'Explore the valley');
  }
  await click('#site-patan-durbar');
  allowFixture = true;
  await click('.map-status button');
  await wait("document.querySelector('.street.visible') && window.fixtureCamera?.zoom>16");
  assert.deepEqual(
    await js('window.fixtureCamera.center'),
    JSON.parse(await readFile(new URL('../src/data/patan-durbar.json', import.meta.url))).location,
  );
  await click('.modes button:nth-child(2)');
  assert.equal(await js('window.fixtureCamera.pitch'), 0);
  await click('.modes button:nth-child(3)');
  assert.equal(
    await js('window.fixtureCamera.pitch'),
    JSON.parse(await readFile(new URL('../src/data/patan-durbar.json', import.meta.url))).camera
      .pitch,
  );
  await click('.back');
  assert.equal(await js('window.fixtureCamera.zoom'), 11);
  assert.equal(await js('window.fixtureTerrain.exaggeration'), 1.2);
  assert.equal(await js("window.fixtureLayers['atlas-hillshade'].type"), 'hillshade');
  assert.equal(await js("window.fixturePaint['fill-extrusion-height'][0]"), 'interpolate');
  for (const id of ['swayambhunath', 'changu-narayan']) {
    await click('#site-' + id);
    const record = JSON.parse(
      await readFile(new URL('../src/data/' + id + '.json', import.meta.url)),
    );
    assert.deepEqual(await js('window.fixtureCamera.center'), record.location);
    await js(
      "window.fixtureAltitude=1610;window.fixtureMap.emit('sourcedata',{sourceId:'atlas-dem'})",
    );
    assert.equal(await js('window.fixtureCamera.elevation'), 1610);
    await click('.orbit-button');
    await wait("document.querySelector('.orbit-button').getAttribute('aria-pressed')==='true'");
    await click('.orbit-button');
    await js(
      "window.fixtureMap.emit('movestart',{originalEvent:{}});window.fixtureMap.jumpTo({center:[85.32,27.68]});window.fixtureAltitude=1720;window.fixtureMap.emit('sourcedata',{sourceId:'atlas-dem'})",
    );
    assert.deepEqual(await js('window.fixtureCamera.center'), [85.32, 27.68]);
    await click('.back');
  }
  await click('#site-boudhanath');
  await click('.site-switch button');
  await delay(8800);
  assert.equal(await js("document.querySelector('.site-switch select').value"), 'swayambhunath');
  await click('.site-switch button');
  const pivot = await js('window.fixtureCamera.center'),
    initialBearing = await js('window.fixtureCamera.bearing');
  await click('.orbit-button');
  await delay(18400);
  assert.equal(
    await js("document.querySelector('.orbit-button').getAttribute('aria-pressed')"),
    'false',
  );
  assert.deepEqual(await js('window.fixtureCamera.center'), pivot);
  assert.ok(Math.abs((await js('window.fixtureCamera.bearing')) - initialBearing - 360) < 0.01);
  console.log('Timed tour arrival and complete 360-degree site orbit passed.');
  assert.deepEqual(exceptions, []);
  console.log('Offline, keyboard, model rotation and simulated live handoff checks passed.');
  if (process.env.ATLAS_LIVE_CHECK) {
    await cmd('Fetch.disable');
    await js('setTimeout(()=>location.replace(' + JSON.stringify(base) + '),0);true');
    await delay(350);
    for (let i = 0; i < 70; i++) {
      if (await js("Boolean(document.querySelector('.street.visible,.map-status button'))")) break;
      await delay(250);
    }
    console.log(
      'External provider check:',
      await js(
        "document.querySelector('.street.visible')?'Street map rendered':document.querySelector('.map-status')?.textContent",
      ),
    );
  }
  await cmd('Browser.close');
} finally {
  ws?.close();
  browser.kill();
  server.close();
  if (path.dirname(profile) === tmpdir() && path.basename(profile).startsWith('ktm-browser-')) {
    await rm(profile, { force: true, recursive: true, maxRetries: 3, retryDelay: 150 }).catch(
      () => {},
    );
  }
}
