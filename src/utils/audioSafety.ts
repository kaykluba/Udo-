import {
  AudioAlbum,
  BinauralPreset,
  PureTonePreset,
  SoundSourceId,
  SoundTrack,
  SpatialAudioMode,
} from '../types/wellness';

export type SeamlessNoiseColor = 'pink' | 'brown' | 'white' | 'crackle';

export const MASTER_WARMTH_LOWPASS_HZ = 4800;
export const DEFAULT_TONE_WARMTH = 0.55;
export const DEFAULT_MELODY_PRESENCE = 0.68;
export const PURE_TONE_SCALE = 0.065;
export const BINAURAL_SCALE = 0.07;
export const SPATIAL_UPDATE_MS = 180;
export const SPATIAL_TIME_CONSTANT_SEC = 0.28;

/**
 * Maps user Tone Warmth preference (0 = Ultra Soft / Sleep, 0.5 = Balanced, 1 = Airy / Open)
 * onto a silky exponential lowpass ceiling so sensitive ears can keep rain cozy while
 * headphone listeners unlock sparkling water droplets, singing bowl shimmer, and kora overtones.
 */
export function computeMasterWarmthHz(toneWarmth = DEFAULT_TONE_WARMTH): number {
  const t = safeAudioValue(toneWarmth, DEFAULT_TONE_WARMTH, 0, 1);
  // Exponential sweep from 3800 Hz (cozy dark) to 10500 Hz (open studio air)
  const hz = 3800 * Math.pow(10500 / 3800, t);
  return Math.round(Math.max(3600, Math.min(11000, hz)));
}

/**
 * Maps user Melody Presence slider (0 = nature only, 0.68 = balanced, 1 = forward melody)
 * smoothly to a safe gain multiplier for harmonic/melodic stems.
 */
export function computeMelodyGainScale(melodyPresence = DEFAULT_MELODY_PRESENCE): number {
  const p = safeAudioValue(melodyPresence, DEFAULT_MELODY_PRESENCE, 0, 1);
  if (p <= 0.005) return 0.0001;
  return Number((Math.pow(p, 1.15) * 1.32).toFixed(4));
}

/**
 * Distinct decorrelated starting offsets (as a fraction of an 8-second loop buffer)
 * so multiple stems sharing the cached pink or brown noise buffer never align in
 * phase and comb-filter into a hollow metallic "frequency" ringing sound.
 */
const NOISE_OFFSET_FRACTIONS: Partial<Record<SoundSourceId, number>> = {
  rain: 0.0,
  forest: 0.237,
  wind: 0.463,
  water: 0.691,
  ocean: 0.052,
  night: 0.349,
  thunder: 0.613,
  fireplace: 0.793,
};

export function getNoiseLoopOffset(id: SoundSourceId, bufferDurationSeconds: number): number {
  const safeDur = Number.isFinite(bufferDurationSeconds) && bufferDurationSeconds > 0
    ? bufferDurationSeconds
    : 8;
  const fraction = NOISE_OFFSET_FRACTIONS[id] ?? 0;
  return Number((Math.max(0, Math.min(0.95, fraction)) * safeDur).toFixed(4));
}

/**
 * Clamps an arbitrary numeric value into a finite, safe range for Web Audio AudioParams.
 */
export function safeAudioValue(
  value: number,
  fallback: number,
  min = 0,
  max = 1
): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

/**
 * Ensures any AudioParam value used with exponentialRampToValueAtTime is strictly positive and finite.
 */
export function safeExpGain(value: number, floor = 0.0001, max = 1): number {
  return safeAudioValue(value, floor, floor, max);
}

/**
 * Ensures oscillator and filter frequencies stay within comfortable audible hardware bounds.
 */
export function safeFrequencyHz(hz: number, fallback = 440, min = 20, max = 18000): number {
  return safeAudioValue(hz, fallback, min, max);
}

/**
 * Computes transparent per-layer headroom scaling so stacking 4-6+ stems alongside
 * harmonic tones and stereo binaural beats stays lush without clipping or limiter pumping.
 */
