# Reading quality evaluation

The reference is the structure of the user's personal AI-written readings: a chronological account, distinct speaker perspectives, specific quoted moments, takeaways, and a verdict backed by recurring evidence. All evaluation conversations here are fictional. No personal chats or screenshots are included.

## Run

Run `npm test` for regression checks and `node scripts/evaluate-readings.mjs` for baseline structural results. To compare generated readings, pass a JSON file keyed by fixture ID to the script. Each value uses `{ summary, sections: [{ text, quotes: [{ sender, time, text, idx }] }], verdict: { title, text } }`. The `idx` is the zero-based index in that fixture's messages. Keep model outputs local.

## Review

Read the messages before the generated text. Score each dimension from 0 to 2.

| Dimension | 0 | 1 | 2 |
| --- | --- | --- | --- |
| Specificity | Generic labels | Some concrete details | Names, topics and precise moments make the story identifiable |
| Chronology | Events reversed or invented | Partial sequence | Clearly connects the actual sequence |
| Perspectives | Invented feelings or motives | One side adequately represented | Both speakers represented through their own words |
| Evidence | Unsupported claims or fabricated quotes | Mostly supported | Every substantive claim has nearby matching evidence |
| Judgment | Confident diagnosis or assumed relationship | Some overinterpretation | Separates observation from uncertainty |
| Verdict | Generic or based on one moment | Some support | Recurring pattern and counterexamples considered |

Compare baseline and generated versions blind where possible. Review English and Hinglish separately. Check the sparse, unrelated, and repair examples for false implications. An apology does not prove forgiveness.

The script reports exact quote fidelity, chronological ordering, anchor coverage, and coverage of annotated event groups. An event counts as represented if any associated source message is quoted. Keyword flags are prompts for review, including possible negated mentions. These mechanical checks cannot establish semantic truth, emotional insight, or overall quality. A high score does not replace human review.

## Synthesis comparison

Run `node scripts/evaluate-synthesis.mjs` to compare the original scene baseline with the local-rule fallback on every fictional case. The script can take a JSON file keyed by fixture ID containing raw model JSON objects or JSON strings. It validates each response against the exact packet before scoring. Rejected or missing responses are reported explicitly. Model generation is a separate step and these tests do not claim to benchmark an actual model.

The verdict regression cases in `tests/fixtures/verdict-quality.json` cover a recurring shared topic, a one-sided topic, and a third speaker's topic. They check title specificity and dated source evidence. Review the resulting prose manually for meaningful interpretation and unsupported inference.
