// Node 20+. Server-side only. Supply API keys through environment secrets — never hardcode them.
// Passports: models/S-MODEL-002.json (DeepSeek V4.1 Flash 1214), models/S-MODEL-003.json (Kimi K3.1 Pro).

export const BUILDER_ENGINES = Object.freeze({
  "deepseek-flash": {
    hfModel: "deepseek-ai/DeepSeek-V4.1-Flash-1214",
    passport: "S-MODEL-002",
    license: "MIT",
    defaultModel: "deepseek-flash",
    defaultBaseUrl: "https://api.deepseek.com",
  },
  "kimi-k3.1-pro": {
    hfModel: "moonshotai/Kimi-K3.1-Pro",
    passport: "S-MODEL-003",
    license: "Kimi K3.1 Pro License",
    defaultModel: "kimi-k3.1-pro",
    defaultBaseUrl: "https://api.moonshot.ai/v1",
  },
});

function resolveEndpoint(baseUrl) {
  const u = new URL(baseUrl);
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  if (u.username || u.password || u.search || u.hash || (u.protocol !== "https:" && !(loopback && u.protocol === "http:"))) {
    throw new Error("Model base URL must use HTTPS (HTTP allowed only for localhost).");
  }
  const p = u.pathname.replace(/\/+$/, "");
  u.pathname = p.endsWith("/chat/completions") ? p : `${p}/chat/completions`;
  return u.toString();
}

export function resolveBuilderRoute(engine, env = process.env) {
  if (!BUILDER_ENGINES[engine]) throw new Error("Unknown Builder88 engine: " + engine);
  if (engine === "deepseek-flash") {
    if (env.DEEPSEEK_API_KEY) {
      return {
        provider: "deepseek-direct",
        baseUrl: env.DEEPSEEK_BASE_URL || BUILDER_ENGINES[engine].defaultBaseUrl,
        apiKey: env.DEEPSEEK_API_KEY,
        model: env.DEEPSEEK_MODEL || BUILDER_ENGINES[engine].defaultModel,
      };
    }
    if (env.TOGETHER_API_KEY) {
      return { provider: "together", baseUrl: "https://api.together.ai/v1", apiKey: env.TOGETHER_API_KEY, model: "deepseek-ai/DeepSeek-V4.1-Flash-1214" };
    }
    return null;
  }
  const kimiKey = env.MOONSHOT_API_KEY || env.KIMI_API_KEY;
  if (kimiKey) {
    return {
      provider: "moonshot-direct",
      baseUrl: env.MOONSHOT_BASE_URL || BUILDER_ENGINES[engine].defaultBaseUrl,
      apiKey: kimiKey,
      model: env.MOONSHOT_MODEL || BUILDER_ENGINES[engine].defaultModel,
    };
  }
  if (env.TOGETHER_API_KEY) {
    return { provider: "together", baseUrl: "https://api.together.ai/v1", apiKey: env.TOGETHER_API_KEY, model: "moonshotai/Kimi-K3.1-Pro" };
  }
  return null;
}

export function configuredBuilderEngines(env = process.env) {
  return Object.keys(BUILDER_ENGINES).filter((id) => resolveBuilderRoute(id, env) !== null);
}

/**
 * Non-streaming Builder88 engine call with receipt validation.
 * Images must be base64 data URLs (data:image/...;base64,...).
 */
export async function runBuilderEngine({
  prompt,
  messages,
  engine = "deepseek-flash",
  mode = "build",
  images = [],
  maxTokens,
  signal,
  env = process.env,
} = {}) {
  const route = resolveBuilderRoute(engine, env);
  if (!route) throw new Error("Engine " + engine + " is not configured. Set DEEPSEEK_API_KEY, MOONSHOT_API_KEY/KIMI_API_KEY, or TOGETHER_API_KEY.");
  if (!prompt && !messages) throw new Error("Provide prompt or messages.");

  const maxOut = maxTokens ?? (mode === "discuss" ? 16384 : 65536);
  const msgList = messages ? messages.slice() : [];
  if (!messages) {
    const parts = [{ type: "text", text: prompt }];
    for (const url of images) parts.push({ type: "image_url", image_url: { url } });
    msgList.push({ role: "user", content: parts });
  }

  const body = { model: route.model, messages: msgList, max_tokens: maxOut };
  if (engine === "deepseek-flash") {
    if (route.provider === "deepseek-direct") {
      body.thinking = mode === "discuss" ? { type: "disabled" } : { type: "enabled" };
      if (mode !== "discuss") body.reasoning_effort = mode === "goal" ? "high" : "low";
      body.temperature = 1.0;
      body.top_p = 1.0;
    } else {
      body.reasoning_effort = mode === "goal" ? "high" : "low";
    }
  } else {
    body.reasoning_effort = mode === "discuss" ? "low" : "high";
  }

  const timeout = AbortSignal.timeout(180000);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const res = await fetch(resolveEndpoint(route.baseUrl), {
    method: "POST",
    redirect: "error",
    signal: combined,
    headers: { Authorization: "Bearer " + route.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Inference HTTP " + res.status);
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content || !data.id || !data.model) {
    throw new Error("Incomplete inference receipt from provider.");
  }
  return {
    hfModel: BUILDER_ENGINES[engine].hfModel,
    passport: BUILDER_ENGINES[engine].passport,
    engine,
    provider: route.provider,
    model: data.model,
    id: data.id,
    content,
    finishReason: data.choices?.[0]?.finish_reason ?? null,
    usage: data.usage ?? null,
    at: new Date().toISOString(),
  };
}
