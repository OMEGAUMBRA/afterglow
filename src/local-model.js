// Optional, explicitly started on-device generation. No remote inference endpoints.
export const LOCAL_MODEL_INFO = Object.freeze({
  chrome: Object.freeze({ label: 'Chrome built-in model', download: 'Chrome manages the model download and device eligibility.' }),
  webllm: Object.freeze({ label: 'Qwen 2.5 1.5B Instruct', download: 'Downloads the model and runtime to this browser. The model is roughly 1 GB or more.', runtime: '0.2.89', model: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC', revision: 'a822ee410075710c9673005eafa017b90136b85d' })
});

function abortError() {
  return new DOMException('Local generation was cancelled.', 'AbortError');
}

function checkSignal(signal) {
  if (signal?.aborted) throw abortError();
}

function withAbort(promise, signal) {
  if (!signal) return Promise.resolve(promise);
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise((resolve, reject) => {
    const abort = () => { cleanup(); reject(abortError()); };
    const cleanup = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort, { once: true });
    Promise.resolve(promise).then(value => { cleanup(); resolve(value); }, error => { cleanup(); reject(error); });
  });
}

function combineSignals(signals) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const inputs = signals.filter(Boolean);
  for (const signal of inputs) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', abort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup() { for (const signal of inputs) signal.removeEventListener('abort', abort); }
  };
}

function report(callback, progress, text) {
  if (typeof callback === 'function') {
    try { callback({ progress: Math.max(0, Math.min(1, Number(progress) || 0)), text: String(text || '') }); } catch {}
  }
}

export async function getLocalModelCapabilities(environment = globalThis) {
  let chrome = 'unavailable';
  let webllm = false;
  await Promise.all([
    (async () => {
      try {
        const api = environment.LanguageModel;
        if (!api?.availability || !api?.create) return;
        const availability = await api.availability();
        if (['available', 'downloadable', 'downloading', 'unavailable'].includes(availability)) chrome = availability;
      } catch {}
    })(),
    (async () => {
      try {
        if (!environment.Worker || !environment.navigator?.gpu?.requestAdapter) return;
        webllm = Boolean(await environment.navigator.gpu.requestAdapter());
      } catch {}
    })()
  ]);
  return { chrome, webllm };
}

async function createChromeModel({ environment, onProgress, signal }) {
  const api = environment.LanguageModel;
  if (!api?.create || !api?.availability) throw new Error('Chrome built-in model is unavailable.');
  const availability = await withAbort(api.availability(), signal);
  if (!['available', 'downloadable', 'downloading'].includes(availability)) throw new Error('Chrome built-in model is unavailable.');
  checkSignal(signal);
  let abandoned = false;
  const creation = Promise.resolve(api.create({
    signal,
    monitor(monitor) {
      monitor.addEventListener('downloadprogress', event => {
        const total = event.total || 1;
        report(onProgress, event.loaded / total, 'Downloading Chrome model');
      });
    }
  })).then(session => {
    if (abandoned || signal?.aborted) { session.destroy(); throw abortError(); }
    return session;
  });
  let base;
  try { base = await withAbort(creation, signal); } catch (error) { abandoned = true; throw error; }
  let disposed = false;
  let busy = false;
  const lifetime = new AbortController();
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    lifetime.abort();
    base.destroy();
    signal?.removeEventListener('abort', dispose);
  };
  signal?.addEventListener('abort', dispose, { once: true });
  return {
    provider: 'chrome',
    async generate(prompt, options = {}) {
      checkSignal(signal);
      checkSignal(options.signal);
      if (disposed) throw new Error('Local model has been disposed.');
      if (busy) throw new Error('A generation is already running.');
      busy = true;
      let session;
      const combined = combineSignals([lifetime.signal, options.signal]);
      try {
        // Clone so each reading starts with a fresh context.
        const cloning = Promise.resolve(base.clone({ signal: combined.signal })).then(clone => {
          if (disposed || combined.signal.aborted) { clone.destroy(); throw abortError(); }
          return clone;
        });
        session = await withAbort(cloning, combined.signal);
        const text = await withAbort(session.prompt(String(prompt), { signal: combined.signal }), combined.signal);
        return String(text);
      } finally {
        session?.destroy();
        combined.cleanup();
        busy = false;
      }
    },
    dispose
  };
}

function createWebLLMModel({ environment, onProgress, signal }) {
  if (!environment.Worker) return Promise.reject(new Error('Web workers are unavailable.'));
  checkSignal(signal);
  const worker = new environment.Worker(new URL('./local-model-worker.js?v=136', import.meta.url), { type: 'module' });
  let disposed = false;
  let nextId = 0;
  const pending = new Map();
  const dispose = (error = abortError()) => {
    if (disposed) return;
    disposed = true;
    worker.terminate();
    signal?.removeEventListener('abort', abort);
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  };
  const abort = () => dispose();
  signal?.addEventListener('abort', abort, { once: true });
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress') { report(onProgress, data.progress, data.text); return; }
    const request = pending.get(data.id);
    if (!request) return;
    pending.delete(data.id);
    if (data.error) request.reject(new Error(data.error));
    else request.resolve(data.value);
  };
  worker.onerror = () => dispose(new Error('Local model worker failed.'));
  function request(type, payload, requestSignal) {
    if (disposed) return Promise.reject(new Error('Local model has been disposed.'));
    if (requestSignal?.aborted) { dispose(); return Promise.reject(abortError()); }
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const cleanup = () => requestSignal?.removeEventListener('abort', cancel);
      const cancel = () => dispose();
      pending.set(id, {
        resolve(value) { cleanup(); resolve(value); },
        reject(error) { cleanup(); reject(error); }
      });
      requestSignal?.addEventListener('abort', cancel, { once: true });
      try { worker.postMessage({ id, type, ...payload }); } catch (error) { dispose(error); }
    });
  }
  return request('init', {}).then(() => ({
    provider: 'webllm',
    generate(prompt, options = {}) {
      const maxTokens = Math.max(1, Math.min(2048, Math.floor(Number(options.maxTokens) || 512)));
      return request('generate', { prompt: String(prompt), maxTokens }, options.signal);
    },
    dispose() { dispose(); }
  }), error => { dispose(); throw error; });
}

export async function createLocalModel({ provider, onProgress, signal, environment = globalThis } = {}) {
  checkSignal(signal);
  if (provider === 'chrome') return createChromeModel({ environment, onProgress, signal });
  if (provider === 'webllm') return createWebLLMModel({ environment, onProgress, signal });
  throw new Error('Select a local model provider explicitly.');
}
