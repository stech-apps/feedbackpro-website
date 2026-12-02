// The film page: draws the video one frame at a time for HyperFrames to capture.
// The build writes one HTML page per format (out/film/*.html) that loads this bundle and the props.
import React from 'react';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {FrameProvider, staticFile} from './engine';
import {Thumbnail} from './Thumbnail';
import {MainVideo} from './Video';
import {buildPlan, FPS} from './timeline';
import type {Brand, Props} from './types';

type FilmSettings = {props: Props; kind: 'video' | 'thumbnail'; width: number; height: number};

type FrameSource = {element: Element; ready?: Promise<unknown>; render: (time: number) => Promise<void> | void};
declare global {
  interface Window {
    __hyperframes?: {registerFrameSource(source: FrameSource): () => void};
    __bvkFrame?: (frame: number) => Promise<void>;
  }
}

const settings: FilmSettings = JSON.parse(document.getElementById('bvk-props')!.textContent!);
const {props, kind, width, height} = settings;
const total = kind === 'thumbnail' ? 1 : buildPlan(props.video, props.vo).total;
const stage = document.getElementById('stage')!;
const root = createRoot(stage);

/** The brand's own font files (video.json brand.fonts.files), loaded before the first frame. */
async function loadFonts(brand: Brand) {
  const files = brand.fonts?.files ?? [];
  await Promise.all(files.map(async (f) => {
    try {
      const face = new FontFace(f.family, `url(${staticFile(`media/${f.src}`)})`, {weight: String(f.weight ?? 400)});
      (document.fonts as unknown as {add(face: FontFace): void}).add(await face.load());
    } catch (e) {
      console.warn(`font not loaded: ${f.src}`, e);
    }
  }));
  await document.fonts.ready;
}

const once = (el: EventTarget, ok: string, timeoutMs = 15000) =>
  new Promise<void>((resolve) => {
    const done = () => { clearTimeout(timer); el.removeEventListener(ok, done); el.removeEventListener('error', done); resolve(); };
    const timer = setTimeout(done, timeoutMs);
    el.addEventListener(ok, done);
    el.addEventListener('error', done);
  });

/** Waits until every picture is decoded and every clip shows the frame for this moment. */
async function settleMedia() {
  const images = Array.from(stage.querySelectorAll('img'));
  await Promise.all(images.map((img) => (img.complete ? img.decode().catch(() => undefined) : once(img, 'load').then(() => img.decode().catch(() => undefined)))));
  const clips = Array.from(stage.querySelectorAll<HTMLVideoElement>('video[data-time]'));
  await Promise.all(clips.map(async (v) => {
    if (v.readyState < 1) await once(v, 'loadedmetadata');
    const want = Math.max(0, Math.min(Number(v.dataset.time), (v.duration || Infinity) - 0.001));
    if (Math.abs(v.currentTime - want) > 0.0005 || v.readyState < 2) {
      v.currentTime = want;
      await once(v, 'seeked');
    }
  }));
}

async function drawFrame(frame: number) {
  const f = Math.max(0, Math.min(total - 1, frame));
  flushSync(() => {
    root.render(
      <FrameProvider frame={f} config={{width, height, fps: FPS, durationInFrames: total}}>
        {kind === 'thumbnail' ? <Thumbnail {...props} /> : <MainVideo {...props} />}
      </FrameProvider>,
    );
  });
  await settleMedia();
}

const ready = loadFonts(props.video.brand).then(() => drawFrame(0));
window.__bvkFrame = drawFrame;

if (window.__hyperframes?.registerFrameSource) {
  window.__hyperframes.registerFrameSource({element: stage, ready, render: (time) => drawFrame(Math.round(time * FPS))});
}
