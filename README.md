1. Swap photo: replace `assets/photo.jpg` (kept at true aspect ratio; or change `photoFile` in `config/film.json`).
2. Swap text or music: edit `config/letter.txt` and `config/film.json` (titles/subtitles), or replace `assets/audio/score_final.wav` (or update `musicFile` in `config/film.json`).
3. Re-render 4K and 1080p MP4s: run `npm run render` to regenerate `out/final_4k.mp4` and `out/final_1080p.mp4`.
