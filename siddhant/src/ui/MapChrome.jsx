import React from 'react';
import { sites } from '../data/sites.js';

export function MapChrome({ display, site, orbiting, tour, study, live, mode, actions }) {
  const model = live || study || !!site;
  return (
    <>
      <div className="display-controls" aria-label="Display controls">
        <button
          className="guide-toggle"
          aria-controls="heritage-guide"
          aria-expanded={display.showGuide}
          onClick={display.toggleGuide}
        >
          {display.showGuide ? 'Hide guide' : 'Guide'}
        </button>
        {!display.full && (
          <button
            className="theatre-toggle"
            aria-pressed={display.theatre}
            onClick={display.toggleTheatre}
            title="Theatre view (T)"
          >
            {display.theatre ? 'Exit theatre' : 'Theatre'}
          </button>
        )}
        <button
          className="fullscreen-toggle"
          aria-pressed={display.full}
          onClick={display.toggleFull}
          title="Fullscreen (F)"
        >
          {display.full ? 'Exit fullscreen' : 'Fullscreen'}
        </button>
      </div>
      <div className="site-switch">
        <select
          aria-label="Choose a heritage site"
          value={site?.id || ''}
          onChange={(e) => (e.target.value ? actions.select(e.target.value) : actions.home())}
        >
          <option value="">Kathmandu Valley</option>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <button aria-pressed={tour} onClick={actions.tour}>
          {tour ? 'Stop tour' : 'Tour'}
        </button>
      </div>
      <div className="navigation-dock" role="group" aria-label="Map navigation">
        <button
          className="home"
          aria-label="Return to valley"
          title="Valley overview"
          onClick={actions.home}
        >
          ⌂
        </button>
        <button disabled={!model} aria-label="Zoom out" onClick={() => actions.zoom(-1)}>
          −
        </button>
        <button disabled={!model} aria-label="Zoom in" onClick={() => actions.zoom(1)}>
          +
        </button>
        <button
          disabled={!model}
          aria-label="Rotate left"
          title="Rotate left"
          onClick={() => actions.rotate(-25)}
        >
          ↶
        </button>
        <button
          disabled={!model}
          aria-label="Rotate right"
          title="Rotate right"
          onClick={() => actions.rotate(25)}
        >
          ↷
        </button>
        <button
          className="orbit-button"
          disabled={!site}
          aria-pressed={orbiting}
          onClick={actions.orbit}
        >
          {orbiting ? 'Stop orbit' : '360° orbit'}
        </button>
        {site && (
          <button
            className="recenter"
            title="Reframe selected site"
            aria-label="Reframe selected site"
            onClick={actions.reframe}
          >
            ◎
          </button>
        )}
      </div>
      {!study && (!display.immersive || live) && (
        <div className="modes" role="group" aria-label="Map perspective">
          {['auto', '2d', '3d'].map((m) => (
            <button
              key={m}
              disabled={!live}
              aria-pressed={mode === m}
              onClick={() => actions.mode(m)}
            >
              {m === 'auto' ? 'Auto' : m.toUpperCase()}
            </button>
          ))}
        </div>
      )}
      {display.notice && (
        <p className="presentation-notice" role="status">
          {display.notice}
        </p>
      )}
    </>
  );
}
