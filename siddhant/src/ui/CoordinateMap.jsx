import React, { useEffect, useRef, useState } from 'react';
import { sites } from '../data/sites.js';

export function CoordinateMap({ site, place, onSite, onPlace }) {
  const host = useRef(null);
  const [size, setSize] = useState([700, 500]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSize([entry.contentRect.width, entry.contentRect.height]),
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  const local = site?.places.length > 0;
  const points = local ? site.places : sites;
  const coords = points.map((p) => p.location);
  const xs = coords.map((p) => p[0]),
    ys = coords.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const cos = Math.cos((cy * Math.PI) / 180);
  const [width, height] = size;
  const inset = Math.min(80, width * 0.13);
  const scale = Math.max(
    1,
    Math.min(
      (width - inset * 2) / ((Math.max(...xs) - Math.min(...xs)) * cos || 1),
      (height - Math.min(150, height * 0.4)) / (Math.max(...ys) - Math.min(...ys) || 1),
    ),
  );
  const x = (lon) => width / 2 + (lon - cx) * cos * scale;
  const y = (lat) => height / 2 - (lat - cy) * scale;
  const meters = local ? 100 : 2000;
  const step = local ? 0.002 : 0.02;
  const meridians = grid(cx, width / (scale * cos), step);
  const parallels = grid(cy, height / scale, step);
  return (
    <div
      className="coordinates"
      ref={host}
      aria-label={local ? 'Pashupatinath site plan' : 'Valley site locations'}
    >
      <svg width="100%" height="100%" aria-hidden="true">
        {meridians.map((lon) => (
          <g key={lon}>
            <line x1={x(lon)} x2={x(lon)} y1="0" y2="100%" />
            <text x={x(lon) + 4} y={height - 9}>
              {lon.toFixed(local ? 3 : 2)}°E
            </text>
          </g>
        ))}
        {parallels.map((lat) => (
          <g key={lat}>
            <line x1="0" x2="100%" y1={y(lat)} y2={y(lat)} />
            <text x="5" y={y(lat) - 4}>
              {lat.toFixed(local ? 3 : 2)}°N
            </text>
          </g>
        ))}
      </svg>
      <div className="north" aria-label="North is up">
        ↑ N
      </div>
      {points.map((p, i) => {
        const selected = p.id === (local ? place?.id : site?.id);
        return (
          <button
            key={p.id}
            className={'map-dot' + (selected ? ' active' : '')}
            style={{ left: x(p.location[0]), top: y(p.location[1]) }}
            title={p.name}
            aria-label={p.name}
            aria-pressed={selected}
            onClick={() => (local ? onPlace(p.id) : onSite(p.id))}
          >
            {i + 1}
            {(selected || !local) && (
              <span
                className={
                  x(p.location[0]) < 82
                    ? 'align-start'
                    : x(p.location[0]) > width - 82
                      ? 'align-end'
                      : ''
                }
              >
                {p.name.replace(' Durbar Square', ' Durbar')}
              </span>
            )}
          </button>
        );
      })}
      <div className="scale" style={{ width: (meters / 111320) * scale }}>
        {local ? '100 m' : '2 km'}
      </div>
    </div>
  );
}
function grid(center, span, step) {
  const start = Math.floor((center - span / 2) / step),
    end = Math.ceil((center + span / 2) / step);
  return Array.from(
    { length: Math.max(0, Math.min(100, end - start + 1)) },
    (_, i) => (start + i) * step,
  );
}
