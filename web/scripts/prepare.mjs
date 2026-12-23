// Builds the contracts, works out their addresses, and prepares the photos.
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import solc from 'solc';
import { concatHex, encodeAbiParameters, getContractAddress, keccak256, size } from 'viem';

const require = createRequire(import.meta.url);
const PROXY = '0x4e59b44847b379578588920cA78FbF26c0B4956C';
const CUSDC = '0xbD875FBC6048461f703691793049Da082CeF9e78';
const SALT = `0x${'0'.repeat(64)}`;

const load = (name) => ({ contents: readFileSync(`node_modules/${name}`, 'utf8') });
/** Compiles one contract on its own, so its bytecode and address never depend on the others. */
function build(name, args) {
  const path = [`../contracts/contracts/${name}.sol`, `contract/${name}.sol`].find((p) => existsSync(p));
  const input = {
    language: 'Solidity',
    sources: { [`${name}.sol`]: { content: readFileSync(path, 'utf8') } },
    settings: {
      optimizer: { enabled: true, runs: 200 }, viaIR: true, evmVersion: 'cancun', metadata: { bytecodeHash: 'none' },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } },
    },
  };
  const out = JSON.parse(solc.compile(JSON.stringify(input), { import: load }));
  const errors = (out.errors ?? []).filter((e) => e.severity === 'error');
  if (errors.length) throw new Error(errors.map((e) => e.formattedMessage).join('\n'));
  const { abi, evm } = out.contracts[`${name}.sol`][name];
  if (evm.deployedBytecode.object.length / 2 > 24576) throw new Error(`${name} is too large to deploy.`);
  const code = concatHex([`0x${evm.bytecode.object}`, encodeAbiParameters(args.map(() => ({ type: 'address' })), args)]);
  const address = getContractAddress({ opcode: 'CREATE2', from: PROXY, salt: SALT, bytecode: code });
  console.log(`${name} ${address}, ${size(code)} bytes, hash ${keccak256(code)}`);
  return { abi, code, address };
}
const chip = build('ChipIn', [CUSDC]), pots = build('Pots', [CUSDC]), faces = build('Faces', [chip.address]);
mkdirSync('src/gen', { recursive: true });
writeFileSync('src/gen/contract.ts', [['CHIPIN', 'chipInAbi', chip], ['POTS', 'potsAbi', pots], ['FACES', 'facesAbi', faces]].map(([name, abi, c]) => `export const ${name} = '${c.address}';\nexport const ${abi} = ${JSON.stringify(c.abi)} as const;\n`).join('') + `export const CREATOR = '${PROXY}';\n`);
writeFileSync('src/gen/code.ts', [['DATA', chip], ['POTS_DATA', pots], ['FACES_DATA', faces]].map(([name, c]) => `export const ${name} = '${concatHex([SALT, c.code])}';\n`).join('') + `export { CREATOR } from './contract.ts';\n`);

// App and alert icons, drawn from the logo.
const logo = readFileSync('public/icon.svg');
for (const [name, px] of [['icon-192', 192], ['icon-512', 512]]) await sharp(logo, { density: 1200 }).resize(px, px).png().toFile(`public/${name}.png`);
await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 4 24 24"><g fill="#fff"><path d="M15 6v10L7.5 22.500A10 10 0 0 1 15 6Z"/><path d="M17 6a10 10 0 0 1 9 9H17Z"/><path d="M26 17a10 10 0 0 1-17 7L17 17Z"/></g></svg>'), { density: 600 }).resize(96, 96).png().toFile('public/badge.png');

