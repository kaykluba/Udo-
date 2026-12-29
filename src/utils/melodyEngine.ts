import { SoundSourceId } from '../types/wellness';

export type MelodyMood = 'balanced' | 'ambient' | 'african';
export type MelodyPhasingMode = 'story-circle' | 'weave';
export type ReverbSpaceId = 'cedar-room' | 'open-valley' | 'bowl-hall';
export type StoryCircleVoiceId = 'flute' | 'kora' | 'kalimba' | 'balafon' | 'oud' | 'udu';

export interface MelodyNoteEvent {
  freqHz: number;
  velocity: number;
  delaySec: number;
  pan: number;
  durationSec: number;
  accent?: boolean;
  /** Optional expressive pitch slide (in cents) for oud / flute ornamentations. */
  slideCents?: number;
  /** Optional breathiness multiplier (0..1) for reed flute phrases. */
  breathiness?: number;
}

export interface BowlPartial {
  freqHz: number;
  amp: number;
  decaySec: number;
  detuneCents?: number;
}

export interface BalafonPhrase {
  notes: MelodyNoteEvent[];
  pulseHits: { delaySec: number; velocity: number; pitchHz: number; kind: 'bass' | 'palm' }[];
}

export interface UduHit {
  delaySec: number;
  velocity: number;
  pitchHz: number;
  kind: 'bass' | 'neck' | 'tap';
  pan: number;
}

export interface StoryCircleTurn {
  cycleIndex: number;
  caller: StoryCircleVoiceId;
  responder: StoryCircleVoiceId;
  isSoloEcho: boolean;
  callNotes: MelodyNoteEvent[];
  callUduHits: UduHit[];
  breathPauseSec: number;
  answerDelaySec: number;
  answerNotes: MelodyNoteEvent[];
  answerUduHits: UduHit[];
  /** Optional gentle clay-pot heartbeat pulse under the open breath pause. */
  settleUduHits: UduHit[];
  nextTurnWaitSec: number;
}

export interface ChordVoicing {
  label: string;
  bassHz: number;
  padHz: number[];
  sparkleHz: number[];
}

/**
 * Peaceful Just/Pythagorean-leaning ratios for lush beating-free harmony.
 * Every African & ambient voice derives pitches from these ratios relative to
 * the session's active pure-tone reference so instruments never clash.
 */
const PENTATONIC_MAJOR_RATIOS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3, 10 / 3];
const NYAMAROPA_RATIOS = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2, 9 / 4, 5 / 2, 8 / 3];
const KORA_SCALE_RATIOS = [0.5, 3 / 4, 1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3, 10 / 3, 4];
const BALAFON_RATIOS = [0.5, 5 / 8, 3 / 4, 1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 2, 9 / 4];
// Ethiopian Tizita (warm nostalgic pentatonic) & desert Hijaz-tinted calm ratios
const TIZITA_RATIOS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3];
const OUD_DESERT_RATIOS = [0.5, 3 / 4, 1, 16 / 15, 5 / 4, 4 / 3, 3 / 2, 8 / 5, 2, 9 / 4, 5 / 2];

export const STORY_CIRCLE_VOICES: StoryCircleVoiceId[] = [
  'flute',
  'kora',
  'kalimba',
  'oud',
  'balafon',
  'udu',
];

export function isStoryCircleVoice(id: string): id is StoryCircleVoiceId {
  return STORY_CIRCLE_VOICES.includes(id as StoryCircleVoiceId);
}

const AMBIENT_CHORD_DEGREE_SETS: { label: string; root: number; tones: number[]; top: number[] }[] = [
  { label: 'Imaj9', root: 0.5, tones: [1, 5 / 4, 3 / 2, 15 / 8], top: [9 / 4, 5 / 2, 3] },
  { label: 'VIm9', root: 5 / 12, tones: [5 / 6, 1, 5 / 4, 3 / 2], top: [2, 9 / 4, 5 / 2] },
  { label: 'IVmaj7', root: 2 / 3, tones: [4 / 3, 5 / 3, 2, 5 / 2], top: [8 / 3, 3, 10 / 3] },
  { label: 'Vsus9', root: 3 / 4, tones: [3 / 2, 9 / 8, 2, 9 / 4], top: [5 / 2, 3, 15 / 4] },
];

