// Word helpers shared by the video code and the scripts. Plain ESM so Node can import it directly.

/** Lower-case letters and digits of any script, plus apostrophes, so "Don't" and "don’t" match and Urdu or Arabic words work. */
export const norm = (s) => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}']/gu, '');

/** True for a word that ends a sentence (Latin, Arabic-script and CJK full stops). */
export const endsSentence = (word) => /[.!?:؟۔。！？]["')\]]?$/u.test(word);

/** True when the text is mostly written right to left. */
export const isRtl = (text) => {
  const rtl = (String(text).match(/[֐-ࣿיִ-﷿ﹰ-﻿]/g) ?? []).length;
  const latin = (String(text).match(/[A-Za-z]/g) ?? []).length;
  return rtl > latin;
};

/** "word" or "word#2" -> {word, occurrence}. */
export const parseCue = (ref) => {
  const m = /^(.*?)(?:#(\d+))?$/.exec(String(ref).trim());
  return {word: m[1], occurrence: m[2] ? Number(m[2]) : 1};
};

export const splitWords = (text) => String(text).split(/\s+/).filter(Boolean);

/** Narration lines of a scene as an array (a scene may give one string or a list). */
export const asList = (value) => (value === undefined || value === null ? [] : Array.isArray(value) ? value : [value]);

/** All narration lines of a video in order: {say, show, scene, k}. */
export const narrationLines = (video) =>
  video.scenes.flatMap((scene, sceneIndex) => {
    const say = asList(scene.say);
    const show = asList(scene.show);
    return say.map((text, k) => ({say: text, show: show[k], scene: sceneIndex, k}));
  });
