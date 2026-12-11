const demTiles = ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'];
export function addRelief(map) {
  // Separate sources let MapLibre choose the appropriate tile resolution for shading and geometry.
  for (const id of ['atlas-dem', 'atlas-shading']) {
    map.addSource(id, {
      type: 'raster-dem',
      tiles: demTiles,
      encoding: 'terrarium',
      tileSize: 256,
      maxzoom: 15,
      attribution: id === 'atlas-dem' ? 'Elevation: Mapzen / AWS' : '',
    });
  }
  const before = map.getStyle().layers.find((l) => ['line', 'symbol'].includes(l.type))?.id;
  map.addLayer(
    {
      id: 'atlas-hillshade',
      type: 'hillshade',
      source: 'atlas-shading',
      paint: {
        'hillshade-exaggeration': [
          'interpolate',
          ['linear'],
          ['zoom'],
          10,
          0.57,
          14,
          0.46,
          18,
          0.25,
        ],
        'hillshade-illumination-direction': 310,
        'hillshade-illumination-anchor': 'map',
        'hillshade-shadow-color': '#514b40',
        'hillshade-highlight-color': '#fff7dc',
        'hillshade-accent-color': '#9a997d',
      },
    },
    before,
  );
  map.setTerrain({ source: 'atlas-dem', exaggeration: 1.2 });
  map.setSky({
    'sky-color': '#93bdd7',
    'horizon-color': '#f3e9d7',
    'fog-color': '#ebe5da',
    'sky-horizon-blend': 0.64,
    'horizon-fog-blend': 0.68,
    'fog-ground-blend': 0.38,
  });
  map.setLight({ anchor: 'map', position: [1.4, 310, 45], intensity: 0.78, color: '#fff4db' });
}
export function styleBuildings(map, id) {
  map.setLayerZoomRange(id, 13.5, 24);
  const height = [
    'max',
    3,
    ['to-number', ['get', 'render_height'], ['to-number', ['get', 'height'], 8]],
  ];
  const base = ['to-number', ['get', 'render_min_height'], 0];
  const ramp = (expr) => ['interpolate', ['linear'], ['zoom'], 13.5, 0, 15.7, expr];
  map.setPaintProperty(id, 'fill-extrusion-height', ramp(height));
  map.setPaintProperty(id, 'fill-extrusion-base', ramp(base));
  map.setPaintProperty(id, 'fill-extrusion-opacity', [
    'interpolate',
    ['linear'],
    ['zoom'],
    13.5,
    0,
    14.7,
    0.65,
    16,
    0.92,
  ]);
  map.setPaintProperty(id, 'fill-extrusion-vertical-gradient', true);
  map.setPaintProperty(id, 'fill-extrusion-color', [
    'interpolate',
    ['linear'],
    height,
    3,
    '#e0d4bb',
    16,
    '#c7b699',
    50,
    '#ac9b88',
  ]);
}
