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


## Builder88 engines (S-MODEL-002 and S-MODEL-003)

Two open-weight Hugging Face models are registered as Builder88's default and pro engines. They run through their official OpenAI-compatible APIs (or Together AI) — they do **not** use the local Qwen2.5-Omni weights or GPU host.

| Passport | Model on Hugging Face | Role in Builder88 | License | Official API model slug |
|---|---|---|---|---|
| [S-MODEL-002](models/S-MODEL-002.json) | [deepseek-ai/DeepSeek-V4.1-Flash-1214](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214) | Default engine (Build, Discuss, Goal) | MIT | `deepseek-flash` |
| [S-MODEL-003](models/S-MODEL-003.json) | [moonshotai/Kimi-K3.1-Pro](https://huggingface.co/moonshotai/Kimi-K3.1-Pro) | Pro/heavy-build lane and automatic backup | Kimi K3.1 Pro License | `kimi-k3.1-pro` |

- Model entries are also recorded in `s-agency/model-assets/registry/model-assets.v0.1.json` (`registry_only` until owner API secrets are deployed and verified live).
- Standalone Node 20+ client: `model-lab/builder-engines.mjs` (`runBuilderEngine`, `configuredBuilderEngines`).
- Credentials are supplied at runtime via `DEEPSEEK_API_KEY` and `MOONSHOT_API_KEY` (or `KIMI_API_KEY`), or one `TOGETHER_API_KEY` for both. **Never commit API keys to this repository.**

```js
import { runBuilderEngine } from "./model-lab/builder-engines.mjs";
const r = await runBuilderEngine({ engine: "deepseek-flash", mode: "discuss", prompt: "Suggest a homepage layout." });
console.log(r.model, r.content);
```

## License

S/Agency project code: [S/License 1.0](LICENSE). Third-party components retain their own licenses. The upstream [Qwen model](https://huggingface.co/Qwen/Qwen2.5-Omni-7B/tree/ae9e1690543ffd5c0221dc27f79834d0294cba00) is distributed under Apache-2.0.

S/Agency · Model infrastructure
