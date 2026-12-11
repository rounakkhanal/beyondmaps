import React, { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { sites, siteById } from './data/sites.js';
import { CoordinateMap } from './ui/CoordinateMap.jsx';
import { SiteDetails } from './ui/SiteDetails.jsx';
import { initialView, navigation } from './ui/selection.js';
import { createStreetMap } from './map/street.js';
import { MapChrome } from './ui/MapChrome.jsx';
import { usePresentation } from './ui/usePresentation.js';
import './styles.css';

const LandmarkStudy = React.lazy(() => import('./ui/LandmarkStudy.jsx'));

function Atlas() {
  const root = useRef(null),
    display = usePresentation(root);
  const [study, setStudy] = useState(false),
    [studyAction, setStudyAction] = useState(null);
  const [coordinateView, setCoordinateView] = useState(false);
  const [orbiting, setOrbiting] = useState(false),
    [arrived, setArrived] = useState(null);
  const queuedOrbit = useRef(false);
  function interrupt() {
    queuedOrbit.current = false;
    controller.current?.stopOrbit();
    setStudyAction(null);
    dispatch({ type: 'stop' });
  }

  const studyButton = useRef(null);
  function closeStudy() {
    setStudy(false);
    setCoordinateView(true);
    setStudyAction(null);
    dispatch({ type: 'stop' });
    requestAnimationFrame(() =>
      (display.showGuide
        ? studyButton.current
        : root.current?.querySelector('.site-switch select')
      )?.focus(),
    );
  }
  const [view, dispatch] = useReducer(navigation, initialView);
  const site = siteById.get(view.siteId);
  const place = site?.places.find((p) => p.id === view.placeId);
  const [status, setStatus] = useState('loading');
  const [sceneStatus, setSceneStatus] = useState('');
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const target = useRef(null),
    controller = useRef(null),
    heading = useRef(null);
  const selectedBefore = useRef(null),
    desiredFocus = useRef(null);
  const live = status === 'ready';
  const showingStudy =
    !!site &&
    (study || (!live && !place && (view.tour || (status === 'offline' && !coordinateView))));
  const chooseSite = (id, tour = false) => {
    interrupt();
    setCoordinateView(false);
    setArrived(null);
    if (id === view.siteId && !place) {
      controller.current?.reframe();
      setArrived(id);
    }
    setStudy(false);
    desiredFocus.current = 'heading';
    dispatch({ type: 'site', id, tour });
  };
  const choosePlace = (id) => {
    setCoordinateView(true);
    interrupt();
    setArrived(null);
    setStudy(false);
    dispatch({ type: 'place', id });
  };
  const back = () => {
    interrupt();
    setStudy(false);
    desiredFocus.current = place ? 'place-' + place.id : 'site-' + site?.id;
    dispatch({ type: 'back' });
  };
  const home = () => {
    interrupt();
    setStudy(false);
    controller.current?.reset();
    desiredFocus.current = site ? 'site-' + site.id : 'heading';
    dispatch({ type: 'home' });
  };
  const latestSelection = useRef(null);
  useLayoutEffect(() => {
    latestSelection.current = { chooseSite, choosePlace };
  });
  useLayoutEffect(() => {
    if (!desiredFocus.current) return;
    const element =
      desiredFocus.current === 'heading'
        ? heading.current
        : document.getElementById(desiredFocus.current);
    (display.showGuide
      ? element || heading.current
      : root.current?.querySelector('.site-switch select')
    )?.focus({ preventScroll: true });
    if (selectedBefore.current !== view.siteId) heading.current?.closest('aside')?.scrollTo(0, 0);
    selectedBefore.current = view.siteId;
    desiredFocus.current = null;
  }, [view]);
  useEffect(() => {
    let active = true;
    setStatus('loading');
    setSceneStatus('');
    const lifecycle = new AbortController();
    createStreetMap(target.current, {
      signal: lifecycle.signal,
      onStatus: (value) => {
        if (active) setStatus(value);
      },
      onScene: (value) => {
        if (active) setSceneStatus(value);
      },
      onSite: (id) => latestSelection.current.chooseSite(id),
      onPlace: (id) => latestSelection.current.choosePlace(id),
      onOrbit: setOrbiting,
      onArrive: (id) => {
        setArrived(id);
        if (queuedOrbit.current) {
          queuedOrbit.current = false;
          queueMicrotask(() => controller.current?.orbit());
        }
      },
      onInteraction: () => {
        queuedOrbit.current = false;
        dispatch({ type: 'stop' });
      },
    })
      .then((map) => {
        if (active) controller.current = map;
        else map?.dispose();
      })
      .catch(() => {
        if (active) setStatus('offline');
      });
    return () => {
      active = false;
      lifecycle.abort();
      controller.current?.dispose();
      controller.current = null;
    };
  }, [attempt]);
  useEffect(() => {
    if (live) controller.current?.sync(site, place, view.mode);
  }, [live, site, place, view.mode]);
  useEffect(() => {
    if (live) controller.current?.tour(view.tour && arrived === site?.id);
    return () => {
      if (live) controller.current?.tour(false);
    };
  }, [live, site, view.tour, arrived]);
  useEffect(() => {
    if (!view.tour || (live && arrived !== site?.id)) return;
    const timer = setTimeout(
      () => chooseSite(sites[(sites.indexOf(site) + 1) % sites.length].id, true),
      8500,
    );
    return () => clearTimeout(timer);
  }, [view.tour, site, live, arrived]);
  useEffect(() => {
    const key = (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (e.key === 'F11' && e.cancelable && (!display.full || document.fullscreenElement)) {
        e.preventDefault();
        display.toggleFull();
        return;
      }
      if (e.target?.closest?.('input,textarea,select,[contenteditable=true]')) return;
      if (e.key === 'Escape') {
        if (display.full) return;
        if (orbiting) {
          controller.current?.stopOrbit();
          setStudyAction({ type: 'stop' });
        } else if (display.theatre) display.toggleTheatre();
        else if (showingStudy) closeStudy();
        else if (view.tour) dispatch({ type: 'stop' });
        else if (site) back();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        display.toggleFull();
      } else if (e.key.toLowerCase() === 't' && !display.full) {
        e.preventDefault();
        display.toggleTheatre();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  function cameraAction(type, amount) {
    dispatch({ type: 'stop' });
    if (showingStudy || !live) {
      if (!site) return;
      setStudy(true);
      setStudyAction({ type: type === 'orbit' && orbiting ? 'stop' : type, amount });
      return;
    }
    if (type === 'orbit') {
      if (orbiting) controller.current?.stopOrbit();
      else if (view.mode === '2d') {
        queuedOrbit.current = true;
        dispatch({ type: 'mode', value: '3d' });
      } else controller.current?.orbit();
    } else controller.current?.[type]?.(amount);
  }
  function toggleTour() {
    if (view.tour) dispatch({ type: 'stop' });
    else chooseSite((site || sites[0]).id, true);
  }

  return (
    <main
      ref={root}
      className={
        'atlas' +
        (display.showGuide ? ' has-guide' : ' map-wide') +
        (display.immersive ? ' immersive' : '')
      }
    >
      <header hidden={display.immersive} className="mast">
        <strong>Kathmandu Valley</strong>
        <span>Heritage atlas</span>
        <span className="brand-ne" lang="ne">
          काठमाडौं उपत्यका
        </span>
      </header>
      <aside id="heritage-guide" hidden={!display.showGuide} aria-label="Heritage guide">
        {site ? (
          <>
            <button className="back" onClick={back}>
              ← {place ? site.name : 'All heritage sites'}
            </button>
            <h1 tabIndex="-1" ref={heading}>
              {site.name}
            </h1>
            {
              <button
                ref={studyButton}
                className="open-study"
                onClick={() => {
                  interrupt();
                  setStudy(true);
                }}
              >
                Inspect 3D model
              </button>
            }
            <SiteDetails site={site} place={place} onPlace={choosePlace} />
            <div className="paging">
              <button
                onClick={() =>
                  chooseSite(sites[(sites.indexOf(site) + sites.length - 1) % sites.length].id)
                }
              >
                ← Previous site
              </button>
              <button
                onClick={() => chooseSite(sites[(sites.indexOf(site) + 1) % sites.length].id)}
              >
                Next site →
              </button>
            </div>
          </>
        ) : (
          <>
            <h1 tabIndex="-1" ref={heading}>
              Explore the valley
            </h1>
            <p className="intro">
              Choose a heritage site to explore its setting and visitor guide.
            </p>
            <nav aria-label="Heritage sites" className="listing">
              {sites.map((s, i) => (
                <button id={'site-' + s.id} key={s.id} onClick={() => chooseSite(s.id)}>
                  <span className="list-num">{i + 1}</span>
                  <span>
                    <b>{s.name}</b>
                    <small>{s.subtitle}</small>
                  </span>
                  <i aria-hidden="true">›</i>
                </button>
              ))}
            </nav>
          </>
        )}
        <button
          className="tour"
          aria-pressed={view.tour}
          onClick={() =>
            view.tour ? dispatch({ type: 'stop' }) : chooseSite((site || sites[0]).id, true)
          }
        >
          {view.tour ? 'Stop tour' : 'Tour the seven sites'}
        </button>
      </aside>
      <section className="map-pane" aria-label="Atlas map">
        <div
          className={'street' + (live ? ' visible' : '')}
          ref={target}
          aria-hidden={!live || showingStudy}
          inert={!live || showingStudy}
        />
        {!live && !showingStudy && (
          <CoordinateMap site={site} place={place} onSite={chooseSite} onPlace={choosePlace} />
        )}
        <div className="map-title" hidden={showingStudy || !place}>
          <b>{place?.name}</b>
        </div>
        <MapChrome
          display={display}
          site={site}
          orbiting={orbiting}
          tour={view.tour}
          study={showingStudy}
          live={live}
          mode={view.mode}
          actions={{
            home,
            select: chooseSite,
            tour: toggleTour,
            rotate: (n) => cameraAction('rotate', n),
            zoom: (n) => cameraAction('zoom', n),
            reframe: () => cameraAction('reframe'),
            orbit: () => cameraAction('orbit'),
            mode: (value) => {
              interrupt();
              dispatch({ type: 'mode', value });
            },
          }}
        />
        <div hidden={showingStudy} className="map-status" role="status">
          {live
            ? sceneStatus
            : status === 'loading'
              ? 'Opening street map…'
              : 'Street map unavailable · Site guide available'}
          {status === 'offline' && <button onClick={retry}>Retry map</button>}
        </div>
        {showingStudy && (
          <React.Suspense fallback={<div className="study-name">Opening model…</div>}>
            <LandmarkStudy
              key={site.id}
              site={site}
              onClose={closeStudy}
              onOrbit={setOrbiting}
              action={studyAction}
              onHandled={setStudyAction}
            />
          </React.Suspense>
        )}
      </section>
    </main>
  );
}
createRoot(document.getElementById('root')).render(<Atlas />);
