import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont as loadCormorant } from '@remotion/google-fonts/CormorantGaramond';
import cfg from './generated-config.json';

const { fontFamily: serifFont } = loadCormorant('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin'],
});

const F = (sec: number) => Math.round(sec * 24);

const fadeEnvelope = (
  frame: number,
  start: number,
  end: number,
  fadeInFrames = 14,
  fadeOutFrames = 14
) => {
  if (frame < start || frame > end) return 0;
  const inEnd = Math.min(start + fadeInFrames, (start + end) / 2);
  const outStart = Math.max(end - fadeOutFrames, (start + end) / 2);
  if (frame < inEnd) {
    return interpolate(frame, [start, inEnd], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  }
  if (frame > outStart) {
    return interpolate(frame, [outStart, end], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  }
  return 1;
};

const BloomFlash: React.FC<{
  peakSec: number;
  widthSec?: number;
  color?: string;
  intensity?: number;
}> = ({ peakSec, widthSec = 0.85, color = 'rgba(255, 240, 215, 0.92)', intensity = 0.85 }) => {
  const frame = useCurrentFrame();
  const peak = F(peakSec);
  const half = F(widthSec);
  const alpha = interpolate(
    frame,
    [peak - half, peak, peak + half],
    [0, intensity, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  if (alpha <= 0.005) return null;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        opacity: alpha,
        mixBlendMode: 'screen',
        background: `radial-gradient(circle at 50% 50%, ${color} 0%, rgba(255,255,255,0.45) 38%, rgba(255,255,255,0) 78%)`,
      }}
    />
  );
};

const SubtitleOverlay: React.FC<{
  text: string;
  startSec: number;
  endSec: number;
}> = ({ text, startSec, endSec }) => {
  const frame = useCurrentFrame();
  const start = F(startSec);
  const end = F(endSec);
  const opacity = fadeEnvelope(frame, start, end, 14, 14);
  if (opacity <= 0.005) return null;
  const translateY = interpolate(frame, [start, start + 18], [16, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingBottom: 140,
        paddingLeft: 260,
        paddingRight: 260,
        pointerEvents: 'none',
        opacity,
      }}
    >
      <div
        style={{
          transform: `translateY(${translateY}px)`,
          fontFamily: serifFont,
          fontSize: 82,
          fontWeight: 500,
          lineHeight: 1.28,
          letterSpacing: '0.015em',
          color: '#F7F8FA',
          textAlign: 'center',
          maxWidth: 2700,
          padding: '24px 56px',
          borderRadius: 24,
          background: 'linear-gradient(180deg, rgba(6,10,18,0.18) 0%, rgba(6,10,18,0.58) 100%)',
          textShadow: '0 4px 28px rgba(0,0,0,0.88), 0 1px 6px rgba(0,0,0,0.9)',
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

const VideoLayer: React.FC<{
  src: string;
  startSec: number;
  endSec: number;
  fadeInSec?: number;
  fadeOutSec?: number;
  scaleFrom?: number;
  scaleTo?: number;
  translateYFrom?: number;
  translateYTo?: number;
  rotateFrom?: number;
  rotateTo?: number;
  filter?: string;
  playbackRate?: number;
  circularMask?: boolean;
}> = ({
  src,
  startSec,
  endSec,
  fadeInSec = 0.8,
  fadeOutSec = 0.8,
  scaleFrom = 1.0,
  scaleTo = 1.08,
  translateYFrom = 0,
  translateYTo = 0,
  rotateFrom = 0,
  rotateTo = 0,
  filter = 'none',
  playbackRate = 1,
  circularMask = false,
}) => {
  const frame = useCurrentFrame();
  const start = F(startSec);
  const end = F(endSec);
  const overlapStart = Math.max(0, start - F(fadeInSec * 0.5));
  const overlapEnd = end + F(fadeOutSec * 0.5);
  const dur = overlapEnd - overlapStart;

  if (frame < overlapStart || frame > overlapEnd) return null;

  const opacity = fadeEnvelope(frame, overlapStart, overlapEnd, F(fadeInSec), F(fadeOutSec));
  const prog = interpolate(frame, [overlapStart, overlapEnd], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = scaleFrom + (scaleTo - scaleFrom) * prog;
  const ty = translateYFrom + (translateYTo - translateYFrom) * prog;
  const rot = rotateFrom + (rotateTo - rotateFrom) * prog;

  return (
    <Sequence from={overlapStart} durationInFrames={dur} layout="none">
      <AbsoluteFill style={{ opacity, overflow: 'hidden', backgroundColor: 'transparent' }}>
        <div
          style={{
            width: '100%',
            height: '100%',
            transform: `translateY(${ty}px) scale(${scale}) rotate(${rot}deg)`,
            transformOrigin: '50% 50%',
            filter,
            ...(circularMask
              ? {
                  WebkitMaskImage:
                    'radial-gradient(closest-side at 50% 50%, rgba(0,0,0,1) 93%, rgba(0,0,0,0) 100%)',
                  maskImage:
                    'radial-gradient(closest-side at 50% 50%, rgba(0,0,0,1) 93%, rgba(0,0,0,0) 100%)',
                }
              : {}),
          }}
        >
          <OffthreadVideo
            src={staticFile(src)}
            muted
            playbackRate={playbackRate}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </div>
      </AbsoluteFill>
    </Sequence>
  );
};

const PhotoLayer: React.FC<{
  src: string;
  startSec: number;
  endSec: number;
  fadeInSec?: number;
  fadeOutSec?: number;
  scaleFrom?: number;
  scaleTo?: number;
  translateYFrom?: number;
  translateYTo?: number;
  filter?: string;
}> = ({
  src,
  startSec,
  endSec,
  fadeInSec = 0.8,
  fadeOutSec = 0.8,
  scaleFrom = 1.0,
  scaleTo = 1.1,
  translateYFrom = 0,
  translateYTo = 0,
  filter = 'none',
}) => {
  const frame = useCurrentFrame();
  const start = F(startSec);
  const end = F(endSec);
  const overlapStart = Math.max(0, start - F(fadeInSec * 0.5));
  const overlapEnd = end + F(fadeOutSec * 0.5);

  if (frame < overlapStart || frame > overlapEnd) return null;

  const opacity = fadeEnvelope(frame, overlapStart, overlapEnd, F(fadeInSec), F(fadeOutSec));
  const prog = interpolate(frame, [overlapStart, overlapEnd], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scale = scaleFrom + (scaleTo - scaleFrom) * prog;
  const ty = translateYFrom + (translateYTo - translateYFrom) * prog;

  return (
    <AbsoluteFill style={{ opacity, overflow: 'hidden' }}>
      <Img
        src={staticFile(src)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `translateY(${ty}px) scale(${scale})`,
          transformOrigin: '50% 50%',
          filter,
        }}
      />
    </AbsoluteFill>
  );
};

const OpeningTitles: React.FC = () => {
  const frame = useCurrentFrame();
  const op1 = fadeEnvelope(frame, F(1.0), F(3.9), 16, 14);
  const op2 = fadeEnvelope(frame, F(4.0), F(6.8), 14, 14);

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 190 }}>
      {op1 > 0.005 && (
        <div
          style={{
            position: 'absolute',
            bottom: 190,
            opacity: op1,
            fontFamily: serifFont,
            fontSize: 96,
            fontWeight: 500,
            letterSpacing: '0.03em',
            color: '#F4F7FC',
            textShadow: '0 6px 34px rgba(0,0,0,0.9)',
          }}
        >
          {cfg.openingLine1}
        </div>
      )}
      {op2 > 0.005 && (
        <div
          style={{
            position: 'absolute',
            bottom: 190,
            opacity: op2,
            fontFamily: serifFont,
            fontSize: 102,
            fontWeight: 600,
            fontStyle: 'italic',
            letterSpacing: '0.025em',
            color: '#FFEBD0',
            textShadow: '0 6px 34px rgba(0,0,0,0.9)',
          }}
        >
          {cfg.openingLine2}
        </div>
      )}
    </AbsoluteFill>
  );
};

const FinaleSection: React.FC = () => {
  const frame = useCurrentFrame();
  const start = F(70); // 1:10
  const end = F(87);   // 1:27
  if (frame < start - 16 || frame > end + 16) return null;

  const sectionOp = fadeEnvelope(frame, start - 12, end + 12, 22, 22);
  const rel = Math.max(0, frame - start);
  const zoomProg = interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const photoZoom = 1.0 + 0.065 * zoomProg;

  // Compute true aspect ratio box inside left column (max 1180w x 1540h)
  const maxW = 1180;
  const maxH = 1520;
  const ar = (cfg.photoWidth || 1080) / (cfg.photoHeight || 1350);
  let frameW = maxW;
  let frameH = frameW / ar;
  if (frameH > maxH) {
    frameH = maxH;
    frameW = frameH * ar;
  }

  // Paragraph reveal timings inside 17s window (0s..12s reveal, hold until 17s)
  const paragraphs: string[] = cfg.letterParagraphs;
  const stepFrames = Math.floor(F(11.0) / Math.max(1, paragraphs.length));

  return (
    <AbsoluteFill style={{ opacity: sectionOp }}>
      {/* Darkened softly blurred lunar surface */}
      <Sequence from={Math.max(0, start - 14)} durationInFrames={end - start + 32} layout="none">
        <AbsoluteFill style={{ overflow: 'hidden' }}>
          <OffthreadVideo
            src={staticFile('clips/trimmed/09b_earthrise.mp4')}
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${1.06 + 0.05 * zoomProg})`,
              filter: 'blur(12px) brightness(0.32) saturate(0.85)',
            }}
          />
          <AbsoluteFill
            style={{
              background:
                'radial-gradient(ellipse at 30% 50%, rgba(16,24,42,0.35) 0%, rgba(4,7,14,0.78) 100%)',
            }}
          />
        </AbsoluteFill>
      </Sequence>

      {/* Split Layout: Left Photo, Right Letter */}
      <AbsoluteFill
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingLeft: 180,
          paddingRight: 180,
          paddingTop: 120,
          paddingBottom: 120,
          gap: 130,
        }}
      >
        {/* LEFT: Softly glowing rounded frame with true aspect ratio */}
        <div
          style={{
            width: 1240,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: frameW,
              height: frameH,
              borderRadius: 42,
              overflow: 'hidden',
              border: '3px solid rgba(226, 238, 255, 0.42)',
              boxShadow:
                '0 0 90px rgba(175, 208, 255, 0.28), 0 0 28px rgba(255, 236, 204, 0.22), 0 32px 80px rgba(0, 0, 0, 0.78)',
              backgroundColor: '#0A0F1A',
              position: 'relative',
            }}
          >
            {cfg.hasPhoto ? (
              <Img
                src={staticFile(cfg.photoFile)}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: `scale(${photoZoom})`,
                  transformOrigin: '50% 42%',
                }}
              />
            ) : (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  position: 'relative',
                  backgroundColor: '#050811',
                }}
              >
                <OffthreadVideo
                  src={staticFile('clips/trimmed/01_moon_open.mp4')}
                  muted
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `scale(${photoZoom})`,
                    filter: 'brightness(1.08) contrast(1.05)',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'linear-gradient(180deg, rgba(6,10,18,0.12) 0%, rgba(6,10,18,0.08) 65%, rgba(6,10,18,0.78) 100%)',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'flex-end',
                    paddingBottom: 64,
                  }}
                >
                  <div
                    style={{
                      fontFamily: serifFont,
                      fontSize: 68,
                      fontStyle: 'italic',
                      color: 'rgba(244,248,255,0.92)',
                      letterSpacing: '0.04em',
                      textShadow: '0 4px 24px rgba(0,0,0,0.9)',
                    }}
                  >
                    For Joy
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Letter appearing line-by-line / paragraph-by-paragraph with fades */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 36,
            padding: '62px 76px',
            borderRadius: 36,
            background: 'linear-gradient(155deg, rgba(10,16,28,0.58) 0%, rgba(6,10,18,0.44) 100%)',
            border: '1px solid rgba(220, 232, 255, 0.16)',
            boxShadow: '0 24px 64px rgba(0, 0, 0, 0.5)',
          }}
        >
          {paragraphs.map((para, idx) => {
            const pStart = idx * stepFrames + 8;
            const pOp = interpolate(rel, [pStart, pStart + 20], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const pY = interpolate(rel, [pStart, pStart + 22], [18, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const isGreeting = idx === 0;
            const isSignoff = idx === paragraphs.length - 1;
            const isWish = idx === paragraphs.length - 2;

            return (
              <div
                key={idx}
                style={{
                  opacity: pOp,
                  transform: `translateY(${pY}px)`,
                  fontFamily: serifFont,
                  fontSize: isGreeting ? 60 : isSignoff ? 54 : 50,
                  fontWeight: isGreeting || isWish || isSignoff ? 600 : 400,
                  fontStyle: isGreeting || isWish ? 'italic' : 'normal',
                  lineHeight: 1.44,
                  letterSpacing: '0.01em',
                  color: isSignoff ? '#FFE8C8' : '#F4F7FC',
                  whiteSpace: 'pre-line',
                  textShadow: '0 2px 14px rgba(0,0,0,0.65)',
                }}
              >
                {para}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const FinalStarCard: React.FC = () => {
  const frame = useCurrentFrame();
  const start = F(87); // 1:27
  const end = F(97);   // 1:37
  if (frame < start - 16) return null;

  const bgOp = interpolate(frame, [start - 14, start + 14, end - 36, end], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const textOp = interpolate(frame, [start + 18, start + 42, end - 44, end - 14], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const prog = interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ opacity: bgOp, backgroundColor: '#000000' }}>
      <Img
        src={staticFile('clips/i_starfield_hubble.jpg')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${1.02 + 0.08 * prog})`,
          filter: 'brightness(0.76) contrast(1.08)',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(2,4,10,0.32) 0%, rgba(0,0,0,0.72) 100%)',
        }}
      />
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          opacity: textOp,
        }}
      >
        <div
          style={{
            fontFamily: serifFont,
            fontSize: 128,
            fontWeight: 500,
            letterSpacing: '0.07em',
            color: '#F7F9FF',
            textAlign: 'center',
            textShadow: '0 0 48px rgba(210, 228, 255, 0.45), 0 6px 32px rgba(0,0,0,0.9)',
          }}
        >
          {cfg.finalTitle}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const MoonFilm: React.FC = () => {
  const { durationInFrames } = useVideoConfig();

  return (
    <AbsoluteFill style={{ backgroundColor: '#000000' }}>
      <Audio src={staticFile(cfg.musicFile)} volume={1} />

      {/* 0:00-0:07 Black -> Moon close-up fades up */}
      <VideoLayer
        src="clips/trimmed/01_moon_open.mp4"
        startSec={0.5}
        endSec={7.2}
        fadeInSec={1.8}
        fadeOutSec={1.0}
        scaleFrom={1.0}
        scaleTo={1.08}
      />

      {/* 0:07-0:20 India aerial at golden hour, slow push-in */}
      <VideoLayer
        src="clips/trimmed/02_india_himalaya.mp4"
        startSec={7.0}
        endSec={13.8}
        fadeInSec={1.2}
        fadeOutSec={1.2}
        scaleFrom={1.0}
        scaleTo={1.12}
      />
      <VideoLayer
        src="clips/trimmed/02b_india_river.mp4"
        startSec={13.5}
        endSec={20.2}
        fadeInSec={1.2}
        fadeOutSec={1.2}
        scaleFrom={1.0}
        scaleTo={1.12}
      />

      {/* 0:20-0:34 Taj Mahal at dawn + reflection pool */}
      <PhotoLayer
        src="clips/c_taj_sunrise_photo.jpg"
        startSec={20.0}
        endSec={29.6}
        fadeInSec={1.2}
        fadeOutSec={1.2}
        scaleFrom={1.0}
        scaleTo={1.11}
        filter="brightness(1.06) contrast(1.04) saturate(1.08) sepia(0.08)"
      />
      <VideoLayer
        src="clips/trimmed/03_taj_video.mp4"
        startSec={29.4}
        endSec={34.0}
        fadeInSec={1.0}
        fadeOutSec={1.0}
        scaleFrom={1.02}
        scaleTo={1.10}
      />

      {/* 0:34-0:42 Indian city lights at night */}
      <PhotoLayer
        src="clips/d_mumbai_skyline_photo.jpg"
        startSec={34.0}
        endSec={38.6}
        fadeInSec={1.1}
        fadeOutSec={1.0}
        scaleFrom={1.02}
        scaleTo={1.10}
        translateYFrom={0}
        translateYTo={-24}
        filter="contrast(1.08) saturate(1.1)"
      />
      <VideoLayer
        src="clips/trimmed/04_city_night.mp4"
        startSec={38.4}
        endSec={46.2}
        fadeInSec={1.0}
        fadeOutSec={1.0}
        scaleFrom={1.0}
        scaleTo={1.36}
        translateYFrom={0}
        translateYTo={-140}
      />

      {/* 0:42-0:58 JOURNEY: India -> ISS night -> atmosphere glow -> Earth shrinking */}
      <VideoLayer
        src="clips/trimmed/05_asia_night.mp4"
        startSec={45.8}
        endSec={48.8}
        fadeInSec={0.9}
        fadeOutSec={0.9}
        scaleFrom={1.16}
        scaleTo={1.02}
        rotateFrom={-2}
        rotateTo={1}
      />
      <VideoLayer
        src="clips/trimmed/05b_iss_night.mp4"
        startSec={48.4}
        endSec={51.5}
        fadeInSec={0.9}
        fadeOutSec={0.9}
        scaleFrom={1.06}
        scaleTo={1.14}
      />
      <VideoLayer
        src="clips/trimmed/06_atmosphere.mp4"
        startSec={51.1}
        endSec={54.6}
        fadeInSec={0.9}
        fadeOutSec={0.9}
        scaleFrom={1.14}
        scaleTo={1.0}
      />
      <VideoLayer
        src="clips/trimmed/07_earth_recede.mp4"
        startSec={54.2}
        endSec={58.3}
        fadeInSec={0.9}
        fadeOutSec={0.9}
        scaleFrom={1.35}
        scaleTo={0.28}
        circularMask
      />

      {/* 0:58-1:10 Moon grows from small disc to filling frame, then crater detail */}
      <VideoLayer
        src="clips/trimmed/08_moon_full.mp4"
        startSec={58.0}
        endSec={64.0}
        fadeInSec={0.9}
        fadeOutSec={1.1}
        scaleFrom={0.22}
        scaleTo={1.52}
        circularMask
      />
      <VideoLayer
        src="clips/trimmed/09_moon_craters.mp4"
        startSec={63.6}
        endSec={70.4}
        fadeInSec={1.1}
        fadeOutSec={1.2}
        scaleFrom={1.0}
        scaleTo={1.10}
      />

      {/* Hidden-cut light bloom flashes */}
      <BloomFlash peakSec={7.0} widthSec={0.75} color="rgba(255, 226, 178, 0.9)" intensity={0.55} />
      <BloomFlash peakSec={46.0} widthSec={0.7} color="rgba(255, 232, 196, 0.95)" intensity={0.82} />
      <BloomFlash peakSec={48.6} widthSec={0.6} color="rgba(200, 230, 255, 0.92)" intensity={0.68} />
      <BloomFlash peakSec={51.3} widthSec={0.6} color="rgba(180, 224, 255, 0.95)" intensity={0.72} />
      <BloomFlash peakSec={54.4} widthSec={0.65} color="rgba(210, 234, 255, 0.95)" intensity={0.75} />
      <BloomFlash peakSec={58.1} widthSec={0.7} color="rgba(232, 240, 255, 0.95)" intensity={0.72} />

      {/* Finale 1:10-1:27 */}
      <FinaleSection />

      {/* Final Star Card 1:27-1:37 */}
      <FinalStarCard />

      {/* Opening Titles & Subtitles 1-5 */}
      <OpeningTitles />
      <SubtitleOverlay text={cfg.subtitles[0]} startSec={7.8} endSec={13.4} />
      <SubtitleOverlay text={cfg.subtitles[1]} startSec={14.0} endSec={19.6} />
      <SubtitleOverlay text={cfg.subtitles[2]} startSec={21.5} endSec={32.5} />
      <SubtitleOverlay text={cfg.subtitles[3]} startSec={43.0} endSec={49.8} />
      <SubtitleOverlay text={cfg.subtitles[4]} startSec={50.4} endSec={57.5} />

      {/* Global gentle vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.42) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};
