# S/GatePass — Agent Passport

GatePass is the credential-access broker component of S/Agent Passport, not part of the S/Omni inference startup.

**Canonical component:** [S/Agent Passport Server · GatePass](https://github.com/s-os-agency/s-agent-passport-server/tree/main/agents/s-gatepass) · [GatePass policy engine](https://github.com/s-os-agency/s-agent-passport-server/blob/main/server/gatepass.ts).

GatePass is intended to broker specifically authorized access to protected third-party services without disclosing reusable credentials to agents. It is relevant only when a service actually requires this protected access mechanism; routine authorized work and local model inference do not depend on it.

The original policy specification and historical implementation are preserved in [the original documentation](https://github.com/s-os-agency/s-omni-model/blob/fa8ce512330b8aa13cb50dc34c236671d18878f8/agents/s-gatepass/README.md) and the existing Passport server. Apple Passwords integration is a proposed adapter configuration, not a demonstrated live deployment or a required step for Omni.

For inference and model operation, return to [S/Omni](../../README.md) or the [runtime guide](../../s-agency/model-assets/runtime/README.md).

This documentation change does not change any current authentication, access permissions, or credential-handling behavior.