const AFRICAN_CHORD_DEGREE_SETS: { label: string; root: number; tones: number[]; top: number[] }[] = [
  { label: 'I (Sahel Home)', root: 0.5, tones: [1, 5 / 4, 3 / 2, 2], top: [9 / 4, 5 / 2, 3] },
  { label: 'IV (Open Valley)', root: 2 / 3, tones: [1, 4 / 3, 5 / 3, 2], top: [8 / 3, 5 / 2, 3] },
  { label: 'V (Dusk Call)', root: 3 / 4, tones: [9 / 8, 3 / 2, 9 / 4, 5 / 2], top: [3, 9 / 4, 15 / 4] },
  { label: 'I6 (Return)', root: 0.5, tones: [1, 5 / 4, 3 / 2, 5 / 3], top: [2, 5 / 2, 3] },
];

function clampHz(hz: number): number {
  if (!Number.isFinite(hz)) return 261.63;
  return Math.max(55, Math.min(4800, hz));
}

/**
 * Resolves the session's root musical reference pitch so bowls, harmonium,
 * felt piano, kalimba, kora, balafon, and breathwork cues ALWAYS harmonize
 * with any active pure tone (432 Hz, 528 Hz, 696 Hz, 174 Hz).
 */
export function resolveSessionBaseHz(pureToneId?: string | 'none'): number {
  switch (pureToneId) {
    case 'tone-528':
      // 528 Hz / 2 = 264 Hz (exact octave unison with 528 Hz Solar Resonance)
      return 264;
    case 'tone-432':
      // 432 Hz / 2 = 216 Hz (exact octave unison with 432 Hz Earth Tuning)
      return 216;
    case 'tone-696':
      // 696 Hz / 3 = 232 Hz (clean fifth/octave cushion below 696 Hz)
      return 232;
    case 'tone-174':
      // 174 Hz direct deep grounding root
      return 174;
    default:
      // Warm calm D4-adjacent sanctuary pitch (~261.63 C4 * 432/440 ≈ 256.87 Hz)
      return 256.87;
  }
}

/**
 * Selects the acoustic reverb impulse best suited for the current scene.
 */
export function selectReverbSpace(
  layerIds: SoundSourceId[],
  pureToneId?: string | 'none'
): ReverbSpaceId {
  const hasBowlsOrPure =
    layerIds.includes('bowls') || Boolean(pureToneId && pureToneId !== 'none');
  const hasOpenNature =
    layerIds.includes('ocean') ||
    layerIds.includes('wind') ||
    layerIds.includes('thunder') ||
    layerIds.includes('kora') ||
    layerIds.includes('balafon') ||
    layerIds.includes('flute') ||
    layerIds.includes('oud');

  if (hasBowlsOrPure && !hasOpenNature) return 'bowl-hall';
  if (layerIds.includes('fireplace') && !layerIds.includes('ocean') && !layerIds.includes('thunder')) {
    return 'cedar-room';
  }
  if (hasOpenNature) return 'open-valley';
  if (hasBowlsOrPure) return 'bowl-hall';
  return 'cedar-room';
}

/**
 * Distinct decorrelated left/right loop offsets inside an 8s noise buffer
 * so every continuous nature bed wraps naturally around the listener in true stereo.
 */
export function computeStereoNoiseOffsets(
  id: SoundSourceId,
  bufferDurationSeconds: number
): { left: number; right: number } {
  const dur = Number.isFinite(bufferDurationSeconds) && bufferDurationSeconds > 0
    ? bufferDurationSeconds
    : 8;
  const baseFractions: Partial<Record<SoundSourceId, number>> = {
    rain: 0.0,
    forest: 0.237,
    wind: 0.463,
    water: 0.691,
    ocean: 0.052,
    night: 0.349,
    thunder: 0.613,
    fireplace: 0.793,
  };
  const leftFrac = baseFractions[id] ?? 0.11;
  // Offset right channel ~37% around the loop (~2.96s on an 8s buffer) for silky stereo width
  const rightFrac = (leftFrac + 0.371) % 1;
  return {
    left: Number((leftFrac * dur).toFixed(4)),
    right: Number((rightFrac * dur).toFixed(4)),
  };
}

/**
 * Returns the chord voicing for a given progression bar based on mood & harmonic root.
 */
