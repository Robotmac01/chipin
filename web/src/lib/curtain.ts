/** The page opens once, when everything in the first view can appear together. */
let done!: () => void;
const film = new Promise<void>((r) => { done = r; });
export const filmReady = () => done();

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

/** A slow line never holds anyone up for more than a few seconds. */
export async function liftCurtain(home: boolean) {
  await frame();
  const still = document.querySelector<HTMLImageElement>('.hero picture img');
  const all = Promise.all([document.fonts.ready, home && still ? still.decode().catch(() => {}) : null, home ? film : null, home ? wait(550) : null]);
  await Promise.race([all, wait(home ? 3500 : 1500)]);
  await frame();
  document.documentElement.classList.add('is-lifted');
  setTimeout(() => document.getElementById('curtain')?.remove(), 1200);
}
