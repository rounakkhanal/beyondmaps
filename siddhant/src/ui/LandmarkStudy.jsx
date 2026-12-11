import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { drawStudy, makeStudy, presets } from '../three/study.js';
import { startRevolution } from '../map/orbit.js';
const layouts = import.meta.glob('../three/layouts/*.json', { eager: true, import: 'default' });
export default function LandmarkStudy({ site, onClose, onOrbit, action, onHandled }) {
  const choices = useMemo(
    () =>
      site.id === 'pashupatinath'
        ? presets
        : {
            Monument: {
              center: [0, 0, 5],
              yaw: (-site.camera.bearing * Math.PI) / 180,
              tilt: 0.5,
              span: site.camera.spanMeters * 0.73,
            },
            Grounds: {
              center: [0, 0, 2],
              yaw: 0.8,
              tilt: 0.68,
              span: site.camera.spanMeters * 1.2,
            },
          },
    [site],
  );
  const first = Object.keys(choices)[0];
  const [preset, setPreset] = useState(first),
    [view, setView] = useState(choices[first]);
  const canvas = useRef(null),
    pointer = useRef(null),
    current = useRef(view),
    cancel = useRef(null);
  const faces = useMemo(() => makeStudy(layouts['../three/layouts/' + site.id + '.json']), [site]);
  function stop() {
    cancel.current?.();
    cancel.current = null;
    onOrbit(false);
  }
  useLayoutEffect(() => {
    current.current = view;
    drawStudy(canvas.current, faces, view);
  }, [faces, view]);
  useEffect(() => {
    const element = canvas.current;
    const observer = new ResizeObserver(() => {
      if (element.isConnected) drawStudy(element, faces, current.current);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancel.current?.();
      onOrbit(false);
    };
  }, [faces, onOrbit]);
  useEffect(() => {
    if (!action) return;
    stop();
    if (action.type === 'rotate')
      setView((v) => ({ ...v, yaw: v.yaw + (action.amount * Math.PI) / 180 }));
    if (action.type === 'zoom')
      setView((v) => ({
        ...v,
        span: Math.max(24, Math.min(450, v.span * 2 ** (-action.amount * 0.4))),
      }));
    if (action.type === 'reframe') {
      setPreset(first);
      setView(choices[first]);
    }
    if (action.type === 'orbit') {
      const yaw = current.current.yaw;
      onOrbit(true);
      cancel.current = startRevolution(
        (degrees) => setView((v) => ({ ...v, yaw: yaw + (degrees * Math.PI) / 180 })),
        stop,
      );
    }
    onHandled(null);
  }, [action, choices, first, onOrbit, onHandled]);
  return (
    <section className="study" aria-label={site.name + ' architectural study'}>
      <canvas
        ref={canvas}
        aria-label={'Rotatable architectural model of ' + site.name}
        onPointerDown={(e) => {
          stop();
          pointer.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (pointer.current === null) return;
          const dx = e.clientX - pointer.current;
          pointer.current = e.clientX;
          setView((v) => ({ ...v, yaw: v.yaw + dx * 0.012 }));
        }}
        onPointerUp={() => (pointer.current = null)}
        onPointerCancel={() => (pointer.current = null)}
      />
      <div className="study-caption">Architectural study · Approximate geometry</div>
      <div className="study-actions">
        <div role="group" aria-label="Model views">
          {Object.entries(choices).map(([name, v]) => (
            <button
              key={name}
              aria-pressed={preset === name}
              onClick={() => {
                stop();
                setPreset(name);
                setView(v);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <button className="study-close" onClick={onClose}>
          Map
        </button>
      </div>
    </section>
  );
}