export function computeLayerHeadroomScale(
  activeStemCount: number,
  hasPureTone = false,
  hasBinaural = false
): number {
  const effectiveLayers =
    Math.max(1, activeStemCount) + (hasPureTone ? 0.45 : 0) + (hasBinaural ? 0.45 : 0);
  // Gentle 1/sqrt(N) acoustic power compensation bounded smoothly for solo & 6+ layer mixes
  const compensated = 0.42 / Math.pow(effectiveLayers, 0.38);
  return Math.max(0.22, Math.min(0.44, Number(compensated.toFixed(4))));
}

/**
 * Deterministic PRNG (Mulberry32) used optionally in tests or seeded generation.
 */
function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Removes DC offset and applies gentle headroom normalization (plus soft tanh saturation
 * only above threshold) so no noise sample can pop speakers or digitally clip.
 */
export function removeDcAndNormalize(
  samples: Float32Array<ArrayBuffer>,
  targetPeak = 0.68
): Float32Array<ArrayBuffer> {
  const len = samples.length;
  if (len === 0) return samples;

  let sum = 0;
  for (let i = 0; i < len; i++) {
    const s = Number.isFinite(samples[i]) ? samples[i] : 0;
    sum += s;
  }
  const mean = sum / len;

  let maxAbs = 0;
  for (let i = 0; i < len; i++) {
    const centered = (Number.isFinite(samples[i]) ? samples[i] : 0) - mean;
    // Soft saturation prevents extreme random-walk spikes from dominating normalization
    const soft = Math.tanh(centered * 0.92);
    samples[i] = soft;
    const abs = Math.abs(soft);
    if (abs > maxAbs) maxAbs = abs;
  }

  if (maxAbs > 0.0001) {
    const gain = Math.min(targetPeak / maxAbs, 1.35);
    for (let i = 0; i < len; i++) {
      samples[i] = Math.max(-0.95, Math.min(0.95, samples[i] * gain));
    }
  }

  return samples;
}

/**
 * Generates seamless, click-free, DC-free, peak-normalized noise buffers:
 * - 'pink', 'brown', 'white': 8-second default loops blended via equal-power cosine
 *   overlap-add so wrapping from the last sample to index 0 has zero audible seam or pop.
 * - 'crackle': soft, warm, tapered wooden-ember impulse texture (never harsh static).
 */
export function buildSeamlessNoiseSamples(
  color: SeamlessNoiseColor,
  sampleRate = 48000,
  durationSeconds?: number,
  seed?: number
): Float32Array<ArrayBuffer> {
  const rand = typeof seed === 'number' ? createSeededRandom(seed) : Math.random;
  const safeRate = Math.max(8000, Math.min(192000, Math.floor(sampleRate) || 48000));

  if (color === 'crackle') {
    const dur = Math.max(0.08, Math.min(0.5, durationSeconds ?? 0.14));
    const len = Math.max(64, Math.floor(safeRate * dur));
    const out = new Float32Array(len);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / (len - 1);
      // Warm fast-attack, smooth exponential decay envelope that starts & ends at exactly 0
      const attack = Math.min(1, i / Math.max(1, Math.floor(safeRate * 0.004)));
      const decay = Math.exp(-t * 6.5);
      const fadeEnd = Math.cos(Math.min(1, Math.max(0, (t - 0.78) / 0.22)) * (Math.PI / 2));
      const white = rand() * 2 - 1;
      // 1-pole lowpass softens brittle digital edge into a warm cedar ember pop
      lp = lp * 0.84 + white * 0.16;
      out[i] = lp * attack * decay * fadeEnd * 0.6;
    }
    return removeDcAndNormalize(out, 0.5);
  }

  const dur = Math.max(2, Math.min(16, durationSeconds ?? 8));
  const length = Math.max(256, Math.floor(safeRate * dur));
  const xfade = Math.min(Math.floor(length * 0.12), Math.floor(safeRate * 0.55));
  const totalLen = length + xfade;
  const raw = new Float32Array(totalLen);

  if (color === 'white') {
    for (let i = 0; i < totalLen; i++) {
      raw[i] = (rand() * 2 - 1) * 0.45;
    }
  } else if (color === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < totalLen; i++) {
      const white = rand() * 2 - 1;
      // Slightly tighter leak keeps random walk centered so it never drifts or clips
      lastOut = (lastOut + 0.022 * white) / 1.028;
      raw[i] = lastOut * 2.15;
    }
  } else {
    // Paul Kellet refined pink noise filter
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < totalLen; i++) {
      const white = rand() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
  }

  // Equal-power cosine overlap-add crossfade eliminates loop-boundary clicks completely
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = raw[i];
  }
  for (let i = 0; i < xfade; i++) {
    const progress = i / Math.max(1, xfade - 1);
    const theta = progress * (Math.PI / 2);
    const headWeight = Math.sin(theta);
    const tailWeight = Math.cos(theta);
    out[i] = raw[i] * headWeight + raw[length + i] * tailWeight;
  }

  const targetPeak = color === 'brown' ? 0.66 : color === 'pink' ? 0.62 : 0.48;
  return removeDcAndNormalize(out, targetPeak);
}

