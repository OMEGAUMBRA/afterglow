# Afterglow Psychology & Behavioral Analysis Knowledge Base

> Grounded reference compiled from peer-reviewed behavioral linguistics, intelligence interviewing, and clinical relationship science. Afterglow's local engine ([psych-engine.js](../src/psych-engine.js)) maps observable text patterns directly to these frameworks—never clinical diagnosis, never fabricated quotes.

---

## 1. Linguistic & Forensic Text Signals (Pennebaker & FBI Statement Analysis)

### 1.1 Pronoun & Shared-Identity Shifts (`we/us/our` vs. `I/me/my`)
- **Source:** James W. Pennebaker, *The Secret Life of Pronouns* (2011); Newman, Pennebaker, Berry & Richards, *"Lying Words: Predicting Deception"* (UT Austin / Stanford).
- **Observable Chat Signal:** Rate of first-person plural pronouns (`we, us, our, let's`) vs. singular self-focus (`I, me, my`) across time. Drops in `"we"` framing or sudden shifts in self-references often reflect psychological distancing or emotional self-protection.
- **What Helps:** Shift back to collaborative framing when discussing shared friction (*"how should we handle this?"* instead of *"you never / I always"*).

### 1.2 Language Style Matching (LSM / Conversational Sync)
- **Source:** Ireland, Slatcher, Eastwick, Scissors, Finkel & Pennebaker (2010), *"Language Style Matching Predicts Relationship Initiation and Stability"*, *Psychological Science*.
- **Observable Chat Signal:** Degree to which two people mirror each other's **function words, message length, question rate, and emoji rhythm** (`0–100%`). Sharp drops in LSM between active windows mark unilateral withdrawal or low engagement.
- **What Helps:** Match energy intentionally during key check-ins—briefly echoing the other person's tone and length signals attentiveness.

### 1.3 Cognitive Complexity (`but, except, although, because`)
- **Source:** Newman & Pennebaker (*Lying Words*, LIWC *Exclusive Words* category).
- **Observable Chat Signal:** Exclusive/nuance connectors (`but, except, without, although, because`) track reflective, nuanced processing. Abrupt drops into flat, low-complexity lines during tense exchanges indicate guardedness, fatigue, or surface-level evasion.
- **What Helps:** Wait until you have bandwidth to explain *why* rather than firing off guarded one-liners.

### 1.4 Hedging, Minimizing & Over-Asserting Markers
- **Source:** FBI *Law Enforcement Bulletin*, *"Exploiting Verbal Markers of Deception Across Ethnic Lines"* (`leb.fbi.gov`); Jack Schafer, Ph.D. (former FBI Behavioral Analyst), *The Like Switch*.
- **Observable Chat Signal:**
  - **Equivocation / Hedging:** `maybe, sort of, kind of, probably, I guess` (softening or distancing from commitment).
  - **Minimizing Adverbs:** `just, only, simply, merely` (downplaying a mistake or effort).
  - **Intensifying / Convincing Adverbs:** `honestly, literally, truthfully, swear, really` (pushing hard to persuade).
  - **Nonprompted Negation:** `didn't, never, nothing, wasn't` (answering what did *not* happen instead of what did).
- **What Helps:** Notice when hedging spikes around plans or explanations—ask a calm, open follow-up (*"what's actually on your mind about it?"*) without accusing.

---

## 2. Dyadic & Clinical Relationship Frameworks

### 2.1 Bids for Connection (Turning Toward vs. Turning Away)
- **Source:** John Gottman, Ph.D. & Julie Schwartz Gottman, *The Seven Principles for Making Marriage Work* / Gottman Institute.
- **Observable Chat Signal:** Questions, personal updates, or shared links/media (`bids`) followed by engaged replies (*Turning Toward*) vs. dry 1-word dismissals (`ok, k, hmm, nice`) or abrupt topic switches (*Turning Away*).
- **What Helps:** When swamped, avoid dry 1-word brush-offs—send *"saw this, give me an hour and I'll reply properly"*.

### 2.2 The Four Horsemen & Repair Attempts
- **Source:** Gottman Institute, *"The Four Horsemen: Criticism, Contempt, Defensiveness, and Stonewalling"*.
- **Observable Chat Signal:**
  - **Criticism vs. Complaint:** Character attacks (`you always, you never`) vs. specific complaints.
  - **Defensiveness:** Counter-blaming or playing innocent victim (`not my fault, you also`).
  - **Stonewalling:** Sudden multi-hour silence or dry shutdown right after friction.
  - **Repair Attempt (Antidote):** Explicit de-escalation (`sorry, my bad, let's reset, I hear you`) and whether day mood scores bounce back within 24h.
- **What Helps:** Own one small piece early (*"my bad on how that landed"*) to disarm defensiveness immediately.

### 2.3 Anxious–Avoidant Pacing & CARRP Security
- **Source:** Amir Levine, M.D. & Rachel Heller, *Attached* + Gottman Institute Interview on **CARRP** (*Consistency, Availability, Reliability, Responsiveness, Predictability*).
- **Observable Chat Signal:** **Msgs/turn** asymmetry, **median reply latency**, and **unanswered burst rate** (% of `3+` message streaks followed by `>2h` silence or dry replies). Creates "stable instability" when one pursues to soothe anxiety and the other withdraws to relieve pressure.
- **What Helps:** Pursuer: pause at 1–2 texts. Distancer: state a clear return window (*"heads down till 8, talk then"*) to restore **Predictability**.

### 2.4 Tactical Empathy & Labeling (De-Escalation)
- **Source:** Chris Voss (former FBI Lead Hostage Negotiator), *Never Split the Difference*.
- **Observable Chat Signal:** Mirroring or naming the emotion (*"sounds like you're exhausted"*, *"seems like that stressed you out"*) during tense threads vs. arguing facts while flooded.
- **What Helps:** Label the other person's feeling before defending your own position (*"it sounds like you felt brushed off earlier"*).

### 2.5 Emotional Flooding & Late-Night Cognitive Bias
- **Source:** Gottman *Emotional Flooding*; Daniel Kahneman, *Thinking, Fast and Slow* (cognitive depletion / System 1 reactivity).
- **Observable Chat Signal:** Concentration of conflict, long venting walls, or sharp day-to-day score drops during `00:00–04:59` when cognitive fatigue degrades impulse control and neutrality perception.
- **What Helps:** Move heavy discussions out of the `12 AM–4 AM` window; revisit unresolved tension the next afternoon.

---

## 3. Dynamic Pattern Discovery Log

> Updated automatically by `discoverNewPatterns()` in [psych-engine.js](../src/psych-engine.js) and persisted per archive in IndexedDB (`discoveredPatterns`).

- **Topic-to-Mood Correlations:** Words or topics that co-occur ≥2.5× more often on low-score (`<5.5`) or high-score (`8.5+`) days.
- **Trajectory Inflection Windows:** Exact week where reply latency, `"we"` pronoun rate, or daily volume shifted sharply vs. the archive baseline.
- **Asymmetric Initiation Loops:** Shifts in who restarts conversations after `6h+` quiet stretches.
