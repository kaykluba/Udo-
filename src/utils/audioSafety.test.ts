import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAudioBufferHealth,
  auditCatalogAudioTracks,
  BINAURAL_SCALE,
  buildSeamlessNoiseSamples,
  buildSilkRoomImpulseSamples,
  buildSoftLimiterCurve,
  computeBinauralCueParams,
  computeLayerHeadroomScale,
  getNoiseLoopOffset,
  MASTER_WARMTH_LOWPASS_HZ,
  PURE_TONE_SCALE,
  safeAudioValue,
  safeExpGain,
  safeFrequencyHz,
  SPATIAL_TIME_CONSTANT_SEC,
  SPATIAL_UPDATE_MS,
} from './audioSafety';
import {
  AUDIO_ALBUMS,
  BINAURAL_PRESETS,
  PURE_TONE_PRESETS,
  SOUND_TRACKS,
} from '../data/seedCatalog';

test('seamless brown, pink, and white noise loops have no NaN, no clipping, near-zero DC, and smooth seams', () => {
  const sampleRate = 48000;
  for (const color of ['pink', 'brown', 'white'] as const) {
    const samples = buildSeamlessNoiseSamples(color, sampleRate, 8, 42);
    const health = analyzeAudioBufferHealth(samples);

    assert.equal(samples.length, sampleRate * 8, `${color} should be 8 seconds long`);
    assert.equal(health.hasInvalidNumber, false, `${color} must contain only finite samples`);
    assert.ok(health.peak <= 0.72, `${color} peak ${health.peak} must stay comfortably below clipping`);
    assert.ok(health.dcOffset < 0.005, `${color} DC offset ${health.dcOffset} must stay near zero`);
    if (color === 'brown') {
      assert.ok(
        health.seamJump < 0.06,
        `brown loop seam jump ${health.seamJump} must be smooth and click-free`
      );
    }
    if (color === 'pink') {
      assert.ok(
        health.seamJump < 0.25,
        `pink loop seam jump ${health.seamJump} must be smooth and click-free`
      );
    }
  }
});

test('fireplace crackle buffer is warm, finite, bounded, and tapered at both ends', () => {
  const samples = buildSeamlessNoiseSamples('crackle', 48000, 0.14, 77);
  const health = analyzeAudioBufferHealth(samples);

  assert.equal(health.hasInvalidNumber, false);
  assert.ok(health.peak <= 0.6, `crackle peak ${health.peak} should stay gentle`);
  assert.ok(Math.abs(samples[0]) < 0.08, `crackle head ${samples[0]} must taper near zero`);
  assert.ok(
    Math.abs(samples[samples.length - 1]) < 0.08,
    `crackle tail ${samples[samples.length - 1]} must taper near zero`
  );
});

test('decorrelated loop offsets separate all pink and brown stems to prevent metallic comb filtering', () => {
  const loopDuration = 8;
  const pinkGroup = ['rain', 'forest', 'wind', 'water'] as const;
  const brownGroup = ['ocean', 'night', 'thunder', 'fireplace'] as const;

  for (const group of [pinkGroup, brownGroup]) {
    const offsets = group.map((id) => getNoiseLoopOffset(id, loopDuration));
    for (let i = 0; i < offsets.length; i++) {
      assert.ok(offsets[i] >= 0 && offsets[i] < loopDuration);
      for (let j = i + 1; j < offsets.length; j++) {
        assert.ok(
          Math.abs(offsets[i] - offsets[j]) >= 1.0,
          `${group[i]} and ${group[j]} offsets must be at least 1s apart to avoid comb filtering`
        );
      }
    }
  }

  assert.ok(MASTER_WARMTH_LOWPASS_HZ >= 3800 && MASTER_WARMTH_LOWPASS_HZ <= 6000);
  assert.ok(PURE_TONE_SCALE <= 0.08);
  assert.ok(BINAURAL_SCALE <= 0.08);
  assert.ok(SPATIAL_UPDATE_MS >= 150);
  assert.ok(SPATIAL_TIME_CONSTANT_SEC >= 0.2);
});