/**
 * Computes maximum sample step discontinuity, loop seam jump, DC offset, and peak magnitude.
 * Used by automated verification to guarantee crack-free, distortion-free noise assets.
 */
export function analyzeAudioBufferHealth(samples: Float32Array): {
  peak: number;
  dcOffset: number;
  seamJump: number;
  hasInvalidNumber: boolean;
} {
  let peak = 0;
  let sum = 0;
  let hasInvalidNumber = false;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (!Number.isFinite(s)) {
      hasInvalidNumber = true;
      continue;
    }
    const abs = Math.abs(s);
    if (abs > peak) peak = abs;
    sum += s;
  }

  const dcOffset = samples.length > 0 ? Math.abs(sum / samples.length) : 0;
  const seamJump =
    samples.length >= 2 && Number.isFinite(samples[0]) && Number.isFinite(samples[samples.length - 1])
      ? Math.abs(samples[0] - samples[samples.length - 1])
      : 0;

  return { peak, dcOffset, seamJump, hasInvalidNumber };
}

export type SilkRoomSpaceId = 'cedar-room' | 'open-valley' | 'bowl-hall';

/**
 * Generates a studio-grade, DC-free, RMS-energy-normalized stereo impulse response:
 * - Uses cascaded 2-pole lowpass damping (no harsh high-frequency grain or metallic ringing).
 * - Smooth quadratic fade-in & cosine tail fade (zero Dirac spikes or start/end pops).
 * - Energy-normalized so convolver.normalize = false never overdrives or clips at any sample rate.
 */