export function getChordVoicing(
  barIndex: number,
  mood: MelodyMood,
  baseHz: number
): ChordVoicing {
  const safeBase = clampHz(baseHz);
  const useAfrican = mood === 'african' || (mood === 'balanced' && Math.floor(barIndex / 4) % 2 === 1);
  const table = useAfrican ? AFRICAN_CHORD_DEGREE_SETS : AMBIENT_CHORD_DEGREE_SETS;
  const chord = table[((Math.floor(barIndex) % table.length) + table.length) % table.length];

  return {
    label: chord.label,
    bassHz: clampHz(safeBase * chord.root),
    padHz: chord.tones.map((r) => clampHz(safeBase * r)),
    sparkleHz: chord.top.map((r) => clampHz(safeBase * r)),
  };
}

/**
 * Generates an interlocking Mbira / Kalimba thumb-piano phrase inspired by
 * cyclic Shona Nyamaropa melodies. Subtle alternating stereo pan creates the
 * signature sensation of sitting inside a resonant wooden thumb piano circle.
 */
export function getKalimbaPhrase(
  phraseIndex: number,
  mood: MelodyMood,
  baseHz: number
): MelodyNoteEvent[] {
  const safeBase = clampHz(baseHz);
  const scale = mood === 'ambient' ? PENTATONIC_MAJOR_RATIOS : NYAMAROPA_RATIOS;

  // Classic interlocking thumb-piano cyclic patterns (indices into scale)
  const patterns: number[][] =
    mood === 'ambient'
      ? [
          [0, 2, 4, 5, 4, 2],
          [0, 3, 5, 6, 4, 2],
          [1, 3, 4, 7, 5, 3],
          [0, 2, 5, 4, 2, 0],
        ]
      : [
          [0, 4, 2, 5, 3, 7, 4, 2],
          [0, 4, 3, 6, 4, 7, 5, 3],
          [1, 5, 3, 6, 4, 8, 5, 2],
          [0, 3, 2, 5, 4, 7, 3, 1],
        ];

  const pattern = patterns[((Math.floor(phraseIndex) % patterns.length) + patterns.length) % patterns.length];
  const stepSec = mood === 'ambient' ? 0.62 : 0.44;

  const events: MelodyNoteEvent[] = [];
  pattern.forEach((deg, i) => {
    const ratio = scale[deg % scale.length];
    const octaveShift = deg >= 6 ? 1 : 1;
    // Gentle 3/2 interlocking answer tone on every 4th beat
    const isAccent = i === 0 || i === 3 || i === 6;
    const swing = i % 2 === 1 ? 0.028 : 0;
    events.push({
      freqHz: clampHz(safeBase * ratio * octaveShift),
      velocity: isAccent ? 0.85 : 0.56 + (i % 3) * 0.07,
      delaySec: Number((i * stepSec + swing).toFixed(3)),
      // Mbira tines physically alternate left/right thumbs
      pan: i % 2 === 0 ? -0.34 : 0.34,
      durationSec: isAccent ? 2.4 : 1.75,
      accent: isAccent,
    });
  });

  // Add subtle high harmonic response tine for authentic call-and-response shimmer
  if (mood !== 'ambient' && pattern.length >= 6) {
    const replyIdx = (phraseIndex + 2) % 4;
    const replyRatio = scale[(pattern[replyIdx] + 4) % scale.length];
    events.push({
      freqHz: clampHz(safeBase * replyRatio),
      velocity: 0.48,
      delaySec: Number((stepSec * 5.5).toFixed(3)),
      pan: 0.48,
      durationSec: 2.2,
    });
  }

  return events;
}

/**
 * Generates cascading West African 21-string Kora harp-lute arpeggios
 * combining a warm calabash bass pluck with shimmering descending upper strings.
 */
