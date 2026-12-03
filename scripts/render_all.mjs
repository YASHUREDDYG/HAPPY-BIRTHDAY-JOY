import { execFileSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'out');
fs.mkdirSync(outDir, { recursive: true });

function run(cmd, args) {
  console.log('>', cmd, args.join(' '));
  execFileSync(cmd, args, { cwd: root, stdio: 'inherit' });
}

// 1. Refresh generated-config.json from config/film.json, config/letter.txt, assets/photo.jpg
run(process.execPath, ['scripts/prepare_config.mjs']);

// 2. Render 4K master via Remotion
const remotionCli = path.join(root, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
const master4k = path.join(outDir, 'master_4k.mov');
run(process.execPath, [
  remotionCli, 'render', 'src/index.ts', 'MoonFilm', master4k,
  '--codec=h264', '--crf=12', '--pixel-format=yuv420p', '--audio-codec=pcm-16'
]);

// 3. Encode final_4k.mp4 (3840x2160, 24fps, H.264 >= 40 Mbps, AAC 320 kbps + subtle film grain)
const final4k = path.join(outDir, 'final_4k.mp4');
run('ffmpeg', [
  '-y', '-i', master4k,
  '-vf', 'noise=alls=2:allf=t+u',
  '-c:v', 'libx264', '-preset', 'medium', '-profile:v', 'high', '-level', '5.1',
  '-b:v', '46M', '-minrate', '40M', '-maxrate', '60M', '-bufsize', '80M',
  '-r', '24', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '320k', '-ar', '48000',
  '-movflags', '+faststart',
  final4k
]);

// 4. Encode final_1080p.mp4 for WhatsApp
const final1080 = path.join(outDir, 'final_1080p.mp4');
run('ffmpeg', [
  '-y', '-i', final4k,
  '-vf', 'scale=1920:1080:flags=lanczos',
  '-c:v', 'libx264', '-preset', 'medium', '-profile:v', 'high', '-level', '4.1',
  '-crf', '20', '-maxrate', '6M', '-bufsize', '12M',
  '-r', '24', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
  '-movflags', '+faststart',
  final1080
]);

if (fs.existsSync(master4k)) {
  fs.unlinkSync(master4k);
}
console.log('ALL RENDERS COMPLETE:', final4k, final1080);
