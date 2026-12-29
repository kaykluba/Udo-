import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampBpm,
  computeBarDurationSec,
  computeStepDurationSec,
  getBeatsPerBar,
  getSongStepEvents,
  getSongTheme,
  semiToHz,
  SONG_THEMES,
} from './songEngine';
import { resolveSessionBaseHz } from './melodyEngine';

test('all 3 composed song themes have complete 8-bar progressions and A-A\'-B-Resolve melodies', () => {
  assert.equal(SONG_THEMES.length, 3);
  for (const theme of SONG_THEMES) {
    assert.equal(theme.chords.length, 8, `${theme.id} must have an 8-bar harmonic progression`);
    assert.ok(theme.phraseA.length >= 3);
    assert.ok(theme.phraseAPrime.length >= 3);
    assert.ok(theme.phraseB.length >= 3);
    assert.ok(theme.phraseResolve.length >= 2);
    // Resolve phrase should land peacefully home on tonic (0 semitones)
    const lastResolve = theme.phraseResolve[theme.phraseResolve.length - 1];
    assert.equal(lastResolve.semi, 0, `${theme.id} melody should resolve home to the root`);
  }
  assert.equal(getSongTheme('tizita-reflection').defaultMeter, '3/4');
  assert.equal(getSongTheme('evening-kumbengo').defaultMeter, '2/4');
  assert.equal(getSongTheme('sahel-dawn').defaultMeter, '4/4');
});

test('time signatures (2/4, 3/4, 4/4) and BPM math compute exact musical durations', () => {
  assert.equal(getBeatsPerBar('2/4'), 2);
  assert.equal(getBeatsPerBar('3/4'), 3);
  assert.equal(getBeatsPerBar('4/4'), 4);
  assert.equal(clampBpm(20), 60);
  assert.equal(clampBpm(200), 96);
  assert.equal(clampBpm(75.6), 76);

  assert.ok(Math.abs(computeBarDurationSec(60, '4/4') - 4) < 0.001);
  assert.ok(Math.abs(computeBarDurationSec(60, '3/4') - 3) < 0.001);
  assert.ok(Math.abs(computeBarDurationSec(60, '2/4') - 2) < 0.001);
  assert.ok(Math.abs(computeStepDurationSec(60, 2) - 0.5) < 0.001);
  assert.ok(Math.abs(computeStepDurationSec(96, 2) - 0.3125) < 0.001);
  assert.ok(Math.abs(computeStepDurationSec(120, 2) - 0.3125) < 0.001);
});

test('semiToHz keeps the entire ensemble locked in tune with 432 Hz and 528 Hz pure tones', () => {
  const root432 = resolveSessionBaseHz('tone-432'); // 216 Hz
  assert.equal(semiToHz(root432, 0), 216);
  assert.ok(Math.abs(semiToHz(root432, 12) - 432) < 0.1, 'octave above 216 must match 432 Hz');

  const root528 = resolveSessionBaseHz('tone-528'); // 264 Hz
  assert.ok(Math.abs(semiToHz(root528, 12) - 528) < 0.1, 'octave above 264 must match 528 Hz');
});

