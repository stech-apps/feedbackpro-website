import type {ICONS} from './shared/icons.mjs';

export type IconName = keyof typeof ICONS;
export type TransitionKind = 'none' | 'ripple' | 'zoom' | 'slideUp' | 'slideLeft';
export type FormatName = 'wide' | 'square' | 'tall';

export type Brand = {
  name: string;
  tagline?: string;
  url?: string;
  logo?: string;
  mode?: 'light' | 'dark';
  gradient?: boolean;
  logoIsMark?: boolean;
  buttonShape?: 'pill' | 'rounded' | 'square';
  colors?: Partial<Record<'bg' | 'surface' | 'ink' | 'muted' | 'line' | 'accent' | 'accent2', string>>;
  fonts?: {display?: string; text?: string; google?: string[]; files?: {family: string; src: string; weight?: number}[]};
};

type Narrated = {say: string | string[]; show?: string | string[]; transition?: TransitionKind; lead?: number; gap?: number; tail?: number; at?: string};
type Item = {at?: string};

export type TitleScene = Narrated & {type: 'title'; title: string; subtitle?: string; eyebrow?: string};
export type BulletsScene = Narrated & {type: 'bullets'; title?: string; items: (Item & {icon?: IconName; title: string; text?: string})[]};
export type MediaScene = Narrated & {
  type: 'media'; src: string; title?: string; frame?: 'window' | 'phone' | 'none'; fit?: 'cover' | 'contain'; windowTitle?: string;
  zoom?: [number, number]; focus?: {x: number; y: number}; callouts?: (Item & {text: string; x: number; y: number})[];
};
export type StatsScene = Narrated & {type: 'stats'; title?: string; items: (Item & {value: number | string; prefix?: string; suffix?: string; decimals?: number; label: string})[]};
export type StepsScene = Narrated & {type: 'steps'; title?: string; items: (Item & {title: string; text?: string})[]};
export type QuoteScene = Narrated & {type: 'quote'; quote: string; author?: string; role?: string};
export type CtaScene = Narrated & {type: 'cta'; title?: string; subtitle?: string; url?: string; button?: string};
export type CustomScene = Narrated & {type: 'hook' | 'reveal' | 'screen' | 'devices' | 'logos'; [k: string]: unknown};
export type Scene = TitleScene | BulletsScene | MediaScene | StatsScene | StepsScene | QuoteScene | CtaScene | CustomScene;

export type Video = {
  slug?: string;
  title?: string;
  brand: Brand;
  voice?: {voiceId?: string; modelId?: string; language?: string; outputFormat?: string; stability?: number; similarityBoost?: number; style?: number; seed?: number};
  music?: {enabled?: boolean; prompt?: string; file?: string; volume?: number};
  sfx?: {enabled?: boolean; only?: string[]};
  captions?: {enabled?: boolean; maxWordsWide?: number; maxWordsNarrow?: number; position?: 'bottom' | 'top'};
  formats?: FormatName[];
  scenes: Scene[];
};

export type Word = {text: string; start: number; end: number};
export type VoLine = {text?: string; key?: string; file?: string; duration: number; speechEnd: number; words: Word[]};
/** What the voice step wrote: one entry per narration line, in order. Missing entries are estimated. */
export type Vo = {offline?: boolean; lines: (VoLine | null)[]};

/** Audio files that exist, relative to public/. */
export type Assets = {music?: string | null; sfx?: Partial<Record<'whoosh' | 'pop' | 'click' | 'sparkle', string>>};

export type Props = {video: Video; vo: Vo; assets: Assets; captions: boolean};