export function getKoraArpeggio(
  phraseIndex: number,
  mood: MelodyMood,
  baseHz: number
): MelodyNoteEvent[] {
  const safeBase = clampHz(baseHz);
  const scale = KORA_SCALE_RATIOS;
  const motifSets =
    mood === 'ambient'
      ? [
          [2, 5, 7, 9, 7, 5],
          [1, 4, 6, 8, 6, 4],
          [2, 6, 8, 10, 8, 5],
        ]
      : [
          [0, 4, 6, 9, 7, 10, 6, 4],
          [1, 5, 7, 10, 8, 11, 7, 5],
          [2, 6, 8, 11, 9, 7, 5, 2],
          [0, 3, 6, 8, 10, 8, 6, 3],
        ];

  const motif = motifSets[((Math.floor(phraseIndex) % motifSets.length) + motifSets.length) % motifSets.length];
  const stepSec = mood === 'ambient' ? 0.56 : 0.36;

  return motif.map((deg, idx) => {
    const ratio = scale[deg % scale.length];
    const isBass = deg <= 2;
    const vel = isBass ? 0.9 : idx % 3 === 0 ? 0.72 : 0.52;
    return {
      freqHz: clampHz(safeBase * ratio),
      velocity: vel,
      delaySec: Number((idx * stepSec + (isBass ? 0 : 0.015)).toFixed(3)),
      pan: Number((Math.sin(idx * 0.9 + phraseIndex) * 0.42).toFixed(3)),
      durationSec: isBass ? 3.2 : 2.1,
      accent: isBass,
    };
  });
}

/**
 * Generates warm wooden Balafon / gourd-marimba melodic chords plus an optional
 * whisper-soft African dusk heartbeat pulse (muffled bass & gentle palm tap).
 */
export function getBalafonPhrase(
  barIndex: number,
  mood: MelodyMood,
  baseHz: number
): BalafonPhrase {
  const safeBase = clampHz(baseHz);
  const scale = BALAFON_RATIOS;
  const bar = ((Math.floor(barIndex) % 4) + 4) % 4;

  const melodicSets: number[][][] = [
    [
      [3, 5],
      [7],
      [4, 6],
      [8],
    ],
    [
      [2, 5],
      [6],
      [3, 7],
      [5],
    ],
    [
      [4, 7],
      [9],
      [5, 8],
      [7],
    ],
    [
      [3, 6],
      [8],
      [4, 7],
      [5, 3],
    ],
  ];

  const steps = melodicSets[bar];
  const beatSec = mood === 'ambient' ? 0.95 : 0.78;
  const notes: MelodyNoteEvent[] = [];

  steps.forEach((chord, stepIdx) => {
    chord.forEach((deg, voiceIdx) => {
      const ratio = scale[deg % scale.length];
      notes.push({
        freqHz: clampHz(safeBase * ratio),
        velocity: stepIdx === 0 ? 0.78 : voiceIdx === 0 ? 0.62 : 0.46,
        delaySec: Number((stepIdx * beatSec + voiceIdx * 0.045).toFixed(3)),
        pan: Number(((voiceIdx % 2 === 0 ? -0.26 : 0.26) + (stepIdx - 1.5) * 0.06).toFixed(3)),
        durationSec: 1.85,
        accent: stepIdx === 0,
      });
    });
  });

  // Whisper-soft dusk hand-drum pulse (muted low heartbeat — relaxing, never aggressive)
  const pulseHits: BalafonPhrase['pulseHits'] =
    mood === 'ambient'
      ? [{ delaySec: 0, velocity: 0.22, pitchHz: 86, kind: 'bass' }]
      : [
          { delaySec: 0, velocity: 0.34, pitchHz: 88, kind: 'bass' },
          { delaySec: Number((beatSec * 1.5).toFixed(3)), velocity: 0.16, pitchHz: 158, kind: 'palm' },
          { delaySec: Number((beatSec * 2.0).toFixed(3)), velocity: 0.26, pitchHz: 94, kind: 'bass' },
          { delaySec: Number((beatSec * 3.0).toFixed(3)), velocity: 0.14, pitchHz: 164, kind: 'palm' },
        ];

  return { notes, pulseHits };
}

/**
 * Generates breathy, vocal-like Fulani / Bamboo Reed Flute (Tambin) phrases
 * with spacious Tizita & Sahel pentatonic phrasing so melodies feel alive and unhurried.
 */
