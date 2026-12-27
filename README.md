# S/Omni

**Shared multimodal intelligence for S/Agency.**

S/Omni packages one pinned Qwen2.5-Omni model and a local inference service so existing products can reuse the same model rather than installing separate copies.

| Model | Input | Output |
|---|---|---|
| Qwen2.5-Omni-7B | Text, image, audio, video | Text and speech |

## Model and runtime

- [Runtime guide](s-agency/model-assets/runtime/README.md) — installation, local worker, client and operation.
- [Pinned model manifest](s-agency/model-assets/registry/omni-model.lock.json) — exact upstream revision, license, weight distribution and integrity information.
- [Model download and provenance](s-agency/model-assets/runtime/PROVENANCE.json) — distribution evidence and release location.
- [Published model weights](https://github.com/s-os-agency/s-agent-passport/releases/tag/qwen2.5-omni-7b-ae9e169-weights-v1) — 22,379,295,753 bytes in the recorded release distribution.
- [Server](s-agency/model-assets/runtime/serve.py) and [JavaScript resource client](s-agency/model-assets/runtime/client.mjs).

**Current delivery:** the pinned model files were distributed and checksum-verified. The Python worker and resource client are present. A live GPU inference endpoint and production Builder88 / Workspace88 connections are not yet established by the recorded evidence. The underlying model is not an image or video generator.

## Start using the model

Use the [runtime guide](s-agency/model-assets/runtime/README.md) for the existing host and installer. It describes how to load the model, start the private local inference worker, and call the service. The worker binds to loopback; remote clients use the existing authenticated gateway.

S/Omni is an inference component, not an access-approval service. Local model loading and inference do not depend on GatePass, Apple Passwords, or a Passport web application. Existing remote access controls remain in effect at the gateway for protected resources; ordinary authorized operation does not introduce another approval step.

## Related product: S/Agent Passport

Agent Passport manages agent identity and delegated access. Its GatePass component belongs to the [existing Agent Passport server repository](https://github.com/s-os-agency/s-agent-passport-server/tree/main/agents/s-gatepass). The historical Passport web application and policy files remain in this repository's history and source tree for compatibility and continuity; they are not S/Omni's inference startup flow. [Historical Passport documentation](https://github.com/s-os-agency/s-omni-model/blob/13a3997722c93f9f0a25607406a28c95bb8be67c/README.md).

## License

S/Agency project code: [S/License 1.0](LICENSE). Third-party components retain their own licenses. The upstream [Qwen model](https://huggingface.co/Qwen/Qwen2.5-Omni-7B/tree/ae9e1690543ffd5c0221dc27f79834d0294cba00) is distributed under Apache-2.0.

S/Agency · Model infrastructure
