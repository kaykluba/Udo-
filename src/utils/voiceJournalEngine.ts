export type OfflineAsrStatus = 'idle' | 'loading' | 'ready' | 'transcribing' | 'error';

export interface OfflineAsrSnapshot {
  status: OfflineAsrStatus;
  progress: number;
  detail: string;
  backend: 'webgpu' | 'wasm';
}

const DB_NAME = 'udo_voice_memos_db';
const STORE_NAME = 'memos';
const DB_VERSION = 1;

function openMemoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open voice memo DB'));
  });
}

export async function saveVoiceMemo(id: string, blob: Blob): Promise<void> {
  const db = await openMemoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed saving voice memo'));
  });
}

export async function getVoiceMemoBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openMemoDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteVoiceMemo(id: string): Promise<void> {
  try {
    const db = await openMemoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore cleanup errors
  }
}

export async function decodeAudioBlobTo16kMono(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx({ sampleRate: 16000 });
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * 16000)), 16000);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    return new Float32Array(rendered.getChannelData(0));
  } finally {
    void ctx.close();
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function createBrowserSpeechRecognizer(): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  try {
    const instance = new Ctor();
    instance.continuous = true;
    instance.interimResults = true;
    instance.lang = 'en-US';
    return instance;
  } catch {
    return null;
  }
}

class OfflineVoiceJournalEngine {
  private worker: Worker | null = null;
  private snapshot: OfflineAsrSnapshot = {
    status: 'idle',
    progress: 0,
    detail: 'Optional ~40 MB on-device Whisper speech model (stays private on your device).',
    backend: 'wasm',
  };
  private listeners = new Set<(snap: OfflineAsrSnapshot) => void>();
  private pendingRequests = new Map<
    string,
    { resolve: (text: string) => void; reject: (err: Error) => void }
  >();

  public getStatus(): OfflineAsrSnapshot {
    return { ...this.snapshot };
  }

  public subscribe(listener: (snap: OfflineAsrSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private updateStatus(partial: Partial<OfflineAsrSnapshot>) {
    this.snapshot = { ...this.snapshot, ...partial };
    const copy = this.getStatus();
    this.listeners.forEach((fn) => fn(copy));
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('./asr.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<{
      type: string;
      status?: OfflineAsrStatus;
      progress?: number;
      backend?: 'webgpu' | 'wasm';
      detail?: string;
      requestId?: string;
      text?: string;
      error?: string;
    }>) => {
      const msg = event.data;
      if (!msg) return;

      if (msg.type === 'status') {
        this.updateStatus({
          status: msg.status || 'idle',
          progress: typeof msg.progress === 'number' ? msg.progress : this.snapshot.progress,
          backend: msg.backend || this.snapshot.backend,
          detail: msg.detail || this.snapshot.detail,
        });
        return;
      }

      if (msg.type === 'transcript' && msg.requestId) {
        const pending = this.pendingRequests.get(msg.requestId);
        if (pending) {
          this.pendingRequests.delete(msg.requestId);
          pending.resolve(msg.text || '');
        }
        this.updateStatus({
          status: 'ready',
          progress: 100,
          detail: 'Offline Whisper dictation ready — 100% private on device.',
        });
        return;
      }

      if (msg.type === 'transcript-error' && msg.requestId) {
        const pending = this.pendingRequests.get(msg.requestId);
        if (pending) {
          this.pendingRequests.delete(msg.requestId);
          pending.reject(new Error(msg.error || 'Offline transcription failed'));
        }
        this.updateStatus({
          status: 'error',
          detail: msg.error || 'Offline transcription failed.',
        });
      }
    };
    this.worker = worker;
    return worker;
  }

  public preloadOfflineModel() {
    if (this.snapshot.status === 'ready' || this.snapshot.status === 'loading') return;
    const worker = this.ensureWorker();
    this.updateStatus({
      status: 'loading',
      progress: 4,
      detail: 'Preparing offline Whisper speech model...',
    });
    worker.postMessage({ type: 'load' });
  }

  public async transcribeBlobOffline(blob: Blob): Promise<string> {
    const worker = this.ensureWorker();
    this.updateStatus({
      status: 'transcribing',
      detail: 'Converting voice memo into text privately on your device...',
    });
    const audio = await decodeAudioBlobTo16kMono(blob);
    const requestId = `asr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    return new Promise<string>((resolve, reject) => {
      this.pendingRequests.set(requestId, { resolve, reject });
      worker.postMessage({ type: 'transcribe', requestId, audio }, [audio.buffer]);
    });
  }
}

export const voiceJournalEngine = new OfflineVoiceJournalEngine();
