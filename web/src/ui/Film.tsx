import { useEffect, useRef } from 'react';
import { filmReady } from '../lib/curtain.ts';

declare global { interface Window { film?: HTMLVideoElement | null; startFilm?: () => HTMLVideoElement | null } }

/** Plays behind the hero without a break. It starts only when enough has arrived to play through, so it never stutters. */
export function Film() {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // public/film.js began the download before the app loaded. The same film is reused when you come back.
    const v = (window.film ??= window.startFilm?.() ?? null);
    if (!v) { filmReady(); return; }
    at.current!.append(v);
    const play = () => { v.play().catch(() => {}); };
    const shown = () => { v.classList.add('is-ready'); filmReady(); };
    // Phones stop a film when you leave the tab, and in low power mode until the first touch.
    const back = () => { if (!document.hidden && v.readyState > 2) play(); };
    const failed = () => { v.remove(); filmReady(); };
    v.addEventListener('playing', shown);
    v.addEventListener('canplaythrough', play);
    v.addEventListener('pause', back);
    v.addEventListener('error', failed);
    document.addEventListener('visibilitychange', back);
    addEventListener('pointerdown', play, { once: true });
    if (v.readyState === 4) play();
    // Some phones wait to be asked before they download.
    const nudge = setTimeout(play, 2500);
    return () => {
      clearTimeout(nudge);
      v.removeEventListener('playing', shown); v.removeEventListener('canplaythrough', play); v.removeEventListener('pause', back); v.removeEventListener('error', failed);
      document.removeEventListener('visibilitychange', back); removeEventListener('pointerdown', play);
    };
  }, []);
  return <div ref={at} className="film-place" aria-hidden="true" />;
}
