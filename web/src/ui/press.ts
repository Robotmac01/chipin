import './press.css';

/** Everything you can press answers from the point you touched: it sinks, light spreads under your finger, and it springs back. Drawn on one layer above the page, so no element is changed. */
const PRESSABLE = 'a[href], button, summary, [role="switch"]', still = matchMedia('(prefers-reduced-motion: reduce)'), SPRING = 'cubic-bezier(.3, 1.7, .5, 1)';
interface Press { el: HTMLElement; light: HTMLElement; box: HTMLElement; sunk?: Animation; to: number }
let layer: HTMLElement | undefined, now: Press | undefined, wait = 0;

const find = (t: EventTarget | null) => { const el = t instanceof Element ? t.closest<HTMLElement>(PRESSABLE) : null; return el && !el.matches(':disabled, .skip, .start-veil') ? el : null; };
function begin(el: HTMLElement, x: number, y: number) {
  end();
  const r = el.getBoundingClientRect(), css = getComputedStyle(el);
  if (!layer?.isConnected) { layer = document.createElement('div'); layer.className = 'press-layer'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer); }
  const box = document.createElement('div'), light = document.createElement('i'), reach = Math.hypot(Math.max(x - r.left, r.right - x), Math.max(y - r.top, r.bottom - y));
  // A row that runs under the tab bar is lit only as far as you can see it.
  const bar = el.closest('.tabs, .start-menu, .pops') ? undefined : document.querySelector('.tabs')?.getBoundingClientRect(), under = bar?.height ? Math.max(0, r.bottom - bar.top) : 0;
  Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: css.borderRadius === '0px' ? '10px' : css.borderRadius, color: css.color, clipPath: under ? `inset(0 0 ${under}px)` : '' });
  Object.assign(light.style, { left: `${x - r.left - reach}px`, top: `${y - r.top - reach}px`, width: `${reach * 2}px`, height: `${reach * 2}px` });
  box.append(light); layer.append(box);
  // The same few pixels for a small button and a wide card, so both feel equally firm.
  const to = still.matches || css.display === 'inline' ? 1 : Math.max(0.9, 1 - 9 / Math.max(r.width, r.height, 90)), how = { duration: 110, easing: 'ease-out', fill: 'forwards' } as const;
  light.animate(still.matches ? { opacity: [0, 1] } : { opacity: [0.5, 1], scale: [0.12, 1] }, { duration: still.matches ? 80 : 380, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'forwards' });
  now = { el, light, box, to, sunk: to < 1 ? el.animate({ scale: ['1', String(to)] }, how) : undefined };
  if (to < 1) box.animate({ scale: ['1', String(to)] }, how);
}
function end(done = false) {
  clearTimeout(wait);
  const p = now;
  if (!p) return;
  now = undefined;
  if (p.to < 1) {
    const back = { duration: 420, easing: SPRING };
    p.el.animate({ scale: [String(p.to), '1'] }, back); p.sunk?.cancel();
    p.box.animate({ scale: [String(p.to), '1'] }, back);
  }
  if (done && !still.matches) {
    const ring = document.createElement('b');
    p.box.after(ring); ring.style.cssText = p.box.style.cssText;
    ring.animate({ opacity: [0.55, 0], outlineOffset: ['0px', '9px'] }, { duration: 420, easing: 'ease-out', fill: 'forwards' }).finished.then(() => ring.remove(), () => ring.remove());
  }
  p.box.animate({ opacity: [1, 0] }, { duration: done ? 420 : 160, easing: 'ease-out', fill: 'forwards' }).finished.then(() => p.box.remove(), () => p.box.remove());
}

export function livePresses() {
  addEventListener('pointerdown', (e) => {
    const el = e.button === 0 && e.isPrimary ? find(e.target) : null;
    if (!el) return;
    clearTimeout(wait);
    // A finger that is about to scroll should not light anything.
    if (e.pointerType === 'mouse') begin(el, e.clientX, e.clientY); else wait = setTimeout(() => begin(el, e.clientX, e.clientY), 45) as unknown as number;
  }, { passive: true });
  addEventListener('pointercancel', () => end(), { passive: true });
  addEventListener('pointerup', (e) => { if (now && find(e.target) !== now.el) end(); }, { passive: true });
  addEventListener('blur', () => end());
  // Runs before the page changes, so a quick tap and the Enter key are answered too.
  addEventListener('click', (e) => {
    const el = find(e.target);
    if (!el) return end();
    if (now?.el !== el) { const r = el.getBoundingClientRect(), byKey = e.detail === 0; begin(el, byKey ? r.left + r.width / 2 : e.clientX, byKey ? r.top + r.height / 2 : e.clientY); }
    end(true);
    if (e.detail) try { navigator.vibrate?.(8); } catch { /* Not on this device. */ }
  }, { capture: true });
}