export function buildSilkRoomImpulseSamples(
  space: SilkRoomSpaceId,
  sampleRate = 48000,
  seed?: number
): { left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; rmsGain: number } {
  const rand = typeof seed === 'number' ? createSeededRandom(seed) : Math.random;
  const rate = Math.max(8000, Math.min(192000, Math.floor(sampleRate) || 48000));

  const specs: Record<
    SilkRoomSpaceId,
    { durationSec: number; decayPow: number; damp: number; targetEnergy: number; preDelayMs: number; fadeInMs: number }
  > = {
    'cedar-room': { durationSec: 2.2, decayPow: 3.0, damp: 0.88, targetEnergy: 0.85, preDelayMs: 14, fadeInMs: 36 },
    'open-valley': { durationSec: 3.25, decayPow: 2.45, damp: 0.86, targetEnergy: 0.92, preDelayMs: 24, fadeInMs: 44 },
    'bowl-hall': { durationSec: 4.2, decayPow: 2.05, damp: 0.84, targetEnergy: 1.0, preDelayMs: 28, fadeInMs: 52 },
  };
  const cfg = specs[space] || specs['cedar-room'];
  const length = Math.max(256, Math.floor(rate * cfg.durationSec));
  const preDelaySamples = Math.min(length - 64, Math.floor((cfg.preDelayMs / 1000) * rate));
  const fadeInSamples = Math.max(256, Math.floor((cfg.fadeInMs / 1000) * rate));
  const left = new Float32Array(length);
  const right = new Float32Array(length);

  // Scale feedback pole to keep tone consistent across 44.1 / 48 / 96 kHz
  const pole = Math.pow(cfg.damp, 48000 / rate);
  const mixIn = 1 - pole;
  let l1 = 0;
  let l2 = 0;
  let r1 = 0;
  let r2 = 0;
  const bodyLen = Math.max(1, length - preDelaySamples);

  for (let i = preDelaySamples; i < length; i++) {
    const rel = i - preDelaySamples;
    const t = rel / bodyLen;
    const rise = Math.min(1, rel / fadeInSamples);
    const tailFade = Math.cos(Math.min(1, Math.max(0, (t - 0.72) / 0.28)) * (Math.PI / 2));
    const env = Math.pow(1 - t, cfg.decayPow) * (rise * rise) * tailFade;

    l1 = l1 * pole + (rand() * 2 - 1) * mixIn;
    l2 = l2 * pole + l1 * mixIn;
    r1 = r1 * pole + (rand() * 2 - 1) * mixIn;
    r2 = r2 * pole + r1 * mixIn;

    left[i] = l2 * env;
    right[i] = r2 * env;
  }

  // Remove any tiny residual DC offset before energy normalization
  let sumL = 0;
  let sumR = 0;
  for (let i = 0; i < length; i++) {
    sumL += left[i];
    sumR += right[i];
  }
  const meanL = sumL / length;
  const meanR = sumR / length;

  let energyL = 0;
  let energyR = 0;
  for (let i = 0; i < length; i++) {
    const vL = left[i] - meanL;
    const vR = right[i] - meanR;
    // Keep pre-delay strictly silent after DC centering
    const gate = i < preDelaySamples ? 0 : 1;
    left[i] = vL * gate;
    right[i] = vR * gate;
    energyL += left[i] * left[i];
    energyR += right[i] * right[i];
  }

  const currentRms = Math.sqrt(0.5 * (energyL + energyR));
  const scale = currentRms > 1e-6 ? cfg.targetEnergy / currentRms : 0;
  for (let i = 0; i < length; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }

  // Enforce exact zero-taper at very start and end of impulse tail
  const edgeFade = Math.min(256, Math.floor(length * 0.05));
  for (let i = 0; i < edgeFade; i++) {
    const w = i / edgeFade;
    const endIdx = length - 1 - i;
    left[i] *= w * w;
    right[i] *= w * w;
    left[endIdx] *= w * w;
    right[endIdx] *= w * w;
  }

  let finalEnergy = 0;
  for (let i = 0; i < length; i++) {
    finalEnergy += 0.5 * (left[i] * left[i] + right[i] * right[i]);
  }
  return { left, right, rmsGain: Math.sqrt(finalEnergy) };
}

/**
 * Generates a transparent C1-continuous soft-ceiling WaveShaper curve:
 * - Perfectly linear (y = x) inside [-0.72, 0.72] so normal studio playback has zero coloration.
 * - Gently rounds extreme summed peaks asymptotically toward +-0.96 so digital clipping cannot occur.
 */
export function buildSoftLimiterCurve(samples = 4097): Float32Array<ArrayBuffer> {
  const n = Math.max(257, samples % 2 === 1 ? samples : samples + 1);
  const curve = new Float32Array(n);
  const knee = 0.72;
  const headroom = 0.24; // Asymptotic ceiling = knee + headroom = 0.96

  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const ax = Math.abs(x);
    if (ax <= knee) {
      curve[i] = x;
    } else {
      const shaped = knee + headroom * Math.tanh((ax - knee) / headroom);
      curve[i] = x < 0 ? -shaped : shaped;
    }
  }
  return curve;
}

export interface TrackAuditIssue {
  albumId: string;
  trackId: string;
  reason: string;
}

/**
 * Validates every track across all albums against sound stem definitions, frequency presets,
 * safe volume ranges, valid durations, and headroom limits.
 */
