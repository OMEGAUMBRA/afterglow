# Offline story engine — Phase 2

## Changes

The shared content pipeline separates conversation from app notices, media, links, reactions, forwarded promotions, sensitive notices and incomplete fragments. It preserves the original import and assigns stable source IDs to story candidates. Conversation boundaries use elapsed time and a chat-specific gap estimate, including across midnight. The existing Hinglish token normalizer supports multi-intent and cautious sentiment tags.

Daily analysis, topics, chapters, quiz inputs and optional on-device reading now receive filtered conversational text. Days with only shared items or notices remain visible without a conversation score. Older saved archives with source messages are rebuilt on opening. Previously generated local-model readings are retained in the saved day data.

The default daily view now presents connected, chronological passages with source links. Repeated messages and incomplete fragments are suppressed. Related turns are grouped using timing, shared terms and limited topic cues. The reading and day details are visible without opening a dropdown.

## Development results

Run `node scripts/evaluate-story-phase2.mjs` and `node scripts/baseline-offline-story.mjs`. Both evaluate the ten fictional development days only. The final split remains unused.

| Measure | Phase 1 baseline | Phase 2 |
| --- | --- | --- |
| Labelled noise used as evidence | 7/8 | 0/8 |
| Conversation messages dropped | Not measurable | 0/31 |
| Referenced source fidelity | 38/38 | 26/26 |
| Primary intent present in predicted tags | Not measured | 21/31 |
| Exact sentiment label | Not measured | 13/31 |

Intent coverage compares a single fixture label with a set of predicted tags. It is not multi-label F1. The sentiment result is weak, particularly for jokes, gratitude and context-dependent positive statements. The small synthetic set cannot establish performance on real chats. Human review of writing quality is still needed.

## Development examples

- **friends-06** — A asked about a picnic at the lake tomorrow. B replied that the forecast says rain. A suggested meeting at the indoor market.
- **family-06** — B thanked A for the birthday card. A said they drew the mountains themselves. B said they were keeping it on the shelf.
- **work-06** — B said that the printer ate page two again. B said they would print it upstairs.

The work example still misses the joke between the printer messages. The rules can connect explicit details, but they cannot reliably infer implied meaning, resolve every pronoun or interpret sarcasm. Sparse or unrelated messages can produce a short reading. The next phase should improve event and topic reasoning and evaluate passages with independent human ratings.

## Verification

The content and reading test selection passed 81 tests. A local browser preview was checked using the fictional sample chat. The final test split was not evaluated. Phase 3 and deployment to the main branch remain subject to review.
