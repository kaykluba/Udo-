import {
  MelodyMood,
  MelodyPhasingMode,
  SongThemeId,
  SoundSourceId,
  TimeSignature,
} from '../types/wellness';
import { MelodyNoteEvent, UduHit } from './melodyEngine';

export type MusicalVoiceId =
  | 'instrumental'
  | 'bowls'
  | 'kora'
  | 'kalimba'
  | 'balafon'
  | 'flute'
  | 'oud'
  | 'udu';

export interface SongChordBar {
  label: string;
  /** Semitones relative to key root for bass anchor */
  bassSemi: number;
  /** Semitones relative to key root for warm lush chord pad */
  padSemis: number[];
  /** Semitones relative to key root for interlocking kora / mbira / balafon tones */
  arpeggioSemis: number[];
}

export interface MelodyPhraseNote {
  /** Beat offset inside the 2-bar (or 1-bar) melodic phrase (0-based quarter-note units) */
  beat: number;
  /** Semitones relative to key root (equal temperament so every chord sings cleanly!) */
  semi: number;
  /** Duration in beats (quarter notes) */
  beatsDur: number;
  /** Musical dynamic 0..1 */
  velocity: number;
  /** Subtle expressive slide in cents for flute / oud */
  slideCents?: number;
  /** Breathiness for reed flute 0..1 */
  breathiness?: number;
}

export interface SongThemeDefinition {
  id: SongThemeId;
  title: string;
  subtitle: string;
  defaultMeter: TimeSignature;
  defaultBpm: number;
  chords: SongChordBar[];
  /** Real composed 8-bar melody split into four 2-bar phrases: A → A' → B → A (resolve) */
  phraseA: MelodyPhraseNote[];
  phraseAPrime: MelodyPhraseNote[];
  phraseB: MelodyPhraseNote[];
  phraseResolve: MelodyPhraseNote[];
}

export interface PadBarEvent {
  bassHz: number;
  padHz: number[];
  durationSec: number;
}

export interface ScheduledSongStepEvents {
  pad?: PadBarEvent;
  pianoNotes: MelodyNoteEvent[];
  bowlHz?: number;
  koraNotes: MelodyNoteEvent[];
  kalimbaNotes: MelodyNoteEvent[];
  balafonNotes: MelodyNoteEvent[];
  fluteNotes: MelodyNoteEvent[];
  oudNotes: MelodyNoteEvent[];
  uduHits: UduHit[];
  chordLabel: string;
  phraseLabel: 'A' | "A'" | 'B' | 'Resolve';
}

export const DEFAULT_SONG_THEME_ID: SongThemeId = 'sahel-dawn';
export const DEFAULT_TIME_SIGNATURE: TimeSignature = '4/4';
export const DEFAULT_BPM = 76;
export const MIN_BPM = 60;
export const MAX_BPM = 96;

export const MUSICAL_VOICE_IDS: MusicalVoiceId[] = [
  'instrumental',
  'bowls',
  'kora',
  'kalimba',
  'balafon',
  'flute',
  'oud',
  'udu',
];

export function isMusicalVoice(id: string): id is MusicalVoiceId {
  return MUSICAL_VOICE_IDS.includes(id as MusicalVoiceId);
}

/**
 * Equal-temperament semitone helper relative to the active session root pitch.
 * Guarantees 100% pure consonant harmony across bass, pads, kora, mbira, oud,
 * flute, felt piano, and singing bowls — including when tuned to 432 Hz or 528 Hz.
 */
export function semiToHz(baseHz: number, semi: number): number {
  const safeBase = Number.isFinite(baseHz) && baseHz > 40 ? baseHz : 256.87;
  const hz = safeBase * Math.pow(2, semi / 12);
  return Math.max(55, Math.min(4200, Number(hz.toFixed(3))));
}

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return DEFAULT_BPM;
  return Math.round(Math.max(MIN_BPM, Math.min(MAX_BPM, bpm)));
}

export function getBeatsPerBar(meter: TimeSignature): number {
  if (meter === '2/4') return 2;
  if (meter === '3/4') return 3;
  return 4;
}

export function computeStepDurationSec(bpm: number, stepsPerBeat = 2): number {
  const safeBpm = clampBpm(bpm);
  const safeSub = Math.max(1, Math.floor(stepsPerBeat));
  return 60 / safeBpm / safeSub;
}

