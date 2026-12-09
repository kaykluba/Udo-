import { pipeline } from '@huggingface/transformers';

const WHISPER_MODEL_ID = 'Xenova/whisper-tiny.en';

interface AsrInboundMessage {
  type: 'load' | 'transcribe';
  requestId?: string;
  audio?: Float32Array;
}

type AsrTranscriber = (
  audio: Float32Array,
  options?: { chunk_length_s?: number; stride_length_s?: number }
) => Promise<{ text?: string } | Array<{ text?: string }>>;

const workerScope = self as unknown as {
  navigator: Navigator;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  onmessage: ((event: MessageEvent<AsrInboundMessage>) => void) | null;
};

let transcriberInstance: AsrTranscriber | null = null;
let loadingPromise: Promise<AsrTranscriber> | null = null;
let activeBackend: 'webgpu' | 'wasm' = 'wasm';
let taskChain: Promise<void> = Promise.resolve();

async function detectPreferredDevice(): Promise<'webgpu' | 'wasm'> {
  try {
    const nav = workerScope.navigator as Navigator & {
      gpu?: { requestAdapter?: () => Promise<unknown | null> };
    };
    if (nav?.gpu && typeof nav.gpu.requestAdapter === 'function') {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return 'webgpu';
    }
  } catch {
    // Fallback to WASM
  }
  return 'wasm';
}

async function ensureModelLoaded(): Promise<AsrTranscriber> {
  if (transcriberInstance) return transcriberInstance;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    activeBackend = await detectPreferredDevice();
    workerScope.postMessage({
      type: 'status',
      status: 'loading',
      progress: 8,
      backend: activeBackend,
      detail: `Downloading offline speech model (${activeBackend.toUpperCase()})...`,
    });

    const loadPipeline = async (device: 'webgpu' | 'wasm') => {
      const pipe = await pipeline('automatic-speech-recognition', WHISPER_MODEL_ID, {
        dtype: 'q8',
        device,
        progress_callback: (rawInfo: unknown) => {
          const info = rawInfo as { progress?: unknown; file?: unknown } | undefined;
          const pct = typeof info?.progress === 'number' ? Math.round(info.progress) : undefined;
          const fileName = typeof info?.file === 'string' ? info.file.split('/').pop() : undefined;
          if (typeof pct === 'number') {
            workerScope.postMessage({
              type: 'status',
              status: 'loading',
              progress: Math.max(8, Math.min(98, pct)),
              backend: device,
              detail: fileName
                ? `Caching ${fileName}...`
                : 'Caching offline speech model...',
            });
          }
        },
      });
      return pipe as unknown as AsrTranscriber;
    };

    try {
      transcriberInstance = await loadPipeline(activeBackend);
    } catch (err) {
      if (activeBackend === 'webgpu') {
        activeBackend = 'wasm';
        transcriberInstance = await loadPipeline('wasm');
      } else {
        throw err;
      }
    }

    workerScope.postMessage({
      type: 'status',
      status: 'ready',
      progress: 100,
      backend: activeBackend,
      detail: 'Offline Whisper dictation ready — 100% private on device.',
    });
    return transcriberInstance;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

workerScope.onmessage = (event: MessageEvent<AsrInboundMessage>) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === 'load') {
    taskChain = taskChain.then(async () => {
      try {
        await ensureModelLoaded();
      } catch (err) {
        workerScope.postMessage({
          type: 'status',
          status: 'error',
          progress: 0,
          backend: 'wasm',
          detail:
            err instanceof Error
              ? err.message
              : 'Offline voice model unavailable — connect once to cache.',
        });
      }
    });
    return;
  }

  if (msg.type === 'transcribe' && msg.audio && msg.requestId) {
    const { requestId, audio } = msg;
    taskChain = taskChain.then(async () => {
      try {
        const asr = await ensureModelLoaded();
        const result = await asr(audio, {
          chunk_length_s: 25,
          stride_length_s: 4,
        });
        const text = Array.isArray(result)
          ? result.map((r) => r.text || '').join(' ').trim()
          : (result?.text || '').trim();
        workerScope.postMessage({
          type: 'transcript',
          requestId,
          text,
        });
      } catch (err) {
        workerScope.postMessage({
          type: 'transcript-error',
          requestId,
          error: err instanceof Error ? err.message : 'Unable to transcribe audio offline.',
        });
      }
    });
  }
};