export function getFlutePhrase(
  phraseIndex: number,
  mood: MelodyMood,
  baseHz: number
): MelodyNoteEvent[] {
  const safeBase = clampHz(baseHz);
  const scale = mood === 'ambient' ? PENTATONIC_MAJOR_RATIOS : TIZITA_RATIOS;
  const motifSets: number[][] =
    mood === 'ambient'
      ? [
          [4, 5, 6, 5],
          [5, 3, 2, 0],
          [3, 5, 7, 5],
        ]
      : [
          [4, 5, 6, 4, 3],
          [5, 7, 6, 4],
          [2, 4, 5, 4, 2],
          [6, 5, 4, 3, 0],
        ];
  const motif = motifSets[((Math.floor(phraseIndex) % motifSets.length) + motifSets.length) % motifSets.length];
  let cursor = 0;

  return motif.map((deg, idx) => {
    const ratio = scale[deg % scale.length];
    const isLast = idx === motif.length - 1;
    const isFirst = idx === 0;
    const durationSec = isLast ? 2.45 : isFirst ? 1.55 : 1.1 + (idx % 2) * 0.3;
    const note: MelodyNoteEvent = {
      freqHz: clampHz(safeBase * ratio * 1.0),
      velocity: isFirst ? 0.62 : isLast ? 0.56 : 0.7 + (idx % 2) * 0.08,
      delaySec: Number(cursor.toFixed(3)),
      pan: Number((-0.18 + idx * 0.08).toFixed(3)),
      durationSec,
      accent: isFirst || isLast,
      slideCents: isFirst ? -32 : isLast ? -14 : idx % 2 === 1 ? 18 : 0,
      breathiness: isFirst ? 0.78 : isLast ? 0.66 : 0.52,
    };
    cursor += durationSec * 0.72 + (isFirst ? 0.14 : 0.08);
    return note;
  });
}

/**
 * Generates warm, expressive North African Oud phrases with subtle fretless pitch bends.
 */
export function getOudPhrase(
  phraseIndex: number,
  mood: MelodyMood,
  baseHz: number
): MelodyNoteEvent[] {
  const safeBase = clampHz(baseHz);
  const scale = mood === 'ambient' ? KORA_SCALE_RATIOS : OUD_DESERT_RATIOS;
  const motifSets: number[][] =
    mood === 'ambient'
      ? [
          [2, 4, 6, 4],
          [1, 3, 5, 3],
          [2, 5, 7, 5],
        ]
      : [
          [0, 2, 4, 5, 4, 2],
          [2, 4, 6, 7, 6, 4],
          [1, 2, 5, 6, 4, 2],
          [2, 3, 4, 6, 4, 2],
        ];
  const motif = motifSets[((Math.floor(phraseIndex) % motifSets.length) + motifSets.length) % motifSets.length];
  let cursor = 0;

  return motif.map((deg, idx) => {
    const ratio = scale[deg % scale.length];
    const isBass = deg <= 2;
    const isLast = idx === motif.length - 1;
    const note: MelodyNoteEvent = {
      freqHz: clampHz(safeBase * ratio),
      velocity: isBass ? 0.84 : isLast ? 0.7 : 0.62 + (idx % 2) * 0.09,
      delaySec: Number(cursor.toFixed(3)),
      pan: Number((0.24 - idx * 0.06).toFixed(3)),
      durationSec: isLast ? 2.9 : isBass ? 2.4 : 1.7,
      accent: isBass || isLast,
      slideCents: isBass ? 0 : idx % 2 === 1 ? -28 : 20,
    };
    cursor += isLast ? 0.65 : isBass ? 0.56 : 0.44;
    return note;
  });
}

/**
 * Generates deep, hollow clay-pot Udu & gentle talking-drum heartbeat hits.
 * Warm, rounded, and quiet — grounds melodies without ever sounding aggressive.
 */
export function getUduPattern(
  phraseIndex: number,
  mood: MelodyMood,
  baseHz: number
): UduHit[] {
  const safeRoot = Math.max(68, Math.min(112, clampHz(baseHz) * 0.36));
  const bar = ((Math.floor(phraseIndex) % 3) + 3) % 3;
  if (mood === 'ambient') {
    return [
      { delaySec: 0, velocity: 0.38, pitchHz: safeRoot, kind: 'bass', pan: -0.08 },
      { delaySec: 1.9, velocity: 0.22, pitchHz: safeRoot * 1.95, kind: 'neck', pan: 0.14 },
    ];
  }
  const sets: UduHit[][] = [
    [
      { delaySec: 0, velocity: 0.46, pitchHz: safeRoot, kind: 'bass', pan: -0.1 },
      { delaySec: 0.62, velocity: 0.24, pitchHz: safeRoot * 2.05, kind: 'neck', pan: 0.14 },
      { delaySec: 1.18, velocity: 0.18, pitchHz: safeRoot * 2.6, kind: 'tap', pan: 0.22 },
      { delaySec: 1.82, velocity: 0.36, pitchHz: safeRoot * 1.06, kind: 'bass', pan: -0.04 },
    ],
    [
      { delaySec: 0, velocity: 0.44, pitchHz: safeRoot * 0.96, kind: 'bass', pan: -0.12 },
      { delaySec: 0.75, velocity: 0.26, pitchHz: safeRoot * 2.18, kind: 'neck', pan: 0.18 },
      { delaySec: 1.55, velocity: 0.32, pitchHz: safeRoot * 1.08, kind: 'bass', pan: 0.04 },
      { delaySec: 2.12, velocity: 0.16, pitchHz: safeRoot * 2.75, kind: 'tap', pan: -0.18 },
    ],
    [
      { delaySec: 0, velocity: 0.48, pitchHz: safeRoot, kind: 'bass', pan: -0.08 },
      { delaySec: 0.56, velocity: 0.2, pitchHz: safeRoot * 2.65, kind: 'tap', pan: 0.16 },
      { delaySec: 1.04, velocity: 0.28, pitchHz: safeRoot * 1.92, kind: 'neck', pan: 0.12 },
      { delaySec: 1.72, velocity: 0.38, pitchHz: safeRoot * 1.02, kind: 'bass', pan: -0.05 },
    ],
  ];
  return sets[bar];
}