export function computeBarDurationSec(bpm: number, meter: TimeSignature): number {
  return (60 / clampBpm(bpm)) * getBeatsPerBar(meter);
}

/**
 * Three genuinely composed, hummable A → A' → B → A musical themes.
 * Every bar shares ONE harmonic progression so every instrument plays the exact same song.
 */
export const SONG_THEMES: SongThemeDefinition[] = [
  {
    id: 'sahel-dawn',
    title: 'Sahel Dawn',
    subtitle: '4/4 · Warm Mande kumbengo groove',
    defaultMeter: '4/4',
    defaultBpm: 78,
    // Classic uplifting African I – VIm7 – IVmaj7 – Vsus4 → I – VIm7 – IVmaj7 – I
    chords: [
      { label: 'Imaj7', bassSemi: -12, padSemis: [0, 4, 7, 11], arpeggioSemis: [0, 4, 7, 12, 14] },
      { label: 'VIm7', bassSemi: -15, padSemis: [-3, 0, 4, 7], arpeggioSemis: [0, 4, 9, 12, 16] },
      { label: 'IVmaj7', bassSemi: -7, padSemis: [-7, 0, 4, 9], arpeggioSemis: [5, 9, 12, 16, 17] },
      { label: 'Vsus4', bassSemi: -5, padSemis: [-5, 0, 2, 7], arpeggioSemis: [2, 7, 12, 14, 19] },
      { label: 'Imaj7', bassSemi: -12, padSemis: [0, 4, 7, 11], arpeggioSemis: [0, 4, 7, 12, 16] },
      { label: 'VIm7', bassSemi: -15, padSemis: [-3, 0, 4, 7], arpeggioSemis: [0, 4, 9, 12, 14] },
      { label: 'IVmaj7', bassSemi: -7, padSemis: [-7, 0, 4, 9], arpeggioSemis: [5, 9, 12, 14, 16] },
      { label: 'I', bassSemi: -12, padSemis: [0, 4, 7, 12], arpeggioSemis: [0, 4, 7, 12, 16] },
    ],
    // Expressive, singable A → A' → B → Resolve melody (2-bar phrases in quarter-note beats)
    phraseA: [
      { beat: 0, semi: 4, beatsDur: 1.5, velocity: 0.72, slideCents: -22, breathiness: 0.55 },
      { beat: 1.5, semi: 7, beatsDur: 1.0, velocity: 0.78, breathiness: 0.45 },
      { beat: 2.5, semi: 9, beatsDur: 1.5, velocity: 0.82, slideCents: 16, breathiness: 0.42 },
      { beat: 4.5, semi: 7, beatsDur: 1.0, velocity: 0.7, breathiness: 0.48 },
      { beat: 5.5, semi: 4, beatsDur: 2.2, velocity: 0.64, slideCents: -14, breathiness: 0.56 },
    ],
    phraseAPrime: [
      { beat: 0, semi: 5, beatsDur: 1.5, velocity: 0.74, slideCents: -18, breathiness: 0.5 },
      { beat: 1.5, semi: 9, beatsDur: 1.2, velocity: 0.84, breathiness: 0.42 },
      { beat: 3.0, semi: 12, beatsDur: 1.0, velocity: 0.86, slideCents: 20, breathiness: 0.4 },
      { beat: 4.5, semi: 9, beatsDur: 1.0, velocity: 0.74, breathiness: 0.46 },
      { beat: 5.5, semi: 7, beatsDur: 2.2, velocity: 0.66, slideCents: -12, breathiness: 0.55 },
    ],
    phraseB: [
      { beat: 0, semi: 12, beatsDur: 1.5, velocity: 0.84, slideCents: -20, breathiness: 0.44 },
      { beat: 1.5, semi: 11, beatsDur: 1.0, velocity: 0.76, breathiness: 0.46 },
      { beat: 2.5, semi: 9, beatsDur: 1.5, velocity: 0.8, breathiness: 0.46 },
      { beat: 4.5, semi: 7, beatsDur: 1.2, velocity: 0.74, breathiness: 0.5 },
      { beat: 6.0, semi: 4, beatsDur: 1.8, velocity: 0.68, breathiness: 0.52 },
    ],
    phraseResolve: [
      { beat: 0, semi: 5, beatsDur: 1.2, velocity: 0.74, breathiness: 0.48 },
      { beat: 1.5, semi: 4, beatsDur: 1.2, velocity: 0.7, breathiness: 0.5 },
      { beat: 3.0, semi: 2, beatsDur: 1.2, velocity: 0.66, slideCents: -16, breathiness: 0.52 },
      { beat: 4.5, semi: 0, beatsDur: 3.2, velocity: 0.62, slideCents: -12, breathiness: 0.6 },
    ],
  },
  {
    id: 'tizita-reflection',
    title: 'Tizita Reflection',
    subtitle: '3/4 · Lyrical Ethiopian nostalgia waltz',
    defaultMeter: '3/4',
    defaultBpm: 70,
    // Deeply emotional nostalgic waltz progression in sweet Tizita pentatonic
    chords: [
      { label: 'Imaj9', bassSemi: -12, padSemis: [0, 4, 7, 14], arpeggioSemis: [0, 4, 7, 12, 14] },
      { label: 'IVmaj7', bassSemi: -7, padSemis: [-7, 0, 4, 9], arpeggioSemis: [5, 9, 12, 14, 16] },
      { label: 'VIm7', bassSemi: -15, padSemis: [-3, 0, 4, 7], arpeggioSemis: [0, 4, 7, 9, 12] },
      { label: 'Vadd9', bassSemi: -5, padSemis: [-5, 2, 7, 9], arpeggioSemis: [2, 7, 9, 14, 16] },
      { label: 'Imaj9', bassSemi: -12, padSemis: [0, 4, 7, 14], arpeggioSemis: [0, 4, 7, 12, 16] },
      { label: 'IVmaj7', bassSemi: -7, padSemis: [-7, 0, 4, 9], arpeggioSemis: [5, 9, 12, 16, 17] },
      { label: 'IIIm7', bassSemi: -8, padSemis: [-8, -1, 4, 7], arpeggioSemis: [4, 7, 11, 14, 16] },
      { label: 'I', bassSemi: -12, padSemis: [0, 4, 7, 12], arpeggioSemis: [0, 4, 7, 12, 14] },
    ],
    phraseA: [
      { beat: 0, semi: 7, beatsDur: 2.0, velocity: 0.72, slideCents: -24, breathiness: 0.56 },
      { beat: 2, semi: 9, beatsDur: 1.0, velocity: 0.78, breathiness: 0.48 },
      { beat: 3, semi: 12, beatsDur: 1.5, velocity: 0.82, slideCents: 18, breathiness: 0.42 },
      { beat: 4.5, semi: 9, beatsDur: 1.4, velocity: 0.68, breathiness: 0.5 },
    ],
    phraseAPrime: [
      { beat: 0, semi: 9, beatsDur: 2.0, velocity: 0.76, slideCents: -20, breathiness: 0.5 },
      { beat: 2, semi: 7, beatsDur: 1.0, velocity: 0.72, breathiness: 0.48 },
      { beat: 3, semi: 4, beatsDur: 1.5, velocity: 0.7, breathiness: 0.5 },
      { beat: 4.5, semi: 2, beatsDur: 1.4, velocity: 0.64, slideCents: -18, breathiness: 0.56 },
    ],
    phraseB: [
      { beat: 0, semi: 14, beatsDur: 1.5, velocity: 0.82, slideCents: -18, breathiness: 0.44 },
      { beat: 1.5, semi: 12, beatsDur: 1.5, velocity: 0.76, breathiness: 0.46 },
      { beat: 3, semi: 9, beatsDur: 1.5, velocity: 0.74, breathiness: 0.48 },
      { beat: 4.5, semi: 7, beatsDur: 1.4, velocity: 0.68, breathiness: 0.52 },
    ],
    phraseResolve: [
      { beat: 0, semi: 4, beatsDur: 1.5, velocity: 0.7, breathiness: 0.5 },
      { beat: 1.5, semi: 2, beatsDur: 1.5, velocity: 0.66, slideCents: -14, breathiness: 0.52 },
      { beat: 3, semi: 0, beatsDur: 2.8, velocity: 0.6, slideCents: -10, breathiness: 0.6 },
    ],
  },
  {
    id: 'evening-kumbengo',
    title: 'Evening Kumbengo',
    subtitle: '2/4 · Gentle rocking night lullaby',
    defaultMeter: '2/4',
    defaultBpm: 66,
    chords: [
      { label: 'I', bassSemi: -12, padSemis: [0, 4, 7, 12], arpeggioSemis: [0, 4, 7, 12] },
      { label: 'IV', bassSemi: -7, padSemis: [-7, 0, 5, 9], arpeggioSemis: [5, 9, 12, 17] },
      { label: 'I', bassSemi: -12, padSemis: [0, 4, 7, 12], arpeggioSemis: [0, 4, 7, 14] },
      { label: 'V', bassSemi: -5, padSemis: [-5, 2, 7, 11], arpeggioSemis: [2, 7, 11, 14] },
      { label: 'VIm7', bassSemi: -15, padSemis: [-3, 0, 4, 7], arpeggioSemis: [0, 4, 9, 12] },
      { label: 'IV', bassSemi: -7, padSemis: [-7, 0, 5, 9], arpeggioSemis: [5, 9, 12, 16] },
      { label: 'V7sus4', bassSemi: -5, padSemis: [-5, 0, 5, 7], arpeggioSemis: [2, 7, 10, 12] },
      { label: 'I', bassSemi: -12, padSemis: [0, 4, 7, 12], arpeggioSemis: [0, 4, 7, 12] },
    ],
    phraseA: [
      { beat: 0, semi: 4, beatsDur: 1.0, velocity: 0.68, breathiness: 0.54 },
      { beat: 1, semi: 7, beatsDur: 1.0, velocity: 0.72, breathiness: 0.48 },
      { beat: 2, semi: 5, beatsDur: 1.0, velocity: 0.66, breathiness: 0.52 },
      { beat: 3, semi: 4, beatsDur: 1.0, velocity: 0.6, slideCents: -14, breathiness: 0.56 },
    ],
    phraseAPrime: [
      { beat: 0, semi: 4, beatsDur: 1.0, velocity: 0.7, breathiness: 0.52 },
      { beat: 1, semi: 9, beatsDur: 1.0, velocity: 0.76, breathiness: 0.46 },
      { beat: 2, semi: 7, beatsDur: 1.5, velocity: 0.7, breathiness: 0.5 },
    ],
    phraseB: [
      { beat: 0, semi: 9, beatsDur: 1.0, velocity: 0.74, breathiness: 0.48 },
      { beat: 1, semi: 12, beatsDur: 1.0, velocity: 0.78, breathiness: 0.44 },
      { beat: 2, semi: 9, beatsDur: 1.0, velocity: 0.7, breathiness: 0.5 },
      { beat: 3, semi: 7, beatsDur: 1.0, velocity: 0.64, breathiness: 0.54 },
    ],
    phraseResolve: [
      { beat: 0, semi: 5, beatsDur: 1.0, velocity: 0.66, breathiness: 0.5 },
      { beat: 1, semi: 2, beatsDur: 1.0, velocity: 0.62, slideCents: -14, breathiness: 0.54 },
      { beat: 2, semi: 0, beatsDur: 1.8, velocity: 0.56, slideCents: -10, breathiness: 0.6 },
    ],
  },
];

