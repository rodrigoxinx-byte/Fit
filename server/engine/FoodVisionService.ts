import { ThinkingLevel, Type } from '@google/genai';
import { getAiClient, MODEL_VISION, withGeminiRetry } from './geminiClient';
import { nutritionService } from './NutritionService';
import type { FoodIntelligenceAnalysisResult, MealCategoryPT } from './types';

export const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_IMAGE_BASE64_LENGTH = 14_000_000; // ~10 MB decoded binary

export class ValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ValidationError';
    this.status = status;
  }
}

export function validateImagePayload(
  imageBase64: unknown,
  mimeType: unknown,
  options?: { verifyMagicBytes?: boolean }
): { base64: string; mimeType: string; sizeBytes: number } {
  if (typeof imageBase64 !== 'string' || imageBase64.trim().length < 20) {
    throw new ValidationError('Fotografia inválida ou em falta.', 400);
  }
  const cleanBase64 = imageBase64.includes(',')
    ? imageBase64.split(',').slice(1).join('').trim()
    : imageBase64.trim();

  if (cleanBase64.length > MAX_IMAGE_BASE64_LENGTH) {
    throw new ValidationError('A imagem é demasiado grande (máximo 10 MB).', 413);
  }

  if (typeof mimeType !== 'string' || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    throw new ValidationError(
      'Formato de imagem não suportado. Utiliza JPEG, PNG ou WebP.',
      400
    );
  }

  let buf: Buffer;
  try {
    buf = Buffer.from(cleanBase64, 'base64');
  } catch {
    throw new ValidationError('Dados Base64 da fotografia inválidos.', 400);
  }

  if (buf.length < 12) {
    throw new ValidationError('O ficheiro de imagem está corrompido ou vazio.', 400);
  }

  if (options?.verifyMagicBytes !== false) {
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng =
      buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isWebp =
      buf.slice(0, 4).toString('ascii') === 'RIFF' &&
      buf.slice(8, 12).toString('ascii') === 'WEBP';

    if (
      (mimeType === 'image/jpeg' && !isJpeg) ||
      (mimeType === 'image/png' && !isPng) ||
      (mimeType === 'image/webp' && !isWebp)
    ) {
      throw new ValidationError(
        'O conteúdo binário da imagem não corresponde ao formato declarado.',
        400
      );
    }
  }

  return {
    base64: cleanBase64,
    mimeType,
    sizeBytes: buf.length,
  };
}

const VALID_MEAL_CATEGORIES = new Set<MealCategoryPT>([
  'Pequeno-almoço',
  'Almoço',
  'Jantar',
  'Lanche',
]);

