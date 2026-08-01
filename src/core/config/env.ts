import "dotenv/config";
import { z } from "zod";

/**
 * Single source of truth for configuration. Every env var is validated at
 * boot — the app refuses to start with a bad config instead of failing
 * mysteriously at runtime. This is a senior-engineer reflex: fail loud, fail early.
 */
const schema = z.object({
  // Models
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  OPENROUTER_API_KEY: z.string().min(1).optional(),
  // Optional in hosted environments. Configure it only when an Ollama endpoint
  // is actually reachable; otherwise the router skips the local tier.
  OLLAMA_BASE_URL: z.string().url().optional(),

  MODEL_LOCAL: z.string().default("qwen2.5:7b"),
  MODEL_LOCAL_FAST: z.string().default("llama3.2:3b"),
  MODEL_EMBED: z.string().default("nomic-embed-text"),
  MODEL_OPEN: z.string().default("z-ai/glm-4.6"),
  // Frontier tier via OpenRouter (powerful, multimodal — no Anthropic dependency).
  MODEL_FRONTIER: z.string().default("google/gemini-2.5-flash"),
  MODEL_FRONTIER_HARD: z.string().default("x-ai/grok-4.5"),

  // Data
  DATABASE_URL: z.string().url().optional(),
  DIRECT_URL: z.string().url().optional(), // non-pooled connection for migrations
  REDIS_URL: z.string().default("redis://localhost:6379"),

  // Observability
  LANGFUSE_BASE_URL: z.string().url().optional(),
  LANGFUSE_PUBLIC_KEY: z.string().optional(),
  LANGFUSE_SECRET_KEY: z.string().optional(),

  // Runtime
  NODE_ENV: z.enum(["development", "staging", "production", "test"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  PORT: z.coerce.number().int().positive().default(8080),
  MAX_RUN_BUDGET_CENTS: z.coerce.number().positive().default(25),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error("❌ Invalid environment configuration:\n", z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;

/** True if a given tier is usable given the keys present. */
export const tierAvailable = {
  local: () => Boolean(env.OLLAMA_BASE_URL),
  open: () => Boolean(env.OPENROUTER_API_KEY),
  // Frontier models route through OpenRouter, so the OpenRouter key gates it.
  frontier: () => Boolean(env.OPENROUTER_API_KEY),
};
