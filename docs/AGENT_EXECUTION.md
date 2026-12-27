# S/Omni — Implementation

- Use the existing pinned model distribution and [runtime guide](../s-agency/model-assets/runtime/README.md).
- Start the model on the selected authorized compute; retain the real inference result and revision when available.
- Integrate the model endpoint with the existing client applications when ready; continue independent application work in parallel. Do not block their usable release on a model service that is not yet running.
- Use existing authenticated remote routes when exposing the local worker. Keep credentials in the authorized provider store and avoid new spend or data migrations unrelated to the request.

The model, runtime and client are separate from historical identity-service documents. Record actual outcomes in the existing project record as they occur. For an unavailable capability, state the actual limitation. Do not add new tests under the owner's existing direction.