function getPhraseForVoice(
  voice: StoryCircleVoiceId,
  phraseIndex: number,
  mood: MelodyMood,
  baseHz: number
): { notes: MelodyNoteEvent[]; uduHits: UduHit[] } {
  switch (voice) {
    case 'flute':
      return { notes: getFlutePhrase(phraseIndex, mood, baseHz), uduHits: [] };
    case 'kora':
      return { notes: getKoraArpeggio(phraseIndex, mood, baseHz), uduHits: [] };
    case 'kalimba':
      return { notes: getKalimbaPhrase(phraseIndex, mood, baseHz), uduHits: [] };
    case 'oud':
      return { notes: getOudPhrase(phraseIndex, mood, baseHz), uduHits: [] };
    case 'balafon': {
      const phrase = getBalafonPhrase(phraseIndex, mood, baseHz);
      return {
        notes: phrase.notes,
        uduHits: phrase.pulseHits.map((h) => ({
          delaySec: h.delaySec,
          velocity: h.velocity * 0.72,
          pitchHz: h.pitchHz,
          kind: h.kind === 'bass' ? 'bass' : 'tap',
          pan: h.kind === 'bass' ? -0.08 : 0.14,
        })),
      };
    }
    case 'udu':
      return { notes: [], uduHits: getUduPattern(phraseIndex, mood, baseHz) };
  }
}

function computePhraseSpanSec(notes: MelodyNoteEvent[], uduHits: UduHit[]): number {
  let maxEnd = 0;
  notes.forEach((n) => {
    const end = n.delaySec + Math.min(n.durationSec, 2.2);
    if (end > maxEnd) maxEnd = end;
  });
  uduHits.forEach((h) => {
    const end = h.delaySec + 0.5;
    if (end > maxEnd) maxEnd = end;
  });
  return Math.max(1.8, Math.min(5.2, maxEnd));
}

function panOffsetNotes(notes: MelodyNoteEvent[], centerPan: number, spreadScale = 0.42): MelodyNoteEvent[] {
  return notes.map((n) => ({
    ...n,
    pan: Number(Math.max(-0.85, Math.min(0.85, centerPan + n.pan * spreadScale)).toFixed(3)),
  }));
}

/**
 * Picks a musical Call & Response pairing from currently active voices,
 * preferring airy flute ↔ harp/kora/mbira/oud dialogues and gently rotating each turn.
 */
