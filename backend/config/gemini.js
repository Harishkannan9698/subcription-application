import { GoogleGenAI } from '@google/genai';
import { env } from './env.js';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const GEMINI_TIMEOUT_MS = 20000;

let geminiClient = null;

export function isGeminiConfigured() {
  return Boolean(env.geminiApiKey);
}

export function validateGeminiConfig() {
  if (!env.geminiApiKey) {
    return {
      isValid: false,
      error:
        'GEMINI_API_KEY is missing. Add your Google Gemini API key to backend/.env to enable AI retention recommendations.',
    };
  }

  return { isValid: true, error: null };
}

/**
 * Returns a lazily initialized official @google/genai client.
 * Never logs or exposes GEMINI_API_KEY.
 */
export function getGeminiClient() {
  const check = validateGeminiConfig();
  if (!check.isValid) {
    const error = new Error(check.error);
    error.statusCode = 503;
    error.code = 'GEMINI_NOT_CONFIGURED';
    throw error;
  }

  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }

  return geminiClient;
}

export function getGeminiModelName() {
  return env.geminiModel || DEFAULT_GEMINI_MODEL;
}

/**
 * Redacts the configured API key if a third-party error message ever echoes it.
 */
export function sanitizeGeminiErrorMessage(message = '') {
  if (!env.geminiApiKey) return String(message);
  return String(message).split(env.geminiApiKey).join('<redacted>');
}

