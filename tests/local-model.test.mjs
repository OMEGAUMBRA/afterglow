import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalModel, getLocalModelCapabilities, LOCAL_MODEL_INFO } from '../src/local-model.js';

function deferred() {
  let resolve, reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
}

test('capabilities tolerate missing and failing APIs', async () => {
  assert.deepEqual(await getLocalModelCapabilities({}), { chrome: 'unavailable', webllm: false });
  assert.deepEqual(await getLocalModelCapabilities({
    LanguageModel: { availability() { throw Error('unsupported'); }, create() {} },
    Worker: class {}, navigator: { gpu: { requestAdapter() { throw Error('unsupported'); } } }
  }), { chrome: 'unavailable', webllm: false });
  assert.deepEqual(await getLocalModelCapabilities({
    LanguageModel: { availability: async () => 'downloadable', create() {} },
    Worker: class {}, navigator: { gpu: { requestAdapter: async () => ({}) } }
  }), { chrome: 'downloadable', webllm: true });
  await assert.rejects(createLocalModel({ provider: 'unknown' }), /Select/);
  await assert.rejects(createLocalModel({ provider: 'chrome', environment: {} }), /unavailable/);
  assert.equal(LOCAL_MODEL_INFO.webllm.runtime, '0.2.89');
  assert.match(LOCAL_MODEL_INFO.webllm.revision, /^[0-9a-f]{40}$/);
});

test('Chrome uses isolated sessions and disposes resources', async () => {
  const events = [];
  const base = {
    async clone() {
      events.push('clone');
      return { async prompt(p) { return 'read: ' + p; }, destroy() { events.push('clone destroyed'); } };
    },
    destroy() { events.push('base destroyed'); }
  };
  let progress;
  const environment = { LanguageModel: {
    availability: async () => 'available',
    async create(options) {
      options.monitor({ addEventListener(_, callback) { callback({ loaded: 3, total: 4 }); } });
      return base;
    }
  } };
  const model = await createLocalModel({ provider: 'chrome', environment, onProgress: p => { progress = p; } });
  assert.equal(progress.progress, 0.75);
  assert.equal(await model.generate('one'), 'read: one');
  assert.equal(await model.generate('two'), 'read: two');
  model.dispose(); model.dispose();
  assert.deepEqual(events, ['clone', 'clone destroyed', 'clone', 'clone destroyed', 'base destroyed']);
  await assert.rejects(model.generate('three'), /disposed/);
});

test('Chrome cancellation during creation destroys late session', async () => {
  const created = deferred();
  const controller = new AbortController();
  let destroyed = 0;
  const model = createLocalModel({ provider: 'chrome', signal: controller.signal, environment: {
    LanguageModel: { availability: async () => 'downloadable', create: () => created.promise }
  } });
  await new Promise(resolve => setImmediate(resolve));
  controller.abort();
  await assert.rejects(model, { name: 'AbortError' });
  created.resolve({ destroy() { destroyed++; } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(destroyed, 1);
});

test('Chrome dispose cancels an in-flight prompt', async () => {
  const prompt = deferred();
  let destroyed = 0;
  const model = await createLocalModel({ provider: 'chrome', environment: {
    LanguageModel: {
      availability: async () => 'available',
      create: async () => ({
        clone: async () => ({ prompt: () => prompt.promise, destroy() { destroyed++; } }),
        destroy() { destroyed++; }
      })
    }
  } });
  const generation = model.generate('private');
  await new Promise(resolve => setImmediate(resolve));
  model.dispose();
  await assert.rejects(generation, { name: 'AbortError' });
  assert.equal(destroyed, 2);
});

test('WebLLM initializes in worker and cancellation terminates it', async () => {
  let worker;
  class Worker {
    constructor() { worker = this; this.terminated = false; }
    postMessage(message) {
      if (message.type === 'init') queueMicrotask(() => {
        this.onmessage({ data: { type: 'progress', progress: 0.5, text: 'loading' } });
        this.onmessage({ data: { id: message.id, value: true } });
      });
    }
    terminate() { this.terminated = true; }
  }
  let progress;
  const model = await createLocalModel({ provider: 'webllm', environment: { Worker }, onProgress: p => { progress = p; } });
  assert.equal(progress.progress, 0.5);
  const controller = new AbortController();
  const generation = model.generate('private', { signal: controller.signal });
  controller.abort();
  await assert.rejects(generation, { name: 'AbortError' });
  assert.equal(worker.terminated, true);
  model.dispose();
});

test('WebLLM initialization errors terminate worker', async () => {
  let worker;
  class Worker {
    constructor() { worker = this; }
    postMessage(message) { queueMicrotask(() => this.onmessage({ data: { id: message.id, error: 'unsupported GPU' } })); }
    terminate() { this.terminated = true; }
  }
  await assert.rejects(createLocalModel({ provider: 'webllm', environment: { Worker } }), /unsupported GPU/);
  assert.equal(worker.terminated, true);
});
