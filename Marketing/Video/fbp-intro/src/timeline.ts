// Turns video.json plus the recorded (or estimated) voice timings into frames: scene lengths, transitions,
// the moment each word is spoken, when each item reveals, and the caption phrases.
import {estimateLine} from './shared/estimate.mjs';
import {endsSentence, narrationLines, norm, parseCue} from './shared/words.mjs';
import type {Scene, TransitionKind, Video, Vo, Word} from './types';

export const FPS = 30;
export const TRANSITION = 16; // frames two scenes overlap during a transition

const f = (seconds: number) => Math.round(seconds * FPS);

// Seconds: `lead` before the first line, `gap` between lines of one scene, `tail` after the last line.
const TIMING: Record<Scene['type'], {lead: number; gap: number; tail: number}> = {
  title: {lead: 0.4, gap: 0.7, tail: 0.7},
  bullets: {lead: 0.5, gap: 0.7, tail: 0.9},
  media: {lead: 0.6, gap: 0.8, tail: 0.9},
  stats: {lead: 0.5, gap: 0.7, tail: 1.0},
  steps: {lead: 0.5, gap: 0.7, tail: 0.9},
  quote: {lead: 0.6, gap: 0.7, tail: 1.1},
  cta: {lead: 0.6, gap: 0.7, tail: 3.0},
  hook: {lead: 0.3, gap: 0.35, tail: 0.6},
  reveal: {lead: 1.0, gap: 0.4, tail: 1.6},
  screen: {lead: 1.0, gap: 0.6, tail: 1.6},
  devices: {lead: 0.5, gap: 0.5, tail: 1.2},
  logos: {lead: 0.6, gap: 0.6, tail: 1.6},
};
const TRANSITION_CYCLE: TransitionKind[] = ['ripple', 'slideUp', 'zoom', 'slideLeft'];

export type Line = {
  global: number; scene: number; k: number; say: string; show?: string;
  file?: string; duration: number; speechEnd: number; words: Word[]; estimated: boolean;
};
export type Voice = {line: number; file?: string; at: number; from: number; duration: number};
export type PlannedScene = {index: number; scene: Scene; from: number; duration: number; transition: TransitionKind; voices: Voice[]};
export type Plan = {total: number; scenes: PlannedScene[]; lines: Line[]};

export function buildPlan(video: Video, vo: Vo): Plan {
  const lines: Line[] = narrationLines(video).map((n: {say: string; show?: string; scene: number; k: number}, i: number) => {
    const rec = vo.lines[i];
    const recorded = !!rec && rec.text === n.say && rec.words.length > 0;
    const data = recorded ? rec! : estimateLine(n.say);
    return {global: i, scene: n.scene, k: n.k, say: n.say, show: n.show, file: recorded ? rec!.file : undefined,
      duration: data.duration, speechEnd: data.speechEnd, words: data.words, estimated: !recorded};
  });

  const scenes: PlannedScene[] = [];
  let start = 0;
  video.scenes.forEach((scene, si) => {
    const timing = TIMING[scene.type];
    const mine = lines.filter((l) => l.scene === si);
    let t = scene.lead ?? timing.lead;
    const voices: Voice[] = [];
    mine.forEach((l, k) => {
      if (k > 0) t += mine[k - 1].duration + (scene.gap ?? timing.gap);
      voices.push({line: l.global, file: l.file, at: f(t), from: start + f(t), duration: Math.ceil(l.duration * FPS) + 2});
    });
    const duration = f(t + mine[mine.length - 1].duration + (scene.tail ?? timing.tail));
    const transition = scene.transition ?? (si === 0 ? 'none' : TRANSITION_CYCLE[(si - 1) % TRANSITION_CYCLE.length]);
    scenes.push({index: si, scene, from: start, duration, transition, voices});
    start += duration - TRANSITION;
  });
  const last = scenes[scenes.length - 1];
  return {total: last.from + last.duration, scenes, lines};
}

/** Frame (relative to the scene's start) at which a word starts (or ends) being spoken. "word" or "word#2". */
export function cue(plan: Plan, sceneIndex: number, ref: string, edge: 'start' | 'end' = 'start'): number {
  const {word, occurrence} = parseCue(ref);
  let seen = 0;
  for (const v of plan.scenes[sceneIndex].voices) {
    for (const w of plan.lines[v.line].words) {
      if (norm(w.text) === norm(word) && ++seen === occurrence) return v.at + f(edge === 'start' ? w.start : w.end);
    }
  }
  throw new Error(`cue: "${ref}" not found in the narration of scene ${sceneIndex + 1}`);
}

/** First and last spoken frame of a scene, relative to its start. */
export function speechSpan(plan: Plan, sceneIndex: number) {
  const voices = plan.scenes[sceneIndex].voices;
  const lastVoice = voices[voices.length - 1];
  return {start: voices[0].at, end: lastVoice.at + f(plan.lines[lastVoice.line].speechEnd)};
}

