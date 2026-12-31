# Mirage English practice — context experiment (not deployed)

Pinned weights: `chat-baseline-75m-q4-v1/mirage-bilingual-q4.gguf`, 42,626,656 bytes, verified SHA-256 `57c57efc6e69c079d9eb3241b6323f0e2049179f086b213c9f55ba68cd7e32e8`. Existing original Kimi desktop/mobile UI and runtime remain unchanged.

GGUF metadata confirms the exact training template: BOS, USER(8192), text, ASSISTANT(8193), reply, EOS(2). Use complete role-structured turns, not flat prompt stuffing. This package bounds history to 4 complete pairs and 96 model tokens; newest complete turn first, no persisted history or training, no user dialogue included. It selects one of six curated examples. Nine structural assertions passed.

## Actual inference outcome
Generic two-shot and nearest-topic one-shot did not reliably improve English conversation using pinned weights. No improvement claim is made; do not activate as default. Generic two-shot process was killed under sandbox resource pressure after four completed trials; nearest-topic trials persisted independently. See recorded-results.json. Actual outputs are verbatim, no hand-corrected model answers. One-shot examples are demonstrably not equivalent to model training. Model output should be checked against the separate practice deck before using it for learning.

## Run
`node english-practice.test.mjs` from this directory. `node evaluate.mjs /path/to/verified/model.gguf` runs an isolated experiment. It applies a temporary optional prefix to the unchanged baseline runtime, checks the weight SHA, leaves the repository and original release weights unchanged, and removes its temporary runtime on completion. No provider inference costs.

## Activation
Only after an actual quality improvement on a held-out test: wire the optional English practice mode into the existing Kimi interface, store at most four complete session turns in volatile client memory, clear them on session reset, and never automatically fine-tune. Preserve Arabic behavior and original chat by default. The current tests do not justify activation.
