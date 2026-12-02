// src/shared/words.mjs
var norm = (s) => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}']/gu, "");
var endsSentence = (word) => /[.!?:؟۔。！？]["')\]]?$/u.test(word);
var parseCue = (ref) => {
  const m = /^(.*?)(?:#(\d+))?$/.exec(String(ref).trim());
  return { word: m[1], occurrence: m[2] ? Number(m[2]) : 1 };
};
var splitWords = (text) => String(text).split(/\s+/).filter(Boolean);
var asList = (value) => value === void 0 || value === null ? [] : Array.isArray(value) ? value : [value];
var narrationLines = (video) => video.scenes.flatMap((scene, sceneIndex) => {
  const say = asList(scene.say);
  const show = asList(scene.show);
  return say.map((text, k) => ({ say: text, show: show[k], scene: sceneIndex, k }));
});

// src/shared/estimate.mjs
var WORDS_PER_SECOND = 2.6;
var PAD = 0.35;
function estimateLine(text) {
  const words = splitWords(text);
  const speech = Math.max(0.4, words.length / WORDS_PER_SECOND);
  const weights = words.map((w) => w.length + 1.5);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let t = 0.05;
  const out = words.map((w, i) => {
    const span = weights[i] / total * speech;
    const word = { text: w, start: t, end: t + span * 0.92 };
    t += span;
    return word;
  });
  return { duration: t + PAD, speechEnd: out.at(-1)?.end ?? 0, words: out };
}

// src/timeline.ts
var FPS = 30;
var TRANSITION = 16;
var f = (seconds) => Math.round(seconds * FPS);
var TIMING = {
  title: { lead: 0.4, gap: 0.7, tail: 0.7 },
  bullets: { lead: 0.5, gap: 0.7, tail: 0.9 },
  media: { lead: 0.6, gap: 0.8, tail: 0.9 },
  stats: { lead: 0.5, gap: 0.7, tail: 1 },
  steps: { lead: 0.5, gap: 0.7, tail: 0.9 },
  quote: { lead: 0.6, gap: 0.7, tail: 1.1 },
  cta: { lead: 0.6, gap: 0.7, tail: 3 },
  hook: { lead: 0.3, gap: 0.35, tail: 0.6 },
  reveal: { lead: 1, gap: 0.4, tail: 1.6 },
  screen: { lead: 1, gap: 0.6, tail: 1.6 },
  devices: { lead: 0.5, gap: 0.5, tail: 1.2 },
  logos: { lead: 0.6, gap: 0.6, tail: 1.6 }
};
var TRANSITION_CYCLE = ["ripple", "slideUp", "zoom", "slideLeft"];
function buildPlan(video, vo) {
  const lines = narrationLines(video).map((n, i) => {
    const rec = vo.lines[i];
    const recorded = !!rec && rec.text === n.say && rec.words.length > 0;
    const data = recorded ? rec : estimateLine(n.say);
    return {
      global: i,
      scene: n.scene,
      k: n.k,
      say: n.say,
      show: n.show,
      file: recorded ? rec.file : void 0,
      duration: data.duration,
      speechEnd: data.speechEnd,
      words: data.words,
      estimated: !recorded
    };
  });
  const scenes = [];
  let start = 0;
  video.scenes.forEach((scene, si) => {
    const timing = TIMING[scene.type];
    const mine = lines.filter((l) => l.scene === si);
    let t = scene.lead ?? timing.lead;
    const voices = [];
    mine.forEach((l, k) => {
      if (k > 0) t += mine[k - 1].duration + (scene.gap ?? timing.gap);
      voices.push({ line: l.global, file: l.file, at: f(t), from: start + f(t), duration: Math.ceil(l.duration * FPS) + 2 });
    });
    const duration = f(t + mine[mine.length - 1].duration + (scene.tail ?? timing.tail));
    const transition = scene.transition ?? (si === 0 ? "none" : TRANSITION_CYCLE[(si - 1) % TRANSITION_CYCLE.length]);
    scenes.push({ index: si, scene, from: start, duration, transition, voices });
    start += duration - TRANSITION;
  });
  const last = scenes[scenes.length - 1];
  return { total: last.from + last.duration, scenes, lines };
}
function cue(plan, sceneIndex, ref, edge = "start") {
  const { word, occurrence } = parseCue(ref);
  let seen = 0;
  for (const v of plan.scenes[sceneIndex].voices) {
    for (const w of plan.lines[v.line].words) {
      if (norm(w.text) === norm(word) && ++seen === occurrence) return v.at + f(edge === "start" ? w.start : w.end);
    }
  }
  throw new Error(`cue: "${ref}" not found in the narration of scene ${sceneIndex + 1}`);
}
function speechSpan(plan, sceneIndex) {
  const voices = plan.scenes[sceneIndex].voices;
  const lastVoice = voices[voices.length - 1];
  return { start: voices[0].at, end: lastVoice.at + f(plan.lines[lastVoice.line].speechEnd) };
}
function itemCues(plan, sceneIndex, refs) {
  const { start, end } = speechSpan(plan, sceneIndex);
  const span = Math.max(24, end - start - 18);
  return refs.map((ref, i) => ref ? cue(plan, sceneIndex, ref) : start + 6 + Math.round(i / Math.max(1, refs.length) * span));
}
function reveals(plan, sceneIndex) {
  const scene = plan.scenes[sceneIndex].scene;
  const { start, end } = speechSpan(plan, sceneIndex);
  switch (scene.type) {
    case "bullets":
    case "steps":
    case "stats":
      return itemCues(plan, sceneIndex, scene.items.map((it) => it.at));
    case "media":
      return itemCues(plan, sceneIndex, (scene.callouts ?? []).map((c) => c.at));
    case "cta":
      return [start + 2, scene.at ? cue(plan, sceneIndex, scene.at) : start + Math.round((end - start) * 0.55)];
    case "title":
      return [2, scene.at ? cue(plan, sceneIndex, scene.at) : start + 8];
    default:
      return [];
  }
}
function buildCaptions(plan, maxWords) {
  const chunks = [];
  for (const scene of plan.scenes) {
    for (const v of scene.voices) {
      const line = plan.lines[v.line];
      const spoken = line.words;
      if (spoken.length === 0) continue;
      const words = line.show ? line.show.split(/\s+/).filter(Boolean).map((text, i, all) => {
        const a = spoken[Math.floor(i * spoken.length / all.length)];
        const b = spoken[Math.min(spoken.length - 1, Math.floor((i + 1) * spoken.length / all.length) - 1)] ?? a;
        return { text, from: v.from + f(a.start), to: v.from + f(Math.max(a.end, b.end)) };
      }) : spoken.map((w) => ({ text: w.text, from: v.from + f(w.start), to: v.from + f(w.end) }));
      const sentences = [[]];
      for (const w of words) {
        sentences[sentences.length - 1].push(w);
        if (endsSentence(w.text)) sentences.push([]);
      }
      for (const sentence of sentences.filter((x) => x.length)) {
        const k = Math.ceil(sentence.length / maxWords);
        const cuts = [];
        for (let j = 1; j < k; j++) {
          const ideal = Math.round(j * sentence.length / k);
          const prev = cuts[cuts.length - 1] ?? 0;
          let cut = ideal;
          search: for (let d = 0; d <= 3; d++) {
            for (const c of [ideal - d, ideal + d]) {
              if (c > prev + 1 && c < sentence.length && /[,;،؛]$/.test(sentence[c - 1].text)) {
                cut = c;
                break search;
              }
            }
          }
          cuts.push(Math.max(prev + 1, cut));
        }
        [0, ...cuts].forEach((from, i) => {
          const part = sentence.slice(from, cuts[i] ?? sentence.length);
          if (part.length) chunks.push({ from: part[0].from, to: part[part.length - 1].to, words: part });
        });
      }
    }
  }
  for (let i = 0; i < chunks.length; i++) {
    const next = chunks[i + 1];
    const hold = chunks[i].to + 8;
    chunks[i].to = next ? Math.min(next.from, Math.max(hold, chunks[i].to)) : hold;
  }
  return chunks;
}
function screenClicks(plan, index) {
  const span = plan.scenes[index];
  const targets = span.scene.targets ?? [];
  return targets.map((t, i, all) => t.at ? cue(plan, index, t.at) : Math.round(span.voices[0].at + 30 + i * ((span.duration - 90) / all.length)));
}

// src/motion.ts
var bezier = (x1, y1, x2, y2) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sx(t) - x;
      if (Math.abs(err) < 1e-6) return sy(t);
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0, hi = 1;
    t = x;
    for (let i = 0; i < 40; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
};
var Easing = {
  linear: (t) => t,
  cubic: (t) => t * t * t,
  bezier,
  inOut: (fn) => (t) => t < 0.5 ? fn(t * 2) / 2 : 1 - fn((1 - t) * 2) / 2
};
function interpolate(input, inputRange, outputRange, options = {}) {
  const { extrapolateLeft = "extend", extrapolateRight = "extend", easing = Easing.linear } = options;
  const n = inputRange.length;
  if (n < 2 || n !== outputRange.length) throw new Error("interpolate: ranges must have the same length (at least 2)");
  let seg = 0;
  while (seg < n - 2 && input > inputRange[seg + 1]) seg++;
  const [a, b] = [inputRange[seg], inputRange[seg + 1]];
  const [c, d] = [outputRange[seg], outputRange[seg + 1]];
  if (input < inputRange[0]) {
    if (extrapolateLeft === "clamp") return outputRange[0];
    if (extrapolateLeft === "identity") return input;
  }
  if (input > inputRange[n - 1]) {
    if (extrapolateRight === "clamp") return outputRange[n - 1];
    if (extrapolateRight === "identity") return input;
  }
  let t = b === a ? 1 : (input - a) / (b - a);
  if (t >= 0 && t <= 1) t = easing(t);
  return c + (d - c) * t;
}

// src/sound.ts
var clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" };
var MUSIC_START = 12;
function buildEffects(plan, assets) {
  const sfx = assets.sfx ?? {};
  const out = [];
  const add = (name, at, volume) => {
    const file = sfx[name];
    if (file) out.push({ file, at, volume });
  };
  plan.scenes.forEach((s, i) => {
    if (i > 0 && s.transition !== "none") add("whoosh", s.from - 4, 0.22);
    const marks = reveals(plan, i);
    if (s.scene.type === "bullets" || s.scene.type === "steps" || s.scene.type === "stats") {
      let last = -99;
      for (const m of marks) {
        if (m - last >= 6) add("pop", s.from + m, 0.2);
        last = m;
      }
    }
    if (s.scene.type === "media") for (const m of marks) add("click", s.from + m - 1, 0.4);
    if (s.scene.type === "screen") for (const m of screenClicks(plan, i)) add("click", s.from + m, 0.5);
    if (s.scene.type === "title") add("pop", s.from + marks[0] + 2, 0.18);
    if (s.scene.type === "cta") {
      add("pop", s.from + marks[1] - 2, 0.28);
      add("sparkle", s.from + marks[1] + 4, 0.26);
    }
  });
  return out.filter((fx) => fx.at >= 0);
}
function musicVolume(plan, absFrame) {
  const spans = plan.scenes.flatMap((s) => s.voices.map((v) => [v.from, v.from + v.duration]));
  let d = Infinity;
  for (const [a, b] of spans) {
    if (absFrame >= a && absFrame <= b) {
      d = 0;
      break;
    }
    d = Math.min(d, Math.abs(absFrame - a), Math.abs(absFrame - b));
  }
  const level = interpolate(d, [0, 12], [0.17, 0.32], clamp);
  const fadeIn = interpolate(absFrame, [MUSIC_START, MUSIC_START + 24], [0, 1], clamp);
  const fadeOut = interpolate(absFrame, [plan.total - 45, plan.total - 1], [1, 0], clamp);
  return level * fadeIn * fadeOut;
}
var voiceClips = (plan) => plan.scenes.flatMap((s) => s.voices).filter((v) => v.file).map((v) => ({ file: v.file, at: v.from, frames: v.duration }));
export {
  FPS,
  MUSIC_START,
  buildCaptions,
  buildEffects,
  buildPlan,
  musicVolume,
  voiceClips
};
