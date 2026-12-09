import { KokoroTTS } from 'kokoro-js';
import type { VoiceNarratorId } from '../types/wellness';

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

interface WorkerInboundMessage {
  type: 'load' | 'generate';
  requestId?: string;
  text?: string;
  voice?: VoiceNarratorId;
  speed?: number;
}

const workerScope = self as unknown as {
  navigator: Navigator;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  onmessage: ((event: MessageEvent<WorkerInboundMessage>) => void) | null;
};

let ttsInstance: KokoroTTS | null = null;
let loadingPromise: Promise<KokoroTTS> | null = null;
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

async function ensureModelLoaded(): Promise<KokoroTTS> {
  if (ttsInstance) return ttsInstance;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    activeBackend = await detectPreferredDevice();
    workerScope.postMessage({
      type: 'status',
      status: 'loading',
      progress: 5,
      backend: activeBackend,
      detail: `Preparing calm neural voice (${activeBackend.toUpperCase()})...`,
    });

    const loadWithDevice = async (device: 'webgpu' | 'wasm') =>
      KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: 'q8',
        device,
        progress_callback: (info: { status?: string; progress?: number; file?: string }) => {
          const pct = typeof info?.progress === 'number' ? Math.round(info.progress) : undefined;
          if (typeof pct === 'number') {
            workerScope.postMessage({
              type: 'status',
              status: 'loading',
              progress: Math.max(5, Math.min(98, pct)),
              backend: device,
              detail: info.file ? `Caching ${info.file.split('/').pop()}...` : 'Caching calm voice...',
            });
          }
        },
      });

    try {
      ttsInstance = await loadWithDevice(activeBackend);
    } catch (err) {
      if (activeBackend === 'webgpu') {
        activeBackend = 'wasm';
        ttsInstance = await loadWithDevice('wasm');
      } else {
        throw err;
      }
    }

    workerScope.postMessage({
      type: 'status',
      status: 'ready',
      progress: 100,
      backend: activeBackend,
      detail: 'Kokoro-82M neural voice ready offline.',
    });
    return ttsInstance;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

workerScope.onmessage = (event: MessageEvent<WorkerInboundMessage>) => {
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
          detail: err instanceof Error ? err.message : 'Unable to load neural voice model.',
        });
      }
    });
    return;
  }

  if (msg.type === 'generate' && msg.text && msg.requestId) {
    const { requestId, text, voice = 'af_heart', speed = 0.92 } = msg;
    taskChain = taskChain.then(async () => {
      try {
        const model = await ensureModelLoaded();
        const rawAudio = await model.generate(text, { voice, speed });
        const floatCopy = new Float32Array(rawAudio.audio);
        workerScope.postMessage(
          {
            type: 'audio',
            requestId,
            audio: floatCopy,
            samplingRate: rawAudio.sampling_rate || 24000,
          },
          [floatCopy.buffer]
        );
      } catch (err) {
        workerScope.postMessage({
          type: 'audio-error',
          requestId,
          error: err instanceof Error ? err.message : 'Synthesis failed',
        });
      }
    });
  }
};
