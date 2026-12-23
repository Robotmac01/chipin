import { photoFor } from './look.ts';

/** A photo for the group chat. It names the bill and never an amount or a person. */
export async function paidCard(title: string, people: number): Promise<{ file: File; preview: string }> {
  const kind = photoFor(title), W = 1080, H = 1350;
  const photo = new Image();
  photo.src = `/photos/${kind === 'dinner' || kind === 'trip' ? `${kind}-tall.webp` : `${kind}.webp?2`}`;
  await Promise.all([photo.decode(), document.fonts.load('700 100px "Schibsted Grotesk Variable"')]);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  const font = (size: number, weight = 600) => { x.font = `${weight} ${size}px "Schibsted Grotesk Variable", sans-serif`; };
  const s = Math.max(W / photo.width, H / photo.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(photo, (W - photo.width * s) / 2, (H - photo.height * s) / 2, photo.width * s, photo.height * s);
  const shade = x.createLinearGradient(0, H * 0.3, 0, H);
  shade.addColorStop(0, 'rgba(20, 8, 6, 0)'); shade.addColorStop(0.75, 'rgba(20, 8, 6, .9)');
  x.fillStyle = shade; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff';
  let size = 112; font(size); while (x.measureText(title).width > 920 && size > 44) font(--size);
  x.fillText(title, 80, 1040, 920);
  font(52, 500); x.fillText(`Paid in full by ${people} people.`, 80, 1124); x.fillText('Nobody knows who paid less.', 80, 1192);
  font(38, 700); x.fillText('Chip In', 80, 1284);
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be made.'))), 'image/jpeg', 0.9));
  return { file: new File([blob], 'chip-in-paid.jpg', { type: 'image/jpeg' }), preview: c.toDataURL('image/jpeg', 0.9) };
}