export function auditCatalogAudioTracks(params: {
  albums: AudioAlbum[];
  stems: SoundTrack[];
  pureTones: PureTonePreset[];
  binauralPresets: BinauralPreset[];
}): {
  trackCount: number;
  issues: TrackAuditIssue[];
  maxEstimatedBusLevel: number;
} {
  const validStems = new Set<SoundSourceId>(params.stems.map((s) => s.id));
  const validPure = new Set(params.pureTones.map((p) => p.id));
  const validBin = new Set(params.binauralPresets.map((b) => b.id));
  const issues: TrackAuditIssue[] = [];
  let trackCount = 0;
  let maxEstimatedBusLevel = 0;

  for (const album of params.albums) {
    for (const track of album.tracks) {
      trackCount += 1;
      if (!track.layers || track.layers.length === 0) {
        issues.push({ albumId: album.id, trackId: track.id, reason: 'Track has zero audio layers.' });
      }
      if (!Number.isFinite(track.durationMinutes) || track.durationMinutes <= 0) {
        issues.push({ albumId: album.id, trackId: track.id, reason: 'Invalid track duration.' });
      }
      let stemSum = 0;
      for (const layer of track.layers) {
        if (!validStems.has(layer.id)) {
          issues.push({
            albumId: album.id,
            trackId: track.id,
            reason: `Unknown sound stem "${layer.id}".`,
          });
        }
        if (!Number.isFinite(layer.volume) || layer.volume < 0 || layer.volume > 1) {
          issues.push({
            albumId: album.id,
            trackId: track.id,
            reason: `Layer "${layer.id}" volume ${layer.volume} out of [0, 1].`,
          });
        }
        stemSum += Math.max(0, Math.min(1, layer.volume));
      }

      const hasPure = Boolean(track.pureToneId && track.pureToneId !== 'none');
      if (hasPure && !validPure.has(track.pureToneId!)) {
        issues.push({
          albumId: album.id,
          trackId: track.id,
          reason: `Unknown pure tone "${track.pureToneId}".`,
        });
      }

      const hasBin = Boolean(track.binauralId && track.binauralId !== 'none');
      if (hasBin && !validBin.has(track.binauralId!)) {
        issues.push({
          albumId: album.id,
          trackId: track.id,
          reason: `Unknown binaural preset "${track.binauralId}".`,
        });
      }

      const scale = computeLayerHeadroomScale(track.layers.length, hasPure, hasBin);
      const pureContribution = hasPure ? safeAudioValue(track.pureToneVolume ?? 0.25, 0.25) * PURE_TONE_SCALE : 0;
      const binContribution = hasBin ? safeAudioValue(track.binauralVolume ?? 0.22, 0.22) * BINAURAL_SCALE : 0;
      // RMS-weighted estimate for uncorrelated stems + worst-case tones
      const rmsEstimate = Math.sqrt(stemSum) * scale + pureContribution + binContribution;
      if (rmsEstimate > maxEstimatedBusLevel) {
        maxEstimatedBusLevel = rmsEstimate;
      }
      if (rmsEstimate > 0.92) {
        issues.push({
          albumId: album.id,
          trackId: track.id,
          reason: `Estimated bus level ${rmsEstimate.toFixed(2)} exceeds safe headroom.`,
        });
      }
    }
  }

  return {
    trackCount,
    issues,
    maxEstimatedBusLevel: Number(maxEstimatedBusLevel.toFixed(3)),
  };
}

export interface BinauralCueParams {
  leftDelaySec: number;
  rightDelaySec: number;
  leftGain: number;
  rightGain: number;
  leftFilterHz: number;
  rightFilterHz: number;
  proximityDryGain: number;
  proximityWetSend: number;
}

/**
 * Pure psychoacoustic 8D binaural cue calculator (zero HRTF FIR switching clicks).
 * Combines four real human spatial localization cues so headphone listeners viscerally
 * feel a living bubble moving across the brow, past each ear, behind the neck, and out
 * into the horizon:
 *  1. Haas ITD (interaural time delay up to 0.68 ms)
 *  2. Near/far ear ILD (smooth cosine-weighted ear balance)
 *  3. Contralateral head-shadow + front/rear pinna warmth lowpass
 *  4. Dynamic proximity dry-close vs. wet-horizon reverb contrast
 */