export class FoodVisionService {
  public async analyzeMealPhoto(params: {
    imageBase64: unknown;
    mimeType: unknown;
    note?: string;
    userAllergies?: string[];
    dietaryPreferences?: string[];
    storagePath?: string;
    imageUrl?: string;
  }): Promise<FoodIntelligenceAnalysisResult> {
    const validated = validateImagePayload(params.imageBase64, params.mimeType);
    const ai = getAiClient();

    const userContextParts: string[] = [];
    if (Array.isArray(params.userAllergies) && params.userAllergies.length > 0) {
      userContextParts.push(
        `Alergias indicadas pelo utilizador: ${params.userAllergies.join(', ')}.`
      );
    }
    if (Array.isArray(params.dietaryPreferences) && params.dietaryPreferences.length > 0) {
      userContextParts.push(
        `Preferências alimentares: ${params.dietaryPreferences.join(', ')}.`
      );
    }
    if (typeof params.note === 'string' && params.note.trim().length > 0) {
      userContextParts.push(`Nota adicional do utilizador: ${params.note.trim().slice(0, 300)}.`);
    }

    const promptText = `Analisa cuidadosamente esta fotografia de uma refeição em português europeu (PT-PT).
${userContextParts.join('\n')}

Instruções obrigatórias:
1. Identifica cada alimento visível no prato individualmente em "foods" e indica a zona visual do prato em "plateZone" (ex: "Centro", "Esquerda", "Direita", "Topo", "Base").
2. Lista os ingredientes prováveis de cada alimento (incluindo molhos, óleos ou temperos visíveis/prováveis).
3. Estima a quantidade em gramas ("grams") e uma descrição legível da porção ("quantityLabel", ex: "150 g · 1 filete").
4. Calcula calorias aproximadas, proteínas (g), hidratos de carbono (g), gorduras (g) e fibras (g) por alimento.
5. Indica micronutrientes relevantes estimados (ex: Ferro, Potássio, Vitamina C, Ómega-3, Cálcio).
6. Deteta possíveis alergénios presentes ou prováveis (ex: Glúten, Lacticínios, Ovo, Peixe, Marisco, Frutos de casca rija, Soja, Sésamo).
7. Escreve uma avaliação nutricional informativa, educativa e equilibrada em "nutritionalEvaluation", deixando explícito que os valores são estimativas visuais aproximadas e não medições laboratoriais exatas.
8. Sugere 2 a 3 formas práticas e equilibradas de complementar ou variar a refeição em "suggestions".
9. Se a imagem não contiver comida visível, preenche "mealName" como "Sem alimentos identificados", "foods" vazio, e explica educadamente em "nutritionalEvaluation".`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_VISION,
        contents: {
          parts: [
            { inlineData: { mimeType: validated.mimeType, data: validated.base64 } },
            { text: promptText },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És um especialista em visão computacional aplicada à nutrição e bem-estar da FitAI. Responde sempre em português europeu (PT-PT) de forma clara, científica e equilibrada, apresentando sempre os dados como estimativas.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mealName: { type: Type.STRING },
              mealCategory: {
                type: Type.STRING,
                enum: ['Pequeno-almoço', 'Almoço', 'Jantar', 'Lanche'],
              },
              foods: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    quantityLabel: { type: Type.STRING },
                    grams: { type: Type.NUMBER },
                    calories: { type: Type.NUMBER },
                    proteinG: { type: Type.NUMBER },
                    carbsG: { type: Type.NUMBER },
                    fatG: { type: Type.NUMBER },
                    fiberG: { type: Type.NUMBER },
                    probableIngredients: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    confidence: {
                      type: Type.STRING,
                      enum: ['alta', 'média', 'baixa'],
                    },
                    plateZone: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'name',
                    'quantityLabel',
                    'grams',
                    'calories',
                    'proteinG',
                    'carbsG',
                    'fatG',
                    'fiberG',
                    'probableIngredients',
                    'confidence',
                    'plateZone',
                  ],
                },
              },
              totalCalories: { type: Type.NUMBER },
              totalProteinG: { type: Type.NUMBER },
              totalCarbsG: { type: Type.NUMBER },
              totalFatG: { type: Type.NUMBER },
              totalFiberG: { type: Type.NUMBER },
              micronutrients: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    amount: { type: Type.STRING },
                    unit: { type: Type.STRING },
                  },
                  required: ['name', 'amount', 'unit'],
                },
              },
              allergens: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              nutritionalEvaluation: { type: Type.STRING },
              suggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'mealName',
              'mealCategory',
              'foods',
              'totalCalories',
              'totalProteinG',
              'totalCarbsG',
              'totalFatG',
              'totalFiberG',
              'micronutrients',
              'allergens',
              'nutritionalEvaluation',
              'suggestions',
            ],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('A IA não devolveu uma resposta válida.');
    }

    const rawParsed = JSON.parse(response.text) as Record<string, unknown>;
    return this.buildValidatedAnalysisResult(rawParsed, {
      storagePath: params.storagePath,
      imageUrl: params.imageUrl,
    });
  }

  public buildValidatedAnalysisResult(
    rawParsed: Record<string, unknown>,
    meta?: { scanId?: string; storagePath?: string; imageUrl?: string }
  ): FoodIntelligenceAnalysisResult {
    const rawFoods = Array.isArray(rawParsed.foods) ? rawParsed.foods : [];
    const enrichedFoods = rawFoods
      .slice(0, 25)
      .map((item) => nutritionService.enrichIdentifiedFood((item || {}) as Record<string, unknown>));

    const summary = nutritionService.summarizeMealFromFoods(enrichedFoods);
    const mealCategory: MealCategoryPT = VALID_MEAL_CATEGORIES.has(
      rawParsed.mealCategory as MealCategoryPT
    )
      ? (rawParsed.mealCategory as MealCategoryPT)
      : 'Almoço';

    return {
      status: enrichedFoods.length > 0 ? 'ok' : 'no_food_detected',
      scanId: meta?.scanId || `scan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...(meta?.storagePath ? { storagePath: meta.storagePath } : {}),
      ...(meta?.imageUrl ? { imageUrl: meta.imageUrl } : {}),
      mealName:
        typeof rawParsed.mealName === 'string' && rawParsed.mealName.trim()
          ? rawParsed.mealName.trim().slice(0, 140)
          : enrichedFoods.length > 0
            ? 'Refeição analisada'
            : 'Sem alimentos identificados',
      mealCategory,
      foods: enrichedFoods,
      totalCalories: summary.totalCalories,
      totalProteinG: summary.totalProteinG,
      totalCarbsG: summary.totalCarbsG,
      totalFatG: summary.totalFatG,
      totalFiberG: summary.totalFiberG,
      micronutrients: Array.isArray(rawParsed.micronutrients)
        ? rawParsed.micronutrients.slice(0, 20).map((m: Record<string, unknown>) => ({
            name: String(m?.name || '').slice(0, 60),
            amount: String(m?.amount || '').slice(0, 30),
            unit: String(m?.unit || '').slice(0, 20),
          }))
        : [],
      allergens: Array.isArray(rawParsed.allergens)
        ? rawParsed.allergens.filter((a): a is string => typeof a === 'string').slice(0, 20)
        : [],
      nutritionalEvaluation:
        typeof rawParsed.nutritionalEvaluation === 'string'
          ? rawParsed.nutritionalEvaluation.slice(0, 2000)
          : 'Estimativa nutricional gerada por análise visual.',
      suggestions: Array.isArray(rawParsed.suggestions)
        ? rawParsed.suggestions.filter((s): s is string => typeof s === 'string').slice(0, 10)
        : [],
      requires_user_confirmation: true,
      nutrition_summary_sources: summary.sources,
    };
  }

  public async analyzeFridgePhoto(params: {
    imageBase64: unknown;
    mimeType: unknown;
    allergies?: string[];
    dietaryPreferences?: string[];
  }) {
    const validated = validateImagePayload(params.imageBase64, params.mimeType);
    const ai = getAiClient();
    const prompt = `Analisa esta fotografia do interior de um frigorífico ou despensa em português europeu (PT-PT).
Alergias do utilizador a evitar nas sugestões: ${
      Array.isArray(params.allergies) && params.allergies.length
        ? params.allergies.join(', ')
        : 'Nenhuma declarada'
    }
Preferências alimentares: ${
      Array.isArray(params.dietaryPreferences) && params.dietaryPreferences.length
        ? params.dietaryPreferences.join(', ')
        : 'Equilibrada'
    }

1. Identifica todos os alimentos visíveis com quantidade aproximada, categoria, local de armazenamento ("frigorifico", "congelador" ou "despensa") e estimativa realista de dias até expirar ("estimatedDaysLeft").
2. Sugere 3 ideias de refeições rápidas usando esses ingredientes visíveis, indicando calorias estimadas por porção.`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_VISION,
        contents: {
          parts: [
            { inlineData: { mimeType: validated.mimeType, data: validated.base64 } },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o módulo Fridge Intelligence da FitAI. Identifica alimentos com rigor em português europeu (PT-PT) sem inventar itens invisíveis na imagem.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              detectedIngredients: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    quantityLabel: { type: Type.STRING },
                    category: { type: Type.STRING },
                    storageLocation: {
                      type: Type.STRING,
                      enum: ['frigorifico', 'congelador', 'despensa'],
                    },
                    estimatedDaysLeft: { type: Type.NUMBER },
                  },
                  required: [
                    'name',
                    'quantityLabel',
                    'category',
                    'storageLocation',
                    'estimatedDaysLeft',
                  ],
                },
              },
              quickMealIdeas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    usedIngredients: { type: Type.ARRAY, items: { type: Type.STRING } },
                    prepTimeMin: { type: Type.NUMBER },
                    estimatedCalories: { type: Type.NUMBER },
                  },
                  required: [
                    'title',
                    'description',
                    'usedIngredients',
                    'prepTimeMin',
                    'estimatedCalories',
                  ],
                },
              },
            },
            required: ['summary', 'detectedIngredients', 'quickMealIdeas'],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('A IA não conseguiu interpretar a fotografia do frigorífico.');
    }
    return JSON.parse(response.text);
  }

  public async investigateFoodXRay(params: {
    dishDescription?: string;
    imageBase64?: unknown;
    mimeType?: unknown;
  }) {
    const hasImage = typeof params.imageBase64 === 'string' && params.imageBase64.length >= 20;
    const hasDesc =
      typeof params.dishDescription === 'string' && params.dishDescription.trim().length >= 3;
    if (!hasImage && !hasDesc) {
      throw new ValidationError('Indica um prato ou envia uma fotografia.', 400);
    }

    const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
    if (hasImage) {
      const validated = validateImagePayload(params.imageBase64, params.mimeType);
      parts.push({ inlineData: { mimeType: validated.mimeType, data: validated.base64 } });
    }
    parts.push({
      text: `Atua como Food X-Ray / Ingredient Detective em português europeu (PT-PT).
${hasDesc ? `Prato/refeição: ${String(params.dishDescription).slice(0, 300)}` : ''}
Identifica componentes visíveis e sobretudo ingredientes ocultos prováveis (óleos de confeção, manteiga, molhos, açúcares escondidos, espessantes, temperos e possíveis alergénios ocultos), explicando o motivo de cada dedução e o impacto nutricional estimado.`,
    });

    const ai = getAiClient();
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_VISION,
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o Food X-Ray / Ingredient Detective da FitAI. Distingues claramente o que é visível do que é provável/inferido, sem apresentar suposições como factos absolutos.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              dishName: { type: Type.STRING },
              visibleComponents: { type: Type.ARRAY, items: { type: Type.STRING } },
              probableHiddenIngredients: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    impactNote: { type: Type.STRING },
                    allergenRisk: { type: Type.STRING },
                  },
                  required: ['name', 'reason', 'impactNote'],
                },
              },
              cookingMethodEstimate: { type: Type.STRING },
              transparencyNote: { type: Type.STRING },
            },
            required: [
              'dishName',
              'visibleComponents',
              'probableHiddenIngredients',
              'cookingMethodEstimate',
              'transparencyNote',
            ],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível concluir a análise Food X-Ray.');
    }
    return JSON.parse(response.text);
  }
}

export const foodVisionService = new FoodVisionService();