test('unified song step events synchronize pads, kora, mbira, balafon, udu, bowls, and Story Circle call-and-response', () => {
  const baseHz = resolveSessionBaseHz('none');
  const voices = ['instrumental', 'bowls', 'kora', 'kalimba', 'balafon', 'flute', 'oud', 'udu'] as const;

  // Bar 0 beat 0: pad changes, bowl strikes on root, balafon & udu land together, flute calls left
  const downbeat = getSongStepEvents({
    barIndex: 0,
    beatInBar: 0,
    stepInBeat: 0,
    themeId: 'sahel-dawn',
    meter: '4/4',
    bpm: 76,
    baseHz,
    mood: 'balanced',
    phasing: 'story-circle',
    activeVoices: [...voices],
  });
  assert.ok(downbeat.pad, 'warm pad chord must start cleanly on beat 1');
  assert.ok(downbeat.bowlHz, 'singing bowl must land harmoniously on phrase boundary bar 0');
  assert.ok(downbeat.balafonNotes.length === 2, 'balafon dyad lands on downbeat');
  assert.ok(downbeat.uduHits.length === 1 && downbeat.uduHits[0].kind === 'bass');
  assert.ok(downbeat.fluteNotes.length >= 1, 'flute sings Call phrase in bars 0-1');
  assert.equal(downbeat.oudNotes.length, 0, 'oud waits quietly during flute Call in Story Circle mode');
  assert.ok(downbeat.fluteNotes[0].pan < 0, 'Call originates left');

  // Bar 2 beat 0: Oud answers on the right while Flute rests!
  const answerBeat = getSongStepEvents({
    barIndex: 2,
    beatInBar: 0,
    stepInBeat: 0,
    themeId: 'sahel-dawn',
    meter: '4/4',
    bpm: 76,
    baseHz,
    mood: 'balanced',
    phasing: 'story-circle',
    activeVoices: [...voices],
  });
  assert.equal(answerBeat.phraseLabel, "A'");
  assert.equal(answerBeat.bowlHz, undefined, 'bowl stays quiet on non-phrase bars');
  assert.ok(answerBeat.oudNotes.length >= 1, 'oud replies with Answer phrase in bars 2-3');
  assert.equal(answerBeat.fluteNotes.length, 0, 'flute listens quietly during oud Answer');
  assert.ok(answerBeat.oudNotes[0].pan > 0, 'Answer arrives right');

  // 3/4 waltz meter fires udu across beats 0, 1, 2
  const waltzBeats = [0, 1, 2].map(
    (beatInBar) =>
      getSongStepEvents({
        barIndex: 0,
        beatInBar,
        stepInBeat: 0,
        themeId: 'tizita-reflection',
        meter: '3/4',
        bpm: 70,
        baseHz,
        mood: 'african',
        phasing: 'weave',
        activeVoices: ['udu', 'flute', 'kora'],
      }).uduHits[0]?.kind
  );
  assert.deepEqual(waltzBeats, ['bass', 'neck', 'tap']);
});

test('all combinations of song themes, meters (2/4, 3/4, 4/4), and pure tones stay finite and musical', () => {
  const meters = ['2/4', '3/4', '4/4'] as const;
  const tones = ['none', 'tone-432', 'tone-528', 'tone-174', 'tone-696'] as const;
  const voices = ['instrumental', 'bowls', 'kora', 'kalimba', 'balafon', 'flute', 'oud', 'udu'] as const;

  for (const theme of SONG_THEMES) {
    for (const meter of meters) {
      const beats = getBeatsPerBar(meter);
      for (const tone of tones) {
        const baseHz = resolveSessionBaseHz(tone);
        for (let barIndex = 0; barIndex < 8; barIndex++) {
          for (let beatInBar = 0; beatInBar < beats; beatInBar++) {
            for (const stepInBeat of [0, 1]) {
              const ev = getSongStepEvents({
                barIndex,
                beatInBar,
                stepInBeat,
                themeId: theme.id,
                meter,
                bpm: theme.defaultBpm,
                baseHz,
                mood: 'balanced',
                phasing: 'story-circle',
                activeVoices: [...voices],
              });
              const allHz: number[] = [
                ...(ev.pad ? [ev.pad.bassHz, ...ev.pad.padHz] : []),
                ...(ev.bowlHz ? [ev.bowlHz] : []),
                ...ev.pianoNotes.map((n) => n.freqHz),
                ...ev.koraNotes.map((n) => n.freqHz),
                ...ev.kalimbaNotes.map((n) => n.freqHz),
                ...ev.balafonNotes.map((n) => n.freqHz),
                ...ev.fluteNotes.map((n) => n.freqHz),
                ...ev.oudNotes.map((n) => n.freqHz),
                ...ev.uduHits.map((h) => h.pitchHz),
              ];
              for (const hz of allHz) {
                assert.ok(Number.isFinite(hz) && hz >= 45 && hz <= 4400, `Out-of-range Hz ${hz}`);
              }
            }
          }
        }
      }
    }
  }
});