export function computeBinauralCueParams(
  azimuthDeg: number,
  elevation: number,
  distance: number,
  mode: SpatialAudioMode,
  enabled: boolean,
  baseWet = 0.28
): BinauralCueParams {
  const safeBaseWet = safeAudioValue(baseWet, 0.28, 0.08, 0.68);
  if (!enabled) {
    return {
      leftDelaySec: 0,
      rightDelaySec: 0,
      leftGain: 0.86,
      rightGain: 0.86,
      leftFilterHz: 14000,
      rightFilterHz: 14000,
      proximityDryGain: 0.94,
      proximityWetSend: Math.min(0.24, safeBaseWet * 0.6),
    };
  }

  const az = Number.isFinite(azimuthDeg) ? azimuthDeg : 0;
  const el = safeAudioValue(elevation, 0, -1, 1);
  const dist = safeAudioValue(distance, 1.4, 0.5, 3.2);

  const rad = (az * Math.PI) / 180;
  const sinAz = Math.sin(rad); // +1 = right ear, -1 = left ear
  const cosAz = Math.cos(rad); // +1 = directly front, -1 = directly back

  const profile =
    mode === 'awareness-orbit'
      ? { maxItd: 0.00068, ildFloor: 0.22, headShadow: 0.82, rearDarken: 0.82, proxStrength: 1.0 }
      : mode === 'swirl-360'
      ? { maxItd: 0.0006, ildFloor: 0.28, headShadow: 0.72, rearDarken: 0.7, proxStrength: 0.8 }
      : mode === 'warm-drift'
      ? { maxItd: 0.00028, ildFloor: 0.62, headShadow: 0.28, rearDarken: 0.24, proxStrength: 0.35 }
      : { maxItd: 0.00048, ildFloor: 0.4, headShadow: 0.56, rearDarken: 0.56, proxStrength: 0.62 };

  // 1. Interaural Time Delay (near ear arrives first, far ear trails by up to 0.68 ms)
  const itd = Math.abs(sinAz) * profile.maxItd;
  const leftDelaySec = sinAz > 0 ? itd : 0;
  const rightDelaySec = sinAz < 0 ? itd : 0;

  // 2. Near/far ear Interaural Level Difference (smooth cosine rolloff, never mute)
  const rightBias = Math.max(0, sinAz); // 0..1 when source is on right
  const leftBias = Math.max(0, -sinAz); // 0..1 when source is on left
  const leftGain = safeAudioValue(1 - rightBias * (1 - profile.ildFloor), 0.8, 0.18, 1.0);
  const rightGain = safeAudioValue(1 - leftBias * (1 - profile.ildFloor), 0.8, 0.18, 1.0);

  // 3. Front-to-back pinna warmth + elevation lift + contralateral head shadow
  const rearFactor = Math.max(0, -cosAz) * profile.rearDarken; // 0 front .. rearDarken back
  const elevLift = Math.max(0, el) * 1400;
  const openHz = 13800 + elevLift;
  const rearFloorHz = Math.max(1850, 2100 + (1 - profile.rearDarken) * 4200);
  const basePinnaHz = openHz * Math.pow(rearFloorHz / openHz, rearFactor);

  const shadowLeft = rightBias * profile.headShadow;
  const shadowRight = leftBias * profile.headShadow;
  const leftFilterHz = Math.round(
    safeFrequencyHz(basePinnaHz * Math.pow(0.24, shadowLeft), 8000, 1450, 15500)
  );
  const rightFilterHz = Math.round(
    safeFrequencyHz(basePinnaHz * Math.pow(0.24, shadowRight), 8000, 1450, 15500)
  );

  // 4. Proximity breathing: close orbs feel intimate & dry, far orbs blossom into vast reverb
  const proxNorm = safeAudioValue((dist - 0.72) / 1.65, 0.45, 0, 1); // 0 close .. 1 far
  const proximityDryGain = Number(
    safeAudioValue(1.16 - proxNorm * (0.58 * profile.proxStrength + 0.12), 0.92, 0.52, 1.22).toFixed(4)
  );
  const proximityWetSend = Number(
    safeAudioValue(
      safeBaseWet * (0.52 + proxNorm * (1.28 * profile.proxStrength + 0.35)),
      safeBaseWet,
      0.1,
      0.7
    ).toFixed(4)
  );

  return {
    leftDelaySec: Number(leftDelaySec.toFixed(6)),
    rightDelaySec: Number(rightDelaySec.toFixed(6)),
    leftGain: Number(leftGain.toFixed(4)),
    rightGain: Number(rightGain.toFixed(4)),
    leftFilterHz,
    rightFilterHz,
    proximityDryGain,
    proximityWetSend,
  };
}