function pickStoryCirclePair(
  cycleIndex: number,
  activeVoices: StoryCircleVoiceId[]
): { caller: StoryCircleVoiceId; responder: StoryCircleVoiceId; isSoloEcho: boolean } {
  const melodic = activeVoices.filter((v) => v !== 'udu');
  const pool = melodic.length > 0 ? melodic : activeVoices;
  if (pool.length === 1) {
    return { caller: pool[0], responder: pool[0], isSoloEcho: true };
  }

  // Flagship conversational pairs in priority order
  const preferredPairs: [StoryCircleVoiceId, StoryCircleVoiceId][] = [
    ['flute', 'kora'],
    ['flute', 'oud'],
    ['kora', 'kalimba'],
    ['oud', 'kalimba'],
    ['flute', 'kalimba'],
    ['flute', 'balafon'],
    ['kora', 'balafon'],
    ['oud', 'balafon'],
    ['kalimba', 'balafon'],
  ];

  const availablePairs = preferredPairs.filter(
    ([a, b]) => activeVoices.includes(a) && activeVoices.includes(b)
  );

  if (availablePairs.length > 0) {
    const pair = availablePairs[Math.floor(cycleIndex / 2) % availablePairs.length];
    const flip = cycleIndex % 2 === 1;
    return {
      caller: flip ? pair[1] : pair[0],
      responder: flip ? pair[0] : pair[1],
      isSoloEcho: false,
    };
  }

  // Fallback for any combination (e.g., 1 melodic voice + udu)
  const caller = pool[cycleIndex % pool.length];
  const others = activeVoices.filter((v) => v !== caller);
  const responder = others[cycleIndex % others.length];
  return { caller, responder, isSoloEcho: false };
}

/**
 * Directs a single calm, spacious Call & Response turn ("Story Circle").
 * The Call opens slightly left, leaves a deliberate breathing pause where only
 * nature stays behind, and the Answer replies slightly right while mirroring the
 * closing pitch so the conversation feels genuinely human.
 */
export function buildStoryCircleTurn(
  cycleIndex: number,
  activeVoices: StoryCircleVoiceId[],
  mood: MelodyMood,
  baseHz: number
): StoryCircleTurn | null {
  const uniqueVoices = Array.from(new Set(activeVoices)).filter(isStoryCircleVoice);
  if (uniqueVoices.length === 0) return null;

  const safeBase = clampHz(baseHz);
  const safeCycle = Math.max(0, Math.floor(cycleIndex));
  const { caller, responder, isSoloEcho } = pickStoryCirclePair(safeCycle, uniqueVoices);

  const rawCall = getPhraseForVoice(caller, safeCycle, mood, safeBase);
  const callNotes = panOffsetNotes(rawCall.notes, -0.36, 0.36);
  const callUduHits = rawCall.uduHits.map((h) => ({ ...h, pan: Number((-0.24 + h.pan * 0.3).toFixed(3)) }));

  const callSpanSec = computePhraseSpanSec(callNotes, callUduHits);
  // Intentional quiet breathing space between Call and Answer (cycles gently 1.25s..2.05s)
  const breathPauseSec = Number((1.25 + ((safeCycle * 37) % 9) * 0.1).toFixed(2));
  const answerDelaySec = Number((callSpanSec + breathPauseSec).toFixed(2));

  const rawAnswer = getPhraseForVoice(responder, safeCycle + 1, mood, safeBase);
  // Mirror the Call's final note so the Answer musically listens and settles home
  const callEndHz = callNotes.length > 0 ? callNotes[callNotes.length - 1].freqHz : safeBase;
  const answerNotes = panOffsetNotes(
    rawAnswer.notes.map((n, idx, arr) => {
      const isEchoFinal = idx === arr.length - 1;
      const echoScale = isSoloEcho ? 0.62 : 0.88;
      // Gently echo the call's closing tone down an octave or directly on the root
      let freqHz = n.freqHz;
      if (isEchoFinal && callNotes.length > 0) {
        const ratioToRoot = callEndHz / safeBase;
        const target = ratioToRoot > 1.7 ? callEndHz * 0.5 : safeBase * (safeCycle % 2 === 0 ? 1 : 1.5);
        freqHz = clampHz(target);
      }
      return {
        ...n,
        freqHz,
        velocity: Number((n.velocity * echoScale).toFixed(3)),
      };
    }),
    0.38,
    0.36
  );

  const answerUduHits = rawAnswer.uduHits.map((h) => ({
    ...h,
    velocity: Number((h.velocity * (isSoloEcho ? 0.62 : 0.86)).toFixed(3)),
    pan: Number((0.24 + h.pan * 0.3).toFixed(3)),
  }));

  // If Udu is active in the room as a supporting heartbeat, whisper a single settling tone during the breath pause
  const hasSupportingUdu = uniqueVoices.includes('udu') && caller !== 'udu' && responder !== 'udu';
  const settleUduHits: UduHit[] = hasSupportingUdu
    ? [
        {
          delaySec: Number((callSpanSec + breathPauseSec * 0.45).toFixed(2)),
          velocity: 0.3,
          pitchHz: Math.max(70, Math.min(108, safeBase * 0.36)),
          kind: 'bass',
          pan: -0.05,
        },
        {
          delaySec: Number((callSpanSec + breathPauseSec * 0.78).toFixed(2)),
          velocity: 0.16,
          pitchHz: Math.max(130, Math.min(220, safeBase * 0.72)),
          kind: 'neck',
          pan: 0.12,
        },
      ]
    : [];

  const answerSpanSec = computePhraseSpanSec(answerNotes, answerUduHits);
  const settleTailSec = 1.55 + ((safeCycle * 23) % 7) * 0.14;
  const nextTurnWaitSec = Number((answerDelaySec + answerSpanSec + settleTailSec).toFixed(2));

  return {
    cycleIndex: safeCycle,
    caller,
    responder,
    isSoloEcho,
    callNotes,
    callUduHits,
    breathPauseSec,
    answerDelaySec,
    answerNotes,
    answerUduHits,
    settleUduHits,
    nextTurnWaitSec,
  };
}

