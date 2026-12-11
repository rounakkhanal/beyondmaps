import { useEffect, useRef, useState } from 'react';
export function usePresentation(root) {
  const [theatre, setTheatre] = useState(false),
    [full, setFull] = useState(false),
    [notice, setNotice] = useState('');
  const [guide, setGuide] = useState(false),
    [immersiveGuide, setImmersiveGuide] = useState(false);
  const lastFocus = useRef(null);
  useEffect(() => {
    const media = matchMedia('(display-mode: fullscreen)');
    const sync = () => {
      // Native F11 is owned by the browser and does not always set fullscreenElement.
      const desktop = matchMedia('(pointer: fine)').matches;
      const browserFull =
        desktop &&
        window.outerHeight > 0 &&
        Math.abs(innerHeight - screen.height) < 2 &&
        Math.abs(innerWidth - screen.width) < 2;
      const next = !!document.fullscreenElement || media.matches || browserFull;
      setFull(next);
      if (!next && lastFocus.current) {
        lastFocus.current.focus?.({ preventScroll: true });
        lastFocus.current = null;
      }
    };
    sync();
    document.addEventListener('fullscreenchange', sync);
    window.addEventListener('resize', sync);
    media.addEventListener('change', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      window.removeEventListener('resize', sync);
      media.removeEventListener('change', sync);
    };
  }, []);
  const immersive = theatre || full;
  async function toggleFull() {
    setNotice('');
    setImmersiveGuide(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (full) setNotice('Press F11 to exit browser fullscreen.');
      else if (root.current?.requestFullscreen) {
        lastFocus.current = document.activeElement;
        await root.current.requestFullscreen();
      } else throw new Error();
    } catch {
      setTheatre(true);
      setNotice('Theatre view is active. Use your browser fullscreen control to expand further.');
    }
  }
  function toggleTheatre() {
    setNotice('');
    setImmersiveGuide(false);
    setTheatre((v) => !v);
  }
  return {
    full,
    theatre,
    immersive,
    notice,
    showGuide: immersive ? immersiveGuide : guide,
    toggleGuide: () => (immersive ? setImmersiveGuide((v) => !v) : setGuide((v) => !v)),
    toggleFull,
    toggleTheatre,
  };
}