export function getSongTheme(themeId?: SongThemeId): SongThemeDefinition {
  return SONG_THEMES.find((t) => t.id === themeId) || SONG_THEMES[0];
}

function getPhraseForBar(
  theme: SongThemeDefinition,
  barInSong: number
): { label: 'A' | "A'" | 'B' | 'Resolve'; notes: MelodyPhraseNote[]; offsetInPhraseBeats: number; meterBeats: number } {
  const pairIdx = Math.floor(barInSong / 2) % 4;
  const label: 'A' | "A'" | 'B' | 'Resolve' =
    pairIdx === 0 ? 'A' : pairIdx === 1 ? "A'" : pairIdx === 2 ? 'B' : 'Resolve';
  const notes =
    pairIdx === 0
      ? theme.phraseA
      : pairIdx === 1
      ? theme.phraseAPrime
      : pairIdx === 2
      ? theme.phraseB
      : theme.phraseResolve;
  return {
    label,
    notes,
    offsetInPhraseBeats: barInSong % 2,
    meterBeats: getBeatsPerBar(theme.defaultMeter),
  };
}

/**
 * Generates ALL synchronized instrument events for one single 8th-note step
 * (`stepInBeat` is 0 for on-beat, 1 for off-beat).
 * Every instrument reads the EXACT SAME bar, chord, meter, and melody theme
 * so the whole ensemble breathes, rhymes, and flows as one piece of music.
 */
