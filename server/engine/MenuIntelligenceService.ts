import { ThinkingLevel, Type } from '@google/genai';
import { getAiClient, MODEL_TEXT, MODEL_VISION, withGeminiRetry } from './geminiClient';
import { validateImagePayload, ValidationError } from './FoodVisionService';

export class MenuIntelligenceService {
  public async generateWeeklyPlan(params: {
    focus?: string;
    allergies?: string[];
    dietaryPreferences?: string[];
    dailyCalorieTarget?: number;
    dailyProteinTarget?: number;
  }) {
    const ai = getAiClient();
    const targetKcal = Math.min(4500, Math.max(1200, Number(params.dailyCalorieTarget) || 2100));
    const targetProt = Math.min(300, Math.max(40, Number(params.dailyProteinTarget) || 130));

    const prompt = `Cria um plano semanal equilibrado de 7 dias (Segunda a Domingo) em português europeu (PT-PT).
Foco do utilizador: ${
      typeof params.focus === 'string' && params.focus.trim()
        ? params.focus.trim().slice(0, 200)
        : 'Variedade mediterrânica prática para a semana'
    }
Referência diária aproximada: ~${targetKcal} kcal e ~${targetProt} g de proteína (valores estimados).
Alergias a evitar obrigatoriamente: ${
      Array.isArray(params.allergies) && params.allergies.length
        ? params.allergies.join(', ')
        : 'Nenhuma declarada'
    }
Preferências alimentares: ${
      Array.isArray(params.dietaryPreferences) && params.dietaryPreferences.length
        ? params.dietaryPreferences.join(', ')
        : 'Equilibrada'
    }

Para cada um dos 7 dias ("seg", "ter", "qua", "qui", "sex", "sab", "dom"), inclui 4 refeições: "Pequeno-almoço", "Almoço", "Jantar" e "Lanche".
Cada refeição deve ter 3 a 5 ingredientes com alternativa de substituição ("swapAlternative") e 2 a 3 passos curtos de preparação.`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És um planeador alimentar da FitAI. Gera planos semanais variados, realistas e equilibrados em português europeu (PT-PT), sem dietas extremas.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weekLabel: { type: Type.STRING },
              days: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayKey: { type: Type.STRING },
                    dayLabel: { type: Type.STRING },
                    slots: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          mealCategory: {
                            type: Type.STRING,
                            enum: ['Pequeno-almoço', 'Almoço', 'Jantar', 'Lanche'],
                          },
                          title: { type: Type.STRING },
                          prepTimeMin: { type: Type.NUMBER },
                          calories: { type: Type.NUMBER },
                          proteinG: { type: Type.NUMBER },
                          carbsG: { type: Type.NUMBER },
                          fatG: { type: Type.NUMBER },
                          fiberG: { type: Type.NUMBER },
                          ingredients: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                name: { type: Type.STRING },
                                amount: { type: Type.STRING },
                                swapAlternative: { type: Type.STRING },
                              },
                              required: ['name', 'amount', 'swapAlternative'],
                            },
                          },
                          steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                        },
                        required: [
                          'id',
                          'mealCategory',
                          'title',
                          'prepTimeMin',
                          'calories',
                          'proteinG',
                          'carbsG',
                          'fatG',
                          'fiberG',
                          'ingredients',
                          'steps',
                        ],
                      },
                    },
                  },
                  required: ['dayKey', 'dayLabel', 'slots'],
                },
              },
            },
            required: ['weekLabel', 'days'],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível gerar o plano semanal.');
    }
    return JSON.parse(response.text);
  }

  public async generateSmartMenu(params: {
    theme?: string;
    daysCount?: number;
    allergies?: string[];
    dietaryPreferences?: string[];
    dailyCalorieTarget?: number;
  }) {
    const safeDays = Math.min(7, Math.max(2, Number(params.daysCount) || 3));
    const ai = getAiClient();
    const prompt = `Cria um menu inteligente personalizado no Menu Intelligence da FitAI em português europeu (PT-PT):
Tema / Contexto: ${
      typeof params.theme === 'string' && params.theme.trim()
        ? params.theme.trim().slice(0, 140)
        : 'Marmitas práticas e equilibradas para dias de trabalho'
    }
Número de dias: ${safeDays}
Referência calórica diária aproximada: ${Number(params.dailyCalorieTarget) || 2100} kcal
Alergias obrigatórias a evitar: ${
      Array.isArray(params.allergies) && params.allergies.length
        ? params.allergies.join(', ')
        : 'Nenhuma'
    }
Preferências: ${
      Array.isArray(params.dietaryPreferences) && params.dietaryPreferences.length
        ? params.dietaryPreferences.join(', ')
        : 'Equilibrada'
    }

Para cada um dos ${safeDays} dias, cria "Almoço" e "Jantar" (e "Pequeno-almoço" se fizer sentido para o tema), com ingredientes, alternativas de troca ("swapAlternative") e passos curtos.`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o Smart Menu Creator da FitAI. Desenhas ementas temáticas práticas, saborosas e realistas em português europeu (PT-PT).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              days: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayKey: { type: Type.STRING },
                    dayLabel: { type: Type.STRING },
                    slots: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          mealCategory: {
                            type: Type.STRING,
                            enum: ['Pequeno-almoço', 'Almoço', 'Jantar', 'Lanche'],
                          },
                          title: { type: Type.STRING },
                          prepTimeMin: { type: Type.NUMBER },
                          calories: { type: Type.NUMBER },
                          proteinG: { type: Type.NUMBER },
                          carbsG: { type: Type.NUMBER },
                          fatG: { type: Type.NUMBER },
                          fiberG: { type: Type.NUMBER },
                          ingredients: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                name: { type: Type.STRING },
                                amount: { type: Type.STRING },
                                swapAlternative: { type: Type.STRING },
                              },
                              required: ['name', 'amount', 'swapAlternative'],
                            },
                          },
                          steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                        },
                        required: [
                          'id',
                          'mealCategory',
                          'title',
                          'prepTimeMin',
                          'calories',
                          'proteinG',
                          'carbsG',
                          'fatG',
                          'fiberG',
                          'ingredients',
                          'steps',
                        ],
                      },
                    },
                  },
                  required: ['dayKey', 'dayLabel', 'slots'],
                },
              },
            },
            required: ['title', 'summary', 'days'],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível criar o menu temático.');
    }
    return JSON.parse(response.text);
  }

  public async analyzeRestaurantMenu(params: {
    imageBase64?: unknown;
    mimeType?: unknown;
    menuText?: unknown;
    allergies?: unknown;
    dietaryPreferences?: unknown;
    wellnessGoals?: unknown;
  }) {
    const hasImage = typeof params.imageBase64 === 'string' && params.imageBase64.length >= 20;
    const hasText = typeof params.menuText === 'string' && params.menuText.trim().length >= 10;

    if (!hasImage && !hasText) {
      throw new ValidationError(
        'Envia uma fotografia da ementa ou cola o texto dos pratos para analisar.',
        400
      );
    }

    const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
    if (hasImage) {
      const validated = validateImagePayload(params.imageBase64, params.mimeType);
      parts.push({ inlineData: { mimeType: validated.mimeType, data: validated.base64 } });
    }

    const userAllergiesList = Array.isArray(params.allergies)
      ? params.allergies.filter((a): a is string => typeof a === 'string')
      : [];

    parts.push({
      text: `Analisa esta ementa de restaurante em português europeu (PT-PT).
${hasText ? `Texto do menu:\n${String(params.menuText).slice(0, 3500)}\n` : ''}
Alergias do utilizador (MUITO IMPORTANTE sinalizar matches): ${
        userAllergiesList.length ? userAllergiesList.join(', ') : 'Nenhuma declarada'
      }
Preferências: ${
        Array.isArray(params.dietaryPreferences) && params.dietaryPreferences.length
          ? params.dietaryPreferences.join(', ')
          : 'Equilibrada'
      }
Objetivos: ${
        Array.isArray(params.wellnessGoals) && params.wellnessGoals.length
          ? params.wellnessGoals.join(', ')
          : 'Equilíbrio nutricional'
      }

Extrai até 10 pratos visíveis na ementa, estima calorias e macros aproximados por dose de restaurante, classifica "suitability" ("equilibrado", "moderado", "ocasional"), identifica alergénios prováveis, define "matchesUserAllergy: true" caso colida com as alergias do utilizador, e sugere uma troca prática ao pedir ao empregado em "smartSwapTip".`,
    });

    const ai = getAiClient();
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_VISION,
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o Menu Intelligence / Restaurant AI da FitAI. Analisa ementas reais em português europeu (PT-PT), alertando claramente para alergénios e apresentando todas as calorias como estimativas.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              restaurantNote: { type: Type.STRING },
              topRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
              dishes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dishName: { type: Type.STRING },
                    section: { type: Type.STRING },
                    estimatedCalories: { type: Type.NUMBER },
                    estimatedProteinG: { type: Type.NUMBER },
                    estimatedCarbsG: { type: Type.NUMBER },
                    estimatedFatG: { type: Type.NUMBER },
                    suitability: {
                      type: Type.STRING,
                      enum: ['equilibrado', 'moderado', 'ocasional'],
                    },
                    detectedAllergens: { type: Type.ARRAY, items: { type: Type.STRING } },
                    matchesUserAllergy: { type: Type.BOOLEAN },
                    smartSwapTip: { type: Type.STRING },
                    ingredientsSummary: { type: Type.STRING },
                  },
                  required: [
                    'dishName',
                    'section',
                    'estimatedCalories',
                    'estimatedProteinG',
                    'estimatedCarbsG',
                    'estimatedFatG',
                    'suitability',
                    'detectedAllergens',
                    'matchesUserAllergy',
                    'smartSwapTip',
                    'ingredientsSummary',
                  ],
                },
              },
            },
            required: ['restaurantNote', 'topRecommendations', 'dishes'],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível analisar a ementa.');
    }
    return JSON.parse(response.text);
  }
}

export const menuIntelligenceService = new MenuIntelligenceService();