// Photos are free to use under the Unsplash License. Credits are on the Terms page.
const HERO = 'photo-1778694277039-5cbf0b9a1fcf', DINNER = 'photo-1789758385775-98ab6db59e00', TRIP = 'photo-1583377585350-58a76bfbdb27';
const FRIENDS = 'photo-1702740057602-2df17e898e31', MEAL = 'photo-1592861956120-e524fc739696';
const PHOTOS = {
  'hero.webp': [HERO, 1920, 1152, 'bottom'], 'hero-tall.webp': [HERO, 860, 1290, 'bottom'],
  'dinner-wide.webp': [DINNER, 1920, 1200, 'center'], 'dinner-tall.webp': [DINNER, 860, 1290, 'center'],
  'trip-wide.webp': [TRIP, 1920, 1200, 'center'], 'trip-tall.webp': [TRIP, 860, 1290, 'center'],
  'friends-wide.webp': [FRIENDS, 1920, 1200, 'center'], 'friends-tall.webp': [FRIENDS, 860, 1290, 'center'],
  'meal-wide.webp': [MEAL, 1920, 1200, 'center'], 'meal-tall.webp': [MEAL, 860, 1290, 'left'],
  'dinner.webp': [DINNER, 640, 770, 'center'], 'trip.webp': [TRIP, 640, 770, 'bottom'],
  'rent.webp': ['photo-1651407825746-f7a3ded5b07a', 640, 770, 'right'], 'celebration.webp': ['photo-1752134121792-d89fe098c8e3', 640, 770, 'center'],
};
if (!existsSync('public/photos/hero.webp')) {
  mkdirSync('public/photos', { recursive: true });
  const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return Buffer.from(await r.arrayBuffer()); };
  await Promise.all(Object.entries(PHOTOS).map(async ([name, [id, width, height, crop]]) => {
    const photo = await get(`https://images.unsplash.com/${id}?fm=jpg&q=90&w=${width}&h=${height}&fit=crop&crop=${crop}`)
      .catch(() => get(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/photos/${name}`));
    await sharp(photo).webp({ quality: 74 }).toFile(`public/photos/${name}`);
    if (name === 'hero.webp') await sharp(photo).resize(1200, 630).png().toFile('public/og.png');
  }));
}

// The landing page film, by cottonbro studio on Pexels, free under the Pexels License.
// It is made silent and small here. The last second fades into the first, so the loop has no jump.
const FILM = 'https://videos.pexels.com/video-files/3189045/3189045-hd_1920_1080_25fps.mp4';
if (!existsSync('public/video/hero.mp4')) try {
  const r = await fetch(FILM);
  if (!r.ok) throw new Error(String(r.status));
  mkdirSync('public/video', { recursive: true });
  writeFileSync('film.mp4', Buffer.from(await r.arrayBuffer()));
  // Some installers skip the step that makes the encoder runnable.
  const encoder = require('@ffmpeg-installer/ffmpeg').path;
  chmodSync(encoder, 0o755);
  const ffmpeg = (...args) => execFileSync(encoder, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
  const cut = (shape, rate, to) => ffmpeg('-i', 'film.mp4', '-filter_complex', `[0:v]${shape},format=yuv420p,split[a][b];[a]trim=1:9,setpts=PTS-STARTPTS[main];[b]trim=0:1,setpts=PTS-STARTPTS,format=yuva420p,fade=t=in:st=0:d=1:alpha=1,setpts=PTS+7/TB[start];[main][start]overlay=eof_action=pass,format=yuv420p[v]`, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-tune', 'fastdecode', '-crf', '28', '-maxrate', `${rate}k`, '-bufsize', `${rate}k`, '-g', '50', '-movflags', '+faststart', to);
  cut('scale=1280:720', 1300, 'public/video/hero.mp4');
  cut('crop=608:1080,scale=480:854', 750, 'public/video/hero-tall.mp4');
  // The still behind the film is its own first frame, so nothing jumps when it starts.
  ffmpeg('-ss', '1', '-i', 'film.mp4', '-frames:v', '1', 'film.png');
  await sharp('film.png').webp({ quality: 76 }).toFile('public/photos/hero.webp');
  await sharp('film.png').resize(860, 1290, { fit: 'cover' }).webp({ quality: 74 }).toFile('public/photos/hero-tall.webp');
  await sharp('film.png').resize(1200, 630).png().toFile('public/og.png');
  console.log('Film ready');
} catch (e) { console.log(`No film, the photo stays: ${e.message}`); rmSync('public/video', { recursive: true, force: true }); } finally { for (const f of ['film.mp4', 'film.png']) rmSync(f, { force: true }); }
