import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStoryCircleTurn,
  computeStereoNoiseOffsets,
  getBalafonPhrase,
  getBreathCueChord,
  getBreathTickHz,
  getChordVoicing,
  getFlutePhrase,
  getKalimbaPhrase,
  getKoraArpeggio,
  getOudPhrase,
  getSingingBowlPartials,
  getUduPattern,
  isStoryCircleVoice,
  resolveSessionBaseHz,
  selectReverbSpace,
} from './melodyEngine';
import { computeMasterWarmthHz, computeMelodyGainScale } from './audioSafety';

test('resolveSessionBaseHz harmonizes seamlessly with pure tones', () => {
  assert.equal(resolveSessionBaseHz('tone-528'), 264);
  assert.equal(resolveSessionBaseHz('tone-432'), 216);
  assert.equal(resolveSessionBaseHz('tone-696'), 232);
  assert.equal(resolveSessionBaseHz('tone-174'), 174);
  assert.ok(resolveSessionBaseHz('none') > 240 && resolveSessionBaseHz('none') < 280);
});

test('selectReverbSpace picks matching acoustic room per soundscape', () => {
  assert.equal(selectReverbSpace(['bowls', 'rain'], 'none'), 'bowl-hall');
  assert.equal(selectReverbSpace(['ocean', 'wind'], 'none'), 'open-valley');
  assert.equal(selectReverbSpace(['kora', 'crickets'], 'none'), 'open-valley');
  assert.equal(selectReverbSpace(['fireplace', 'night'], 'none'), 'cedar-room');
});

test('computeStereoNoiseOffsets decorrelates left and right channels cleanly', () => {
  for (const id of ['rain', 'ocean', 'wind', 'forest', 'water', 'night'] as const) {
    const { left, right } = computeStereoNoiseOffsets(id, 8);
    assert.ok(left >= 0 && left < 8);
    assert.ok(right >= 0 && right < 8);
    const diff = Math.min(Math.abs(right - left), 8 - Math.abs(right - left));
    assert.ok(diff >= 2.0, `${id} stereo L/R offset diff ${diff} must be >= 2s`);
  }
});

test('African & ambient melody generators return valid finite frequencies, stereo pans, and phrasing', () => {
  const baseHz = resolveSessionBaseHz('tone-432');

  for (const mood of ['balanced', 'ambient', 'african'] as const) {
    const chord = getChordVoicing(1, mood, baseHz);
    assert.ok(chord.bassHz >= 55 && chord.bassHz <= 400);
    assert.ok(chord.padHz.length >= 3);
    assert.ok(chord.sparkleHz.length >= 2);

    const kalimba = getKalimbaPhrase(0, mood, baseHz);
    assert.ok(kalimba.length >= 6);
    for (const n of kalimba) {
      assert.ok(Number.isFinite(n.freqHz) && n.freqHz >= 100 && n.freqHz <= 3200);
      assert.ok(n.pan >= -1 && n.pan <= 1);
      assert.ok(n.velocity > 0 && n.velocity <= 1);
    }

    const kora = getKoraArpeggio(2, mood, baseHz);
    assert.ok(kora.length >= 6);
    assert.ok(kora.some((n) => n.accent), 'kora cascade must include warm bass gourd plucks');

    const balafon = getBalafonPhrase(1, mood, baseHz);
    assert.ok(balafon.notes.length >= 4);
    assert.ok(balafon.pulseHits.length >= 1);
  }
});

test('singing bowl partials include detuned beating twin and non-integer bronze rim shimmer', () => {
  const partials = getSingingBowlPartials(0, 216);
  assert.ok(partials.length >= 5);
  const beatDiff = Math.abs(partials[1].freqHz - partials[0].freqHz);
  assert.ok(beatDiff >= 0.8 && beatDiff <= 2.5, `bowl beat diff ${beatDiff} should shimmer gently`);
  const rimRatio = partials[3].freqHz / partials[0].freqHz;
  assert.ok(rimRatio > 2.65 && rimRatio < 2.78, `expected non-integer bronze rim ratio, got ${rimRatio}`);
});

test('breathwork cues and ticks stay key-locked to active session tuning', () => {
  const root = resolveSessionBaseHz('tone-528');
  for (const phase of ['inhale', 'hold', 'exhale', 'holdAfter'] as const) {
    const chord = getBreathCueChord(phase, root);
    assert.ok(chord.length >= 3);
    chord.forEach((hz) => assert.ok(hz >= 120 && hz <= 1600));
    const tickHz = getBreathTickHz(phase, 2, 4, root);
    assert.ok(tickHz >= 120 && tickHz <= 1200);
  }
});

