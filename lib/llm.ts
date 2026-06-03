import OpenAI from 'openai';
import { normalizeWhitespace } from '@/lib/ai-utils';

export interface LlmConfig {
  client: OpenAI;
  model: string;
}

interface LlmEnvConfig {
  apiKey?: string;
  baseURL: string;
  model: string;
  defaultHeaders?: Record<string, string>;
}

function parseFallbackModels(): string[] {
  const raw = process.env.AI_FALLBACK_MODELS || '';
  return raw
    .split(',')
    .map((model) => normalizeWhitespace(model))
    .filter(Boolean);
}

function buildDefaultHeaders(baseURL: string): Record<string, string> | undefined {
  if (!baseURL.includes('openrouter.ai')) return undefined;
  return {
    'HTTP-Referer': process.env.AI_SITE_URL || 'http://localhost:3000',
    'X-Title': process.env.AI_APP_NAME || 'LexAI',
  };
}

export function getLlmConfig(): LlmConfig {
  return getLlmConfigs()[0];
}

function toClientConfig(env: LlmEnvConfig): LlmConfig {
  const defaultHeaders = env.defaultHeaders ?? buildDefaultHeaders(env.baseURL);
  const client = new OpenAI({
    apiKey: env.apiKey,
    baseURL: env.baseURL,
    ...(defaultHeaders ? { defaultHeaders } : {}),
  });
  return { client, model: env.model };
}

export function getLlmConfigs(): LlmConfig[] {
  // Mistral AI — OpenAI-compatible endpoint
  const mistral: LlmEnvConfig = {
    apiKey: process.env.MISTRAL_API_KEY,
    baseURL: 'https://api.mistral.ai/v1',
    model: process.env.MISTRAL_MODEL || 'mistral-large-latest',
  };

  // NVIDIA NIM — OpenAI-compatible, free tier
  const nvidia: LlmEnvConfig = {
    apiKey: process.env.NVIDIA_API_KEY,
    baseURL: 'https://integrate.api.nvidia.com/v1',
    model: process.env.NVIDIA_MODEL || 'meta/llama-3.3-70b-instruct',
  };

  // OpenRouter (Claude / fallback)
  const primary: LlmEnvConfig = {
    apiKey: process.env.AI_API_KEY,
    baseURL: process.env.AI_BASE_URL || 'https://openrouter.ai/api/v1',
    model: process.env.AI_MODEL || 'anthropic/claude-3.7-sonnet',
  };

  const fallbackModels = parseFallbackModels().map((model) => ({
    apiKey: primary.apiKey,
    baseURL: primary.baseURL,
    model,
  } satisfies LlmEnvConfig));

  const gamma: LlmEnvConfig = {
    apiKey: process.env.AI_GAMMA4_KEY || process.env.GAMMA4_KEY,
    baseURL: process.env.AI_GAMMA4_BASE_URL || primary.baseURL,
    model: process.env.AI_GAMMA4_MODEL || 'gamma-4',
  };

  // Priority: Mistral → NVIDIA → Gamma → OpenRouter → fallbacks
  const configs = [mistral, nvidia, gamma, primary, ...fallbackModels]
    .filter((cfg) => cfg.apiKey && cfg.apiKey !== 'your-api-key-here')
    .map((cfg) => toClientConfig(cfg))
    .filter((cfg, index, all) =>
      all.findIndex(
        (other) => other.model === cfg.model && other.client.baseURL === cfg.client.baseURL
      ) === index
    );

  if (configs.length === 0) {
    throw new Error('AI model is not configured. Set MISTRAL_API_KEY, NVIDIA_API_KEY, or AI_API_KEY.');
  }

  return configs;
}
