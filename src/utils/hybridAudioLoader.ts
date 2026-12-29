import { SoundSourceId } from '../types/wellness';

export interface HybridInstrumentSampleSpec {
  url: string;
  /** Fundamental pitch (Hz) of the recorded one-shot sample so Web Audio can pitch-shift cleanly. */
  rootHz: number;
}

export interface HybridAudioManifest {
  loops?: Partial<Record<SoundSourceId, string>>;
  /** Optional CC0 single-note acoustic instrument samples (e.g. NeoSoundFonts kalimba/flute). */
  instruments?: Partial<Record<SoundSourceId, HybridInstrumentSampleSpec>>;
}

/**
 * Hybrid Audio Loader (Loops + Optional CC0 One-Shot Instruments)
 *
 * Allows Udo to seamlessly pair real recorded CC0 field-recording loops
 * and acoustic instrument samples (placed in `public/audio/` with `manifest.json`)
 * alongside the live unified Web Audio synthesis engine.
 *
 * Safe by design:
 * - Probes `/audio/manifest.json` at most once per session (never spams 404s).
 * - If no external recordings are installed, falls back instantaneously to
 *   the studio procedural DSP engine with zero errors or console noise.
 */
class HybridAudioLoader {
  private manifestLoaded = false;
  private manifestPromise: Promise<HybridAudioManifest | null> | null = null;
  private manifest: HybridAudioManifest | null = null;
  private decodedCache = new Map<string, AudioBuffer>();
  private customUrls = new Map<SoundSourceId, string>();
  private pendingDecode = new Map<string, Promise<AudioBuffer | null>>();

  public registerCustomLoopUrl(id: SoundSourceId, url: string): void {
    this.customUrls.set(id, url);
    this.decodedCache.delete(`loop::${id}`);
  }

  public clearCustomLoop(id: SoundSourceId): void {
    this.customUrls.delete(id);
    this.decodedCache.delete(`loop::${id}`);
  }

  private async ensureManifest(): Promise<HybridAudioManifest | null> {
    if (this.manifestLoaded) return this.manifest;
    if (this.manifestPromise) return this.manifestPromise;

    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      this.manifestLoaded = true;
      return null;
    }

    this.manifestPromise = fetch('/audio/manifest.json', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        const json = (await res.json()) as HybridAudioManifest;
        return json && typeof json === 'object' ? json : null;
      })
      .catch(() => null)
      .then((data) => {
        this.manifest = data;
        this.manifestLoaded = true;
        return data;
      });

    return this.manifestPromise;
  }

  private async decodeFromUrl(
    ctx: AudioContext,
    cacheKey: string,
    url: string
  ): Promise<AudioBuffer | null> {
    const cached = this.decodedCache.get(cacheKey);
    if (cached && cached.sampleRate === ctx.sampleRate) {
      return cached;
    }
    const existing = this.pendingDecode.get(cacheKey);
    if (existing) return existing;

    const job = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const raw = await res.arrayBuffer();
        const buffer = await ctx.decodeAudioData(raw.slice(0));
        this.decodedCache.set(cacheKey, buffer);
        return buffer;
      } catch {
        return null;
      } finally {
        this.pendingDecode.delete(cacheKey);
      }
    })();
    this.pendingDecode.set(cacheKey, job);
    return job;
  }

  public async getLoopBuffer(
    ctx: AudioContext,
    id: SoundSourceId
  ): Promise<AudioBuffer | null> {
    const customUrl = this.customUrls.get(id);
    let url = customUrl;
    if (!url) {
      const manifest = await this.ensureManifest();
      url = manifest?.loops?.[id];
    }
    if (!url) return null;
    return this.decodeFromUrl(ctx, `loop::${id}`, url);
  }

  /**
   * Synchronous cache read so the sample-accurate song scheduler can trigger
   * real CC0 acoustic one-shot samples immediately with zero async jitter.
   */
  public getCachedInstrumentSample(
    ctx: AudioContext,
    id: SoundSourceId
  ): { buffer: AudioBuffer; rootHz: number } | null {
    const spec = this.manifest?.instruments?.[id];
    const buffer = this.decodedCache.get(`inst::${id}`);
    if (!spec || !buffer || buffer.sampleRate !== ctx.sampleRate) return null;
    return { buffer, rootHz: spec.rootHz > 40 ? spec.rootHz : 261.63 };
  }

  public async preloadInstrumentSample(
    ctx: AudioContext,
    id: SoundSourceId
  ): Promise<void> {
    const manifest = await this.ensureManifest();
    const spec = manifest?.instruments?.[id];
    if (!spec?.url) return;
    await this.decodeFromUrl(ctx, `inst::${id}`, spec.url);
  }
}

export const hybridAudioLoader = new HybridAudioLoader();
