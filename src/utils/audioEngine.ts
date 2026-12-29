import {
  BinauralPreset,
  PureTonePreset,
  SongThemeId,
  SoundLayerConfig,
  SoundSourceId,
  SpatialAudioMode,
  TimeSignature,
  VoiceNarratorId,
  VoiceStatusSnapshot,
} from '../types/wellness';
import { computeSpatialPosition } from './wellnessLogic';
import {
  BINAURAL_SCALE,
  buildSeamlessNoiseSamples,
  buildSilkRoomImpulseSamples,
  buildSoftLimiterCurve,
  computeBinauralCueParams,
  computeLayerHeadroomScale,
  computeMasterWarmthHz,
  computeMelodyGainScale,
  DEFAULT_MELODY_PRESENCE,
  DEFAULT_TONE_WARMTH,
  PURE_TONE_SCALE,
  safeAudioValue,
  safeExpGain,
  safeFrequencyHz,
  SPATIAL_TIME_CONSTANT_SEC,
  SPATIAL_UPDATE_MS,
} from './audioSafety';
import {
  computeStereoNoiseOffsets,
  getBreathCueChord,
  getBreathTickHz,
  getSingingBowlPartials,
  MelodyMood,
  MelodyNoteEvent,
  MelodyPhasingMode,
  resolveSessionBaseHz,
  ReverbSpaceId,
  selectReverbSpace,
  UduHit,
} from './melodyEngine';
import {
  clampBpm,
  computeStepDurationSec,
  DEFAULT_BPM,
  DEFAULT_SONG_THEME_ID,
  DEFAULT_TIME_SIGNATURE,
  getBeatsPerBar,
  getSongStepEvents,
  getSongTheme,
  isMusicalVoice,
  MusicalVoiceId,
  PadBarEvent,
} from './songEngine';
import { hybridAudioLoader } from './hybridAudioLoader';

interface BinauralSpatialRig {
  input: GainNode;
  leftFilter: BiquadFilterNode;
  rightFilter: BiquadFilterNode;
  leftDelay: DelayNode;
  rightDelay: DelayNode;
  leftGain: GainNode;
  rightGain: GainNode;
  merger: ChannelMergerNode;
  dryGain: GainNode;
  baseWet: number;
  disconnect: () => void;
}

interface ActiveLayerHandle {
  key: string;
  stemIndex: number;
  gain: GainNode;
  panner: PannerNode | null;
  rig: BinauralSpatialRig | null;
  wetSend: GainNode | null;
  nodes: AudioNode[];
  activeOneShots: Set<AudioScheduledSourceNode>;
  intervals: number[];
  scaleFactor: number;
  closing?: boolean;
}

/**
 * Multi-Layer 8D HRTF Spatial Web Audio & Neural Voice Engine for Udo.
 * - Routes stems, bowls, harmonium, breath chimes, and voice ambience through per-layer
 *   3D HRTF PannerNodes + synthetic stereo decorrelated ConvolverNode room reverb.
 * - Uses 8-second equal-power crossfaded, DC-free, peak-normalized noise buffers and
 *   transparent mastering dynamics so stacked sleep & focus tracks stay smooth and crack-free.
 * - Auto-recovers from OS AudioContext interruptions/suspensions during long listening sessions.
 * - Keeps dual-ear Stereo Binaural Pulses isolated from orbital panning for accurate Hz separation.
 */
class SanctuaryAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dcBlocker: BiquadFilterNode | null = null;
  private warmthFilter: BiquadFilterNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private softCeiling: WaveShaperNode | null = null;
  private dryBus: GainNode | null = null;
  private melodyBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private impulseCache = new Map<string, AudioBuffer>();
  private reverbSwapTimer: number | null = null;
  private reverbSwapToken = 0;

  private layerHandles = new Map<string, ActiveLayerHandle>();
  private closingTeardownTimers = new Set<number>();
  private fadeTimer: number | null = null;
  private fadeCompleteTimer: number | null = null;
  private fadeGeneration = 0;
  private spatialTicker: number | null = null;
  private recoveryListenersBound = false;
  private noiseBufferCache = new Map<'pink' | 'brown' | 'white' | 'crackle', AudioBuffer>();
  private currentVolume = 0.6;
  private toneWarmth = DEFAULT_TONE_WARMTH;
  private melodyPresence = DEFAULT_MELODY_PRESENCE;
  private melodyMood: MelodyMood = 'balanced';
  private melodyPhasing: MelodyPhasingMode = 'story-circle';
  private songThemeId: SongThemeId = DEFAULT_SONG_THEME_ID;
  private timeSignature: TimeSignature = DEFAULT_TIME_SIGNATURE;
  private bpm = DEFAULT_BPM;
  private songSchedulerTimer: number | null = null;
  private songNextNoteTime = 0;
  private songBarIndex = 0;
  private songBeatInBar = 0;
  private songStepInBeat = 0;
  private readonly LOOKAHEAD_SEC = 0.22;
  private readonly SCHEDULER_TICK_MS = 60;
  private activeBaseHz = resolveSessionBaseHz('none');
  private activeReverbSpace: ReverbSpaceId = 'cedar-room';
  private isPlaying = false;
  private lastHeadroomScale = 0.36;
  private errorReporter: ((message: string, err?: unknown, severity?: 'error' | 'warning') => void) | null = null;

  public setErrorReporter(
    reporter: (message: string, err?: unknown, severity?: 'error' | 'warning') => void
  ): void {
    this.errorReporter = reporter;
  }

  private reportError(message: string, err?: unknown, severity: 'error' | 'warning' = 'error'): void {
    try {
      this.errorReporter?.(message, err, severity);
    } catch {
      // Never allow telemetry failure to disrupt audio
    }
  }

  // 8D Spatial Audio Configuration & Deterministic Clock
  private spatialEnabled = true;
  private spatialMode: SpatialAudioMode = 'stage-3d';
  private spatialOriginMs = Date.now();
  private awarenessPulseEnabled = true;
  private lastAwarenessPulseMs = 0;

  // Specialized Neural Voice Engine (Kokoro-82M Web Worker + Buffer Cache)
  private voiceWorker: Worker | null = null;
  private voiceEnabled = true;
  private voiceId: VoiceNarratorId = 'af_heart';
  private voiceStatus: VoiceStatusSnapshot = {
    status: 'idle',
    progress: 0,
    backend: 'chimes',
    activeVoice: 'af_heart',
    detail: 'Harmonic chimes active · Enable or play to warm neural narrator.',
  };
  private voiceListeners = new Set<(snap: VoiceStatusSnapshot) => void>();
  private clipCache = new Map<string, AudioBuffer>();
  private inFlightSyntheses = new Map<string, Promise<AudioBuffer | null>>();
  private pendingClips = new Map<
    string,
    { resolve: (buf: AudioBuffer | null) => void; cacheKey: string }
  >();
  private activeSpeechSource: AudioBufferSourceNode | null = null;
  private activeSpeechGain: GainNode | null = null;
  private activeSpeechPanner: PannerNode | null = null;
  private activeSpeechWet: GainNode | null = null;
  private latestSpeechToken = 0;

  private createRoomImpulseBuffer(
    ctx: AudioContext,
    space: ReverbSpaceId = this.activeReverbSpace
  ): AudioBuffer {
    const cacheKey = `${space}::${ctx.sampleRate}`;
    const cached = this.impulseCache.get(cacheKey);
    if (cached) return cached;

    const { left, right } = buildSilkRoomImpulseSamples(space, ctx.sampleRate);
    const impulse = ctx.createBuffer(2, left.length, ctx.sampleRate);
    impulse.copyToChannel(left, 0);
    impulse.copyToChannel(right, 1);

    this.impulseCache.set(cacheKey, impulse);
    return impulse;
  }

  private applyReverbSpace(space: ReverbSpaceId): void {
    if (this.activeReverbSpace === space && this.convolver?.buffer) return;
    this.activeReverbSpace = space;
    if (this.reverbSwapTimer !== null) {
      window.clearTimeout(this.reverbSwapTimer);
      this.reverbSwapTimer = null;
    }
    if (this.ctx && this.ctx.state !== 'closed' && this.convolver) {
      const ctx = this.ctx;
      const wet = this.wetBus;
      const convolver = this.convolver;
      const token = ++this.reverbSwapToken;
      try {
        // Wait for the wet bus to reach silence BEFORE swapping convolver buffer so zero pop occurs
        if (wet) {
          const t = ctx.currentTime;
          wet.gain.cancelScheduledValues(t);
          wet.gain.setValueAtTime(safeExpGain(wet.gain.value), t);
          wet.gain.linearRampToValueAtTime(0.0001, t + 0.032);
        }
        this.reverbSwapTimer = window.setTimeout(() => {
          this.reverbSwapTimer = null;
          if (token !== this.reverbSwapToken || this.ctx !== ctx || ctx.state === 'closed') return;
          try {
            convolver.buffer = this.createRoomImpulseBuffer(ctx, space);
            if (wet) {
              const t2 = ctx.currentTime;
              wet.gain.cancelScheduledValues(t2);
              wet.gain.setValueAtTime(0.0001, t2);
              wet.gain.setTargetAtTime(this.getTargetWetLevel(), t2, 0.22);
            }
          } catch {
            // Keep previous impulse if browser rejects live swap
          }
        }, 42);
      } catch {
        // Keep previous impulse if browser rejects live swap
      }
    }
  }

  private getTargetWetLevel(): number {
    if (!this.spatialEnabled) return 0.1;
    const base =
      this.activeReverbSpace === 'bowl-hall'
        ? 0.34
        : this.activeReverbSpace === 'open-valley'
        ? 0.28
        : 0.24;
    if (this.spatialMode === 'warm-drift') return Math.min(0.4, base + 0.04);
    if (this.spatialMode === 'awareness-orbit') return Math.min(0.42, base + 0.06);
    if (this.spatialMode === 'swirl-360') return Math.max(0.2, base);
    return base;
  }

  private resetContextGraph(): void {
    if (this.reverbSwapTimer !== null) {
      window.clearTimeout(this.reverbSwapTimer);
      this.reverbSwapTimer = null;
    }
    this.reverbSwapToken += 1;
    this.ctx = null;
    this.masterGain = null;
    this.dcBlocker = null;
    this.warmthFilter = null;
    this.limiter = null;
    this.softCeiling = null;
    this.dryBus = null;
    this.melodyBus = null;
    this.wetBus = null;
    this.convolver = null;
    this.noiseBufferCache.clear();
    this.impulseCache.clear();
  }

  private attemptAutoResume(): void {
    if (!this.isPlaying || !this.ctx) return;
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      void this.ctx.resume().catch(() => {
        // Browser may require next user gesture after strict OS lock
      });
    }
  }

  private bindRecoveryListeners(): void {
    if (this.recoveryListenersBound || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }
    this.recoveryListenersBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.attemptAutoResume();
      }
    });
    window.addEventListener('pageshow', () => {
      this.attemptAutoResume();
    });
    window.addEventListener('focus', () => {
      this.attemptAutoResume();
    });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    this.bindRecoveryListeners();
    if (this.ctx && this.ctx.state === 'closed') {
      this.resetContextGraph();
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        // Use playback latencyHint for a generous hardware buffer (eliminates WebGL/UI underrun crackles!)
        let ctx: AudioContext;
        try {
          ctx = new AudioCtx({ latencyHint: 'playback' });
        } catch {
          ctx = new AudioCtx();
        }
        this.ctx = ctx;

        // Auto-recover if OS or browser interrupts/suspends the context mid-sleep session
        ctx.onstatechange = () => {
          if (this.ctx !== ctx) return;
          if (ctx.state === 'closed') {
            this.resetContextGraph();
            return;
          }
          if (this.isPlaying && (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted')) {
            this.attemptAutoResume();
          }
        };

        this.masterGain = ctx.createGain();
        this.masterGain.gain.value = 0.0001;

        let outputNode: AudioNode = this.masterGain;

        // Sub-audible 24 Hz highpass removes DC drift before dynamics/DAC
        if (typeof ctx.createBiquadFilter === 'function') {
          try {
            this.dcBlocker = ctx.createBiquadFilter();
            this.dcBlocker.type = 'highpass';
            this.dcBlocker.frequency.value = 24;
            this.dcBlocker.Q.value = 0.5;
            outputNode.connect(this.dcBlocker);
            outputNode = this.dcBlocker;
          } catch {
            this.dcBlocker = null;
          }

          // Dynamic silk warmth lowpass controlled by user Soft <-> Airy preference
          try {
            this.warmthFilter = ctx.createBiquadFilter();
            this.warmthFilter.type = 'lowpass';
            this.warmthFilter.frequency.value = computeMasterWarmthHz(this.toneWarmth);
            this.warmthFilter.Q.value = 0.42;
            outputNode.connect(this.warmthFilter);
            outputNode = this.warmthFilter;
          } catch {
            this.warmthFilter = null;
          }
        }

        // Transparent studio glue compressor + linear-knee soft ceiling eliminates clipping & pumping
        if (typeof ctx.createDynamicsCompressor === 'function') {
          this.limiter = ctx.createDynamicsCompressor();
          this.limiter.threshold.value = -12;
          this.limiter.knee.value = 28;
          this.limiter.ratio.value = 3.0;
          this.limiter.attack.value = 0.012;
          this.limiter.release.value = 0.28;
          outputNode.connect(this.limiter);
          outputNode = this.limiter;
        }
        if (typeof ctx.createWaveShaper === 'function') {
          try {
            this.softCeiling = ctx.createWaveShaper();
            this.softCeiling.curve = buildSoftLimiterCurve();
            this.softCeiling.oversample = '2x';
            outputNode.connect(this.softCeiling);
            outputNode = this.softCeiling;
          } catch {
            this.softCeiling = null;
          }
        }
        outputNode.connect(ctx.destination);

        this.dryBus = ctx.createGain();
        this.dryBus.gain.value = 0.8;
        this.dryBus.connect(this.masterGain);

        this.melodyBus = ctx.createGain();
        this.melodyBus.gain.value = computeMelodyGainScale(this.melodyPresence);
        this.melodyBus.connect(this.dryBus);

        this.wetBus = ctx.createGain();
        this.wetBus.gain.value = this.getTargetWetLevel();

        if (typeof ctx.createConvolver === 'function') {
          try {
            this.convolver = ctx.createConvolver();
            this.convolver.normalize = false;
            this.convolver.buffer = this.createRoomImpulseBuffer(ctx, this.activeReverbSpace);
            this.wetBus.connect(this.convolver);
            this.convolver.connect(this.masterGain);
          } catch {
            this.wetBus.connect(this.masterGain);
          }
        } else {
          this.wetBus.connect(this.masterGain);
        }
      } catch (err) {
        this.reportError('Failed to initialize Web Audio context.', err, 'error');
        this.resetContextGraph();
        return null;
      }
    }
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      void this.ctx.resume().catch(() => {
        // Ignore blocked autoplay resume until next user gesture
      });
    }
    return this.ctx;
  }

  /**
   * Call synchronously inside click/tap handlers to guarantee Web Audio playback
   * is unlocked on iOS, Android, and strict desktop autoplay policies.
   */
  public unlockAudio(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore blocked resume until user gesture
      });
    }
  }

  public setMasterVolume(vol: number): void {
    const safeVol = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.6;
    this.currentVolume = safeVol;
    if (this.ctx && this.ctx.state !== 'closed' && this.masterGain) {
      try {
        const t = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setTargetAtTime(this.currentVolume, t, 0.08);
      } catch {
        // Ignore AudioParam error on closing context
      }
    }
  }

  public setToneConfig(config: {
    toneWarmth?: number;
    melodyPresence?: number;
    melodyMood?: MelodyMood;
    melodyPhasing?: MelodyPhasingMode;
  }): void {
    if (typeof config.toneWarmth === 'number') {
      this.toneWarmth = safeAudioValue(config.toneWarmth, DEFAULT_TONE_WARMTH, 0, 1);
      if (this.ctx && this.ctx.state !== 'closed' && this.warmthFilter) {
        try {
          const t = this.ctx.currentTime;
          this.warmthFilter.frequency.cancelScheduledValues(t);
          this.warmthFilter.frequency.setValueAtTime(
            safeFrequencyHz(this.warmthFilter.frequency.value, 5200, 1200, 16000),
            t
          );
          this.warmthFilter.frequency.setTargetAtTime(
            computeMasterWarmthHz(this.toneWarmth),
            t,
            0.12
          );
        } catch {
          // Ignore AudioParam error
        }
      }
    }
    if (typeof config.melodyPresence === 'number') {
      this.melodyPresence = safeAudioValue(config.melodyPresence, DEFAULT_MELODY_PRESENCE, 0, 1);
      if (this.ctx && this.ctx.state !== 'closed' && this.melodyBus) {
        try {
          const t = this.ctx.currentTime;
          this.melodyBus.gain.cancelScheduledValues(t);
          this.melodyBus.gain.setValueAtTime(safeExpGain(this.melodyBus.gain.value, 0.0001, 2), t);
          this.melodyBus.gain.setTargetAtTime(
            computeMelodyGainScale(this.melodyPresence),
            t,
            0.1
          );
        } catch {
          // Ignore AudioParam error
        }
      }
    }
    if (config.melodyMood && config.melodyMood !== this.melodyMood) {
      this.melodyMood = config.melodyMood;
    }
    if (config.melodyPhasing && config.melodyPhasing !== this.melodyPhasing) {
      this.melodyPhasing = config.melodyPhasing;
    }
  }

  public getToneConfig(): {
    toneWarmth: number;
    melodyPresence: number;
    melodyMood: MelodyMood;
    melodyPhasing: MelodyPhasingMode;
  } {
    return {
      toneWarmth: this.toneWarmth,
      melodyPresence: this.melodyPresence,
      melodyMood: this.melodyMood,
      melodyPhasing: this.melodyPhasing,
    };
  }

  public setSongConfig(config: {
    songThemeId?: SongThemeId;
    timeSignature?: TimeSignature;
    bpm?: number;
  }): void {
    if (config.songThemeId) {
      this.songThemeId = getSongTheme(config.songThemeId).id;
    }
    if (config.timeSignature) {
      this.timeSignature = config.timeSignature;
      const beats = getBeatsPerBar(this.timeSignature);
      if (this.songBeatInBar >= beats) {
        this.songBeatInBar = 0;
        this.songStepInBeat = 0;
      }
    }
    if (typeof config.bpm === 'number') {
      this.bpm = clampBpm(config.bpm);
    }
  }

  public getSongConfig(): {
    songThemeId: SongThemeId;
    timeSignature: TimeSignature;
    bpm: number;
  } {
    return {
      songThemeId: this.songThemeId,
      timeSignature: this.timeSignature,
      bpm: this.bpm,
    };
  }

  private getActiveMusicalVoices(): MusicalVoiceId[] {
    const active: MusicalVoiceId[] = [];
    for (const [key, handle] of this.layerHandles.entries()) {
      if (!handle.closing && isMusicalVoice(key)) {
        active.push(key);
      }
    }
    return active;
  }

  private stopSongScheduler(resetCursor = false): void {
    if (this.songSchedulerTimer !== null) {
      window.clearInterval(this.songSchedulerTimer);
      this.songSchedulerTimer = null;
    }
    if (resetCursor) {
      this.songBarIndex = 0;
      this.songBeatInBar = 0;
      this.songStepInBeat = 0;
      this.songNextNoteTime = 0;
    }
  }

  private playCachedInstrumentSample(
    ctx: AudioContext,
    handle: ActiveLayerHandle,
    voice: SoundSourceId,
    freqHz: number,
    velocity: number,
    durationSec: number,
    pan: number,
    t0: number,
    options?: {
      gainScale?: number;
      attackSec?: number;
      holdFrac?: number;
      lowpassHz?: number;
    }
  ): boolean {
    const sample = hybridAudioLoader.getCachedInstrumentSample(ctx, voice);
    if (!sample) return false;
    const connectPanNode = this.createStereoPanHelper(ctx);
    const { input: outNode, cleanup: panCleanup } = connectPanNode(pan, handle.gain);

    const src = ctx.createBufferSource();
    src.buffer = sample.buffer;
    const ratio = safeFrequencyHz(freqHz, sample.rootHz) / safeFrequencyHz(sample.rootHz, 261.63);
    const playbackRate = Math.max(0.45, Math.min(2.25, ratio));
    src.playbackRate.setValueAtTime(playbackRate, t0);

    const naturalDur = sample.buffer.duration / playbackRate;
    const dur = Math.max(0.22, Math.min(durationSec, Math.max(0.28, naturalDur)));
    const attack = Math.min(dur * 0.25, options?.attackSec ?? 0.012);
    const peak = safeExpGain(velocity * (options?.gainScale ?? 0.24));

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    const holdFrac = options?.holdFrac ?? 0;
    if (holdFrac > 0.05) {
      const holdEnd = t0 + Math.max(attack + 0.02, dur * holdFrac);
      g.gain.setValueAtTime(peak, holdEnd);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const cleanupNodes: AudioNode[] = [g, ...panCleanup];
    if (options?.lowpassHz && options.lowpassHz < 16000) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(options.lowpassHz, t0);
      lp.Q.value = 0.52;
      src.connect(lp);
      lp.connect(g);
      cleanupNodes.push(lp);
    } else {
      src.connect(g);
    }
    g.connect(outNode);

    this.trackOneShot(handle, src);
    src.onended = () => this.releaseOneShot(handle, src, cleanupNodes);
    src.start(t0);
    src.stop(t0 + dur + 0.06);
    return true;
  }

  private createStereoPanHelper(ctx: AudioContext) {
    return (panVal: number, dest: AudioNode): { input: AudioNode; cleanup: AudioNode[] } => {
      if (typeof ctx.createStereoPanner === 'function') {
        const sp = ctx.createStereoPanner();
        sp.pan.value = Math.max(-0.92, Math.min(0.92, panVal));
        sp.connect(dest);
        return { input: sp, cleanup: [sp] };
      }
      return { input: dest, cleanup: [] };
    };
  }

  private renderKalimbaNote(
    ctx: AudioContext,
    handle: ActiveLayerHandle,
    note: MelodyNoteEvent,
    t0: number
  ): void {
    if (
      this.playCachedInstrumentSample(ctx, handle, 'kalimba', note.freqHz, note.velocity, Math.max(1.2, note.durationSec), note.pan, t0, {
        gainScale: 0.26,
        attackSec: 0.008,
        lowpassHz: 4800,
      })
    ) {
      return;
    }
    const connectPanNode = this.createStereoPanHelper(ctx);
    const { input: outNode, cleanup: panCleanup } = connectPanNode(note.pan, handle.gain);
    const dur = Math.max(0.45, note.durationSec);
    const attack = 0.015;
    const peak = safeExpGain(note.velocity * 0.145);

    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(safeFrequencyHz(note.freqHz, 392), t0);

    const tine = ctx.createOscillator();
    tine.type = 'triangle';
    tine.frequency.setValueAtTime(safeFrequencyHz(note.freqHz * 2.0, 784), t0);
    const tineGain = ctx.createGain();
    const tinePeak = safeExpGain(note.velocity * 0.028);
    tineGain.gain.setValueAtTime(0.0001, t0);
    tineGain.gain.linearRampToValueAtTime(tinePeak, t0 + 0.012);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.28, dur * 0.65));

    const resonator = ctx.createBiquadFilter();
    resonator.type = 'lowpass';
    resonator.frequency.setValueAtTime(note.accent ? 1900 : 1450, t0);
    resonator.frequency.exponentialRampToValueAtTime(580, t0 + dur * 0.85);
    resonator.Q.value = 0.9;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.setValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    body.connect(resonator);
    tine.connect(tineGain);
    tineGain.connect(resonator);
    resonator.connect(g);
    g.connect(outNode);

    this.trackOneShot(handle, body);
    this.trackOneShot(handle, tine);
    body.onended = () => this.releaseOneShot(handle, body, [tineGain, resonator, g, ...panCleanup]);
    tine.onended = () => this.releaseOneShot(handle, tine);

    body.start(t0);
    tine.start(t0);
    body.stop(t0 + dur + 0.07);
    tine.stop(t0 + Math.min(0.36, dur + 0.04));
  }

  private renderKoraNote(
    ctx: AudioContext,
    handle: ActiveLayerHandle,
    note: MelodyNoteEvent,
    t0: number
  ): void {
    if (
      this.playCachedInstrumentSample(ctx, handle, 'kora', note.freqHz, note.velocity, Math.max(1.4, note.durationSec), note.pan, t0, {
        gainScale: 0.24,
        attackSec: 0.009,
        lowpassHz: 5200,
      })
    ) {
      return;
    }
    const connectPanNode = this.createStereoPanHelper(ctx);
    const { input: outNode, cleanup: panCleanup } = connectPanNode(note.pan, handle.gain);
    const dur = Math.max(0.45, note.durationSec);
    const attack = 0.014;
    const peak = safeExpGain(note.velocity * 0.13);

    const stringOsc = ctx.createOscillator();
    stringOsc.type = note.accent ? 'triangle' : 'sine';
    stringOsc.frequency.setValueAtTime(safeFrequencyHz(note.freqHz, 330), t0);

    const over = ctx.createOscillator();
    over.type = 'sine';
    over.frequency.setValueAtTime(safeFrequencyHz(note.freqHz * 3.0, 990), t0);
    const overGain = ctx.createGain();
    const overPeak = safeExpGain(note.velocity * 0.02);
    overGain.gain.setValueAtTime(0.0001, t0);
    overGain.gain.linearRampToValueAtTime(overPeak, t0 + 0.012);
    overGain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.2, dur * 0.6));

    const pluckLp = ctx.createBiquadFilter();
    pluckLp.type = 'lowpass';
    pluckLp.frequency.setValueAtTime(note.accent ? 1750 : 2250, t0);
    pluckLp.frequency.exponentialRampToValueAtTime(560, t0 + dur * 0.72);
    pluckLp.Q.value = 0.72;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.setValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    stringOsc.connect(pluckLp);
    over.connect(overGain);
    overGain.connect(pluckLp);
    pluckLp.connect(g);
    g.connect(outNode);

    this.trackOneShot(handle, stringOsc);
    this.trackOneShot(handle, over);
    stringOsc.onended = () =>
      this.releaseOneShot(handle, stringOsc, [overGain, pluckLp, g, ...panCleanup]);
    over.onended = () => this.releaseOneShot(handle, over);

    stringOsc.start(t0);
    over.start(t0);
    stringOsc.stop(t0 + dur + 0.07);
    over.stop(t0 + Math.min(0.28, dur + 0.04));
  }

  private renderBalafonNote(
    ctx: AudioContext,
    handle: ActiveLayerHandle,
    note: MelodyNoteEvent,
    t0: number
  ): void {
    if (
      this.playCachedInstrumentSample(ctx, handle, 'balafon', note.freqHz, note.velocity, Math.max(0.65, note.durationSec), note.pan, t0, {
        gainScale: 0.26,
        attackSec: 0.008,
        lowpassHz: 3600,
      })
    ) {
      return;
    }
    const connectPanNode = this.createStereoPanHelper(ctx);
    const { input: outNode, cleanup: panCleanup } = connectPanNode(note.pan, handle.gain);
    const dur = Math.max(0.45, note.durationSec);
    const attack = 0.016;
    const peak = safeExpGain(note.velocity * 0.135);

    const wood = ctx.createOscillator();
    wood.type = 'sine';
    wood.frequency.setValueAtTime(safeFrequencyHz(note.freqHz, 293.66), t0);

    const barPartial = ctx.createOscillator();
    barPartial.type = 'sine';
    barPartial.frequency.setValueAtTime(safeFrequencyHz(note.freqHz * 3.98, 1170), t0);
    const partialGain = ctx.createGain();
    const partialPeak = safeExpGain(note.velocity * 0.018);
    partialGain.gain.setValueAtTime(0.0001, t0);
    partialGain.gain.linearRampToValueAtTime(partialPeak, t0 + 0.012);
    partialGain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.15, dur * 0.5));

    const gourdFilter = ctx.createBiquadFilter();
    gourdFilter.type = 'lowpass';
    gourdFilter.frequency.setValueAtTime(1320, t0);
    gourdFilter.frequency.exponentialRampToValueAtTime(480, t0 + dur);
    gourdFilter.Q.value = 1.05;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.setValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    wood.connect(gourdFilter);
    barPartial.connect(partialGain);
    partialGain.connect(gourdFilter);
    gourdFilter.connect(g);
    g.connect(outNode);

    this.trackOneShot(handle, wood);
    this.trackOneShot(handle, barPartial);
    wood.onended = () =>
      this.releaseOneShot(handle, wood, [partialGain, gourdFilter, g, ...panCleanup]);
    barPartial.onended = () => this.releaseOneShot(handle, barPartial);

    wood.start(t0);
    barPartial.start(t0);
    wood.stop(t0 + dur + 0.07);
    barPartial.stop(t0 + Math.min(0.22, dur + 0.04));
  }

  private renderFluteNote(
    ctx: AudioContext,
    handle: ActiveLayerHandle,
    note: MelodyNoteEvent,
    t0: number
  ): void {
    if (
      this.playCachedInstrumentSample(ctx, handle, 'flute', note.freqHz, note.velocity, note.durationSec, note.pan, t0, {
        gainScale: 0.1,
        attackSec: 0.055,
        holdFrac: 0.55,
        lowpassHz: 2900,
      })
    ) {
      return;
    }
    const connectPanNode = this.createStereoPanHelper(ctx);
    const { input: outNode, cleanup: panCleanup } = connectPanNode(note.pan, handle.gain);
    const targetHz = safeFrequencyHz(note.freqHz, 392);
    const slideRatio = note.slideCents ? Math.pow(2, note.slideCents / 1200) : 1;
    const dur = Math.max(0.6, note.durationSec);
    const attack = Math.min(0.24, dur * 0.24);
    const sustainEnd = Math.max(attack + 0.05, dur * 0.68);
    const peak = safeExpGain(note.velocity * 0.14);
    const sustain = safeExpGain(note.velocity * 0.105);

    // Warm wooden reed fundamental + delicate breathy second harmonic
    const reedOsc = ctx.createOscillator();
    reedOsc.type = 'sine';
    reedOsc.frequency.setValueAtTime(targetHz * slideRatio, t0);
    if (note.slideCents) {
      reedOsc.frequency.exponentialRampToValueAtTime(targetHz, t0 + Math.min(0.2, dur * 0.22));
    }

    const airyHarmonic = ctx.createOscillator();
    airyHarmonic.type = 'triangle';
    airyHarmonic.frequency.setValueAtTime(targetHz * 2.0 * slideRatio, t0);
    if (note.slideCents) {
      airyHarmonic.frequency.exponentialRampToValueAtTime(
        targetHz * 2.0,
        t0 + Math.min(0.2, dur * 0.22)
      );
    }
    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.075;

    // Gentle human embouchure vibrato (enters after note settles)
    const vibLfo = ctx.createOscillator();
    vibLfo.type = 'sine';
    vibLfo.frequency.setValueAtTime(4.7, t0);
    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(0.01, t0);
    vibGain.gain.linearRampToValueAtTime(targetHz * 0.006, t0 + Math.min(0.5, dur * 0.45));
    vibLfo.connect(vibGain);
    vibGain.connect(reedOsc.frequency);

    // Filtered pink-noise breath puff using a continuous silky envelope (zero step jump!)
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = this.getCachedNoiseBuffer(ctx, 'pink');
    breathSrc.loop = true;
    const breathBp = ctx.createBiquadFilter();
    breathBp.type = 'bandpass';
    breathBp.frequency.setValueAtTime(safeFrequencyHz(targetHz * 2.0, 880), t0);
    breathBp.Q.value = 1.8;
    const breathGain = ctx.createGain();
    const bAmt = safeExpGain((note.breathiness ?? 0.5) * 0.028 * note.velocity);
    breathGain.gain.setValueAtTime(0.0001, t0);
    breathGain.gain.linearRampToValueAtTime(bAmt, t0 + attack * 0.85);
    breathGain.gain.linearRampToValueAtTime(bAmt * 0.72, t0 + sustainEnd);
    breathGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const toneLp = ctx.createBiquadFilter();
    toneLp.type = 'lowpass';
    toneLp.frequency.setValueAtTime(Math.min(3100, targetHz * 4.8), t0);
    toneLp.Q.value = 0.55;

    // Click-free pure piecewise ADSR envelope (NO setTargetAtTime jump before exponentialRamp!)
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.linearRampToValueAtTime(sustain, t0 + sustainEnd);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    reedOsc.connect(toneLp);
    airyHarmonic.connect(harmGain);
    harmGain.connect(toneLp);
    breathSrc.connect(breathBp);
    breathBp.connect(breathGain);
    breathGain.connect(outNode);
    toneLp.connect(g);
    g.connect(outNode);

    this.trackOneShot(handle, reedOsc);
    this.trackOneShot(handle, airyHarmonic);
    this.trackOneShot(handle, vibLfo);
    this.trackOneShot(handle, breathSrc);
    reedOsc.onended = () =>
      this.releaseOneShot(handle, reedOsc, [
        harmGain,
        vibGain,
        breathBp,
        breathGain,
        toneLp,
        g,
        ...panCleanup,
      ]);
    airyHarmonic.onended = () => this.releaseOneShot(handle, airyHarmonic);
    vibLfo.onended = () => this.releaseOneShot(handle, vibLfo);
    breathSrc.onended = () => this.releaseOneShot(handle, breathSrc);

    const stopAt = t0 + dur + 0.08;
    reedOsc.start(t0);
    airyHarmonic.start(t0);
    vibLfo.start(t0);
    breathSrc.start(t0, Math.random() * 4);
    reedOsc.stop(stopAt);
    airyHarmonic.stop(stopAt);
    vibLfo.stop(stopAt);
    breathSrc.stop(stopAt);
  }

  private renderOudNote(
    ctx: AudioContext,
    handle: ActiveLayerHandle,
    note: MelodyNoteEvent,
    t0: number
  ): void {
    if (
      this.playCachedInstrumentSample(ctx, handle, 'oud', note.freqHz, note.velocity, Math.max(1.5, note.durationSec), note.pan, t0, {
        gainScale: 0.22,
        attackSec: 0.011,
        lowpassHz: 3600,
      })
    ) {
      return;
    }
    const connectPanNode = this.createStereoPanHelper(ctx);
    const { input: outNode, cleanup: panCleanup } = connectPanNode(note.pan, handle.gain);
    const targetHz = safeFrequencyHz(note.freqHz, 261.63);
    const slideRatio = note.slideCents ? Math.pow(2, note.slideCents / 1200) : 1;
    const dur = Math.max(0.65, note.durationSec);
    const attack = 0.016;
    const peak = safeExpGain(note.velocity * 0.14);

    // Warm double-course oud strings: triangle + softly detuned sine (eliminates raw sawtooth crackle!)
    const strA = ctx.createOscillator();
    strA.type = 'triangle';
    strA.frequency.setValueAtTime(targetHz * slideRatio, t0);
    const strB = ctx.createOscillator();
    strB.type = 'sine';
    strB.frequency.setValueAtTime(targetHz * 1.0022 * slideRatio, t0);
    if (note.slideCents) {
      strA.frequency.exponentialRampToValueAtTime(targetHz, t0 + 0.18);
      strB.frequency.exponentialRampToValueAtTime(targetHz * 1.0022, t0 + 0.18);
    }

    const mixA = ctx.createGain();
    mixA.gain.value = 0.48;
    const mixB = ctx.createGain();
    mixB.gain.value = 0.62;

    const woodyLp = ctx.createBiquadFilter();
    woodyLp.type = 'lowpass';
    woodyLp.frequency.setValueAtTime(note.accent ? 1650 : 1380, t0);
    woodyLp.frequency.exponentialRampToValueAtTime(420, t0 + dur * 0.85);
    woodyLp.Q.value = 0.9;

    const bodyPeak = ctx.createBiquadFilter();
    bodyPeak.type = 'peaking';
    bodyPeak.frequency.value = 240;
    bodyPeak.Q.value = 1.6;
    bodyPeak.gain.value = 2.8;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.setValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    strA.connect(mixA);
    strB.connect(mixB);
    mixA.connect(woodyLp);
    mixB.connect(woodyLp);
    woodyLp.connect(bodyPeak);
    bodyPeak.connect(g);
    g.connect(outNode);

    this.trackOneShot(handle, strA);
    this.trackOneShot(handle, strB);
    strA.onended = () =>
      this.releaseOneShot(handle, strA, [mixA, mixB, woodyLp, bodyPeak, g, ...panCleanup]);
    strB.onended = () => this.releaseOneShot(handle, strB);

    strA.start(t0);
    strB.start(t0);
    strA.stop(t0 + dur + 0.08);
    strB.stop(t0 + dur + 0.08);
  }

  private renderUduHit(
    ctx: AudioContext,
    handle: ActiveLayerHandle,
    hit: UduHit,
    t0: number
  ): void {
    const samplePitch = hit.kind === 'bass' ? Math.max(76, hit.pitchHz * 1.15) : hit.pitchHz;
    if (
      this.playCachedInstrumentSample(ctx, handle, 'udu', samplePitch, hit.velocity, hit.kind === 'bass' ? 0.85 : 0.42, hit.pan, t0, {
        gainScale: hit.kind === 'bass' ? 0.28 : 0.18,
        attackSec: 0.008,
        lowpassHz: hit.kind === 'bass' ? 520 : 1200,
      })
    ) {
      return;
    }
    const connectPanNode = this.createStereoPanHelper(ctx);
    const { input: outNode, cleanup: panCleanup } = connectPanNode(hit.pan, handle.gain);

    if (hit.kind === 'tap') {
      const tapOsc = ctx.createOscillator();
      tapOsc.type = 'sine';
      tapOsc.frequency.setValueAtTime(safeFrequencyHz(hit.pitchHz * 1.15, 220), t0);
      tapOsc.frequency.exponentialRampToValueAtTime(safeFrequencyHz(hit.pitchHz, 185), t0 + 0.06);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 480;
      const g = ctx.createGain();
      const peak = safeExpGain(hit.velocity * 0.16);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.014);
      g.gain.setValueAtTime(peak, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      tapOsc.connect(lp);
      lp.connect(g);
      g.connect(outNode);
      this.trackOneShot(handle, tapOsc);
      tapOsc.onended = () => this.releaseOneShot(handle, tapOsc, [lp, g, ...panCleanup]);
      tapOsc.start(t0);
      tapOsc.stop(t0 + 0.26);
      return;
    }

    // Hollow clay-pot resonant pitch swoop ("udu" water-gourd sigh)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const baseHz = safeFrequencyHz(hit.pitchHz, hit.kind === 'bass' ? 88 : 190);
    if (hit.kind === 'bass') {
      osc.frequency.setValueAtTime(baseHz * 1.32, t0);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.94, t0 + 0.12);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 1.03, t0 + 0.34);
    } else {
      osc.frequency.setValueAtTime(baseHz * 1.12, t0);
      osc.frequency.exponentialRampToValueAtTime(baseHz, t0 + 0.09);
    }

    const bodyLp = ctx.createBiquadFilter();
    bodyLp.type = 'lowpass';
    bodyLp.frequency.value = hit.kind === 'bass' ? 200 : 420;
    bodyLp.Q.value = hit.kind === 'bass' ? 1.5 : 1.9;

    const dur = hit.kind === 'bass' ? 0.56 : 0.3;
    const peak = safeExpGain(hit.velocity * 0.24);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.018);
    g.gain.setValueAtTime(peak, t0 + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(bodyLp);
    bodyLp.connect(g);
    g.connect(outNode);
    this.trackOneShot(handle, osc);
    osc.onended = () => this.releaseOneShot(handle, osc, [bodyLp, g, ...panCleanup]);
    osc.start(t0);
    osc.stop(t0 + dur + 0.07);
  }

  private renderPadBar(
    ctx: AudioContext,
    handle: ActiveLayerHandle,
    pad: PadBarEvent,
    t0: number
  ): void {
    const connectPanNode = this.createStereoPanHelper(ctx);
    const barDur = Math.max(1.2, pad.durationSec);

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(340, t0);
    padFilter.frequency.linearRampToValueAtTime(760, t0 + barDur * 0.48);
    padFilter.frequency.linearRampToValueAtTime(350, t0 + barDur);
    padFilter.Q.value = 0.5;
    padFilter.connect(handle.gain);

    // Warm bass foundation locked to the active chord bar
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(safeFrequencyHz(pad.bassHz, 128), t0);
    bassGain.gain.setValueAtTime(0.0001, t0);
    bassGain.gain.linearRampToValueAtTime(0.088, t0 + Math.min(0.65, barDur * 0.25));
    bassGain.gain.exponentialRampToValueAtTime(0.0001, t0 + barDur);
    bassOsc.connect(bassGain);
    bassGain.connect(padFilter);
    this.trackOneShot(handle, bassOsc);
    bassOsc.onended = () => this.releaseOneShot(handle, bassOsc, [bassGain]);
    bassOsc.start(t0);
    bassOsc.stop(t0 + barDur + 0.08);

    // Dual-detuned stereo chord pad voices
    let padLeft = pad.padHz.length * 2;
    pad.padHz.forEach((hz, idx) => {
      [-0.36, 0.36].forEach((panSide, detuneIdx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(safeFrequencyHz(hz, 256), t0);
        osc.detune.setValueAtTime(detuneIdx === 0 ? -4 : 4, t0);
        const { input: outNode, cleanup: panCleanup } = connectPanNode(
          panSide * (0.6 + idx * 0.1),
          padFilter
        );
        const peak = 0.032 / (1 + idx * 0.2);
        const atk = Math.min(0.95, barDur * 0.28 + idx * 0.08);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak, t0 + atk);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + barDur);
        osc.connect(g);
        g.connect(outNode);
        this.trackOneShot(handle, osc);
        osc.onended = () => {
          padLeft -= 1;
          this.releaseOneShot(
            handle,
            osc,
            padLeft <= 0 ? [g, ...panCleanup, padFilter] : [g, ...panCleanup]
          );
        };
        osc.start(t0);
        osc.stop(t0 + barDur + 0.1);
      });
    });
  }

  private renderFeltPianoNote(
    ctx: AudioContext,
    handle: ActiveLayerHandle,
    note: MelodyNoteEvent,
    t0: number
  ): void {
    if (
      this.playCachedInstrumentSample(ctx, handle, 'instrumental', note.freqHz, note.velocity, Math.max(2.0, note.durationSec), note.pan, t0, {
        gainScale: 0.2,
        attackSec: 0.018,
        lowpassHz: 2400,
      })
    ) {
      return;
    }
    const connectPanNode = this.createStereoPanHelper(ctx);
    const { input: outNode, cleanup: panCleanup } = connectPanNode(note.pan, handle.gain);
    const dur = Math.max(0.8, note.durationSec);
    const peak = safeExpGain(note.velocity * 0.072);

    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const hGain = ctx.createGain();
    const g = ctx.createGain();

    osc.type = 'sine';
    harm.type = 'triangle';
    osc.frequency.setValueAtTime(safeFrequencyHz(note.freqHz, 523.25), t0);
    harm.frequency.setValueAtTime(safeFrequencyHz(note.freqHz * 2, 1046.5), t0);
    hGain.gain.value = 0.12;

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1450, t0);
    lp.frequency.exponentialRampToValueAtTime(420, t0 + dur * 0.8);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.026);
    g.gain.setValueAtTime(peak, t0 + 0.026);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(lp);
    harm.connect(hGain);
    hGain.connect(lp);
    lp.connect(g);
    g.connect(outNode);

    this.trackOneShot(handle, osc);
    this.trackOneShot(handle, harm);
    osc.onended = () => this.releaseOneShot(handle, osc, [hGain, lp, g, ...panCleanup]);
    harm.onended = () => this.releaseOneShot(handle, harm);
    osc.start(t0);
    harm.start(t0);
    osc.stop(t0 + dur + 0.08);
    harm.stop(t0 + dur + 0.08);
  }

  private renderBowlStrike(
    ctx: AudioContext,
    handle: ActiveLayerHandle,
    targetHz: number,
    t0: number
  ): void {
    const panShift = Math.sin(this.songBarIndex * 1.1) * 0.34;
    if (
      this.playCachedInstrumentSample(ctx, handle, 'bowls', targetHz, 0.9, 6.8, panShift, t0, {
        gainScale: 0.24,
        attackSec: 0.06,
        lowpassHz: 3800,
      })
    ) {
      return;
    }
    const connectPanNode = this.createStereoPanHelper(ctx);
    const partials = getSingingBowlPartials(this.songBarIndex, targetHz);
    const { input: outNode, cleanup: panCleanup } = connectPanNode(panShift, handle.gain);

    const bowlFilter = ctx.createBiquadFilter();
    bowlFilter.type = 'lowpass';
    bowlFilter.frequency.setValueAtTime(2000, t0);
    bowlFilter.frequency.exponentialRampToValueAtTime(680, t0 + 5.2);
    bowlFilter.connect(outNode);

    let activeCount = partials.length;
    partials.forEach((p, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(safeFrequencyHz(p.freqHz, targetHz), t0);
      const attack = idx <= 1 ? 0.14 : 0.048;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(safeExpGain(p.amp), t0 + attack);
      g.gain.setValueAtTime(safeExpGain(p.amp), t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + p.decaySec);
      osc.connect(g);
      g.connect(bowlFilter);
      this.trackOneShot(handle, osc);
      osc.onended = () => {
        activeCount -= 1;
        this.releaseOneShot(handle, osc, activeCount <= 0 ? [g, bowlFilter, ...panCleanup] : [g]);
      };
      osc.start(t0);
      osc.stop(t0 + p.decaySec + 0.12);
    });
  }

  /**
   * Single sample-accurate AudioContext lookahead scheduler for ALL musical voices.
   * Keeps instrumental pad/bass/felt piano, singing bowls, kora, kalimba, balafon,
   * Fulani flute, oud, and udu locked to the EXACT same bar, beat, chord, meter, and BPM.
   */
  private syncSongScheduler(resetCursor = false): void {
    const activeVoices = this.getActiveMusicalVoices();
    if (!this.isPlaying || activeVoices.length === 0) {
      this.stopSongScheduler(resetCursor);
      return;
    }
    if (resetCursor) {
      this.songBarIndex = 0;
      this.songBeatInBar = 0;
      this.songStepInBeat = 0;
      if (this.ctx && this.ctx.state !== 'closed') {
        this.songNextNoteTime = this.ctx.currentTime + 0.12;
      }
    }
    if (this.songSchedulerTimer !== null) return;

    if (this.ctx && this.ctx.state !== 'closed' && this.songNextNoteTime < this.ctx.currentTime) {
      this.songNextNoteTime = this.ctx.currentTime + 0.12;
    }

    const tick = () => {
      if (!this.isPlaying || !this.ctx || this.ctx.state === 'closed') {
        this.stopSongScheduler(false);
        return;
      }
      const voices = this.getActiveMusicalVoices();
      if (voices.length === 0) {
        this.stopSongScheduler(false);
        return;
      }
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // Recover gracefully after background tab sleep without flooding stacked notes
      if (this.songNextNoteTime < now - 0.18) {
        this.songNextNoteTime = now + 0.08;
      }

      while (this.songNextNoteTime < now + this.LOOKAHEAD_SEC) {
        const beatsPerBar = getBeatsPerBar(this.timeSignature);
        if (this.songBeatInBar >= beatsPerBar) {
          this.songBeatInBar = 0;
          this.songStepInBeat = 0;
        }
        const events = getSongStepEvents({
          barIndex: this.songBarIndex,
          beatInBar: this.songBeatInBar,
          stepInBeat: this.songStepInBeat,
          themeId: this.songThemeId,
          meter: this.timeSignature,
          bpm: this.bpm,
          baseHz: this.activeBaseHz,
          mood: this.melodyMood,
          phasing: this.melodyPhasing,
          activeVoices: voices,
        });

        const t0 = Math.max(now + 0.015, this.songNextNoteTime);
        try {
          const instHandle = this.layerHandles.get('instrumental');
          if (instHandle && !instHandle.closing) {
            if (events.pad) this.renderPadBar(ctx, instHandle, events.pad, t0);
            events.pianoNotes.forEach((n) => this.renderFeltPianoNote(ctx, instHandle, n, t0 + n.delaySec));
          }
          const bowlHandle = this.layerHandles.get('bowls');
          if (bowlHandle && !bowlHandle.closing && events.bowlHz) {
            this.renderBowlStrike(ctx, bowlHandle, events.bowlHz, t0);
          }
          const koraHandle = this.layerHandles.get('kora');
          if (koraHandle && !koraHandle.closing) {
            events.koraNotes.forEach((n) => this.renderKoraNote(ctx, koraHandle, n, t0 + n.delaySec));
          }
          const kalimbaHandle = this.layerHandles.get('kalimba');
          if (kalimbaHandle && !kalimbaHandle.closing) {
            events.kalimbaNotes.forEach((n) => this.renderKalimbaNote(ctx, kalimbaHandle, n, t0 + n.delaySec));
          }
          const balafonHandle = this.layerHandles.get('balafon');
          if (balafonHandle && !balafonHandle.closing) {
            events.balafonNotes.forEach((n) => this.renderBalafonNote(ctx, balafonHandle, n, t0 + n.delaySec));
          }
          const fluteHandle = this.layerHandles.get('flute');
          if (fluteHandle && !fluteHandle.closing) {
            events.fluteNotes.forEach((n) => this.renderFluteNote(ctx, fluteHandle, n, t0 + n.delaySec));
          }
          const oudHandle = this.layerHandles.get('oud');
          if (oudHandle && !oudHandle.closing) {
            events.oudNotes.forEach((n) => this.renderOudNote(ctx, oudHandle, n, t0 + n.delaySec));
          }
          const uduHandle = this.layerHandles.get('udu');
          if (uduHandle && !uduHandle.closing) {
            events.uduHits.forEach((h) => this.renderUduHit(ctx, uduHandle, h, t0 + h.delaySec));
          }
        } catch {
          // Ignore transient scheduling issue so the clock never stalls
        }

        const stepSec = computeStepDurationSec(this.bpm, 2);
        this.songNextNoteTime += stepSec;
        this.songStepInBeat += 1;
        if (this.songStepInBeat >= 2) {
          this.songStepInBeat = 0;
          this.songBeatInBar += 1;
          if (this.songBeatInBar >= beatsPerBar) {
            this.songBeatInBar = 0;
            this.songBarIndex = (this.songBarIndex + 1) % 8;
          }
        }
      }
    };

    tick();
    this.songSchedulerTimer = window.setInterval(tick, this.SCHEDULER_TICK_MS);
  }

  public setSpatialConfig(config: { enabled: boolean; mode: SpatialAudioMode }): void {
    this.spatialEnabled = config.enabled;
    this.spatialMode = config.mode;
    if (this.ctx && this.ctx.state !== 'closed' && this.wetBus) {
      try {
        this.wetBus.gain.setTargetAtTime(this.getTargetWetLevel(), this.ctx.currentTime, 0.22);
      } catch {
        // Ignore AudioParam error
      }
    }
    if (this.isPlaying) {
      this.startSpatialScheduler();
    }
    this.updateAllSpatialPositions(0.12);
  }

  public setAwarenessPulseEnabled(enabled: boolean): void {
    this.awarenessPulseEnabled = enabled;
    if (enabled) {
      this.lastAwarenessPulseMs = 0;
    }
  }

  public getAwarenessPulseEnabled(): boolean {
    return this.awarenessPulseEnabled;
  }

  public getSpatialConfig(): { enabled: boolean; mode: SpatialAudioMode; originMs: number } {
    return {
      enabled: this.spatialEnabled,
      mode: this.spatialMode,
      originMs: this.spatialOriginMs,
    };
  }

  public getSpatialElapsedSeconds(): number {
    return Math.max(0, (Date.now() - this.spatialOriginMs) / 1000);
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getContextState(): string {
    return this.ctx?.state ?? 'uninitialized';
  }

  private applyPannerCoordinates(
    ctx: AudioContext,
    panner: PannerNode,
    x: number,
    y: number,
    z: number,
    timeConstant = 0.14
  ): void {
    if (ctx.state === 'closed') return;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    const t = ctx.currentTime;
    try {
      if (panner.positionX && panner.positionY && panner.positionZ) {
        panner.positionX.setTargetAtTime(x, t, timeConstant);
        panner.positionY.setTargetAtTime(y, t, timeConstant);
        panner.positionZ.setTargetAtTime(z, t, timeConstant);
      } else if (typeof panner.setPosition === 'function') {
        panner.setPosition(x, y, z);
      }
    } catch {
      // Ignore AudioParam updates on torn-down panner
    }
  }

  private createHRTFPanner(
    ctx: AudioContext,
    sourceId: string,
    stemIndex: number,
    totalStems: number
  ): PannerNode | null {
    if (ctx.state === 'closed' || typeof ctx.createPanner !== 'function') return null;
    try {
      const panner = ctx.createPanner();
      // equalpower panning eliminates real-time HRTF FIR filter switching clicks & metallic ringing
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = 1;
      panner.maxDistance = 12;
      panner.rolloffFactor = 0.72;

      const pos = computeSpatialPosition(
        sourceId,
        stemIndex,
        totalStems,
        this.getSpatialElapsedSeconds(),
        this.spatialMode,
        this.spatialEnabled
      );

      if (panner.positionX && panner.positionY && panner.positionZ) {
        panner.positionX.setValueAtTime(pos.x, ctx.currentTime);
        panner.positionY.setValueAtTime(pos.y, ctx.currentTime);
        panner.positionZ.setValueAtTime(pos.z, ctx.currentTime);
      } else if (typeof panner.setPosition === 'function') {
        panner.setPosition(pos.x, pos.y, pos.z);
      }
      return panner;
    } catch {
      return null;
    }
  }

  private createBinauralRig(
    ctx: AudioContext,
    sourceId: string,
    stemIndex: number,
    totalStems: number,
    baseWet: number
  ): BinauralSpatialRig | null {
    if (
      ctx.state === 'closed' ||
      typeof ctx.createDelay !== 'function' ||
      typeof ctx.createChannelMerger !== 'function'
    ) {
      return null;
    }
    try {
      const input = ctx.createGain();
      const leftFilter = ctx.createBiquadFilter();
      const rightFilter = ctx.createBiquadFilter();
      leftFilter.type = 'lowpass';
      rightFilter.type = 'lowpass';
      leftFilter.Q.value = 0.5;
      rightFilter.Q.value = 0.5;

      const leftDelay = ctx.createDelay(0.005);
      const rightDelay = ctx.createDelay(0.005);
      const leftGain = ctx.createGain();
      const rightGain = ctx.createGain();
      const merger = ctx.createChannelMerger(2);
      const dryGain = ctx.createGain();

      input.connect(leftFilter);
      input.connect(rightFilter);
      leftFilter.connect(leftDelay);
      rightFilter.connect(rightDelay);
      leftDelay.connect(leftGain);
      rightDelay.connect(rightGain);
      leftGain.connect(merger, 0, 0);
      rightGain.connect(merger, 0, 1);
      merger.connect(dryGain);

      const pos = computeSpatialPosition(
        sourceId,
        stemIndex,
        totalStems,
        this.getSpatialElapsedSeconds(),
        this.spatialMode,
        this.spatialEnabled
      );
      const cues = computeBinauralCueParams(
        pos.azimuthDeg,
        pos.y,
        pos.distance,
        this.spatialMode,
        this.spatialEnabled,
        baseWet
      );
      const t = ctx.currentTime;
      leftDelay.delayTime.setValueAtTime(cues.leftDelaySec, t);
      rightDelay.delayTime.setValueAtTime(cues.rightDelaySec, t);
      leftGain.gain.setValueAtTime(cues.leftGain, t);
      rightGain.gain.setValueAtTime(cues.rightGain, t);
      leftFilter.frequency.setValueAtTime(cues.leftFilterHz, t);
      rightFilter.frequency.setValueAtTime(cues.rightFilterHz, t);
      dryGain.gain.setValueAtTime(cues.proximityDryGain, t);

      return {
        input,
        leftFilter,
        rightFilter,
        leftDelay,
        rightDelay,
        leftGain,
        rightGain,
        merger,
        dryGain,
        baseWet,
        disconnect: () => {
          [input, leftFilter, rightFilter, leftDelay, rightDelay, leftGain, rightGain, merger, dryGain].forEach(
            (n) => {
              try {
                n.disconnect();
              } catch {
                // Ignore already disconnected node
              }
            }
          );
        },
      };
    } catch {
      return null;
    }
  }

  private applyBinauralCues(
    ctx: AudioContext,
    rig: BinauralSpatialRig,
    wetSend: GainNode | null,
    azimuthDeg: number,
    elevation: number,
    distance: number,
    timeConstant = 0.14
  ): void {
    if (ctx.state === 'closed') return;
    const cues = computeBinauralCueParams(
      azimuthDeg,
      elevation,
      distance,
      this.spatialMode,
      this.spatialEnabled,
      rig.baseWet
    );
    const t = ctx.currentTime;
    try {
      rig.leftDelay.delayTime.setTargetAtTime(cues.leftDelaySec, t, timeConstant);
      rig.rightDelay.delayTime.setTargetAtTime(cues.rightDelaySec, t, timeConstant);
      rig.leftGain.gain.setTargetAtTime(cues.leftGain, t, timeConstant);
      rig.rightGain.gain.setTargetAtTime(cues.rightGain, t, timeConstant);
      rig.leftFilter.frequency.setTargetAtTime(cues.leftFilterHz, t, timeConstant);
      rig.rightFilter.frequency.setTargetAtTime(cues.rightFilterHz, t, timeConstant);
      rig.dryGain.gain.setTargetAtTime(cues.proximityDryGain, t, timeConstant);
      if (wetSend) {
        wetSend.gain.setTargetAtTime(cues.proximityWetSend, t, timeConstant);
      }
    } catch {
      // Ignore torn-down AudioParam
    }
  }

  /**
   * Sends a gentle, luminous crystalline bubble orb sweeping smoothly around the listener
   * (Left Ear → Brow/Crown → Right Ear → Horizon) to softly anchor spiritual awareness.
   * Uses the same crack-free ITD + head-shadow + pinna + proximity reverb cues.
   */
  public triggerAwarenessOrbPulse(manual = false): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.dryBus) return;
    if (!manual && (!this.isPlaying || !this.spatialEnabled || !this.awarenessPulseEnabled)) return;

    try {
      const rig = this.createBinauralRig(ctx, '__awarenessOrb__', 0, 1, 0.44);
      if (!rig) return;
      const wetSend = this.wetBus ? ctx.createGain() : null;
      rig.dryGain.connect(this.dryBus);
      if (wetSend && this.wetBus) {
        wetSend.gain.value = 0.24;
        rig.merger.connect(wetSend);
        wetSend.connect(this.wetBus);
      }

      const t0 = ctx.currentTime + 0.015;
      const sweepDur = 4.2;
      const baseHz = safeFrequencyHz(this.activeBaseHz || 256, 256, 120, 440);

      // Pure harmonic awareness shimmer (two soft octave-related sine bubbles — zero harshness)
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(safeFrequencyHz(baseHz * 2, 528), t0);
      osc2.frequency.setValueAtTime(safeFrequencyHz(baseHz * 3, 792), t0);

      const g1 = ctx.createGain();
      const g2 = ctx.createGain();
      const peak = manual ? 0.095 : 0.068;
      g1.gain.setValueAtTime(0.0001, t0);
      g1.gain.linearRampToValueAtTime(peak, t0 + 0.85);
      g1.gain.setValueAtTime(peak, t0 + 1.55);
      g1.gain.exponentialRampToValueAtTime(0.0001, t0 + sweepDur);

      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.linearRampToValueAtTime(peak * 0.28, t0 + 0.6);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + sweepDur * 0.82);

      osc1.connect(g1);
      osc2.connect(g2);
      g1.connect(rig.input);
      g2.connect(rig.input);

      // Smooth 24-step binaural arc: Left (-110°) → Brow (0°, close) → Right (+110°) → Horizon (175°)
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const ts = t0 + u * sweepDur;
        const az = -110 + u * 285; // sweeps cleanly across brow from left ear to back-right horizon
        const el = Math.sin(u * Math.PI) * 0.52;
        const dist = 1.65 - Math.sin(u * Math.PI * 0.92) * 0.88 + (u > 0.65 ? (u - 0.65) * 2.1 : 0);
        const cues = computeBinauralCueParams(az, el, dist, 'awareness-orbit', true, 0.48);
        rig.leftDelay.delayTime.linearRampToValueAtTime(cues.leftDelaySec, ts);
        rig.rightDelay.delayTime.linearRampToValueAtTime(cues.rightDelaySec, ts);
        rig.leftGain.gain.linearRampToValueAtTime(cues.leftGain, ts);
        rig.rightGain.gain.linearRampToValueAtTime(cues.rightGain, ts);
        rig.leftFilter.frequency.linearRampToValueAtTime(cues.leftFilterHz, ts);
        rig.rightFilter.frequency.linearRampToValueAtTime(cues.rightFilterHz, ts);
        rig.dryGain.gain.linearRampToValueAtTime(cues.proximityDryGain, ts);
        if (wetSend) {
          wetSend.gain.linearRampToValueAtTime(cues.proximityWetSend, ts);
        }
      }

      osc1.onended = () => {
        window.setTimeout(() => {
          [osc1, osc2, g1, g2].forEach((n) => {
            try {
              n.disconnect();
            } catch {
              // Ignore
            }
          });
          try {
            wetSend?.disconnect();
          } catch {
            // Ignore
          }
          rig.disconnect();
        }, 120);
      };

      osc1.start(t0);
      osc2.start(t0);
      osc1.stop(t0 + sweepDur + 0.08);
      osc2.stop(t0 + sweepDur + 0.08);
    } catch {
      // Ignore transient AudioContext scheduling error
    }
  }

  private updateAllSpatialPositions(timeConstant = SPATIAL_TIME_CONSTANT_SEC): void {
    if (!this.ctx || this.ctx.state === 'closed') return;
    const ctx = this.ctx;
    const spatialEntries = Array.from(this.layerHandles.values()).filter(
      (h) => h.rig !== null || h.panner !== null
    );
    const total = Math.max(1, spatialEntries.length);
    const elapsedSec = this.getSpatialElapsedSeconds();

    spatialEntries.forEach((handle, idx) => {
      handle.stemIndex = idx;
      const pos = computeSpatialPosition(
        handle.key,
        idx,
        total,
        elapsedSec,
        this.spatialMode,
        this.spatialEnabled
      );
      if (handle.rig) {
        this.applyBinauralCues(ctx, handle.rig, handle.wetSend, pos.azimuthDeg, pos.y, pos.distance, timeConstant);
      } else if (handle.panner) {
        this.applyPannerCoordinates(ctx, handle.panner, pos.x, pos.y, pos.z, timeConstant);
      }
    });

    // Periodic whisper-soft Awareness Orb Pulse in Awareness Orbit mode (or when user enables it)
    if (
      this.isPlaying &&
      this.spatialEnabled &&
      this.awarenessPulseEnabled &&
      this.spatialMode === 'awareness-orbit'
    ) {
      const now = Date.now();
      if (this.lastAwarenessPulseMs === 0) {
        this.lastAwarenessPulseMs = now - 10200; // first gentle orb arrives ~3.3s after enabling
      } else if (now - this.lastAwarenessPulseMs >= 13500) {
        this.lastAwarenessPulseMs = now;
        this.triggerAwarenessOrbPulse(false);
      }
    }
  }

  private startSpatialScheduler(): void {
    if (this.spatialTicker !== null) {
      window.clearInterval(this.spatialTicker);
      this.spatialTicker = null;
    }
    const tickMs =
      this.spatialMode === 'awareness-orbit' || this.spatialMode === 'swirl-360'
        ? 110
        : SPATIAL_UPDATE_MS;
    const smoothSec =
      this.spatialMode === 'awareness-orbit' || this.spatialMode === 'swirl-360'
        ? 0.14
        : SPATIAL_TIME_CONSTANT_SEC;
    this.spatialTicker = window.setInterval(() => {
      if (!this.isPlaying || !this.ctx) return;
      this.updateAllSpatialPositions(smoothSec);
    }, tickMs);
  }

  private stopSpatialScheduler(): void {
    if (this.spatialTicker !== null) {
      window.clearInterval(this.spatialTicker);
      this.spatialTicker = null;
    }
  }

  public getVoiceStatus(): VoiceStatusSnapshot {
    return this.voiceStatus;
  }

  public subscribeVoiceStatus(listener: (snap: VoiceStatusSnapshot) => void): () => void {
    this.voiceListeners.add(listener);
    listener(this.voiceStatus);
    return () => {
      this.voiceListeners.delete(listener);
    };
  }

  private emitVoiceStatus(partial: Partial<VoiceStatusSnapshot>): void {
    this.voiceStatus = { ...this.voiceStatus, ...partial, activeVoice: this.voiceId };
    for (const listener of this.voiceListeners) {
      listener(this.voiceStatus);
    }
  }

  public setVoiceConfig(config: { enabled: boolean; voiceId: VoiceNarratorId }): void {
    this.voiceEnabled = config.enabled;
    this.voiceId = config.voiceId;
    this.emitVoiceStatus({ activeVoice: config.voiceId });
  }

  private ensureVoiceWorker(): Worker | null {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
    if (this.voiceWorker) return this.voiceWorker;

    try {
      const worker = new Worker(new URL('./tts.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent) => {
        const data = event.data;
        if (!data) return;

        if (data.type === 'status') {
          this.emitVoiceStatus({
            status: data.status,
            progress: typeof data.progress === 'number' ? data.progress : this.voiceStatus.progress,
            backend: data.backend || this.voiceStatus.backend,
            detail: data.detail || this.voiceStatus.detail,
          });
          if (data.status === 'ready' && this.voiceEnabled) {
            for (const cue of ['Inhale', 'Hold', 'Exhale', 'Rest']) {
              const key = `${this.voiceId}::0.92::${cue}`;
              if (!this.clipCache.has(key) && !this.inFlightSyntheses.has(key)) {
                void this.synthesizeClip(cue, this.voiceId, 0.92);
              }
            }
          }
          return;
        }

        if (data.type === 'audio' && data.requestId) {
          const pending = this.pendingClips.get(data.requestId);
          this.pendingClips.delete(data.requestId);
          if (!pending) return;

          const ctx = this.ensureContext();
          if (!ctx || !(data.audio instanceof Float32Array) || data.audio.length === 0) {
            pending.resolve(null);
            return;
          }

          try {
            const sampleRate = Number(data.samplingRate) || 24000;
            const buffer = ctx.createBuffer(1, data.audio.length, sampleRate);
            buffer.copyToChannel(data.audio, 0);
            if (this.clipCache.size > 48) {
              const firstKey = this.clipCache.keys().next().value;
              if (firstKey) this.clipCache.delete(firstKey);
            }
            this.clipCache.set(pending.cacheKey, buffer);
            pending.resolve(buffer);
          } catch {
            pending.resolve(null);
          }
          return;
        }

        if (data.type === 'audio-error' && data.requestId) {
          const pending = this.pendingClips.get(data.requestId);
          this.pendingClips.delete(data.requestId);
          pending?.resolve(null);
        }
      };

      worker.onerror = (evt) => {
        this.reportError(
          `Neural voice worker error: ${evt.message || 'Unavailable offline'}`,
          evt.error,
          'warning'
        );
        this.emitVoiceStatus({
          status: 'fallback',
          backend: 'chimes',
          detail: 'Harmonic chimes mode active · Neural voice unavailable offline.',
        });
      };

      this.voiceWorker = worker;
      return worker;
    } catch {
      this.emitVoiceStatus({
        status: 'fallback',
        backend: 'chimes',
        detail: 'Harmonic chimes mode active.',
      });
      return null;
    }
  }

  public warmNeuralVoice(): void {
    if (!this.voiceEnabled) return;
    const worker = this.ensureVoiceWorker();
    if (!worker) return;
    if (this.voiceStatus.status === 'idle' || this.voiceStatus.status === 'error') {
      this.emitVoiceStatus({
        status: 'loading',
        progress: 5,
        detail: 'Preparing Kokoro-82M calm voice...',
      });
      worker.postMessage({ type: 'load' });
    }
  }

  private synthesizeClip(
    text: string,
    voiceId: VoiceNarratorId = this.voiceId,
    speed = 0.92
  ): Promise<AudioBuffer | null> {
    const clean = text.trim();
    if (!clean) return Promise.resolve(null);
    const cacheKey = `${voiceId}::${speed}::${clean}`;
    const cached = this.clipCache.get(cacheKey);
    if (cached) return Promise.resolve(cached);

    const existingPromise = this.inFlightSyntheses.get(cacheKey);
    if (existingPromise) return existingPromise;

    const worker = this.ensureVoiceWorker();
    if (!worker) return Promise.resolve(null);

    const requestId = `tts-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const promise = new Promise<AudioBuffer | null>((resolve) => {
      const timeout = window.setTimeout(() => {
        if (this.pendingClips.has(requestId)) {
          this.pendingClips.delete(requestId);
          this.inFlightSyntheses.delete(cacheKey);
          resolve(null);
        }
      }, 45000);

      this.pendingClips.set(requestId, {
        cacheKey,
        resolve: (buf) => {
          window.clearTimeout(timeout);
          this.inFlightSyntheses.delete(cacheKey);
          resolve(buf);
        },
      });
      worker.postMessage({
        type: 'generate',
        requestId,
        text: clean,
        voice: voiceId,
        speed,
      });
    });

    this.inFlightSyntheses.set(cacheKey, promise);
    return promise;
  }

  public prefetchPhrases(texts: string[], voiceId: VoiceNarratorId = this.voiceId): void {
    if (!this.voiceEnabled || texts.length === 0) return;
    this.warmNeuralVoice();
    if (this.voiceStatus.status !== 'ready') return;
    for (const t of texts.slice(0, 4)) {
      const clean = t.trim();
      const cacheKey = `${voiceId}::0.92::${clean}`;
      if (clean && !this.clipCache.has(cacheKey) && !this.inFlightSyntheses.has(cacheKey)) {
        void this.synthesizeClip(clean, voiceId, 0.92);
      }
    }
  }

  private playBufferSpeech(buffer: AudioBuffer, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.masterGain) return;
    this.stopSpeech();

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    const amp = Math.max(0.38, Math.min(1.35, volume * 1.35));
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(amp, ctx.currentTime + 0.035);

    const panner = this.createHRTFPanner(ctx, '__voiceHalo__', 0, 1);
    let wetSend: GainNode | null = null;
    src.connect(gain);

    if (panner && this.spatialEnabled) {
      gain.connect(panner);
      panner.connect(this.dryBus);
      if (this.wetBus) {
        wetSend = ctx.createGain();
        wetSend.gain.value = 0.24;
        panner.connect(wetSend);
        wetSend.connect(this.wetBus);
        this.activeSpeechWet = wetSend;
      }
      this.activeSpeechPanner = panner;
    } else {
      gain.connect(this.dryBus);
    }

    src.onended = () => {
      try {
        src.disconnect();
        gain.disconnect();
        panner?.disconnect();
        wetSend?.disconnect();
      } catch {
        // Ignore already disconnected
      }
      if (this.activeSpeechSource === src) {
        this.activeSpeechSource = null;
        this.activeSpeechGain = null;
        this.activeSpeechPanner = null;
        this.activeSpeechWet = null;
      }
    };
    this.activeSpeechSource = src;
    this.activeSpeechGain = gain;
    src.start();
  }

  private disconnectNodes(nodes: (AudioNode | null | undefined)[]): void {
    for (const node of nodes) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch {
        // Ignore already disconnected
      }
    }
  }

  private playSoftVocalSwell(volume = 0.65): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed' || !this.dryBus) return;
    const notes = [293.66, 440.0];
    const panner = this.spatialEnabled ? this.createHRTFPanner(ctx, '__voiceHalo__', 0, 1) : null;
    let wetSend: GainNode | null = null;
    if (panner) {
      panner.connect(this.dryBus);
      if (this.wetBus) {
        wetSend = ctx.createGain();
        wetSend.gain.value = 0.35;
        panner.connect(wetSend);
        wetSend.connect(this.wetBus);
      }
    }

    let remaining = notes.length;
    notes.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = hz;
      const peak = Math.max(0.08, (volume * 0.28) / (idx + 1));
      const t0 = ctx.currentTime + 0.008;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);
      osc.connect(g);
      g.connect(panner || this.dryBus!);
      osc.onended = () => {
        remaining -= 1;
        const nodesToFree = remaining <= 0 ? [osc, g, panner, wetSend] : [osc, g];
        window.setTimeout(() => this.disconnectNodes(nodesToFree), 90);
      };
      osc.start(t0);
      osc.stop(t0 + 1.0);
    });
  }

  public async previewVoice(
    voiceId: VoiceNarratorId,
    text: string,
    volume = 0.7
  ): Promise<boolean> {
    this.unlockAudio();
    this.voiceId = voiceId;
    this.emitVoiceStatus({ activeVoice: voiceId });
    this.warmNeuralVoice();
    const token = ++this.latestSpeechToken;
    const buf = await this.synthesizeClip(text, voiceId, 0.92);
    if (token !== this.latestSpeechToken) return false;
    if (buf) {
      this.playBufferSpeech(buf, volume);
      return true;
    }
    this.playSoftVocalSwell(volume);
    return false;
  }

  public speakGuidance(text: string, volume = 0.7, fallbackChime = true): void {
    if (typeof window === 'undefined' || !text.trim()) return;
    const token = ++this.latestSpeechToken;
    this.unlockAudio();

    if (!this.voiceEnabled) {
      if (fallbackChime) this.playSoftVocalSwell(volume);
      return;
    }

    const cacheKey = `${this.voiceId}::0.92::${text.trim()}`;
    const cached = this.clipCache.get(cacheKey);
    if (cached) {
      this.playBufferSpeech(cached, volume);
      return;
    }

    this.warmNeuralVoice();
    if (this.voiceStatus.status !== 'ready') {
      if (fallbackChime) this.playSoftVocalSwell(volume);
      void this.synthesizeClip(text, this.voiceId, 0.92);
      return;
    }

    void this.synthesizeClip(text, this.voiceId, 0.92).then((buf) => {
      if (token !== this.latestSpeechToken) return;
      if (buf) {
        this.playBufferSpeech(buf, volume);
      } else if (fallbackChime) {
        this.playSoftVocalSwell(volume);
      }
    });
  }

  public stopSpeech(): void {
    this.latestSpeechToken += 1;
    if (this.activeSpeechSource) {
      try {
        this.activeSpeechSource.stop();
        this.activeSpeechSource.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.activeSpeechSource = null;
    }
    if (this.activeSpeechGain) {
      try {
        this.activeSpeechGain.disconnect();
      } catch {
        // Ignore
      }
      this.activeSpeechGain = null;
    }
    if (this.activeSpeechPanner) {
      try {
        this.activeSpeechPanner.disconnect();
      } catch {
        // Ignore
      }
      this.activeSpeechPanner = null;
    }
    if (this.activeSpeechWet) {
      try {
        this.activeSpeechWet.disconnect();
      } catch {
        // Ignore
      }
      this.activeSpeechWet = null;
    }
  }

  private teardownHandle(key: string): void {
    const handle = this.layerHandles.get(key);
    if (!handle) return;
    handle.closing = true;
    this.layerHandles.delete(key);
    for (const iv of handle.intervals) {
      window.clearInterval(iv);
    }
    for (const src of Array.from(handle.activeOneShots)) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    handle.activeOneShots.clear();
    for (const node of handle.nodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    try {
      handle.gain.disconnect();
      handle.panner?.disconnect();
      handle.rig?.disconnect();
      handle.wetSend?.disconnect();
    } catch {
      // Ignore
    }
  }

  /**
   * Softly fades a single layer or frequency handle to near-silence before tearing it down,
   * eliminating audible clicks/pops when toggling stems or switching presets live.
   */
  private fadeOutAndTeardownHandle(key: string, fadeSeconds = 0.045): void {
    const handle = this.layerHandles.get(key);
    if (!handle) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') {
      this.teardownHandle(key);
      return;
    }
    handle.closing = true;
    this.layerHandles.delete(key);
    for (const iv of handle.intervals) {
      window.clearInterval(iv);
    }
    handle.intervals = [];
    try {
      const t = ctx.currentTime;
      const cur = safeExpGain(handle.gain.gain.value);
      handle.gain.gain.cancelScheduledValues(t);
      handle.gain.gain.setValueAtTime(cur, t);
      handle.gain.gain.linearRampToValueAtTime(0.0001, t + fadeSeconds);
    } catch {
      // Ignore AudioParam error on torn-down node
    }
    const timer = window.setTimeout(() => {
      this.closingTeardownTimers.delete(timer);
      for (const src of Array.from(handle.activeOneShots)) {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // Ignore
        }
      }
      handle.activeOneShots.clear();
      for (const node of handle.nodes) {
        try {
          if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
            (node as AudioScheduledSourceNode).stop();
          }
          node.disconnect();
        } catch {
          // Ignore
        }
      }
      try {
        handle.gain.disconnect();
        handle.panner?.disconnect();
        handle.rig?.disconnect();
        handle.wetSend?.disconnect();
      } catch {
        // Ignore
      }
    }, Math.round(fadeSeconds * 1000) + 25);
    this.closingTeardownTimers.add(timer);
  }

  private trackOneShot(handle: ActiveLayerHandle, src: AudioScheduledSourceNode): void {
    handle.activeOneShots.add(src);
  }

  private releaseOneShot(handle: ActiveLayerHandle, src: AudioScheduledSourceNode, extraNodes: AudioNode[] = []): void {
    handle.activeOneShots.delete(src);
    const toDisconnect: AudioNode[] = [src, ...extraNodes];
    // Defer disconnection slightly so Chromium/Safari never truncate an in-flight render quantum or tail
    const tm = window.setTimeout(() => {
      this.closingTeardownTimers.delete(tm);
      this.disconnectNodes(toDisconnect);
    }, 90);
    this.closingTeardownTimers.add(tm);
  }

  private clearFadeTimers(): void {
    this.fadeGeneration += 1;
    if (this.fadeTimer !== null) {
      window.clearTimeout(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (this.fadeCompleteTimer !== null) {
      window.clearTimeout(this.fadeCompleteTimer);
      this.fadeCompleteTimer = null;
    }
  }

  public cancelFadeOut(): void {
    this.clearFadeTimers();
    if (this.ctx && this.ctx.state !== 'closed' && this.masterGain && this.isPlaying) {
      try {
        const t = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, t);
        this.masterGain.gain.linearRampToValueAtTime(this.currentVolume, t + 0.12);
      } catch {
        // Ignore AudioParam error
      }
    }
  }

  /**
   * Smoothly ramps down master gain from current level without spawning untracked timers.
   * Does not tear down stems; intended for the unified countdown window before transition/end.
   */
  public beginMasterFadeOut(durationSeconds: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed' || !this.masterGain || !this.isPlaying) return;
    const dur = Math.max(0.15, Math.min(8, Number.isFinite(durationSeconds) ? durationSeconds : 3.5));
    try {
      const t = ctx.currentTime;
      const currentVal = Math.max(0.0001, this.masterGain.gain.value);
      this.masterGain.gain.cancelScheduledValues(t);
      this.masterGain.gain.setValueAtTime(currentVal, t);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, t + dur);
    } catch {
      // Ignore AudioParam error
    }
  }

  public stopAll(): void {
    this.clearFadeTimers();
    this.stopSpeech();
    this.stopSpatialScheduler();
    this.stopSongScheduler(true);
    for (const key of Array.from(this.layerHandles.keys())) {
      this.teardownHandle(key);
    }
    this.isPlaying = false;
    // Keep masterGain softly down during teardown so lingering convolver reverb tails never thump/pop
    if (this.ctx && this.ctx.state !== 'closed' && this.masterGain) {
      try {
        const t = this.ctx.currentTime;
        const cur = safeExpGain(this.masterGain.gain.value);
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setValueAtTime(cur, t);
        this.masterGain.gain.linearRampToValueAtTime(0.0001, t + 0.04);
      } catch {
        // Ignore AudioParam error
      }
    }
  }

  /**
   * Gracefully ramps gain down before tearing down active stems so calm sessions
   * never end with an abrupt digital click or pop.
   */
  public fadeOutAndStop(fadeSeconds = 0.25, onComplete?: () => void): void {
    this.clearFadeTimers();
    if (!this.isPlaying || !this.ctx || this.ctx.state === 'closed' || !this.masterGain) {
      this.stopAll();
      onComplete?.();
      return;
    }

    const dur = Math.max(0.05, Math.min(6, Number.isFinite(fadeSeconds) ? fadeSeconds : 0.25));
    const gen = this.fadeGeneration;
    this.beginMasterFadeOut(dur);

    this.fadeCompleteTimer = window.setTimeout(() => {
      if (gen !== this.fadeGeneration) return;
      this.fadeCompleteTimer = null;
      this.stopAll();
      onComplete?.();
    }, Math.round(dur * 1000) + 40);
  }

  public scheduleFadeOut(seconds: number, onComplete?: () => void): void {
    this.clearFadeTimers();
    const gen = this.fadeGeneration;
    const ms = Math.max(1000, seconds * 1000);
    const fadeDurationMs = Math.min(4000, ms);
    const startFadeAt = Math.max(0, ms - fadeDurationMs);

    this.fadeTimer = window.setTimeout(() => {
      if (gen !== this.fadeGeneration) return;
      this.fadeTimer = null;
      this.fadeOutAndStop(fadeDurationMs / 1000, onComplete);
    }, startFadeAt);
  }

  public playMix(options: {
    layers?: SoundLayerConfig[];
    primaryId?: SoundSourceId;
    primaryVolume?: number;
    secondaryId?: SoundSourceId | 'none';
    secondaryVolume?: number;
    pureTone?: PureTonePreset | null;
    pureToneVolume?: number;
    binaural?: BinauralPreset | null;
    binauralVolume?: number;
    monoCompatible?: boolean;
    masterVolume?: number;
  }): boolean {
    const prevWasPlaying = this.isPlaying;
    this.clearFadeTimers();
    this.stopSpeech();
    this.stopSpatialScheduler();
    // Fade out existing stems smoothly instead of hard-stopping waveforms mid-cycle
    for (const key of Array.from(this.layerHandles.keys())) {
      if (prevWasPlaying) {
        this.fadeOutAndTeardownHandle(key, 0.045);
      } else {
        this.teardownHandle(key);
      }
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed' || !this.masterGain) {
      this.isPlaying = false;
      return false;
    }

    try {
      this.spatialOriginMs = Date.now();

      if (typeof options.masterVolume === 'number') {
        this.currentVolume = safeAudioValue(options.masterVolume, 0.6, 0, 1);
      }

      const t = ctx.currentTime;
      const startGain = prevWasPlaying ? safeExpGain(this.masterGain.gain.value) : 0.0001;
      this.masterGain.gain.cancelScheduledValues(t);
      this.masterGain.gain.setValueAtTime(startGain, t);
      this.masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, this.currentVolume), t + 0.18);

      const resolvedLayers: SoundLayerConfig[] =
        options.layers && options.layers.length > 0
          ? options.layers
          : [
              ...(options.primaryId
                ? [{ id: optsOrDefault(options.primaryId), volume: options.primaryVolume ?? 0.65 }]
                : []),
              ...(options.secondaryId && options.secondaryId !== 'none'
                ? [{ id: options.secondaryId, volume: options.secondaryVolume ?? 0.3 }]
                : []),
            ];

      const activeLayers = resolvedLayers.filter((l) => Number.isFinite(l.volume) && l.volume > 0);
      const hasPure = Boolean(options.pureTone && (options.pureToneVolume ?? 0.25) > 0);
      const hasBin = Boolean(options.binaural && (options.binauralVolume ?? 0.25) > 0);
      const totalSpatialCount = activeLayers.length + (hasPure ? 1 : 0);
      const headroomScale = computeLayerHeadroomScale(activeLayers.length, hasPure, hasBin);
      this.lastHeadroomScale = headroomScale;

      // Harmonize all melodic instruments & breathwork cues to active pure tone!
      this.activeBaseHz = resolveSessionBaseHz(hasPure ? options.pureTone?.id : 'none');
      const nextSpace = selectReverbSpace(
        activeLayers.map((l) => l.id),
        hasPure ? options.pureTone?.id : 'none'
      );
      this.applyReverbSpace(nextSpace);
      if (this.wetBus) {
        this.wetBus.gain.setTargetAtTime(this.getTargetWetLevel(), t, 0.2);
      }

      activeLayers.forEach((layer, idx) => {
        this.spawnSource(ctx, layer.id, layer.volume, idx, Math.max(1, totalSpatialCount), headroomScale);
      });

      if (options.pureTone && hasPure) {
        this.spawnPureTone(
          ctx,
          options.pureTone,
          options.pureToneVolume ?? 0.25,
          activeLayers.length,
          Math.max(1, totalSpatialCount)
        );
      }

      if (options.binaural && hasBin) {
        this.spawnBinaural(
          ctx,
          options.binaural,
          options.binauralVolume ?? 0.25,
          Boolean(options.monoCompatible)
        );
      }

      this.isPlaying = true;
      this.startSpatialScheduler();
      this.syncSongScheduler(true);
      return true;
    } catch (err) {
      this.reportError('Sound mix playback failed to start.', err, 'error');
      this.isPlaying = false;
      return false;
    }
  }

  /**
   * Updates an active layer's gain live without disturbing other active layers.
   */
  public setLayerVolumeLive(key: string, volume: number): void {
    if (!this.ctx || this.ctx.state === 'closed' || !this.isPlaying) return;
    const handle = this.layerHandles.get(key);
    const clamped = safeAudioValue(volume, 0, 0, 1);
    if (handle && !handle.closing) {
      try {
        const t = this.ctx.currentTime;
        handle.gain.gain.cancelScheduledValues(t);
        handle.gain.gain.setValueAtTime(safeExpGain(handle.gain.gain.value), t);
        handle.gain.gain.setTargetAtTime(Math.max(0.0001, clamped * handle.scaleFactor), t, 0.08);
      } catch {
        // Ignore AudioParam error
      }
    }
  }

  public syncSoundLayersLive(layers: SoundLayerConfig[]): void {
    if (!this.isPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed') return;

    const desiredIds = new Set(layers.map((l) => l.id as string));
    for (const existingKey of Array.from(this.layerHandles.keys())) {
      if (existingKey !== '__pureTone__' && existingKey !== '__binaural__' && !desiredIds.has(existingKey)) {
        this.fadeOutAndTeardownHandle(existingKey, 0.045);
      }
    }

    const active = layers.filter((l) => Number.isFinite(l.volume) && l.volume > 0);
    const totalCount = Math.max(1, active.length);
    const hasPure = this.layerHandles.has('__pureTone__');
    const hasBin = this.layerHandles.has('__binaural__');
    const headroomScale = computeLayerHeadroomScale(totalCount, hasPure, hasBin);
    this.lastHeadroomScale = headroomScale;

    layers.forEach((layer, idx) => {
      const existing = this.layerHandles.get(layer.id);
      if (existing && !existing.closing) {
        existing.scaleFactor = headroomScale;
        this.setLayerVolumeLive(layer.id, layer.volume);
      } else if (Number.isFinite(layer.volume) && layer.volume > 0) {
        this.spawnSource(ctx, layer.id, layer.volume, idx, totalCount, headroomScale);
      }
    });
    this.updateAllSpatialPositions(0.16);
    this.syncSongScheduler(false);
  }

  public syncFrequenciesLive(options: {
    pureTone?: PureTonePreset | null;
    pureToneVolume?: number;
    binaural?: BinauralPreset | null;
    binauralVolume?: number;
    monoCompatible?: boolean;
  }): void {
    if (!this.isPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed') return;

    this.fadeOutAndTeardownHandle('__pureTone__', 0.045);
    const hasPure = Boolean(options.pureTone && (options.pureToneVolume ?? 0.25) > 0);
    this.activeBaseHz = resolveSessionBaseHz(hasPure ? options.pureTone?.id : 'none');
    if (options.pureTone && hasPure) {
      const existingCount = this.layerHandles.size;
      this.spawnPureTone(ctx, options.pureTone, options.pureToneVolume ?? 0.25, existingCount, existingCount + 1);
    }

    this.fadeOutAndTeardownHandle('__binaural__', 0.045);
    if (options.binaural && (options.binauralVolume ?? 0.25) > 0) {
      this.spawnBinaural(
        ctx,
        options.binaural,
        options.binauralVolume ?? 0.25,
        Boolean(options.monoCompatible)
      );
    }
    this.updateAllSpatialPositions(0.16);
  }

  public playBreathCue(
    phase: 'inhale' | 'hold' | 'exhale' | 'holdAfter',
    volume = 0.65,
    spokenWord?: string
  ): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state !== 'closed' && this.dryBus) {
      try {
        // Key-locked harmonic cue chord synced to active session tuning
        const chord = getBreathCueChord(phase, this.activeBaseHz);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(phase === 'exhale' || phase === 'holdAfter' ? 1280 : 1750, ctx.currentTime);
        filter.Q.value = 0.72;

        const outBus = this.melodyBus || this.dryBus;
        const panner = this.spatialEnabled
          ? this.createHRTFPanner(ctx, '__breathCue__', 0, 1)
          : null;
        let wetSend: GainNode | null = null;
        if (panner) {
          filter.connect(panner);
          panner.connect(outBus);
          if (this.wetBus) {
            wetSend = ctx.createGain();
            wetSend.gain.value = 0.58;
            panner.connect(wetSend);
            wetSend.connect(this.wetBus);
          }
        } else {
          filter.connect(outBus);
        }

        const baseAmp = Math.max(0.12, Math.min(0.42, volume * 0.36));
        let remaining = chord.length;
        chord.forEach((hz, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          const delay = idx * 0.032;
          const t0 = ctx.currentTime + 0.008 + delay;
          const dur = phase === 'exhale' ? 1.55 : 1.25;
          osc.frequency.setValueAtTime(hz, t0);
          // Very gentle warm chorus-like bloom
          if (phase === 'inhale') {
            osc.frequency.exponentialRampToValueAtTime(hz * 1.008, t0 + 0.55);
          } else if (phase === 'exhale') {
            osc.frequency.exponentialRampToValueAtTime(hz * 0.992, t0 + 0.85);
          }

          const voicePeak = baseAmp / (idx === 0 ? 1.15 : 1.4 + idx * 1.35);
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(voicePeak, t0 + 0.052);
          gain.gain.setValueAtTime(voicePeak, t0 + 0.052);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

          osc.connect(gain);
          gain.connect(filter);
          osc.onended = () => {
            remaining -= 1;
            const nodesToFree = remaining <= 0 ? [osc, gain, filter, panner, wetSend] : [osc, gain];
            window.setTimeout(() => this.disconnectNodes(nodesToFree), 90);
          };
          osc.start(t0);
          osc.stop(t0 + dur + 0.08);
        });
      } catch (err) {
        this.reportError(`Failed to play breath cue "${phase}".`, err, 'warning');
      }
    }

    if (spokenWord) {
      this.speakGuidance(spokenWord, volume, false);
    }
  }

  /**
   * Warm harmonic welcome or closing bell for breathwork Start & Ending transitions.
   * Always disconnects transient nodes on end to prevent graph leaks.
   */
  public playBreathSessionChime(
    kind: 'start' | 'end',
    volume = 0.65,
    spokenLine?: string
  ): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state !== 'closed' && this.dryBus) {
      try {
        const notes =
          kind === 'start'
            ? [293.66, 440.0, 587.33]
            : [261.63, 329.63, 392.0, 523.25];
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = kind === 'start' ? 1650 : 1450;
        filter.Q.value = 0.7;

        const panner = this.spatialEnabled
          ? this.createHRTFPanner(ctx, '__breathSessionChime__', 0, 1)
          : null;
        let wetSend: GainNode | null = null;
        if (panner) {
          filter.connect(panner);
          panner.connect(this.dryBus);
          if (this.wetBus) {
            wetSend = ctx.createGain();
            wetSend.gain.value = 0.62;
            panner.connect(wetSend);
            wetSend.connect(this.wetBus);
          }
        } else {
          filter.connect(this.dryBus);
        }

        const baseAmp = Math.max(0.14, Math.min(0.45, volume * 0.42));
        const tBase = ctx.currentTime + 0.008;
        let remaining = notes.length;

        notes.forEach((hz, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          const delay = kind === 'end' ? idx * 0.14 : idx * 0.08;
          const dur = kind === 'end' ? 2.4 : 1.5;
          const t0 = tBase + delay;
          const peak = baseAmp / (1 + idx * 0.55);

          osc.frequency.setValueAtTime(hz, t0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(peak, t0 + 0.064);
          g.gain.setValueAtTime(peak, t0 + 0.064);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

          osc.connect(g);
          g.connect(filter);
          osc.onended = () => {
            remaining -= 1;
            const nodesToFree = remaining <= 0 ? [osc, g, filter, panner, wetSend] : [osc, g];
            window.setTimeout(() => this.disconnectNodes(nodesToFree), 90);
          };
          osc.start(t0);
          osc.stop(t0 + dur + 0.08);
        });
      } catch (err) {
        this.reportError(`Failed to play breath session chime "${kind}".`, err, 'warning');
      }
    }

    if (spokenLine) {
      this.speakGuidance(spokenLine, volume, false);
    }
  }

  /**
   * Subtle warm low-passed wooden/water-drop pulse for breath beats 2..N
   * with gentle 8D spatial placement along the breath arc.
   */
  public playBreathTick(
    phase: 'inhale' | 'hold' | 'exhale' | 'holdAfter',
    beatNumber: number,
    totalPhaseSec: number,
    volume = 0.65
  ): void {
    if (beatNumber <= 1) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed' || !this.dryBus) return;

    try {
      const safeTotal = Math.max(2, totalPhaseSec);
      const pitchHz = getBreathTickHz(phase, beatNumber, safeTotal, this.activeBaseHz);

      const t0 = ctx.currentTime + 0.008;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(920, t0);
      filter.Q.value = 1.4;

      const panner = this.spatialEnabled
        ? this.createHRTFPanner(ctx, '__breathTick__', beatNumber % 4, 4)
        : null;
      let wetSend: GainNode | null = null;
      if (panner) {
        filter.connect(panner);
        panner.connect(this.dryBus);
        if (this.wetBus) {
          wetSend = ctx.createGain();
          wetSend.gain.value = 0.42;
          panner.connect(wetSend);
          wetSend.connect(this.wetBus);
        }
      } else {
        filter.connect(this.dryBus);
      }

      const bodyOsc = ctx.createOscillator();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(pitchHz, t0);
      bodyOsc.frequency.exponentialRampToValueAtTime(Math.max(140, pitchHz * 0.88), t0 + 0.14);

      const dropOsc = ctx.createOscillator();
      dropOsc.type = 'sine';
      dropOsc.frequency.setValueAtTime(pitchHz * 1.5, t0);

      const peakGain = Math.max(0.11, Math.min(0.4, volume * (phase === 'holdAfter' ? 0.28 : 0.36)));
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.0001, t0);
      bodyGain.gain.linearRampToValueAtTime(peakGain, t0 + 0.016);
      bodyGain.gain.setValueAtTime(peakGain, t0 + 0.016);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.185);

      const dropGain = ctx.createGain();
      dropGain.gain.setValueAtTime(0.0001, t0);
      dropGain.gain.linearRampToValueAtTime(peakGain * 0.35, t0 + 0.012);
      dropGain.gain.setValueAtTime(peakGain * 0.35, t0 + 0.012);
      dropGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);

      bodyOsc.connect(bodyGain);
      dropOsc.connect(dropGain);
      bodyGain.connect(filter);
      dropGain.connect(filter);

      dropOsc.onended = () => {
        window.setTimeout(() => this.disconnectNodes([dropOsc, dropGain]), 90);
      };
      bodyOsc.onended = () => {
        window.setTimeout(() => this.disconnectNodes([bodyOsc, bodyGain, filter, panner, wetSend]), 90);
      };

      bodyOsc.start(t0);
      dropOsc.start(t0);
      bodyOsc.stop(t0 + 0.21);
      dropOsc.stop(t0 + 0.13);
    } catch (err) {
      this.reportError(`Failed to play breath tick for "${phase}".`, err, 'warning');
    }
  }

  private getCachedNoiseBuffer(
    ctx: AudioContext,
    color: 'pink' | 'brown' | 'white' | 'crackle'
  ): AudioBuffer {
    const cached = this.noiseBufferCache.get(color);
    if (cached && cached.sampleRate === ctx.sampleRate) {
      return cached;
    }

    const samples = buildSeamlessNoiseSamples(color, ctx.sampleRate);
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.copyToChannel(samples, 0);
    this.noiseBufferCache.set(color, buffer);
    return buffer;
  }

  private connectSpatialLayer(
    ctx: AudioContext,
    key: string,
    layerGain: GainNode,
    stemIndex: number,
    totalStems: number,
    wetAmount = 0.28,
    targetBus?: AudioNode
  ): { panner: PannerNode | null; rig: BinauralSpatialRig | null; wetSend: GainNode | null } {
    const destBus = targetBus || this.dryBus;
    if (!destBus) return { panner: null, rig: null, wetSend: null };
    const safeBaseWet = safeAudioValue(wetAmount, 0.28, 0.08, 0.68);
    const rig = this.createBinauralRig(ctx, key, stemIndex, totalStems, safeBaseWet);
    if (rig) {
      layerGain.connect(rig.input);
      rig.dryGain.connect(destBus);
      let wetSend: GainNode | null = null;
      if (this.wetBus) {
        wetSend = ctx.createGain();
        wetSend.gain.value = safeBaseWet;
        rig.merger.connect(wetSend);
        wetSend.connect(this.wetBus);
      }
      return { panner: null, rig, wetSend };
    }
    const panner = this.createHRTFPanner(ctx, key, stemIndex, totalStems);
    if (panner) {
      layerGain.connect(panner);
      panner.connect(destBus);
      let wetSend: GainNode | null = null;
      if (this.wetBus) {
        wetSend = ctx.createGain();
        wetSend.gain.value = safeBaseWet;
        panner.connect(wetSend);
        wetSend.connect(this.wetBus);
      }
      return { panner, rig: null, wetSend };
    }
    layerGain.connect(destBus);
    return { panner: null, rig: null, wetSend: null };
  }

  private registerHandle(
    key: string,
    stemIndex: number,
    gain: GainNode,
    panner: PannerNode | null,
    rig: BinauralSpatialRig | null,
    wetSend: GainNode | null,
    scaleFactor: number,
    nodes: AudioNode[],
    intervals: number[]
  ): ActiveLayerHandle {
    const handle: ActiveLayerHandle = {
      key,
      stemIndex,
      gain,
      panner,
      rig,
      wetSend,
      scaleFactor,
      nodes,
      activeOneShots: new Set<AudioScheduledSourceNode>(),
      intervals,
    };
    this.layerHandles.set(key, handle);
    return handle;
  }

  private spawnSource(
    ctx: AudioContext,
    id: SoundSourceId,
    volume: number,
    stemIndex = 0,
    totalStems = 1,
    headroomScale?: number
  ): void {
    if (!this.dryBus || ctx.state === 'closed') return;
    try {
      const scaleFactor = headroomScale ?? this.lastHeadroomScale ?? 0.36;
      const safeVol = safeAudioValue(volume, 0.5, 0, 1);
      const layerGain = ctx.createGain();
      layerGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      layerGain.gain.setTargetAtTime(Math.max(0.0001, safeVol * scaleFactor), ctx.currentTime, 0.14);

      const isMelodicStem =
        id === 'bowls' ||
        id === 'instrumental' ||
        id === 'kalimba' ||
        id === 'kora' ||
        id === 'balafon' ||
        id === 'flute' ||
        id === 'oud' ||
        id === 'udu';
      const targetBus = isMelodicStem ? this.melodyBus || this.dryBus : this.dryBus;

      const wetSendFactor =
        id === 'bowls' || id === 'owls' || id === 'instrumental' || id === 'kora' || id === 'flute'
          ? 0.48
          : id === 'kalimba' || id === 'balafon' || id === 'oud' || id === 'udu'
          ? 0.38
          : id === 'thunder' || id === 'night'
          ? 0.22
          : 0.3;
      const { panner, rig, wetSend } = this.connectSpatialLayer(
        ctx,
        id,
        layerGain,
        stemIndex,
        totalStems,
        wetSendFactor,
        targetBus
      );

      const nodes: AudioNode[] = [];
      const intervals: number[] = [];
      const handle = this.registerHandle(id, stemIndex, layerGain, panner, rig, wetSend, scaleFactor, nodes, intervals);

      const isActive = () =>
        !handle.closing && this.ctx === ctx && ctx.state !== 'closed' && this.layerHandles.get(id) === handle;

      // Keeps repeating randomized timeouts in fixed slots (O(1) memory during overnight sleep!)
      const setTimerSlot = (slotIdx: number, waitMs: number, fn: () => void) => {
        const tm = window.setTimeout(() => {
          if (!isActive()) return;
          fn();
        }, waitMs);
        intervals[slotIdx] = tm;
      };

      // Helper to attach optional real stereo field-recording loop if installed in public/audio/manifest.json
      const attachHybridRecordingIfAvailable = (
        fallbackNodesToFade: GainNode[] = [],
        callbacks?: { onLoaded?: () => void; onFallback?: () => void; targetGain?: number }
      ) => {
        if (isMelodicStem) return;
        let settled = false;
        const finishFallback = () => {
          if (settled || !isActive()) return;
          settled = true;
          callbacks?.onFallback?.();
        };
        void hybridAudioLoader
          .getLoopBuffer(ctx, id)
          .then((buf) => {
            if (!isActive()) return;
            if (!buf) {
              finishFallback();
              return;
            }
            try {
              const t0 = ctx.currentTime + 0.008;
              const src = ctx.createBufferSource();
              src.buffer = buf;
              src.loop = true;
              const g = ctx.createGain();
              const targetGain = safeAudioValue(callbacks?.targetGain ?? 0.94, 0.94, 0.05, 1.25);
              g.gain.setValueAtTime(0.0001, t0);
              g.gain.linearRampToValueAtTime(targetGain, t0 + 0.85);
              src.connect(g);
              g.connect(layerGain);
              src.start(t0);
              nodes.push(src, g);
              settled = true;
              callbacks?.onLoaded?.();
              // Cleanly fade out synthetic base bed once the genuine CC0 recording takes over
              fallbackNodesToFade.forEach((fg) => {
                fg.gain.cancelScheduledValues(t0);
                fg.gain.setValueAtTime(Math.max(0.0001, fg.gain.value), t0);
                fg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.8);
              });
            } catch {
              finishFallback();
            }
          })
          .catch(() => {
            finishFallback();
          });
      };

      // Helper for subtle stereo-panned plucked note (reused cleanly by kalimba, kora, balafon, felt piano)
      const connectPanNode = (panValue: number, dest: AudioNode): { input: AudioNode; cleanup: AudioNode[] } => {
        if (typeof ctx.createStereoPanner === 'function') {
          const sp = ctx.createStereoPanner();
          sp.pan.value = safeAudioValue(panValue, 0, -1, 1);
          sp.connect(dest);
          return { input: sp, cleanup: [sp] };
        }
        return { input: dest, cleanup: [] };
      };

      // 1 & 2. All musical voices share ONE sample-accurate AudioContext lookahead song clock
      // (optional CC0 real instrument samples preload asynchronously without blocking playback)
      if (isMelodicStem) {
        void hybridAudioLoader.preloadInstrumentSample(ctx, id);
        return;
      }

      // 3. Distant Monsoon Thunderstorm (decorrelated stereo rumble + multi-peak rolling echoes)
      if (id === 'thunder') {
        const brownBuf = this.getCachedNoiseBuffer(ctx, 'brown');
        const offsets = computeStereoNoiseOffsets('thunder', brownBuf.duration);
        const rumble = ctx.createBufferSource();
        rumble.buffer = brownBuf;
        rumble.loop = true;
        const rumbleFilter = ctx.createBiquadFilter();
        rumbleFilter.type = 'lowpass';
        rumbleFilter.frequency.value = 108;
        rumbleFilter.Q.value = 0.52;
        const bedGain = ctx.createGain();
        bedGain.gain.value = 0.26;
        rumble.connect(rumbleFilter);
        rumbleFilter.connect(bedGain);
        bedGain.connect(layerGain);
        rumble.start(0, offsets.left);
        nodes.push(rumble, rumbleFilter, bedGain);
        let hybridThunderActive = false;

        const triggerThunderClap = () => {
          if (!isActive() || hybridThunderActive) return;
          try {
            const peaks = Math.random() > 0.4 ? 2 : 3;
            const panDir = (Math.random() - 0.5) * 1.1;
            const distanceScale = 0.65 + Math.random() * 0.45;
            for (let p = 0; p < peaks; p++) {
              const t0 = ctx.currentTime + 0.01 + p * (1.2 + Math.random() * 0.9);
              const { input: outNode, cleanup: panCleanup } = connectPanNode(
                panDir + (p * 0.2 - 0.1),
                layerGain
              );
              const burst = ctx.createBufferSource();
              burst.buffer = brownBuf;
              burst.loop = true;
              const filter = ctx.createBiquadFilter();
              filter.type = 'lowpass';
              const startFreq = (170 + Math.random() * 85) * (p === 0 ? 1 : 0.72);
              filter.frequency.setValueAtTime(startFreq, t0);
              filter.frequency.exponentialRampToValueAtTime(48, t0 + 4.8);
              filter.Q.value = 0.58;
              const burstGain = ctx.createGain();
              const peakAmp = 0.38 * distanceScale * (p === 0 ? 1 : p === 1 ? 0.62 : 0.42);
              burstGain.gain.setValueAtTime(0.0001, t0);
              burstGain.gain.linearRampToValueAtTime(safeExpGain(peakAmp), t0 + 0.48 + p * 0.12);
              burstGain.gain.exponentialRampToValueAtTime(safeExpGain(peakAmp * 0.52), t0 + 1.9);
              burstGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 5.4);

              burst.connect(filter);
              filter.connect(burstGain);
              burstGain.connect(outNode);
              this.trackOneShot(handle, burst);
              burst.onended = () => this.releaseOneShot(handle, burst, [filter, burstGain, ...panCleanup]);
              burst.start(t0, Math.random() * Math.max(1, brownBuf.duration - 1));
              burst.stop(t0 + 5.55);
            }
          } catch {
            // Ignore transient scheduling error
          }
        };
        const scheduleNext = () => {
          setTimerSlot(0, 6800 + Math.floor(Math.random() * 6200), () => {
            if (hybridThunderActive) return;
            triggerThunderClap();
            scheduleNext();
          });
        };
        attachHybridRecordingIfAvailable([bedGain], {
          targetGain: 0.98,
          onLoaded: () => {
            hybridThunderActive = true;
            if (intervals[0]) {
              window.clearTimeout(intervals[0]);
              intervals[0] = undefined as unknown as number;
            }
          },
          onFallback: () => {
            if (hybridThunderActive || !isActive()) return;
            triggerThunderClap();
            scheduleNext();
          },
        });
        return;
      }

      // 4. Pond Tree Frogs (humanized variable marsh phrases + gentle stereo depth)
      if (id === 'frogs') {
        const triggerFrogPhrase = () => {
          if (!isActive()) return;
          try {
            const callCount = 2 + Math.floor(Math.random() * 3);
            const basePitch = 175 + Math.random() * 68;
            const panPos = (Math.random() - 0.5) * 1.1;
            const spacing = 0.21 + Math.random() * 0.11;
            const distanceAmp = 0.1 + Math.random() * 0.08;
            for (let c = 0; c < callCount; c++) {
              const t0 = ctx.currentTime + 0.008 + c * spacing;
              const { input: outNode, cleanup: panCleanup } = connectPanNode(panPos, layerGain);
              const osc = ctx.createOscillator();
              const osc2 = ctx.createOscillator();
              const bp = ctx.createBiquadFilter();
              const lp = ctx.createBiquadFilter();
              const g = ctx.createGain();

              const callPitch = basePitch * (0.97 + Math.random() * 0.06);
              osc.type = 'triangle';
              osc2.type = 'sine';
              osc.frequency.setValueAtTime(callPitch, t0);
              osc.frequency.exponentialRampToValueAtTime(callPitch * (1.16 + Math.random() * 0.09), t0 + 0.12);
              osc2.frequency.setValueAtTime(callPitch * 2.0, t0);

              bp.type = 'bandpass';
              bp.frequency.value = callPitch * 2.15;
              bp.Q.value = 1.9;
              lp.type = 'lowpass';
              lp.frequency.value = 960;

              g.gain.setValueAtTime(0.0001, t0);
              g.gain.linearRampToValueAtTime(distanceAmp, t0 + 0.032);
              g.gain.setValueAtTime(distanceAmp, t0 + 0.032);
              g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.175);

              osc.connect(bp);
              osc2.connect(bp);
              bp.connect(lp);
              lp.connect(g);
              g.connect(outNode);
              this.trackOneShot(handle, osc);
              this.trackOneShot(handle, osc2);
              osc.onended = () => this.releaseOneShot(handle, osc, [bp, lp, g, ...panCleanup]);
              osc2.onended = () => this.releaseOneShot(handle, osc2);
              osc.start(t0);
              osc2.start(t0);
              osc.stop(t0 + 0.195);
              osc2.stop(t0 + 0.195);
            }
          } catch {
            // Ignore transient scheduling error
          }
        };
        let hybridFrogsActive = false;
        const scheduleNext = () => {
          setTimerSlot(0, 2400 + Math.floor(Math.random() * 3200), () => {
            if (hybridFrogsActive) return;
            triggerFrogPhrase();
            scheduleNext();
          });
        };
        attachHybridRecordingIfAvailable([], {
          targetGain: 0.92,
          onLoaded: () => {
            hybridFrogsActive = true;
            if (intervals[0]) {
              window.clearTimeout(intervals[0]);
              intervals[0] = undefined as unknown as number;
            }
          },
          onFallback: () => {
            if (hybridFrogsActive || !isActive()) return;
            triggerFrogPhrase();
            scheduleNext();
          },
        });
        return;
      }

      // 5. Night Cricket Chorus (dual-voice stereo meadow shimmer, airy & non-piercing)
      if (id === 'crickets') {
        const cricketFilter = ctx.createBiquadFilter();
        cricketFilter.type = 'lowpass';
        cricketFilter.frequency.value = 4200;
        cricketFilter.Q.value = 0.45;
        cricketFilter.connect(layerGain);
        nodes.push(cricketFilter);
        let hybridCricketsActive = false;

        const triggerCricketChirp = (panSide: number) => {
          if (!isActive() || hybridCricketsActive) return;
          try {
            const pulses = 2 + Math.floor(Math.random() * 3);
            const carrierHz = 2950 + Math.random() * 720;
            const { input: outNode, cleanup: panCleanup } = connectPanNode(panSide, cricketFilter);
            for (let i = 0; i < pulses; i++) {
              const t0 = ctx.currentTime + 0.008 + i * (0.095 + Math.random() * 0.015);
              const osc = ctx.createOscillator();
              const g = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.value = carrierHz;
              const amp = 0.014 + Math.random() * 0.01;
              g.gain.setValueAtTime(0.0001, t0);
              g.gain.linearRampToValueAtTime(amp, t0 + 0.028);
              g.gain.setValueAtTime(amp, t0 + 0.028);
              g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.095);
              osc.connect(g);
              g.connect(outNode);
              this.trackOneShot(handle, osc);
              osc.onended = () =>
                this.releaseOneShot(handle, osc, i === pulses - 1 ? [g, ...panCleanup] : [g]);
              osc.start(t0);
              osc.stop(t0 + 0.145);
            }
          } catch {
            // Ignore transient scheduling error
          }
        };
        const scheduleSide = (slotIdx: number, panSide: number, baseMs: number) => {
          setTimerSlot(slotIdx, baseMs + Math.floor(Math.random() * 1900), () => {
            if (hybridCricketsActive) return;
            if (Math.random() > 0.25) triggerCricketChirp(panSide + (Math.random() - 0.5) * 0.35);
            scheduleSide(slotIdx, panSide, baseMs);
          });
        };
        attachHybridRecordingIfAvailable([], {
          targetGain: 0.88,
          onLoaded: () => {
            hybridCricketsActive = true;
            [0, 1].forEach((slot) => {
              if (intervals[slot]) {
                window.clearTimeout(intervals[slot]);
                intervals[slot] = undefined as unknown as number;
              }
            });
          },
          onFallback: () => {
            if (hybridCricketsActive || !isActive()) return;
            triggerCricketChirp(-0.45);
            scheduleSide(0, -0.55, 2200);
            scheduleSide(1, 0.55, 2800);
          },
        });
        return;
      }

      // 6. Distant Woodland Owls (breathy 2–3 note hoots + occasional distant echo reply)
      if (id === 'owls') {
        const pinkBuf = this.getCachedNoiseBuffer(ctx, 'pink');
        const playOwlVoice = (panPos: number, ampScale: number, pitchShift: number, extraDelaySec = 0) => {
          if (!isActive()) return;
          const threeNote = Math.random() > 0.55;
          const notes = threeNote
            ? [
                { delay: 0, startHz: 342 * pitchShift, endHz: 320 * pitchShift, dur: 0.4 },
                { delay: 0.56, startHz: 332 * pitchShift, endHz: 308 * pitchShift, dur: 0.36 },
                { delay: 1.08, startHz: 322 * pitchShift, endHz: 274 * pitchShift, dur: 0.92 },
              ]
            : [
                { delay: 0, startHz: 335 * pitchShift, endHz: 310 * pitchShift, dur: 0.44 },
                { delay: 0.68, startHz: 325 * pitchShift, endHz: 278 * pitchShift, dur: 0.88 },
              ];
          const { input: outNode, cleanup: panCleanup } = connectPanNode(panPos, layerGain);
          for (const n of notes) {
            const t0 = ctx.currentTime + 0.008 + extraDelaySec + n.delay;
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(n.startHz, t0);
            osc.frequency.exponentialRampToValueAtTime(n.endHz, t0 + n.dur);

            // Soft airy breath edge for genuine woodland realism
            const breath = ctx.createBufferSource();
            breath.buffer = pinkBuf;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.value = n.startHz * 1.1;
            bp.Q.value = 2.6;
            const bg = ctx.createGain();
            bg.gain.setValueAtTime(0.0001, t0);
            bg.gain.linearRampToValueAtTime(0.02 * ampScale, t0 + 0.1);
            bg.gain.setValueAtTime(0.02 * ampScale, t0 + 0.1);
            bg.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);

            filter.type = 'lowpass';
            filter.frequency.value = 520;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(0.16 * ampScale, t0 + 0.12);
            g.gain.setValueAtTime(0.16 * ampScale, t0 + 0.12);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);

            osc.connect(filter);
            filter.connect(g);
            g.connect(outNode);
            breath.connect(bp);
            bp.connect(bg);
            bg.connect(outNode);

            this.trackOneShot(handle, osc);
            this.trackOneShot(handle, breath);
            osc.onended = () =>
              this.releaseOneShot(handle, osc, [filter, g, ...(n === notes[notes.length - 1] ? panCleanup : [])]);
            breath.onended = () => this.releaseOneShot(handle, breath, [bp, bg]);
            osc.start(t0);
            breath.start(t0, Math.random() * Math.max(1, pinkBuf.duration - 1));
            osc.stop(t0 + n.dur + 0.08);
            breath.stop(t0 + n.dur + 0.08);
          }
        };

        const triggerOwlCall = () => {
          if (!isActive()) return;
          try {
            const side = (Math.random() - 0.5) * 1.1;
            playOwlVoice(side, 1.0, 0.94 + Math.random() * 0.12, 0);
            if (Math.random() > 0.58) {
              // Distant woodland echo reply from opposite horizon
              playOwlVoice(-side * 0.9, 0.42, 0.88 + Math.random() * 0.08, 3.1 + Math.random() * 1.4);
            }
          } catch {
            // Ignore transient scheduling error
          }
        };
        let hybridOwlsActive = false;
        const scheduleNext = () => {
          setTimerSlot(0, 7400 + Math.floor(Math.random() * 5800), () => {
            if (hybridOwlsActive) return;
            triggerOwlCall();
            scheduleNext();
          });
        };
        attachHybridRecordingIfAvailable([], {
          targetGain: 0.96,
          onLoaded: () => {
            hybridOwlsActive = true;
            if (intervals[0]) {
              window.clearTimeout(intervals[0]);
              intervals[0] = undefined as unknown as number;
            }
          },
          onFallback: () => {
            if (hybridOwlsActive || !isActive()) return;
            triggerOwlCall();
            scheduleNext();
          },
        });
        return;
      }

      // 7. Hearth Fireplace Embers (warm draft LFO + stereo clustered ember crackles)
      if (id === 'fireplace') {
        const brownBuf = this.getCachedNoiseBuffer(ctx, 'brown');
        const offsets = computeStereoNoiseOffsets('fireplace', brownBuf.duration);
        const hearth = ctx.createBufferSource();
        hearth.buffer = brownBuf;
        hearth.loop = true;
        const hearthFilter = ctx.createBiquadFilter();
        hearthFilter.type = 'lowpass';
        hearthFilter.frequency.value = 215;
        hearthFilter.Q.value = 0.55;
        const draftLfo = ctx.createOscillator();
        const draftDepth = ctx.createGain();
        draftLfo.frequency.value = 0.14;
        draftDepth.gain.value = 48;
        draftLfo.connect(draftDepth);
        draftDepth.connect(hearthFilter.frequency);
        draftLfo.start();
        const bedGain = ctx.createGain();
        bedGain.gain.value = 0.42;
        hearth.connect(hearthFilter);
        hearthFilter.connect(bedGain);
        bedGain.connect(layerGain);
        hearth.start(0, offsets.left);
        nodes.push(hearth, hearthFilter, draftLfo, draftDepth, bedGain);
        let hybridFireplaceActive = false;
        attachHybridRecordingIfAvailable([bedGain], {
          targetGain: 0.98,
          onLoaded: () => {
            hybridFireplaceActive = true;
            if (intervals[0]) {
              window.clearTimeout(intervals[0]);
              intervals[0] = undefined as unknown as number;
            }
          },
        });

        const crackleBuf = this.getCachedNoiseBuffer(ctx, 'crackle');
        const triggerCrackle = () => {
          if (!isActive() || hybridFireplaceActive) return;
          try {
            const count = Math.random() > 0.65 ? 2 : 1;
            for (let i = 0; i < count; i++) {
              const t0 = ctx.currentTime + 0.008 + i * (0.04 + Math.random() * 0.08);
              const { input: outNode, cleanup: panCleanup } = connectPanNode(
                (Math.random() - 0.5) * 0.65,
                layerGain
              );
              const pop = ctx.createBufferSource();
              pop.buffer = crackleBuf;
              const bp = ctx.createBiquadFilter();
              bp.type = 'bandpass';
              bp.frequency.value = 480 + Math.random() * 720;
              bp.Q.value = 0.9;
              const g = ctx.createGain();
              const amp = 0.018 + Math.random() * 0.022;
              g.gain.setValueAtTime(0.0001, t0);
              g.gain.linearRampToValueAtTime(amp, t0 + 0.024);
              g.gain.setValueAtTime(amp, t0 + 0.024);
              g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
              pop.connect(bp);
              bp.connect(g);
              g.connect(outNode);
              this.trackOneShot(handle, pop);
              pop.onended = () => this.releaseOneShot(handle, pop, [bp, g, ...panCleanup]);
              pop.start(t0);
              pop.stop(t0 + Math.min(0.2, crackleBuf.duration));
            }
          } catch {
            // Ignore transient scheduling error
          }
        };
        const scheduleNext = () => {
          setTimerSlot(0, 1200 + Math.floor(Math.random() * 1400), () => {
            if (Math.random() > 0.45) triggerCrackle();
            scheduleNext();
          });
        };
        scheduleNext();
        return;
      }

      // 8. True Stereo Decorrelated Nature Stems + Multi-LFO Organic Swells + Rain/Water Micro-Textures
      const buffer = this.getCachedNoiseBuffer(
        ctx,
        id === 'night' || id === 'ocean' ? 'brown' : 'pink'
      );
      const stereoOffsets = computeStereoNoiseOffsets(id, buffer.duration);
      const bedFadeGains: GainNode[] = [];

      ([-0.76, 0.76] as const).forEach((panSide, chIdx) => {
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = ctx.createBiquadFilter();
        let tailNode: AudioNode = filter;
        if (id === 'rain') {
          filter.type = 'bandpass';
          filter.frequency.value = chIdx === 0 ? 880 : 980;
          filter.Q.value = 0.5;
        } else if (id === 'ocean') {
          filter.type = 'lowpass';
          filter.frequency.value = 340;
          filter.Q.value = 0.5;
          // Two non-harmonic LFOs create endless organic wave swells (never mechanical!)
          const lfo1 = ctx.createOscillator();
          const lfo1Gain = ctx.createGain();
          lfo1.frequency.value = chIdx === 0 ? 0.072 : 0.081;
          lfo1Gain.gain.value = 128;
          lfo1.connect(lfo1Gain);
          lfo1Gain.connect(filter.frequency);
          lfo1.start();

          const lfo2 = ctx.createOscillator();
          const lfo2Gain = ctx.createGain();
          lfo2.frequency.value = chIdx === 0 ? 0.119 : 0.131;
          lfo2Gain.gain.value = 64;
          lfo2.connect(lfo2Gain);
          lfo2Gain.connect(filter.frequency);
          lfo2.start();
          nodes.push(lfo1, lfo1Gain, lfo2, lfo2Gain);
        } else if (id === 'forest' || id === 'wind') {
          filter.type = 'bandpass';
          filter.frequency.value = id === 'wind' ? (chIdx === 0 ? 310 : 350) : chIdx === 0 ? 540 : 620;
          filter.Q.value = 0.52;
          const lfo1 = ctx.createOscillator();
          const lfo1Gain = ctx.createGain();
          lfo1.frequency.value = chIdx === 0 ? 0.068 : 0.079;
          lfo1Gain.gain.value = id === 'wind' ? 92 : 76;
          lfo1.connect(lfo1Gain);
          lfo1Gain.connect(filter.frequency);
          lfo1.start();
          const lfo2 = ctx.createOscillator();
          const lfo2Gain = ctx.createGain();
          lfo2.frequency.value = chIdx === 0 ? 0.143 : 0.161;
          lfo2Gain.gain.value = 38;
          lfo2.connect(lfo2Gain);
          lfo2Gain.connect(filter.frequency);
          lfo2.start();
          nodes.push(lfo1, lfo1Gain, lfo2, lfo2Gain);
        } else if (id === 'water') {
          filter.type = 'highpass';
          filter.frequency.value = 420;
          const silkLp = ctx.createBiquadFilter();
          silkLp.type = 'lowpass';
          silkLp.frequency.value = 2200;
          silkLp.Q.value = 0.45;
          filter.connect(silkLp);
          tailNode = silkLp;
          nodes.push(silkLp);
        } else {
          filter.type = 'lowpass';
          filter.frequency.value = 215;
          filter.Q.value = 0.5;
        }

        const chGain = ctx.createGain();
        chGain.gain.value = 0.68;
        bedFadeGains.push(chGain);
        const { input: outNode, cleanup: panCleanup } = connectPanNode(panSide, layerGain);
        noise.connect(filter);
        tailNode.connect(chGain);
        chGain.connect(outNode);
        noise.start(0, chIdx === 0 ? stereoOffsets.left : stereoOffsets.right);
        nodes.push(noise, filter, chGain, ...panCleanup);
      });

      let hybridBedActive = false;
      attachHybridRecordingIfAvailable(bedFadeGains, {
        targetGain: 0.96,
        onLoaded: () => {
          hybridBedActive = true;
          if (intervals[0]) {
            window.clearTimeout(intervals[0]);
            intervals[0] = undefined as unknown as number;
          }
        },
      });

      // Gentle courtyard stone/leaf rain droplets for tactile realism (synthetic fallback only)
      if (id === 'rain') {
        const triggerDroplet = () => {
          if (!isActive() || hybridBedActive) return;
          try {
            const t0 = ctx.currentTime + 0.008;
            const { input: outNode, cleanup: panCleanup } = connectPanNode(
              (Math.random() - 0.5) * 1.45,
              layerGain
            );
            const drop = ctx.createOscillator();
            const g = ctx.createGain();
            drop.type = 'sine';
            const f0 = 720 + Math.random() * 1250;
            drop.frequency.setValueAtTime(f0, t0);
            drop.frequency.exponentialRampToValueAtTime(f0 * 1.32, t0 + 0.052);
            const amp = 0.006 + Math.random() * 0.009;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(amp, t0 + 0.015);
            g.gain.setValueAtTime(amp, t0 + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.072);
            drop.connect(g);
            g.connect(outNode);
            this.trackOneShot(handle, drop);
            drop.onended = () => this.releaseOneShot(handle, drop, [g, ...panCleanup]);
            drop.start(t0);
            drop.stop(t0 + 0.132);
          } catch {
            // Ignore transient scheduling error
          }
        };
        const scheduleDrop = () => {
          setTimerSlot(0, 260 + Math.floor(Math.random() * 560), () => {
            if (hybridBedActive) return;
            triggerDroplet();
            scheduleDrop();
          });
        };
        scheduleDrop();
      }

      // Soft resonant stream bubbles for Mountain Stream Flow (synthetic fallback only)
      if (id === 'water') {
        const triggerBubble = () => {
          if (!isActive() || hybridBedActive) return;
          try {
            const t0 = ctx.currentTime + 0.008;
            const { input: outNode, cleanup: panCleanup } = connectPanNode(
              (Math.random() - 0.5) * 1.2,
              layerGain
            );
            const bubble = ctx.createOscillator();
            const g = ctx.createGain();
            bubble.type = 'sine';
            const f0 = 400 + Math.random() * 620;
            bubble.frequency.setValueAtTime(f0, t0);
            bubble.frequency.exponentialRampToValueAtTime(f0 * 1.55, t0 + 0.095);
            const amp = 0.009 + Math.random() * 0.012;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(amp, t0 + 0.02);
            g.gain.setValueAtTime(amp, t0 + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.125);
            bubble.connect(g);
            g.connect(outNode);
            this.trackOneShot(handle, bubble);
            bubble.onended = () => this.releaseOneShot(handle, bubble, [g, ...panCleanup]);
            bubble.start(t0);
            bubble.stop(t0 + 0.185);
          } catch {
            // Ignore transient scheduling error
          }
        };
        const scheduleBubble = () => {
          setTimerSlot(0, 340 + Math.floor(Math.random() * 610), () => {
            if (hybridBedActive) return;
            triggerBubble();
            scheduleBubble();
          });
        };
        scheduleBubble();
      }
    } catch (err) {
      this.reportError(`Failed to start sound layer "${id}".`, err, 'warning');
      // Ignore individual layer failure so remaining stems keep playing cleanly
    }
  }

  private spawnPureTone(
    ctx: AudioContext,
    preset: PureTonePreset,
    volume: number,
    stemIndex = 0,
    totalStems = 1
  ): void {
    if (!this.dryBus || ctx.state === 'closed') return;
    try {
      const scaleFactor = PURE_TONE_SCALE;
      const safeVol = safeAudioValue(volume, 0.25, 0, 1);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.setTargetAtTime(Math.max(0.0001, safeVol * scaleFactor), ctx.currentTime, 0.35);

      const toneFilter = ctx.createBiquadFilter();
      toneFilter.type = 'lowpass';
      toneFilter.frequency.value = 920;
      toneFilter.Q.value = 0.5;
      toneFilter.connect(gain);

      const { panner, rig, wetSend } = this.connectSpatialLayer(
        ctx,
        '__pureTone__',
        gain,
        stemIndex,
        totalStems,
        0.26
      );

      const hz = safeFrequencyHz(preset.hz, 432, 60, 2000);
      const primary = ctx.createOscillator();
      primary.type = 'sine';
      primary.frequency.value = hz;

      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.value = safeFrequencyHz(hz * 0.5, 216, 40, 1000);
      const subGain = ctx.createGain();
      subGain.gain.value = 0.22;

      primary.connect(toneFilter);
      sub.connect(subGain);
      subGain.connect(toneFilter);

      primary.start();
      sub.start();
      this.registerHandle(
        '__pureTone__',
        stemIndex,
        gain,
        panner,
        rig,
        wetSend,
        scaleFactor,
        [primary, sub, subGain, toneFilter],
        []
      );
    } catch (err) {
      this.reportError(`Failed to start pure tone "${preset?.id || 'unknown'}".`, err, 'warning');
      // Ignore oscillator setup error
    }
  }

  private spawnBinaural(
    ctx: AudioContext,
    preset: BinauralPreset,
    volume: number,
    monoCompatible: boolean
  ): void {
    if (!this.dryBus || ctx.state === 'closed') return;
    try {
      const scaleFactor = BINAURAL_SCALE;
      const safeVol = safeAudioValue(volume, 0.22, 0, 1);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.setTargetAtTime(Math.max(0.0001, safeVol * scaleFactor), ctx.currentTime, 0.35);

      // Warm lowpass softens stereo carrier tones so they cradle ambient sound instead of buzzing
      const warmLp = ctx.createBiquadFilter();
      warmLp.type = 'lowpass';
      warmLp.frequency.value = 420;
      warmLp.Q.value = 0.5;
      warmLp.connect(gain);

      // Keep binaural beats cleanly isolated on the dry L/R bus so inter-ear Hz phase stays exact
      gain.connect(this.dryBus);

      const beatHz = safeAudioValue(preset.beatHz, 3, 0.5, 60);
      // Use a gentler lower carrier for faster focus bands (e.g. 40 Hz) to eliminate rattling buzz
      const baseHz = safeFrequencyHz(
        beatHz >= 25 ? Math.min(preset.baseHz, 165) : preset.baseHz,
        165,
        60,
        1000
      );

      if (monoCompatible || typeof ctx.createStereoPanner !== 'function') {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = baseHz;
        if (beatHz <= 15) {
          const modGain = ctx.createGain();
          modGain.gain.value = 0.72;
          const lfo = ctx.createOscillator();
          const lfoDepth = ctx.createGain();
          lfo.frequency.value = beatHz;
          lfoDepth.gain.value = 0.16;
          lfo.connect(lfoDepth);
          lfoDepth.connect(modGain.gain);
          osc.connect(modGain);
          modGain.connect(warmLp);
          osc.start();
          lfo.start();
          this.registerHandle('__binaural__', 0, gain, null, null, null, scaleFactor, [osc, modGain, lfo, lfoDepth, warmLp], []);
        } else {
          osc.connect(warmLp);
          osc.start();
          this.registerHandle('__binaural__', 0, gain, null, null, null, scaleFactor, [osc, warmLp], []);
        }
        return;
      }

      const leftOsc = ctx.createOscillator();
      const rightOsc = ctx.createOscillator();
      const leftPan = ctx.createStereoPanner();
      const rightPan = ctx.createStereoPanner();

      leftOsc.type = 'sine';
      rightOsc.type = 'sine';
      leftOsc.frequency.value = baseHz;
      rightOsc.frequency.value = safeFrequencyHz(baseHz + beatHz, baseHz + 3, 60, 1200);
      leftPan.pan.value = -1;
      rightPan.pan.value = 1;

      leftOsc.connect(leftPan);
      rightOsc.connect(rightPan);
      leftPan.connect(warmLp);
      rightPan.connect(warmLp);

      leftOsc.start();
      rightOsc.start();
      this.registerHandle(
        '__binaural__',
        0,
        gain,
        null,
        null,
        null,
        scaleFactor,
        [leftOsc, rightOsc, leftPan, rightPan, warmLp],
        []
      );
    } catch (err) {
      this.reportError(`Failed to start binaural preset "${preset?.id || 'unknown'}".`, err, 'warning');
      // Ignore oscillator setup error
    }
  }
}

function optsOrDefault(id?: SoundSourceId): SoundSourceId {
  return id || 'rain';
}

export const audioEngine = new SanctuaryAudioEngine();