/**
 * Generates authentic hand-hammered singing bowl partials:
 * - Slightly detuned fundamental beating pair (~1.4 Hz shimmer)
 * - Soft second harmonic
 * - Gentle non-integer bronze rim partial (~2.71×)
 */
export function getSingingBowlPartials(
  bowlIndex: number,
  baseHz: number
): BowlPartial[] {
  const safeBase = clampHz(baseHz);
  // Rotate bowls across a warm consonant pentatonic range relative to session pitch
  const scaleFactors = [1, 3 / 4, 5 / 4, 3 / 2, 1];
  const rootHz = clampHz(safeBase * scaleFactors[((bowlIndex % scaleFactors.length) + scaleFactors.length) % scaleFactors.length]);

  return [
    { freqHz: rootHz, amp: 0.11, decaySec: 7.4 },
    // Detuned singing-bowl twin creates organic breathing shimmer
    { freqHz: rootHz + 1.35, amp: 0.08, decaySec: 6.9 },
    { freqHz: clampHz(rootHz * 2.0), amp: 0.048, decaySec: 5.4 },
    // Non-integer bronze rim partial gives authentic singing-bowl character
    { freqHz: clampHz(rootHz * 2.71), amp: 0.026, decaySec: 4.1 },
    { freqHz: clampHz(rootHz * 2.71 + 2.1), amp: 0.018, decaySec: 3.7 },
    { freqHz: clampHz(rootHz * 4.02), amp: 0.009, decaySec: 2.6 },
  ];
}

/**
 * Key-locked breathwork transition chord so Inhale / Hold / Exhale / Rest
 * breathe inside one cohesive musical key instead of jumping unrelated roots.
 */
export function getBreathCueChord(
  phase: 'inhale' | 'hold' | 'exhale' | 'holdAfter',
  baseHz: number
): number[] {
  const root = clampHz(baseHz);
  const ratios: Record<typeof phase, number[]> = {
    inhale: [1, 5 / 4, 3 / 2, 2],
    hold: [9 / 8, 3 / 2, 2, 9 / 4],
    exhale: [4 / 3, 5 / 3, 2, 5 / 2].map((r) => r * 0.75),
    holdAfter: [0.75, 1, 3 / 2],
  };
  return ratios[phase].map((r) => clampHz(root * r));
}

/**
 * Scale-quantized droplet pitch for breath beats 2..N so every beat feels musical.
 */
export function getBreathTickHz(
  phase: 'inhale' | 'hold' | 'exhale' | 'holdAfter',
  beatNumber: number,
  totalPhaseSec: number,
  baseHz: number
): number {
  const root = clampHz(baseHz);
  const scale = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2];
  const progress = Math.min(1, Math.max(0, (beatNumber - 1) / Math.max(1, totalPhaseSec - 1)));
  if (phase === 'inhale') {
    const idx = Math.min(scale.length - 1, Math.round(progress * (scale.length - 1)));
    return clampHz(root * scale[idx]);
  }
  if (phase === 'exhale') {
    const idx = Math.max(0, Math.round((1 - progress) * (scale.length - 1)));
    return clampHz(root * scale[idx] * 0.75);
  }
  if (phase === 'hold') {
    return clampHz(root * (beatNumber % 2 === 0 ? 3 / 2 : 5 / 3));
  }
  return clampHz(root * 0.75);
}