test('Tone Warmth and Melody Presence curves stay safe and monotonic', () => {
  const soft = computeMasterWarmthHz(0);
  const mid = computeMasterWarmthHz(0.5);
  const airy = computeMasterWarmthHz(1);
  assert.ok(soft >= 3600 && soft <= 4000);
  assert.ok(mid > soft && mid < airy);
  assert.ok(airy >= 10000 && airy <= 11000);

  assert.equal(computeMelodyGainScale(0), 0.0001);
  assert.ok(computeMelodyGainScale(0.5) < computeMelodyGainScale(1));
  assert.ok(computeMelodyGainScale(1) <= 1.35);
});

test('Fulani flute, North African oud, and Udu clay pot generate safe expressive phrases', () => {
  const baseHz = resolveSessionBaseHz('tone-432');
  for (const mood of ['balanced', 'ambient', 'african'] as const) {
    const flute = getFlutePhrase(0, mood, baseHz);
    assert.ok(flute.length >= 4);
    assert.ok(flute.some((n) => typeof n.breathiness === 'number' && n.breathiness > 0));
    flute.forEach((n) => {
      assert.ok(Number.isFinite(n.freqHz) && n.freqHz >= 120 && n.freqHz <= 2400);
      assert.ok(n.pan >= -1 && n.pan <= 1);
    });

    const oud = getOudPhrase(1, mood, baseHz);
    assert.ok(oud.length >= 4);
    oud.forEach((n) => {
      assert.ok(Number.isFinite(n.freqHz) && n.freqHz >= 80 && n.freqHz <= 2200);
      assert.ok(n.velocity > 0 && n.velocity <= 1);
    });

    const udu = getUduPattern(2, mood, baseHz);
    assert.ok(udu.length >= 2);
    assert.ok(udu.some((h) => h.kind === 'bass'));
  }
});

test('Story Circle Call & Response orchestrates stereo turns, breathing pauses, and solo echo fallback', () => {
  const baseHz = resolveSessionBaseHz('none');
  assert.equal(isStoryCircleVoice('flute'), true);
  assert.equal(isStoryCircleVoice('oud'), true);
  assert.equal(isStoryCircleVoice('udu'), true);
  assert.equal(isStoryCircleVoice('rain'), false);

  assert.equal(buildStoryCircleTurn(0, [], 'african', baseHz), null);

  // Flagship pair: flute calls left, kora answers right after a quiet breathing pause
  const turn0 = buildStoryCircleTurn(0, ['flute', 'kora', 'udu'], 'african', baseHz);
  assert.ok(turn0);
  assert.equal(turn0.caller, 'flute');
  assert.equal(turn0.responder, 'kora');
  assert.equal(turn0.isSoloEcho, false);
  assert.ok(turn0.breathPauseSec >= 1.2 && turn0.breathPauseSec <= 2.2);
  assert.ok(turn0.callNotes.every((n) => n.pan < 0), 'call phrase should originate on the left');
  assert.ok(turn0.answerNotes.every((n) => n.pan > 0), 'answer phrase should arrive on the right');
  assert.ok(turn0.settleUduHits.length >= 1, 'supporting udu should gently settle the breath pause');
  assert.ok(turn0.nextTurnWaitSec > turn0.answerDelaySec);

  // Next cycle rotates speaker roles naturally
  const turn1 = buildStoryCircleTurn(1, ['flute', 'kora', 'udu'], 'african', baseHz);
  assert.ok(turn1);
  assert.equal(turn1.caller, 'kora');
  assert.equal(turn1.responder, 'flute');

  // Solo instrument gets an intimate quiet distant echo answer
  const solo = buildStoryCircleTurn(0, ['oud'], 'balanced', baseHz);
  assert.ok(solo);
  assert.equal(solo.isSoloEcho, true);
  assert.equal(solo.caller, 'oud');
  assert.equal(solo.responder, 'oud');
  assert.ok(solo.answerNotes[0].velocity < solo.callNotes[0].velocity);

  // Reverb picks open valley when flute or oud lead
  assert.equal(selectReverbSpace(['flute', 'crickets'], 'none'), 'open-valley');
  assert.equal(selectReverbSpace(['oud', 'night'], 'none'), 'open-valley');
});
