// The kit's own small frame engine: the handful of building blocks the scenes use
// (current frame, video size, interpolate, easing, sequences, pictures, clips).
// Each frame of the video is drawn by rendering the React tree for that frame number;
// HyperFrames (Apache-2.0) then captures the page frame by frame and encodes it.
import React, {createContext, useContext} from 'react';

export type VideoConfig = {width: number; height: number; fps: number; durationInFrames: number};

const FrameCtx = createContext(0);
const ConfigCtx = createContext<VideoConfig>({width: 1920, height: 1080, fps: 30, durationInFrames: 1});

export const FrameProvider: React.FC<{frame: number; config: VideoConfig; children: React.ReactNode}> = ({frame, config, children}) => (
  <ConfigCtx.Provider value={config}>
    <FrameCtx.Provider value={frame}>{children}</FrameCtx.Provider>
  </ConfigCtx.Provider>
);

/** Frame number, relative to the enclosing Sequence. */
export const useCurrentFrame = () => useContext(FrameCtx);
export const useVideoConfig = () => useContext(ConfigCtx);

export {Easing, interpolate} from './motion';

// ---- layout ----
export const AbsoluteFill: React.FC<{style?: React.CSSProperties; children?: React.ReactNode}> = ({style, children}) => (
  <div style={{position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', ...style}}>{children}</div>
);

/** Shows its children from `from` for `durationInFrames` frames; inside, the frame counts from 0. */
export const Sequence: React.FC<{from: number; durationInFrames?: number; name?: string; children: React.ReactNode}> = ({from, durationInFrames = Infinity, children}) => {
  const frame = useCurrentFrame();
  if (frame < from || frame >= from + durationInFrames) return null;
  return (
    <FrameCtx.Provider value={frame - from}>
      <AbsoluteFill>{children}</AbsoluteFill>
    </FrameCtx.Provider>
  );
};

// ---- files ----
/** URL of a file in the project's public/ folder (copied next to the film page by the build). */
export const staticFile = (path: string) => `public/${path.split('/').map(encodeURIComponent).join('/')}`;

export const Img: React.FC<{src: string; style?: React.CSSProperties}> = ({src, style}) => <img src={src} style={style} alt="" />;

/** A muted clip, shown at the frame that matches the scene's own time (the film page seeks it before each capture). */
export const OffthreadVideo: React.FC<{src: string; style?: React.CSSProperties; muted?: boolean}> = ({src, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return <video src={src} style={style} muted playsInline preload="auto" data-time={(frame / fps).toFixed(4)} />;
};
