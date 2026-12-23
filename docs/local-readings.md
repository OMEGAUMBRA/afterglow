# Personal readings

Afterglow creates source-linked daily readings immediately in the browser. The reading follows selected exchanges in time order, identifies speakers and opens surrounding messages when a reference is selected. Archive statistics remain available in a collapsed section.

## Optional on-device writing

On the Timeline, choose an available model and select **Try one day** before writing the remaining days. Chrome's built-in model is available only on eligible devices and browsers. The WebGPU option uses Qwen 2.5 1.5B through WebLLM. Its initial download is roughly 1 GB or more and needs sufficient device memory. Runtime and model assets come from esm.run, Hugging Face and GitHub. Generation happens on the device. No inference server or API key is required.

The model writes short exchange descriptions and individual perspectives. Afterglow checks text against its linked messages for speaker ownership, numeric details, some unsupported claims and source overlap. Accepted passages are combined with source-linked wording. These checks are heuristic and cannot prove semantic accuracy. Rejected drafts leave existing readings in place. Stop cancels generation. Completed readings are saved to browser storage where available.

The fictional story example includes one clearly labeled hand-written reading to demonstrate the intended presentation. It is an editorial example, not model output.

## Validation

Run `npm test` for regression tests. The WebGPU integration was tested on the fictional story in the preview browser. The model downloaded and generated passages, and the source checks rejected some incorrect drafts. The resulting reading combines model-assisted and rule-based passages. A single fictional test does not establish quality across real chats, devices or languages. The larger structured-draft experiment produced unreliable speaker attribution, so the interface uses smaller writing tasks.

The evaluation scripts in `docs/reading-evaluation.md` provide additional fictional cases for review. Review actual prose against the source before relying on any interpretation.
