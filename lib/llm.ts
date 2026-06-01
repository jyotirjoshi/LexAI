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
}

function parseFallbackModels(): string[] {
  const raw = process.env.AI_FALLBACK_MODELS || '';
  return raw
    .split(',')
    .map((model) => normalizeWhitespace(model))
    .filter(Boolean);
}

function buildDefaultHeaders(baseURL: string): Record<string, string> | undefined {
  if (!baseURL.includes('openrouter.ai')) {
    return undefined;
  }

  return {
    'HTTP-Referer': process.env.AI_SITE_URL || 'http://localhost:3000',
    'X-Title': process.env.AI_APP_NAME || 'LexAI',
  };
}

export function getLlmConfig(): LlmConfig {
  return getLlmConfigs()[0];
}

function toClientConfig(env: LlmEnvConfig): LlmConfig {
  const defaultHeaders = buildDefaultHeaders(env.baseURL);
  const client = new OpenAI({
    apiKey: env.apiKey,
    baseURL: env.baseURL,
    ...(defaultHeaders ? { defaultHeaders } : {}),
  });

  return { client, model: env.model };
}

export function getLlmConfigs(): LlmConfig[] {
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

  const configs = [gamma, primary, ...fallbackModels]
    .filter((cfg) => cfg.apiKey && cfg.apiKey !== 'your-api-key-here')
    .map((cfg) => toClientConfig(cfg))
    .filter((cfg, index, all) => all.findIndex((other) => other.model === cfg.model && other.client.baseURL === cfg.client.baseURL) === index);

  if (configs.length === 0) {
    throw new Error('AI model is not configured. Set AI_API_KEY or AI_GAMMA4_KEY with model settings.');
  }

  return configs;
}