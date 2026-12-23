import { useEffect, useRef, useState } from 'react';
import { filmReady } from '../lib/curtain.ts';

/** Can this visitor afford a moving background? Data savers, slow lines and people who ask for less motion keep the photo. */
function welcome() {
  const line = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !matchMedia('(prefers-reduced-motion: reduce)').matches && !line?.saveData && !/2g|3g/.test(line?.effectiveType ?? '');
}
/** Plays behind the hero from the first moment, without a break. */
export function Film() {
  const at = useRef<HTMLVideoElement>(null), [on, setOn] = useState(welcome), [ready, setReady] = useState(false);
  useEffect(() => {
    const v = at.current;
    if (!v || !on) { filmReady(); return; }
    // React does not write the muted attribute, and phones only start a film they can see is silent.
    v.muted = true; v.defaultMuted = true;
    const play = () => { v.play().catch(() => {}); };
    // Phones stop a film when you leave the tab, and in low power mode until the first touch.
    const back = () => { if (!document.hidden) play(); };
    play();
    document.addEventListener('visibilitychange', back);
    v.addEventListener('pause', back);
    addEventListener('pointerdown', play, { once: true });
    return () => { document.removeEventListener('visibilitychange', back); v.removeEventListener('pause', back); removeEventListener('pointerdown', play); };
  }, [on]);
  if (!on) return null;
  const tall = matchMedia('(max-width: 700px)').matches;
  return <video ref={at} className={ready ? 'film is-ready' : 'film'} src={`/video/hero${tall ? '-tall' : ''}.mp4`} autoPlay muted loop playsInline disablePictureInPicture preload="auto" aria-hidden="true" tabIndex={-1} onPlaying={() => { setReady(true); filmReady(); }} onError={() => setOn(false)} />;
}
