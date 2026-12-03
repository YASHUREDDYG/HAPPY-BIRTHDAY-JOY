import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const filmCfgPath = path.join(root, 'config', 'film.json');
const filmCfg = JSON.parse(fs.readFileSync(filmCfgPath, 'utf8'));

const letterPath = path.join(root, filmCfg.letterFile || 'config/letter.txt');
const letterText = fs.readFileSync(letterPath, 'utf8').replace(/\r\n/g, '\n').trim();
const letterParagraphs = letterText.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

const publicDir = path.join(root, 'public');
fs.mkdirSync(path.join(publicDir, 'clips', 'trimmed'), { recursive: true });
fs.mkdirSync(path.join(publicDir, 'audio'), { recursive: true });

function syncFile(srcRel, dstRel) {
  const src = path.join(root, 'assets', srcRel);
  const dst = path.join(publicDir, dstRel || srcRel);
  if (!fs.existsSync(src)) return false;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const needCopy = !fs.existsSync(dst) ||
    fs.statSync(src).size !== fs.statSync(dst).size ||
    fs.statSync(src).mtimeMs > fs.statSync(dst).mtimeMs;
  if (needCopy) {
    fs.copyFileSync(src, dst);
  }
  return true;
}

// Sync runtime media into public/ (keeps Remotion bundle lean)
const trimmedFiles = [
  '01_moon_open.mp4',
  '02_india_himalaya.mp4',
  '02b_india_river.mp4',
  '03_taj_video.mp4',
  '04_city_night.mp4',
  '05_asia_night.mp4',
  '05b_iss_night.mp4',
  '06_atmosphere.mp4',
  '07_earth_recede.mp4',
  '08_moon_full.mp4',
  '09_moon_craters.mp4',
  '09b_earthrise.mp4',
];
for (const f of trimmedFiles) {
  syncFile(path.join('clips', 'trimmed', f));
}
syncFile(path.join('clips', 'c_taj_sunrise_photo.jpg'));
syncFile(path.join('clips', 'd_mumbai_skyline_photo.jpg'));
syncFile(path.join('clips', 'i_starfield_hubble.jpg'));
syncFile(filmCfg.musicFile || 'audio/score_final.wav');

const photoRel = filmCfg.photoFile || 'photo.jpg';
const photoAbs = path.join(root, 'assets', photoRel);
let hasPhoto = false;
let photoWidth = 1080;
let photoHeight = 1350;

if (fs.existsSync(photoAbs) && fs.statSync(photoAbs).size > 1000) {
  hasPhoto = syncFile(photoRel);
  try {
    const out = execFileSync('ffprobe', [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height',
      '-of', 'csv=s=x:p=0',
      photoAbs,
    ], { encoding: 'utf8' }).trim();
    const parts = out.split('x').map(Number);
    if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
      photoWidth = parts[0];
      photoHeight = parts[1];
    }
  } catch (e) {
    console.warn('Could not probe photo dimensions, using default 4:5:', e.message);
  }
}

const outData = {
  ...filmCfg,
  letterParagraphs,
  hasPhoto,
  photoWidth,
  photoHeight,
};

const outPath = path.join(root, 'src', 'generated-config.json');
fs.writeFileSync(outPath, JSON.stringify(outData, null, 2));
console.log('Generated src/generated-config.json | hasPhoto=' + hasPhoto + ' (' + photoWidth + 'x' + photoHeight + ')');