test('dynamic headroom scale drops smoothly as layers and tones stack', () => {
  const solo = computeLayerHeadroomScale(1, false, false);
  const duo = computeLayerHeadroomScale(2, false, false);
  const quad = computeLayerHeadroomScale(4, true, false);
  const sixPlusBoth = computeLayerHeadroomScale(6, true, true);

  assert.ok(solo >= duo && duo >= quad && quad >= sixPlusBoth);
  assert.ok(solo <= 0.44);
  assert.ok(sixPlusBoth >= 0.22);
});

test('AudioParam safety helpers clamp NaN, Infinity, negative gains, and extreme Hz values', () => {
  assert.equal(safeAudioValue(Number.NaN, 0.5), 0.5);
  assert.equal(safeAudioValue(Number.POSITIVE_INFINITY, 0.5), 0.5);
  assert.equal(safeAudioValue(-2, 0.5, 0, 1), 0);
  assert.equal(safeAudioValue(5, 0.5, 0, 1), 1);

  assert.equal(safeExpGain(0), 0.0001);
  assert.equal(safeExpGain(-1), 0.0001);
  assert.equal(safeExpGain(Number.NaN), 0.0001);

  assert.equal(safeFrequencyHz(5, 440), 20);
  assert.equal(safeFrequencyHz(40000, 440), 18000);
  assert.equal(safeFrequencyHz(Number.NaN, 432), 432);
});

test('every soundtrack across all albums, stems, pure tones, and binaural presets passes safety audit', () => {
  const audit = auditCatalogAudioTracks({
    albums: AUDIO_ALBUMS,
    stems: SOUND_TRACKS,
    pureTones: PURE_TONE_PRESETS,
    binauralPresets: BINAURAL_PRESETS,
  });

  assert.ok(audit.trackCount >= 21, `Expected all 21+ album tracks, got ${audit.trackCount}`);
  assert.deepEqual(audit.issues, [], `Unexpected audio track issues: ${JSON.stringify(audit.issues)}`);
  assert.ok(
    audit.maxEstimatedBusLevel < 0.85,
    `Estimated bus level ${audit.maxEstimatedBusLevel} must stay well below distortion`
  );
});

test('silk room impulse responses are energy-normalized, DC-free, tapered, and spike-free across sample rates', () => {
  for (const space of ['cedar-room', 'open-valley', 'bowl-hall'] as const) {
    for (const rate of [44100, 48000]) {
      const { left, right, rmsGain } = buildSilkRoomImpulseSamples(space, rate, 123);
      assert.equal(left.length, right.length);
      assert.ok(
        rmsGain >= 0.78 && rmsGain <= 1.08,
        `${space}@${rate} rmsGain ${rmsGain} must stay normalized (never +15..24 dB overdrive!)`
      );
      for (const [chName, ch] of [
        ['L', left],
        ['R', right],
      ] as const) {
        const health = analyzeAudioBufferHealth(ch);
        assert.equal(health.hasInvalidNumber, false, `${space}@${rate}:${chName} finite samples`);
        assert.ok(health.dcOffset < 0.0005, `${space}@${rate}:${chName} DC ${health.dcOffset}`);
        assert.equal(Math.abs(ch[0]), 0, `${space}@${rate}:${chName} starts silently`);
        assert.equal(Math.abs(ch[ch.length - 1]), 0, `${space}@${rate}:${chName} ends silently`);
        let maxD2 = 0;
        let spikeCount = 0;
        for (let i = 2; i < ch.length; i++) {
          const d2 = Math.abs(ch[i] - 2 * ch[i - 1] + ch[i - 2]);
          if (d2 > maxD2) maxD2 = d2;
          if (d2 > 0.02) spikeCount += 1;
        }
        assert.ok(maxD2 < 0.015, `${space}@${rate}:${chName} maxD2 ${maxD2} must be velvety smooth`);
        assert.equal(spikeCount, 0, `${space}@${rate}:${chName} must have zero sharp impulse spikes`);
      }
    }
  }
});

