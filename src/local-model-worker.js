// This worker loads only after the user explicitly selects the WebLLM option.
// Model weights and runtime are downloaded as static assets. Prompts stay here.
const MODEL = 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC';
const REVISION = 'a822ee410075710c9673005eafa017b90136b85d';
let engine;
let generating = false;

async function initialize() {
  const webllm = await import('https://esm.run/@mlc-ai/web-llm@0.2.89');
  const entry = webllm.prebuiltAppConfig.model_list.find(item => item.model_id === MODEL);
  if (!entry) throw new Error('Pinned model is unavailable in this runtime.');
  const model = 'https://huggingface.co/mlc-ai/' + MODEL + '/resolve/' + REVISION + '/';
  engine = await webllm.CreateMLCEngine(MODEL, {
    appConfig: { model_list: [{ ...entry, model }], cacheBackend: 'cache' },
    initProgressCallback: report => self.postMessage({ type: 'progress', progress: report.progress, text: report.text })
  });
}

self.onmessage = async ({ data }) => {
  const { id, type } = data;
  try {
    if (type === 'init') {
      await initialize();
      self.postMessage({ id, value: true });
    } else if (type === 'generate') {
      if (!engine) throw new Error('Local model is not ready.');
      if (generating) throw new Error('A generation is already running.');
      generating = true;
      try {
        const result = await engine.chat.completions.create({
          messages: [{ role: 'user', content: data.prompt }],
          temperature: 0.35,
          max_tokens: data.maxTokens,
          stream: false
        });
        self.postMessage({ id, value: result.choices?.[0]?.message?.content || '' });
      } finally { generating = false; }
    } else throw new Error('Unknown local model operation.');
  } catch (error) {
    self.postMessage({ id, error: error?.message || 'Local model failed.' });
  }
};