/** Reveal frames for a list of items: the word they name, or an even spread across the narration. */
export function itemCues(plan: Plan, sceneIndex: number, refs: (string | undefined)[]): number[] {
  const {start, end} = speechSpan(plan, sceneIndex);
  const span = Math.max(24, end - start - 18);
  return refs.map((ref, i) => (ref ? cue(plan, sceneIndex, ref) : start + 6 + Math.round((i / Math.max(1, refs.length)) * span)));
}

/** The moments inside a scene that show something new (used by the visuals and the sound effects). */
export function reveals(plan: Plan, sceneIndex: number): number[] {
  const scene = plan.scenes[sceneIndex].scene;
  const {start, end} = speechSpan(plan, sceneIndex);
  switch (scene.type) {
    case 'bullets':
    case 'steps':
    case 'stats':
      return itemCues(plan, sceneIndex, scene.items.map((it) => it.at));
    case 'media':
      return itemCues(plan, sceneIndex, (scene.callouts ?? []).map((c) => c.at));
    case 'cta':
      return [start + 2, scene.at ? cue(plan, sceneIndex, scene.at) : start + Math.round((end - start) * 0.55)];
    case 'title':
      return [2, scene.at ? cue(plan, sceneIndex, scene.at) : start + 8];
    default:
      return [];
  }
}

/** Frame at which the last narration line of a scene finishes, relative to the scene. */
export const sceneSpeechEnd = (plan: Plan, sceneIndex: number) => speechSpan(plan, sceneIndex).end;

// Captions: short phrases with per-word timing, in absolute frames.
export type CaptionWord = {text: string; from: number; to: number};
export type CaptionChunk = {from: number; to: number; words: CaptionWord[]};

export function buildCaptions(plan: Plan, maxWords: number): CaptionChunk[] {
  const chunks: CaptionChunk[] = [];
  for (const scene of plan.scenes) {
    for (const v of scene.voices) {
      const line = plan.lines[v.line];
      const spoken = line.words;
      if (spoken.length === 0) continue;
      // A caption spelled differently from what is spoken (a web address, a number) is spread over the same time.
      const words: CaptionWord[] = line.show
        ? line.show.split(/\s+/).filter(Boolean).map((text, i, all) => {
            const a = spoken[Math.floor((i * spoken.length) / all.length)];
            const b = spoken[Math.min(spoken.length - 1, Math.floor(((i + 1) * spoken.length) / all.length) - 1)] ?? a;
            return {text, from: v.from + f(a.start), to: v.from + f(Math.max(a.end, b.end))};
          })
        : spoken.map((w) => ({text: w.text, from: v.from + f(w.start), to: v.from + f(w.end)}));
      // Sentences first; long ones split into even phrases, preferring a comma.
      const sentences: CaptionWord[][] = [[]];
      for (const w of words) {
        sentences[sentences.length - 1].push(w);
        if (endsSentence(w.text)) sentences.push([]);
      }
      for (const sentence of sentences.filter((x) => x.length)) {
        const k = Math.ceil(sentence.length / maxWords);
        const cuts: number[] = [];
        for (let j = 1; j < k; j++) {
          const ideal = Math.round((j * sentence.length) / k);
          const prev = cuts[cuts.length - 1] ?? 0;
          let cut = ideal;
          search: for (let d = 0; d <= 3; d++) {
            for (const c of [ideal - d, ideal + d]) {
              if (c > prev + 1 && c < sentence.length && /[,;،؛]$/.test(sentence[c - 1].text)) { cut = c; break search; }
            }
          }
          cuts.push(Math.max(prev + 1, cut));
        }
        [0, ...cuts].forEach((from, i) => {
          const part = sentence.slice(from, cuts[i] ?? sentence.length);
          if (part.length) chunks.push({from: part[0].from, to: part[part.length - 1].to, words: part});
        });
      }
    }
  }
  // Keep each phrase up until the next one starts (or a short hold at the end of a line).
  for (let i = 0; i < chunks.length; i++) {
    const next = chunks[i + 1];
    const hold = chunks[i].to + 8;
    chunks[i].to = next ? Math.min(next.from, Math.max(hold, chunks[i].to)) : hold;
  }
  return chunks;
}

/** Click moments of a custom "screen" scene (relative to the scene). */
export function screenClicks(plan: Plan, index: number): number[] {
  const span = plan.scenes[index];
  const targets = ((span.scene as unknown as {targets?: {at?: string}[]}).targets) ?? [];
  return targets.map((t, i, all) => (t.at ? cue(plan, index, t.at) : Math.round(span.voices[0].at + 30 + i * ((span.duration - 90) / all.length))));
}