test('soft-ceiling limiter curve is linear inside [-0.72, 0.72], monotonic, odd-symmetric, and bounded under 0.97', () => {
  const curve = buildSoftLimiterCurve(4097);
  const mid = (curve.length - 1) / 2;
  assert.equal(curve[mid], 0);
  for (let i = 1; i < curve.length; i++) {
    assert.ok(curve[i] >= curve[i - 1], 'soft limiter curve must be monotonically non-decreasing');
    assert.ok(Math.abs(curve[i]) <= 0.97, `curve[${i}] = ${curve[i]} must stay below hard digital clip`);
  }
  // Check linearity inside [-0.72, 0.72]
  for (const x of [-0.6, -0.25, 0.0, 0.25, 0.6]) {
    const idx = Math.round(((x + 1) / 2) * (curve.length - 1));
    assert.ok(Math.abs(curve[idx] - x) < 0.002, `expected linear pass-through at x=${x}, got ${curve[idx]}`);
  }
  assert.ok(Math.abs(curve[0] + curve[curve.length - 1]) < 0.0001, 'curve must be odd-symmetric');
});

test('computeBinauralCueParams generates valid ITD, ILD, front/rear pinna warmth, and proximity halo cues', () => {
  const off = computeBinauralCueParams(90, 0, 1.5, 'awareness-orbit', false, 0.3);
  assert.equal(off.leftDelaySec, 0);
  assert.equal(off.rightDelaySec, 0);
  assert.equal(off.leftGain, off.rightGain);
  assert.equal(off.leftFilterHz, off.rightFilterHz);

  // Right ear source arrives earlier and brighter/louder at the right ear
  const right = computeBinauralCueParams(90, 0.2, 1.2, 'awareness-orbit', true, 0.32);
  assert.equal(right.rightDelaySec, 0);
  assert.ok(right.leftDelaySec >= 0.00055 && right.leftDelaySec <= 0.00075);
  assert.ok(right.rightGain > right.leftGain);
  assert.ok(right.rightFilterHz > right.leftFilterHz);

  // Mirror symmetry for left ear
  const left = computeBinauralCueParams(-90, 0.2, 1.2, 'awareness-orbit', true, 0.32);
  assert.equal(left.leftDelaySec, 0);
  assert.equal(left.rightDelaySec, right.leftDelaySec);
  assert.equal(left.leftGain, right.rightGain);

  // Front brow is brighter than behind neck (rear pinna occlusion)
  const front = computeBinauralCueParams(0, 0.3, 1.0, 'awareness-orbit', true, 0.3);
  const back = computeBinauralCueParams(180, 0.0, 1.0, 'awareness-orbit', true, 0.3);
  assert.ok(front.leftFilterHz > back.leftFilterHz * 2.5);

  // Close orb is drier & louder than far horizon orb (which blossoms into reverb)
  const near = computeBinauralCueParams(0, 0.2, 0.75, 'awareness-orbit', true, 0.3);
  const far = computeBinauralCueParams(0, 0.2, 2.35, 'awareness-orbit', true, 0.3);
  assert.ok(near.proximityDryGain > far.proximityDryGain);
  assert.ok(far.proximityWetSend > near.proximityWetSend);

  // All modes stay strictly finite and bounded under extreme/invalid inputs
  for (const mode of ['awareness-orbit', 'swirl-360', 'stage-3d', 'warm-drift'] as const) {
    const c = computeBinauralCueParams(Number.NaN, 5, -2, mode, true, 0.4);
    assert.ok(Number.isFinite(c.leftDelaySec) && c.leftDelaySec >= 0 && c.leftDelaySec <= 0.001);
    assert.ok(Number.isFinite(c.rightDelaySec) && c.rightDelaySec >= 0 && c.rightDelaySec <= 0.001);
    assert.ok(c.leftFilterHz >= 1450 && c.leftFilterHz <= 15500);
    assert.ok(c.proximityWetSend >= 0.1 && c.proximityWetSend <= 0.7);
  }
});

