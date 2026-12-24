import {
  BinauralPreset,
  PureTonePreset,
  SoundLayerConfig,
  SoundSourceId,
  SpatialAudioMode,
  VoiceNarratorId,
  VoiceStatusSnapshot,
} from '../types/wellness';
import { computeSpatialPosition } from './wellnessLogic';

interface ActiveLayerHandle {
  key: string;
  stemIndex: number;
  gain: GainNode;
  panner: PannerNode | null;
  wetSend: GainNode | null;
  nodes: AudioNode[];
  intervals: number[];
  scaleFactor: number;
}

/**
 * Multi-Layer 8D HRTF Spatial Web Audio & Neural Voice Engine for Udo.
 * - Routes stems, bowls, harmonium, breath chimes, and voice ambience through per-layer
 *   3D HRTF PannerNodes + synthetic stereo decorrelated ConvolverNode room reverb.
 * - Supports 3 spatial modes: 'stage-3d', 'swirl-360', and 'warm-drift', plus clean bypass.
 * - Keeps dual-ear Stereo Binaural Pulses isolated from orbital panning for accurate Hz separation.
 */
class SanctuaryAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private convolver: ConvolverNode | null = null;

  private layerHandles = new Map<string, ActiveLayerHandle>();
  private fadeTimer: number | null = null;
  private fadeCompleteTimer: number | null = null;
  private fadeGeneration = 0;
  private spatialTicker: number | null = null;
  private noiseBufferCache = new Map<'pink' | 'brown' | 'white' | 'crackle', AudioBuffer>();
  private currentVolume = 0.6;
  private isPlaying = false;

  // 8D Spatial Audio Configuration & Deterministic Clock
  private spatialEnabled = true;
  private spatialMode: SpatialAudioMode = 'stage-3d';
  private spatialOriginMs = Date.now();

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

  private createRoomImpulseBuffer(ctx: AudioContext): AudioBuffer {
    const durationSec = 2.05;
    const rate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * durationSec));
    const impulse = ctx.createBuffer(2, length, rate);

    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);

    let prevL = 0;
    let prevR = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Soft exponential tail with muted early brightness for warm cedar-room acoustics
      const env = Math.pow(1 - t, 2.75) * (0.28 + 0.72 * Math.min(1, i / (rate * 0.025)));
      const whiteL = Math.random() * 2 - 1;
      const whiteR = Math.random() * 2 - 1;

      // Gentle 1-pole low-pass smoothing on each channel independently for stereo decorrelation
      prevL = prevL * 0.72 + whiteL * 0.28;
      prevR = prevR * 0.72 + whiteR * 0.28;

      left[i] = prevL * env * 0.42;
      right[i] = prevR * env * 0.42;
    }
    return impulse;
  }

  private getTargetWetLevel(): number {
    if (!this.spatialEnabled) return 0.05;
    if (this.spatialMode === 'warm-drift') return 0.36;
    if (this.spatialMode === 'swirl-360') return 0.28;
    return 0.3;
  }

  private resetContextGraph(): void {
    this.ctx = null;
    this.masterGain = null;
    this.limiter = null;
    this.dryBus = null;
    this.wetBus = null;
    this.convolver = null;
    this.noiseBufferCache.clear();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx && this.ctx.state === 'closed') {
      this.resetContextGraph();
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        const ctx = new AudioCtx();
        this.ctx = ctx;

        this.masterGain = ctx.createGain();
        this.masterGain.gain.value = this.currentVolume;

        if (typeof ctx.createDynamicsCompressor === 'function') {
          this.limiter = ctx.createDynamicsCompressor();
          this.limiter.threshold.value = -9;
          this.limiter.knee.value = 14;
          this.limiter.ratio.value = 4;
          this.limiter.attack.value = 0.006;
          this.limiter.release.value = 0.22;
          this.masterGain.connect(this.limiter);
          this.limiter.connect(ctx.destination);
        } else {
          this.masterGain.connect(ctx.destination);
        }

        this.dryBus = ctx.createGain();
        this.dryBus.gain.value = 1;
        this.dryBus.connect(this.masterGain);

        this.wetBus = ctx.createGain();
        this.wetBus.gain.value = this.getTargetWetLevel();

        if (typeof ctx.createConvolver === 'function') {
          try {
            this.convolver = ctx.createConvolver();
            this.convolver.buffer = this.createRoomImpulseBuffer(ctx);
            this.wetBus.connect(this.convolver);
            this.convolver.connect(this.masterGain);
          } catch {
            this.wetBus.connect(this.masterGain);
          }
        } else {
          this.wetBus.connect(this.masterGain);
        }
      } catch {
        this.resetContextGraph();
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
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
    this.updateAllSpatialPositions(0.16);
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
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 1;
      panner.maxDistance = 12;
      panner.rolloffFactor = 0.85;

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

  private updateAllSpatialPositions(timeConstant = 0.12): void {
    if (!this.ctx || this.ctx.state === 'closed') return;
    const ctx = this.ctx;
    const spatialEntries = Array.from(this.layerHandles.values()).filter((h) => h.panner !== null);
    const total = Math.max(1, spatialEntries.length);
    const elapsedSec = this.getSpatialElapsedSeconds();

    spatialEntries.forEach((handle, idx) => {
      if (!handle.panner) return;
      handle.stemIndex = idx;
      const pos = computeSpatialPosition(
        handle.key,
        idx,
        total,
        elapsedSec,
        this.spatialMode,
        this.spatialEnabled
      );
      this.applyPannerCoordinates(ctx, handle.panner, pos.x, pos.y, pos.z, timeConstant);
    });
  }

  private startSpatialScheduler(): void {
    if (this.spatialTicker !== null) {
      window.clearInterval(this.spatialTicker);
      this.spatialTicker = null;
    }
    this.spatialTicker = window.setInterval(() => {
      if (!this.isPlaying || !this.ctx) return;
      this.updateAllSpatialPositions(0.12);
    }, 90);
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

      worker.onerror = () => {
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
      const t0 = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);
      osc.connect(g);
      g.connect(panner || this.dryBus!);
      osc.onended = () => {
        this.disconnectNodes([osc, g]);
        remaining -= 1;
        if (remaining <= 0) {
          this.disconnectNodes([panner, wetSend]);
        }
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
    for (const iv of handle.intervals) {
      window.clearInterval(iv);
    }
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
      handle.wetSend?.disconnect();
    } catch {
      // Ignore
    }
    this.layerHandles.delete(key);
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
    for (const key of Array.from(this.layerHandles.keys())) {
      this.teardownHandle(key);
    }
    this.isPlaying = false;
    if (this.ctx && this.ctx.state !== 'closed' && this.masterGain) {
      try {
        const t = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setValueAtTime(this.currentVolume, t);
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
  }): void {
    this.stopAll();
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed' || !this.masterGain) return;

    this.spatialOriginMs = Date.now();

    if (typeof options.masterVolume === 'number') {
      this.currentVolume = Math.max(0, Math.min(1, options.masterVolume));
    }
    try {
      const t = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(t);
      this.masterGain.gain.setValueAtTime(0.0001, t);
      this.masterGain.gain.linearRampToValueAtTime(this.currentVolume, t + 0.14);
    } catch {
      // Ignore AudioParam error
    }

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

    const activeLayers = resolvedLayers.filter((l) => l.volume > 0);
    const totalSpatialCount = activeLayers.length + (options.pureTone ? 1 : 0);

    activeLayers.forEach((layer, idx) => {
      this.spawnSource(ctx, layer.id, layer.volume, idx, Math.max(1, totalSpatialCount));
    });

    if (options.pureTone && (options.pureToneVolume ?? 0.25) > 0) {
      this.spawnPureTone(
        ctx,
        options.pureTone,
        options.pureToneVolume ?? 0.25,
        activeLayers.length,
        Math.max(1, totalSpatialCount)
      );
    }

    if (options.binaural && (options.binauralVolume ?? 0.25) > 0) {
      this.spawnBinaural(
        ctx,
        options.binaural,
        options.binauralVolume ?? 0.25,
        Boolean(options.monoCompatible)
      );
    }

    this.isPlaying = true;
    this.startSpatialScheduler();
  }

  /**
   * Updates an active layer's gain live without disturbing other active layers.
   */
  public setLayerVolumeLive(key: string, volume: number): void {
    if (!this.ctx || this.ctx.state === 'closed' || !this.isPlaying) return;
    const handle = this.layerHandles.get(key);
    const clamped = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0;
    if (handle) {
      try {
        handle.gain.gain.setTargetAtTime(clamped * handle.scaleFactor, this.ctx.currentTime, 0.08);
      } catch {
        // Ignore AudioParam error
      }
    }
  }

  public syncSoundLayersLive(layers: SoundLayerConfig[]): void {
    if (!this.isPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const desiredIds = new Set(layers.map((l) => l.id as string));
    for (const existingKey of Array.from(this.layerHandles.keys())) {
      if (existingKey !== '__pureTone__' && existingKey !== '__binaural__' && !desiredIds.has(existingKey)) {
        this.teardownHandle(existingKey);
      }
    }

    const totalCount = Math.max(1, layers.filter((l) => l.volume > 0).length);
    layers.forEach((layer, idx) => {
      if (this.layerHandles.has(layer.id)) {
        this.setLayerVolumeLive(layer.id, layer.volume);
      } else if (layer.volume > 0) {
        this.spawnSource(ctx, layer.id, layer.volume, idx, totalCount);
      }
    });
    this.updateAllSpatialPositions(0.16);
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
    if (!ctx) return;

    this.teardownHandle('__pureTone__');
    if (options.pureTone && (options.pureToneVolume ?? 0.25) > 0) {
      const existingCount = this.layerHandles.size;
      this.spawnPureTone(ctx, options.pureTone, options.pureToneVolume ?? 0.25, existingCount, existingCount + 1);
    }

    this.teardownHandle('__binaural__');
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
      const chordMap: Record<'inhale' | 'hold' | 'exhale' | 'holdAfter', number[]> = {
        inhale: [293.66, 440.0, 587.33],
        hold: [329.63, 493.88, 659.25],
        exhale: [261.63, 392.0, 523.25],
        holdAfter: [220.0, 329.63, 440.0],
      };
      const chord = chordMap[phase];
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(phase === 'exhale' || phase === 'holdAfter' ? 1150 : 1480, ctx.currentTime);
      filter.Q.value = 0.9;

      const panner = this.spatialEnabled
        ? this.createHRTFPanner(ctx, '__breathCue__', 0, 1)
        : null;
      let wetSend: GainNode | null = null;
      if (panner) {
        filter.connect(panner);
        panner.connect(this.dryBus);
        if (this.wetBus) {
          wetSend = ctx.createGain();
          wetSend.gain.value = 0.55;
          panner.connect(wetSend);
          wetSend.connect(this.wetBus);
        }
      } else {
        filter.connect(this.dryBus);
      }

      const baseAmp = Math.max(0.14, Math.min(0.46, volume * 0.44));
      let remaining = chord.length;
      chord.forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        const t0 = ctx.currentTime;
        osc.frequency.setValueAtTime(hz, t0);
        if (phase === 'inhale') {
          osc.frequency.exponentialRampToValueAtTime(hz * 1.015, t0 + 0.55);
        } else if (phase === 'exhale') {
          osc.frequency.exponentialRampToValueAtTime(hz * 0.985, t0 + 0.75);
        }

        const voicePeak = baseAmp / (idx === 0 ? 1.15 : idx * 2.1);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(voicePeak, t0 + 0.055);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.05);

        osc.connect(gain);
        gain.connect(filter);
        osc.onended = () => {
          this.disconnectNodes([osc, gain]);
          remaining -= 1;
          if (remaining <= 0) {
            this.disconnectNodes([filter, panner, wetSend]);
          }
        };
        osc.start(t0);
        osc.stop(t0 + 1.12);
      });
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
      const tBase = ctx.currentTime;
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
        g.gain.exponentialRampToValueAtTime(peak, t0 + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.connect(g);
        g.connect(filter);
        osc.onended = () => {
          this.disconnectNodes([osc, g]);
          remaining -= 1;
          if (remaining <= 0) {
            this.disconnectNodes([filter, panner, wetSend]);
          }
        };
        osc.start(t0);
        osc.stop(t0 + dur + 0.08);
      });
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

    const safeTotal = Math.max(2, totalPhaseSec);
    const progress = Math.min(1, Math.max(0, (beatNumber - 1) / (safeTotal - 1)));

    let pitchHz = 360;
    if (phase === 'inhale') {
      pitchHz = 310 + progress * 95;
    } else if (phase === 'hold') {
      pitchHz = 385;
    } else if (phase === 'exhale') {
      pitchHz = 370 - progress * 115;
    } else {
      pitchHz = 215;
    }

    const t0 = ctx.currentTime;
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
    bodyGain.gain.exponentialRampToValueAtTime(peakGain, t0 + 0.009);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.165);

    const dropGain = ctx.createGain();
    dropGain.gain.setValueAtTime(0.0001, t0);
    dropGain.gain.exponentialRampToValueAtTime(peakGain * 0.35, t0 + 0.006);
    dropGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.095);

    bodyOsc.connect(bodyGain);
    dropOsc.connect(dropGain);
    bodyGain.connect(filter);
    dropGain.connect(filter);

    dropOsc.onended = () => {
      this.disconnectNodes([dropOsc, dropGain]);
    };
    bodyOsc.onended = () => {
      this.disconnectNodes([bodyOsc, bodyGain, filter, panner, wetSend]);
    };

    bodyOsc.start(t0);
    dropOsc.start(t0);
    bodyOsc.stop(t0 + 0.18);
    dropOsc.stop(t0 + 0.12);
  }

  private getCachedNoiseBuffer(
    ctx: AudioContext,
    color: 'pink' | 'brown' | 'white' | 'crackle'
  ): AudioBuffer {
    const cached = this.noiseBufferCache.get(color);
    if (cached && cached.sampleRate === ctx.sampleRate) {
      return cached;
    }

    const durationSec = color === 'crackle' ? 0.12 : 3;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    if (color === 'white' || color === 'crackle') {
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * 0.45;
      }
    } else if (color === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.8;
      }
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.07;
        b6 = white * 0.115926;
      }
    }
    this.noiseBufferCache.set(color, buffer);
    return buffer;
  }

  private connectSpatialLayer(
    ctx: AudioContext,
    key: string,
    layerGain: GainNode,
    stemIndex: number,
    totalStems: number,
    wetAmount = 0.34
  ): { panner: PannerNode | null; wetSend: GainNode | null } {
    if (!this.dryBus) return { panner: null, wetSend: null };
    const panner = this.createHRTFPanner(ctx, key, stemIndex, totalStems);
    if (panner) {
      layerGain.connect(panner);
      panner.connect(this.dryBus);
      let wetSend: GainNode | null = null;
      if (this.wetBus) {
        wetSend = ctx.createGain();
        wetSend.gain.value = wetAmount;
        panner.connect(wetSend);
        wetSend.connect(this.wetBus);
      }
      return { panner, wetSend };
    }
    layerGain.connect(this.dryBus);
    return { panner: null, wetSend: null };
  }

  private registerHandle(
    key: string,
    stemIndex: number,
    gain: GainNode,
    panner: PannerNode | null,
    wetSend: GainNode | null,
    scaleFactor: number,
    nodes: AudioNode[],
    intervals: number[]
  ): void {
    this.layerHandles.set(key, { key, stemIndex, gain, panner, wetSend, scaleFactor, nodes, intervals });
  }

  private spawnSource(
    ctx: AudioContext,
    id: SoundSourceId,
    volume: number,
    stemIndex = 0,
    totalStems = 1
  ): void {
    if (!this.dryBus) return;
    const scaleFactor = 0.48;
    const layerGain = ctx.createGain();
    layerGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    layerGain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)) * scaleFactor, ctx.currentTime, 0.12);

    const wetSendFactor =
      id === 'bowls' || id === 'owls' || id === 'instrumental'
        ? 0.48
        : id === 'thunder' || id === 'night'
        ? 0.24
        : 0.34;
    const { panner, wetSend } = this.connectSpatialLayer(
      ctx,
      id,
      layerGain,
      stemIndex,
      totalStems,
      wetSendFactor
    );

    const nodes: AudioNode[] = [];
    const intervals: number[] = [];

    // 1. Singing Bowls
    if (id === 'bowls') {
      const strikeBowl = () => {
        if (!this.ctx || this.ctx.state === 'closed' || !this.layerHandles.has(id)) return;
        const freqs = [216, 432, 648];
        const t0 = ctx.currentTime;
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = f;
          const amp = 0.24 / (idx + 1);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(amp, t0 + 0.18);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 5.6);
          osc.connect(g);
          g.connect(layerGain);
          osc.onended = () => this.disconnectNodes([osc, g]);
          osc.start(t0);
          osc.stop(t0 + 5.7);
        });
      };
      strikeBowl();
      intervals.push(window.setInterval(strikeBowl, 6200));
      this.registerHandle(id, stemIndex, layerGain, panner, wetSend, scaleFactor, nodes, intervals);
      return;
    }

    // 2. Velvet Harmonium Drone
    if (id === 'instrumental') {
      const freqs = [174, 261.63, 329.63];
      freqs.forEach((f) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        g.gain.value = 0.08;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 460;
        osc.connect(filter);
        filter.connect(g);
        g.connect(layerGain);
        osc.start();
        nodes.push(osc, filter, g);
      });
      this.registerHandle(id, stemIndex, layerGain, panner, wetSend, scaleFactor, nodes, intervals);
      return;
    }

    // 3. Distant Thunderstorm
    if (id === 'thunder') {
      const rumble = ctx.createBufferSource();
      rumble.buffer = this.getCachedNoiseBuffer(ctx, 'brown');
      rumble.loop = true;
      const rumbleFilter = ctx.createBiquadFilter();
      rumbleFilter.type = 'lowpass';
      rumbleFilter.frequency.value = 115;
      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.35;
      rumble.connect(rumbleFilter);
      rumbleFilter.connect(bedGain);
      bedGain.connect(layerGain);
      rumble.start();
      nodes.push(rumble, rumbleFilter, bedGain);

      const triggerThunderClap = () => {
        if (!this.ctx || this.ctx.state === 'closed' || !this.layerHandles.has(id)) return;
        const t0 = ctx.currentTime;
        const burst = ctx.createBufferSource();
        burst.buffer = this.getCachedNoiseBuffer(ctx, 'brown');
        burst.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(220, t0);
        filter.frequency.exponentialRampToValueAtTime(58, t0 + 4.8);
        const burstGain = ctx.createGain();
        burstGain.gain.setValueAtTime(0.001, t0);
        burstGain.gain.exponentialRampToValueAtTime(0.95, t0 + 0.45);
        burstGain.gain.exponentialRampToValueAtTime(0.45, t0 + 1.6);
        burstGain.gain.exponentialRampToValueAtTime(0.001, t0 + 5.2);

        burst.connect(filter);
        filter.connect(burstGain);
        burstGain.connect(layerGain);
        burst.onended = () => this.disconnectNodes([burst, filter, burstGain]);
        burst.start(t0);
        burst.stop(t0 + 5.3);
      };
      triggerThunderClap();
      intervals.push(
        window.setInterval(() => {
          if (Math.random() > 0.28) triggerThunderClap();
        }, 7200)
      );
      this.registerHandle(id, stemIndex, layerGain, panner, wetSend, scaleFactor, nodes, intervals);
      return;
    }

    // 4. Pond Tree Frogs
    if (id === 'frogs') {
      const triggerFrogPhrase = () => {
        if (!this.ctx || this.ctx.state === 'closed' || !this.layerHandles.has(id)) return;
        const callCount = Math.random() > 0.45 ? 3 : 2;
        const basePitch = 185 + Math.random() * 55;
        for (let c = 0; c < callCount; c++) {
          const offset = c * 0.24;
          const t0 = ctx.currentTime + offset;
          const osc = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const g = ctx.createGain();

          osc.type = 'sawtooth';
          osc2.type = 'triangle';
          osc.frequency.setValueAtTime(basePitch, t0);
          osc.frequency.exponentialRampToValueAtTime(basePitch * 1.24, t0 + 0.11);
          osc2.frequency.setValueAtTime(basePitch * 2.02, t0);

          filter.type = 'bandpass';
          filter.frequency.value = basePitch * 2.4;
          filter.Q.value = 3.2;

          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.28, t0 + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);

          osc.connect(filter);
          osc2.connect(filter);
          filter.connect(g);
          g.connect(layerGain);
          osc.onended = () => this.disconnectNodes([osc, osc2, filter, g]);
          osc.start(t0);
          osc2.start(t0);
          osc.stop(t0 + 0.18);
          osc2.stop(t0 + 0.18);
        }
      };
      triggerFrogPhrase();
      intervals.push(
        window.setInterval(() => {
          if (Math.random() > 0.22) triggerFrogPhrase();
        }, 3100)
      );
      this.registerHandle(id, stemIndex, layerGain, panner, wetSend, scaleFactor, nodes, intervals);
      return;
    }

    // 5. Night Cricket Chorus
    if (id === 'crickets') {
      const triggerCricketChirp = () => {
        if (!this.ctx || this.ctx.state === 'closed' || !this.layerHandles.has(id)) return;
        const pulses = 3 + Math.floor(Math.random() * 2);
        const carrierHz = 3650 + Math.random() * 350;
        for (let i = 0; i < pulses; i++) {
          const t0 = ctx.currentTime + i * 0.065;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = carrierHz;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.075, t0 + 0.014);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.048);
          osc.connect(g);
          g.connect(layerGain);
          osc.onended = () => this.disconnectNodes([osc, g]);
          osc.start(t0);
          osc.stop(t0 + 0.055);
        }
      };
      triggerCricketChirp();
      intervals.push(
        window.setInterval(() => {
          if (Math.random() > 0.18) triggerCricketChirp();
        }, 1250)
      );
      this.registerHandle(id, stemIndex, layerGain, panner, wetSend, scaleFactor, nodes, intervals);
      return;
    }

    // 6. Distant Woodland Owls
    if (id === 'owls') {
      const triggerOwlCall = () => {
        if (!this.ctx || this.ctx.state === 'closed' || !this.layerHandles.has(id)) return;
        const notes = [
          { delay: 0, startHz: 335, endHz: 310, dur: 0.42 },
          { delay: 0.65, startHz: 325, endHz: 278, dur: 0.85 },
        ];
        for (const n of notes) {
          const t0 = ctx.currentTime + n.delay;
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(n.startHz, t0);
          osc.frequency.exponentialRampToValueAtTime(n.endHz, t0 + n.dur);

          filter.type = 'lowpass';
          filter.frequency.value = 500;

          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.24, t0 + 0.11);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);

          osc.connect(filter);
          filter.connect(g);
          g.connect(layerGain);
          osc.onended = () => this.disconnectNodes([osc, filter, g]);
          osc.start(t0);
          osc.stop(t0 + n.dur + 0.05);
        }
      };
      triggerOwlCall();
      intervals.push(
        window.setInterval(() => {
          if (Math.random() > 0.35) triggerOwlCall();
        }, 8600)
      );
      this.registerHandle(id, stemIndex, layerGain, panner, wetSend, scaleFactor, nodes, intervals);
      return;
    }

    // 7. Hearth Fireplace Embers
    if (id === 'fireplace') {
      const hearth = ctx.createBufferSource();
      hearth.buffer = this.getCachedNoiseBuffer(ctx, 'brown');
      hearth.loop = true;
      const hearthFilter = ctx.createBiquadFilter();
      hearthFilter.type = 'lowpass';
      hearthFilter.frequency.value = 260;
      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.55;
      hearth.connect(hearthFilter);
      hearthFilter.connect(bedGain);
      bedGain.connect(layerGain);
      hearth.start();
      nodes.push(hearth, hearthFilter, bedGain);

      const crackleBuf = this.getCachedNoiseBuffer(ctx, 'crackle');
      const triggerCrackle = () => {
        if (!this.ctx || this.ctx.state === 'closed' || !this.layerHandles.has(id)) return;
        const t0 = ctx.currentTime;
        const pop = ctx.createBufferSource();
        pop.buffer = crackleBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 2200 + Math.random() * 1400;
        hp.Q.value = 2.4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045);
        pop.connect(hp);
        hp.connect(g);
        g.connect(layerGain);
        pop.onended = () => this.disconnectNodes([pop, hp, g]);
        pop.start(t0);
        pop.stop(t0 + 0.05);
      };
      intervals.push(
        window.setInterval(() => {
          if (Math.random() > 0.35) triggerCrackle();
        }, 420)
      );
      this.registerHandle(id, stemIndex, layerGain, panner, wetSend, scaleFactor, nodes, intervals);
      return;
    }

    // 8. Continuous Filtered Nature Stems (rain, ocean, forest, wind, water, night)
    const noise = ctx.createBufferSource();
    noise.buffer = this.getCachedNoiseBuffer(
      ctx,
      id === 'night' || id === 'ocean' ? 'brown' : 'pink'
    );
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    if (id === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 0.55;
    } else if (id === 'ocean') {
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 210;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      nodes.push(lfo, lfoGain);
    } else if (id === 'forest' || id === 'wind') {
      filter.type = 'bandpass';
      filter.frequency.value = id === 'wind' ? 350 : 640;
      filter.Q.value = 0.8;
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.08;
      lfoGain.gain.value = 110;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      nodes.push(lfo, lfoGain);
    } else if (id === 'water') {
      filter.type = 'highpass';
      filter.frequency.value = 650;
    } else {
      filter.type = 'lowpass';
      filter.frequency.value = 230;
    }

    noise.connect(filter);
    filter.connect(layerGain);
    noise.start();
    nodes.push(noise, filter);
    this.registerHandle(id, stemIndex, layerGain, panner, wetSend, scaleFactor, nodes, intervals);
  }

  private spawnPureTone(
    ctx: AudioContext,
    preset: PureTonePreset,
    volume: number,
    stemIndex = 0,
    totalStems = 1
  ): void {
    if (!this.dryBus) return;
    const scaleFactor = 0.17;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)) * scaleFactor, ctx.currentTime, 0.25);

    const { panner, wetSend } = this.connectSpatialLayer(
      ctx,
      '__pureTone__',
      gain,
      stemIndex,
      totalStems,
      0.4
    );

    const primary = ctx.createOscillator();
    primary.type = 'sine';
    primary.frequency.value = preset.hz;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = preset.hz * 0.5;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.22;

    primary.connect(gain);
    sub.connect(subGain);
    subGain.connect(gain);

    primary.start();
    sub.start();
    this.registerHandle('__pureTone__', stemIndex, gain, panner, wetSend, scaleFactor, [primary, sub, subGain], []);
  }

  private spawnBinaural(
    ctx: AudioContext,
    preset: BinauralPreset,
    volume: number,
    monoCompatible: boolean
  ): void {
    if (!this.dryBus) return;
    const scaleFactor = 0.18;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)) * scaleFactor, ctx.currentTime, 0.22);
    // Keep binaural beats cleanly isolated on the dry L/R bus so inter-ear Hz phase stays exact
    gain.connect(this.dryBus);

    if (monoCompatible || typeof ctx.createStereoPanner !== 'function') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = preset.baseHz;
      if (preset.beatHz <= 15) {
        const modGain = ctx.createGain();
        modGain.gain.value = 0.72;
        const lfo = ctx.createOscillator();
        const lfoDepth = ctx.createGain();
        lfo.frequency.value = preset.beatHz;
        lfoDepth.gain.value = 0.22;
        lfo.connect(lfoDepth);
        lfoDepth.connect(modGain.gain);
        osc.connect(modGain);
        modGain.connect(gain);
        osc.start();
        lfo.start();
        this.registerHandle('__binaural__', 0, gain, null, null, scaleFactor, [osc, modGain, lfo, lfoDepth], []);
      } else {
        osc.connect(gain);
        osc.start();
        this.registerHandle('__binaural__', 0, gain, null, null, scaleFactor, [osc], []);
      }
      return;
    }

    const leftOsc = ctx.createOscillator();
    const rightOsc = ctx.createOscillator();
    const leftPan = ctx.createStereoPanner();
    const rightPan = ctx.createStereoPanner();

    leftOsc.type = 'sine';
    rightOsc.type = 'sine';
    leftOsc.frequency.value = preset.baseHz;
    rightOsc.frequency.value = preset.baseHz + preset.beatHz;
    leftPan.pan.value = -1;
    rightPan.pan.value = 1;

    leftOsc.connect(leftPan);
    rightOsc.connect(rightPan);
    leftPan.connect(gain);
    rightPan.connect(gain);

    leftOsc.start();
    rightOsc.start();
    this.registerHandle('__binaural__', 0, gain, null, null, scaleFactor, [leftOsc, rightOsc, leftPan, rightPan], []);
  }
}

function optsOrDefault(id?: SoundSourceId): SoundSourceId {
  return id || 'rain';
}

export const audioEngine = new SanctuaryAudioEngine();
