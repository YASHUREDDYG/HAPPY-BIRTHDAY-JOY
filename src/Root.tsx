import React from 'react';
import { Composition } from 'remotion';
import { MoonFilm } from './MoonFilm';
import cfg from './generated-config.json';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="MoonFilm"
        component={MoonFilm}
        durationInFrames={cfg.durationSeconds * cfg.fps}
        fps={cfg.fps}
        width={3840}
        height={2160}
      />
    </>
  );
};
