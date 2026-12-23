# Offline story engine — Phase 1

## Scope

Baseline commit `8d733f7`. This phase adds evaluation material and a plan. It does not change the production reading engine or publish a deployment.

## Reuse, replace, add

- Reuse the existing parser and worker, daily behavior matrices, chat-mode and Hinglish normalization utilities, scene references, conversation chapters, reading synthesis, storage and timeline rendering.
- Replace the separate paths that can choose evidence from unfiltered messages. Route story candidates through one content classifier before topics, scenes and narrative generation. Keep the full imported chat available in the raw view.
- Replace generic day labels and quote lists with a shared, evidence-linked beat plan and varied deterministic writing. Keep the existing renderer working while moving the new findings into the visible reading.
- Add shared findings, conversation splitting, multi-intent tagging, sequence events, per-chat topic and mood baselines, a quote checker, memory and recurring patterns. Add local correction controls and storage in the later phases.
- Evaluate a compact classifier only after checking dataset licensing and independent labels. Rules remain the fallback.

## Baseline

Run `node scripts/baseline-offline-story.mjs`. It evaluates only the ten development days in the new fictional set. The five final days are never passed to the engine by this script.

| Measure | Before Phase 1 | After Phase 1 |
| --- | --- | --- |
| Referenced quote text, sender and time correct | 38/38 | 38/38 |
| Labelled noise used as evidence | 7/8 | 7/8 |
| Classifier false-drop rate | Not measurable | Not measurable |
| Human writing rubric | Not scored | Not scored |

The production engine is unchanged. Evidence counts are unique referenced message IDs per day across the summary, perspectives, takeaways and moments. Exact copying alone does not establish that a message belongs in a story. The baseline has no separate content-classification decision, so a false-drop rate, event precision/recall, intent F1 and sentiment F1 cannot yet be reported. Topic relevance and the 12-point writing rubric require independent human review.

## Three development examples

These are fictional outputs of the current engine, shown to illustrate its limits.

### friends-06

- Headline: Brief exchange · errands & deliveries
- Summary: A possible plan took shape. A wrote at 14:08, “Then let’s meet at the indoor market.”
- The conversation began with a picnic suggestion, rain prompted a change to an indoor market, and the headline misses that turn.

### work-07

- Headline: Sprint notes & task triage
- Summary: A wrote at 14:00, “I’m stuck on the chart labels.” B wrote at 14:04, “Send the column names and I can help.”
- A perspective also quotes the group-name change, and B's perspective quotes a forwarded offer. Both are labelled noise in the fixture. This is a failing example.

### group-06

- Headline: Chai, snacks & lunch chat
- Summary: A asked at 14:00, “Lunch at twelve in the courtyard?” B wrote at 14:04, “I have class until one.”
- The group perspectives also quote a photo notice, a link and a theme-change notice. The actual discussion settled on 1:15.

## Fictional set

`tests/fixtures/offline-story-phase1.json` contains 45 fictional days, with 30 training, 10 development and 5 final examples. Training and development have message labels, day events and topics. The final examples have no labels. They should be independently labelled or checked before evaluating the final set. The synthetic labels are provisional and cannot establish real-world quality.

## Legacy import fields

The HTML import compatibility path in `src/parser.js` recognizes `samah_total` and `samah_text`. The current neutral fields are `partner_total` and `partner_text`. Keep the old keys as read-only import aliases and write only the neutral keys. Do not remove compatibility for older exports.

## Next approval

Phase 2 adds the content classifier and its tests, shared findings, normalization, splitting and rule-based tags. Review the baseline and independently label the final split before final evaluation. Do not tune against that split.
