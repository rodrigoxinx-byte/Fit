import { GoogleGenAI } from '@google/genai';

export const MODEL_VISION = 'gemini-4-hydrogen';
export const MODEL_TEXT = 'gemini-4-hydrogen';
export const MODEL_TRANSCRIBE = 'gemini-3.5-transcribe';
export const MODEL_TTS = 'gemini-3.8-flash-lite-tts';

export function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não está configurada no servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function withGeminiRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 900 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export function formatGeminiError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return 'O serviço de inteligência artificial está temporariamente com elevada procura. Tenta novamente dentro de alguns segundos.';
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'Limite temporário de pedidos atingido. Aguarda alguns instantes e tenta novamente.';
  }
  if (raw.includes('GEMINI_API_KEY')) {
    return 'A chave da API Gemini não está configurada no servidor.';
  }
  return fallback;
}