export function getSongStepEvents(params: {
  barIndex: number;
  beatInBar: number;
  stepInBeat: number;
  themeId: SongThemeId;
  meter: TimeSignature;
  bpm: number;
  baseHz: number;
  mood: MelodyMood;
  phasing: MelodyPhasingMode;
  activeVoices: SoundSourceId[];
}): ScheduledSongStepEvents {
  const theme = getSongTheme(params.themeId);
  const safeBpm = clampBpm(params.bpm);
  const beatsPerBar = getBeatsPerBar(params.meter);
  const beatDur = 60 / safeBpm;
  const barDur = beatDur * beatsPerBar;
  const barInSong = ((Math.floor(params.barIndex) % 8) + 8) % 8;
  const chord = theme.chords[barInSong];
  const active = new Set<string>(params.activeVoices);
  const globalStep = params.beatInBar * 2 + params.stepInBeat;
  const isDownbeat = params.beatInBar === 0 && params.stepInBeat === 0;
  const isStrongBeat =
    params.stepInBeat === 0 &&
    (params.beatInBar === 0 || (params.meter === '4/4' && params.beatInBar === 2));

  const phraseInfo = getPhraseForBar(theme, barInSong);
  // Map current beat proportionally if user overrides meter (e.g., plays Sahel Dawn in 3/4 or 2/4)
  const phraseScale = beatsPerBar / Math.max(2, phraseInfo.meterBeats);
  const curBeatIn2Bar = phraseInfo.offsetInPhraseBeats * beatsPerBar + params.beatInBar + params.stepInBeat * 0.5;

  const events: ScheduledSongStepEvents = {
    pianoNotes: [],
    koraNotes: [],
    kalimbaNotes: [],
    balafonNotes: [],
    fluteNotes: [],
    oudNotes: [],
    uduHits: [],
    chordLabel: chord.label,
    phraseLabel: phraseInfo.label,
  };

  // 1. Warm Harmonium / Pad & Bass Foundation — changes cleanly on beat 1 of EVERY bar
  if (isDownbeat && active.has('instrumental')) {
    events.pad = {
      bassHz: semiToHz(params.baseHz, chord.bassSemi),
      padHz: chord.padSemis.map((s) => semiToHz(params.baseHz, s)),
      durationSec: Number((barDur + 1.15).toFixed(3)),
    };
  }

  // Gentle felt-piano upper harmony notes (play softly on calm spaces inside the bar)
  if (active.has('instrumental')) {
    if (params.stepInBeat === 0 && params.beatInBar === 0) {
      events.pianoNotes.push({
        freqHz: semiToHz(params.baseHz, chord.arpeggioSemis[0] + 12),
        velocity: 0.52,
        delaySec: 0,
        pan: -0.18,
        durationSec: Math.min(3.2, beatDur * 2.6),
      });
    } else if (
      params.stepInBeat === 0 &&
      ((params.meter === '4/4' && params.beatInBar === 2) ||
        (params.meter === '3/4' && params.beatInBar === 1) ||
        (params.meter === '2/4' && params.beatInBar === 1))
    ) {
      const topIdx = (barInSong + 1) % chord.arpeggioSemis.length;
      events.pianoNotes.push({
        freqHz: semiToHz(params.baseHz, chord.arpeggioSemis[topIdx] + 12),
        velocity: 0.42,
        delaySec: 0,
        pan: 0.2,
        durationSec: Math.min(2.8, beatDur * 2.2),
      });
    }
  }

  // 2. Hand-Hammered Singing Bowl — rings strictly on major phrase roots (Bar 0 & Bar 4)
  if (isDownbeat && active.has('bowls') && barInSong % 4 === 0) {
    events.bowlHz = semiToHz(params.baseHz, chord.padSemis[0]);
  }

  // 3. West African Kora (*Kumbengo* ostinato strictly from current bar's chord tones!)
  if (active.has('kora') && params.mood !== 'ambient') {
    const arp = chord.arpeggioSemis;
    const isThumbBass = params.stepInBeat === 0 && (params.beatInBar === 0 || (params.meter === '4/4' && params.beatInBar === 2));
    // Gentle rolling harp cascade — calm breathing space on final offbeat
    const isLastOffbeat = params.beatInBar === beatsPerBar - 1 && params.stepInBeat === 1;
    if (!isLastOffbeat || params.mood === 'african') {
      const koraIdx = (globalStep + (barInSong % 2)) % arp.length;
      const semi = isThumbBass ? chord.bassSemi + 12 : arp[koraIdx];
      // Slight human groove swing on off-beats (~18ms)
      const swingSec = params.stepInBeat === 1 ? Math.min(0.032, beatDur * 0.045) : 0;
      events.koraNotes.push({
        freqHz: semiToHz(params.baseHz, semi),
        velocity: isThumbBass ? 0.72 : params.stepInBeat === 0 ? 0.56 : 0.42,
        delaySec: Number(swingSec.toFixed(3)),
        pan: isThumbBass ? -0.26 : globalStep % 2 === 0 ? -0.18 : 0.28,
        durationSec: Math.min(2.6, beatDur * (isThumbBass ? 2.4 : 1.55)),
        accent: isThumbBass,
      });
    }
  } else if (active.has('kora') && params.mood === 'ambient' && params.stepInBeat === 0) {
    // Sparse serene harp notes in Ambient mood
    const arp = chord.arpeggioSemis;
    events.koraNotes.push({
      freqHz: semiToHz(params.baseHz, arp[params.beatInBar % arp.length]),
      velocity: isDownbeat ? 0.6 : 0.44,
      delaySec: 0,
      pan: params.beatInBar % 2 === 0 ? -0.2 : 0.22,
      durationSec: Math.min(3.2, beatDur * 2.5),
      accent: isDownbeat,
    });
  }

  // 4. Mbira / Kalimba — interlocking counter-melody nestled in the spaces of the bar
  if (active.has('kalimba')) {
    const arp = chord.arpeggioSemis;
    const playKalimba =
      params.mood === 'ambient'
        ? params.stepInBeat === 0 && params.beatInBar % 2 === 1
        : params.stepInBeat === 1 || (isDownbeat && !active.has('kora'));
    if (playKalimba) {
      const mIdx = (globalStep + 2 + barInSong) % arp.length;
      const semi = arp[mIdx] + (mIdx === arp.length - 1 ? 0 : 12);
      const swingSec = params.stepInBeat === 1 ? Math.min(0.028, beatDur * 0.04) : 0;
      events.kalimbaNotes.push({
        freqHz: semiToHz(params.baseHz, Math.min(19, semi)),
        velocity: params.stepInBeat === 0 ? 0.56 : 0.44,
        delaySec: Number(swingSec.toFixed(3)),
        pan: globalStep % 2 === 0 ? 0.34 : -0.32,
        durationSec: Math.min(2.1, beatDur * 1.45),
        accent: isDownbeat,
      });
    }
  }

  // 5. Wooden Balafon — warm rosewood dyads locked to strong beats of the meter
  if (active.has('balafon') && isStrongBeat) {
    const rootSemi = chord.arpeggioSemis[0];
    const harmonySemi = chord.arpeggioSemis[Math.min(2, chord.arpeggioSemis.length - 1)];
    events.balafonNotes.push(
      {
        freqHz: semiToHz(params.baseHz, rootSemi),
        velocity: isDownbeat ? 0.64 : 0.5,
        delaySec: 0,
        pan: -0.22,
        durationSec: Math.min(2.0, beatDur * 1.65),
        accent: isDownbeat,
      },
      {
        freqHz: semiToHz(params.baseHz, harmonySemi),
        velocity: isDownbeat ? 0.48 : 0.38,
        delaySec: 0.032,
        pan: 0.22,
        durationSec: Math.min(1.8, beatDur * 1.5),
      }
    );
  }

  // 6. Udu Clay Pot Heartbeat — tailored cleanly to 2/4, 3/4, or 4/4!
  if (active.has('udu')) {
    const potRootHz = Math.max(72, Math.min(108, semiToHz(params.baseHz, chord.bassSemi) * 0.72));
    if (params.meter === '4/4') {
      if (params.beatInBar === 0 && params.stepInBeat === 0) {
        events.uduHits.push({ delaySec: 0, velocity: 0.48, pitchHz: potRootHz, kind: 'bass', pan: -0.06 });
      } else if (params.beatInBar === 1 && params.stepInBeat === 1) {
        events.uduHits.push({ delaySec: 0, velocity: 0.24, pitchHz: potRootHz * 2.05, kind: 'neck', pan: 0.14 });
      } else if (params.beatInBar === 2 && params.stepInBeat === 0) {
        events.uduHits.push({ delaySec: 0, velocity: 0.36, pitchHz: potRootHz * 1.05, kind: 'bass', pan: -0.02 });
      } else if (params.beatInBar === 3 && params.stepInBeat === 0) {
        events.uduHits.push({ delaySec: 0, velocity: 0.18, pitchHz: potRootHz * 2.45, kind: 'tap', pan: 0.18 });
      }
    } else if (params.meter === '3/4') {
      if (params.beatInBar === 0 && params.stepInBeat === 0) {
        events.uduHits.push({ delaySec: 0, velocity: 0.48, pitchHz: potRootHz, kind: 'bass', pan: -0.08 });
      } else if (params.beatInBar === 1 && params.stepInBeat === 0) {
        events.uduHits.push({ delaySec: 0, velocity: 0.22, pitchHz: potRootHz * 2.0, kind: 'neck', pan: 0.14 });
      } else if (params.beatInBar === 2 && params.stepInBeat === 0) {
        events.uduHits.push({ delaySec: 0, velocity: 0.16, pitchHz: potRootHz * 2.4, kind: 'tap', pan: 0.2 });
      }
    } else {
      // 2/4 rocking lullaby heartbeat
      if (params.beatInBar === 0 && params.stepInBeat === 0) {
        events.uduHits.push({ delaySec: 0, velocity: 0.46, pitchHz: potRootHz, kind: 'bass', pan: -0.06 });
      } else if (params.beatInBar === 1 && params.stepInBeat === 0) {
        events.uduHits.push({ delaySec: 0, velocity: 0.22, pitchHz: potRootHz * 1.98, kind: 'neck', pan: 0.14 });
      }
    }
  }

  // 7. Singing Lead Melody (Fulani Flute & North African Oud) — real A → A' → B → Resolve theme!
  const hasFlute = active.has('flute');
  const hasOud = active.has('oud');
  if (hasFlute || hasOud) {
    // Match melody notes whose scaled beat lands inside this exact 8th-note step window
    const stepNotes = phraseInfo.notes.filter((mn) => {
      const scaledBeat = Math.round(mn.beat * phraseScale * 2) / 2;
      return Math.abs(scaledBeat - curBeatIn2Bar) < 0.01;
    });

    const isCallHalf = Math.floor(barInSong / 2) % 2 === 0; // Bars 0-1 & 4-5 = Call; 2-3 & 6-7 = Answer
    stepNotes.forEach((mn) => {
      const noteDur = Math.max(0.48, Math.min(3.4, mn.beatsDur * phraseScale * beatDur));
      const freqHz = semiToHz(params.baseHz, mn.semi);

      if (params.phasing === 'story-circle' && hasFlute && hasOud) {
        // True Call & Response locked to the shared bar progression!
        // Flute calls on bars 1-2 & 5-6 (left), Oud answers on bars 3-4 & 7-8 (right)
        if (isCallHalf) {
          events.fluteNotes.push({
            freqHz,
            velocity: mn.velocity * 0.92,
            delaySec: 0,
            pan: -0.26,
            durationSec: noteDur,
            slideCents: mn.slideCents,
            breathiness: mn.breathiness ?? 0.5,
          });
        } else {
          events.oudNotes.push({
            freqHz: semiToHz(params.baseHz, mn.semi),
            velocity: mn.velocity * 0.88,
            delaySec: 0,
            pan: 0.28,
            durationSec: noteDur,
            slideCents: mn.slideCents,
          });
        }
      } else {
        // Solo voice OR Weave mode (still harmonizes perfectly with every chord!)
        if (hasFlute && (!hasOud || isCallHalf || params.phasing === 'weave')) {
          events.fluteNotes.push({
            freqHz,
            velocity: mn.velocity * (hasOud ? 0.72 : 0.88),
            delaySec: 0,
            pan: params.phasing === 'story-circle' ? (isCallHalf ? -0.26 : 0.26) : -0.14,
            durationSec: noteDur,
            slideCents: mn.slideCents,
            breathiness: mn.breathiness ?? 0.5,
          });
        }
        if (hasOud && (!hasFlute || !isCallHalf || params.phasing === 'weave')) {
          events.oudNotes.push({
            freqHz: semiToHz(params.baseHz, hasFlute && params.phasing === 'weave' ? mn.semi - 12 : mn.semi),
            velocity: mn.velocity * (hasFlute ? 0.66 : 0.88),
            delaySec: 0,
            pan: params.phasing === 'story-circle' ? (isCallHalf ? -0.24 : 0.28) : 0.2,
            durationSec: noteDur,
            slideCents: mn.slideCents,
          });
        }
      }
    });
  }

  return events;
}
