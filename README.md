# S/Omni

[MotionSites showcase (HTML)](./showcase.html) — interactive repository front door.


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

The model loads and runs independently on its host. Existing remote client authentication applies only to requests sent through the gateway.

## License

S/Agency project code: [S/License 1.0](LICENSE). Third-party components retain their own licenses. The upstream [Qwen model](https://huggingface.co/Qwen/Qwen2.5-Omni-7B/tree/ae9e1690543ffd5c0221dc27f79834d0294cba00) is distributed under Apache-2.0.

S/Agency · Model infrastructure
