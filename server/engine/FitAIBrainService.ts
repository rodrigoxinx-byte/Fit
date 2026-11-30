import { ThinkingLevel, Type } from '@google/genai';
import {
  getAiClient,
  MODEL_TEXT,
  MODEL_TRANSCRIBE,
  MODEL_TTS,
  withGeminiRetry,
} from './geminiClient';
import { ValidationError } from './FoodVisionService';

const ALLOWED_AUDIO_MIME = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/mp4',
]);

export class FitAIBrainService {
  public async chat(params: {
    messages: Array<{ role?: string; content?: string }>;
    userContext?: {
      displayName?: string;
      allergies?: string[];
      dietaryPreferences?: string[];
      wellnessGoals?: string[];
      recentMealsSummary?: string;
    };
  }): Promise<string> {
    if (!Array.isArray(params.messages) || params.messages.length === 0) {
      throw new ValidationError('Envia uma pergunta para o assistente.', 400);
    }

    const ai = getAiClient();
    const contextLines: string[] = [];
    if (params.userContext?.displayName) {
      contextLines.push(`Utilizador: ${String(params.userContext.displayName).slice(0, 60)}`);
    }
    if (Array.isArray(params.userContext?.allergies) && params.userContext.allergies.length > 0) {
      contextLines.push(`Alergias declaradas: ${params.userContext.allergies.join(', ')}`);
    }
    if (
      Array.isArray(params.userContext?.dietaryPreferences) &&
      params.userContext.dietaryPreferences.length > 0
    ) {
      contextLines.push(
        `Preferências alimentares: ${params.userContext.dietaryPreferences.join(', ')}`
      );
    }
    if (
      Array.isArray(params.userContext?.wellnessGoals) &&
      params.userContext.wellnessGoals.length > 0
    ) {
      contextLines.push(`Objetivos de bem-estar: ${params.userContext.wellnessGoals.join(', ')}`);
    }
    if (
      typeof params.userContext?.recentMealsSummary === 'string' &&
      params.userContext.recentMealsSummary
    ) {
      contextLines.push(
        `Resumo recente: ${params.userContext.recentMealsSummary.slice(0, 800)}`
      );
    }

    const formattedHistory = params.messages
      .slice(-10)
      .map((m) => {
        const roleLabel = m.role === 'assistant' ? 'FitAI Brain' : 'Utilizador';
        return `${roleLabel}: ${String(m.content ?? '').slice(0, 2000)}`;
      })
      .join('\n\n');

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: `Contexto do perfil:\n${
          contextLines.join('\n') || 'Sem preferências adicionais.'
        }\n\nConversa:\n${formattedHistory}\n\nResponde à última mensagem do utilizador de forma clara, educativa e prática em português europeu (PT-PT).`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o FitAI Brain (AI Food Coach) da FitAI. Dás informações educativas, práticas e baseadas em evidência nutricional equilibrada em português europeu (PT-PT). Nunca prescreves dietas extremas, restrições calóricas severas, jejuns perigosos ou planos médicos clínicos.',
        },
      })
    );

    const reply = response.text?.trim();
    if (!reply) {
      throw new Error('Não foi possível gerar resposta neste momento.');
    }
    return reply;
  }

  public async analyzeEatingPatterns(params: {
    mealsSummary: Array<Record<string, unknown>>;
    userContext?: Record<string, unknown>;
  }): Promise<string> {
    if (!Array.isArray(params.mealsSummary) || params.mealsSummary.length === 0) {
      throw new ValidationError(
        'Regista pelo menos uma refeição no diário para analisar padrões alimentares.',
        400
      );
    }

    const ai = getAiClient();
    const condensedMeals = params.mealsSummary
      .slice(0, 20)
      .map(
        (m) =>
          `- ${String(m.mealCategory || '')} | ${String(m.mealName || '').slice(0, 80)} (~${
            Number(m.calories) || 0
          } kcal, P ${Number(m.proteinG) || 0}g, HC ${Number(m.carbsG) || 0}g, G ${
            Number(m.fatG) || 0
          }g, Fib ${Number(m.fiberG) || 0}g) | Alimentos: ${
            Array.isArray(m.foods) ? m.foods.slice(0, 6).join(', ') : ''
          }`
      )
      .join('\n');

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: `Analisa os padrões alimentares recentes deste utilizador em português europeu (PT-PT):
Perfil: ${JSON.stringify(params.userContext || {}).slice(0, 500)}
Registos recentes:
${condensedMeals}

Identifica:
1. Pontos fortes do equilíbrio atual (proteína, fibra, regularidade).
2. Padrões observados (repetição de alimentos, distribuição energética entre refeições).
3. 3 recomendações educativas práticas para aumentar a variedade e o bem-estar sem dietas restritivas.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o FitAI Brain da FitAI. Faz análises educativas, empáticas e equilibradas dos padrões alimentares em português europeu (PT-PT), distinguindo estimativas de medições exatas.',
        },
      })
    );

    const analysis = response.text?.trim();
    if (!analysis) {
      throw new Error('Não foi possível gerar análise de padrões.');
    }
    return analysis;
  }

  public async suggestFoodSwaps(params: {
    foodName: unknown;
    goalFocus?: unknown;
    allergies?: unknown;
  }) {
    if (typeof params.foodName !== 'string' || params.foodName.trim().length < 2) {
      throw new ValidationError('Indica um alimento válido para substituir.', 400);
    }
    const ai = getAiClient();
    const prompt = `Sugere 3 substituições inteligentes ("Smart Food Swap") em português europeu (PT-PT) para:
Alimento original (100 g ou porção padrão equivalente): ${params.foodName.trim().slice(0, 120)}
Objetivo da troca: ${
      typeof params.goalFocus === 'string' && params.goalFocus.trim()
        ? params.goalFocus.trim().slice(0, 100)
        : 'Mais proteína/fibra e menor densidade calórica'
    }
Alergias a evitar: ${
      Array.isArray(params.allergies) && params.allergies.length
        ? params.allergies.join(', ')
        : 'Nenhuma'
    }

Indica as diferenças estimadas (deltas) de calorias, proteína, hidratos, gordura e fibra face ao alimento original.`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o módulo Smart Food Swap da FitAI. Propões trocas realistas, saborosas e acessíveis em supermercados portugueses.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              originalFood: { type: Type.STRING },
              originalSummary: { type: Type.STRING },
              swaps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    substituteName: { type: Type.STRING },
                    portionLabel: { type: Type.STRING },
                    caloriesDelta: { type: Type.NUMBER },
                    proteinDeltaG: { type: Type.NUMBER },
                    carbsDeltaG: { type: Type.NUMBER },
                    fatDeltaG: { type: Type.NUMBER },
                    fiberDeltaG: { type: Type.NUMBER },
                    reason: { type: Type.STRING },
                    bestUseCase: { type: Type.STRING },
                  },
                  required: [
                    'substituteName',
                    'portionLabel',
                    'caloriesDelta',
                    'proteinDeltaG',
                    'carbsDeltaG',
                    'fatDeltaG',
                    'fiberDeltaG',
                    'reason',
                    'bestUseCase',
                  ],
                },
              },
            },
            required: ['originalFood', 'originalSummary', 'swaps'],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível gerar substituições.');
    }
    return JSON.parse(response.text);
  }

  public async runFoodLab(params: {
    dishName: unknown;
    transformationGoal?: unknown;
    allergies?: unknown;
  }) {
    if (typeof params.dishName !== 'string' || params.dishName.trim().length < 2) {
      throw new ValidationError('Indica um prato para experimentar no Smart Food Creator.', 400);
    }
    const ai = getAiClient();
    const prompt = `Cria uma alternativa experimental equilibrada no AI Food Lab / Smart Food Creator da FitAI em português europeu (PT-PT):
Prato clássico: ${params.dishName.trim().slice(0, 140)}
Objetivo da transformação: ${
      typeof params.transformationGoal === 'string' && params.transformationGoal.trim()
        ? params.transformationGoal.trim().slice(0, 120)
        : 'Versão mais proteica, rica em fibra e com menos gorduras saturadas'
    }
Alergias a evitar obrigatoriamente: ${
      Array.isArray(params.allergies) && params.allergies.length
        ? params.allergies.join(', ')
        : 'Nenhuma'
    }

Mostra a estimativa nutricional da receita tradicional vs a versão Food Lab, lista ingredientes ocultos típicos da versão original ("hiddenIngredientsDetected"), explica as alterações-chave ("keyChanges") e fornece a receita completa com passos.`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o AI Food Lab da FitAI. Reinventas pratos tradicionais mantendo o prazer gastronómico com melhor perfil nutricional estimado.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              originalDish: { type: Type.STRING },
              variantTitle: { type: Type.STRING },
              goalLabel: { type: Type.STRING },
              summary: { type: Type.STRING },
              originalEstimate: {
                type: Type.OBJECT,
                properties: {
                  calories: { type: Type.NUMBER },
                  proteinG: { type: Type.NUMBER },
                  carbsG: { type: Type.NUMBER },
                  fatG: { type: Type.NUMBER },
                  fiberG: { type: Type.NUMBER },
                },
                required: ['calories', 'proteinG', 'carbsG', 'fatG', 'fiberG'],
              },
              variantEstimate: {
                type: Type.OBJECT,
                properties: {
                  calories: { type: Type.NUMBER },
                  proteinG: { type: Type.NUMBER },
                  carbsG: { type: Type.NUMBER },
                  fatG: { type: Type.NUMBER },
                  fiberG: { type: Type.NUMBER },
                },
                required: ['calories', 'proteinG', 'carbsG', 'fatG', 'fiberG'],
              },
              hiddenIngredientsDetected: { type: Type.ARRAY, items: { type: Type.STRING } },
              keyChanges: { type: Type.ARRAY, items: { type: Type.STRING } },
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
              'originalDish',
              'variantTitle',
              'goalLabel',
              'summary',
              'originalEstimate',
              'variantEstimate',
              'hiddenIngredientsDetected',
              'keyChanges',
              'ingredients',
              'steps',
            ],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível gerar a experiência no Food Lab.');
    }
    return JSON.parse(response.text);
  }

  public async recommendByTaste(params: {
    preferences?: string[];
    allergies?: string[];
    favoriteTitles?: string[];
    recentMealNames?: string[];
    cravingMood?: string;
  }) {
    const ai = getAiClient();
    const prompt = `Atua como Taste AI da FitAI em português europeu (PT-PT).
Preferências declaradas: ${
      Array.isArray(params.preferences) && params.preferences.length
        ? params.preferences.join(', ')
        : 'Mediterrânica equilibrada'
    }
Alergias obrigatórias a evitar: ${
      Array.isArray(params.allergies) && params.allergies.length
        ? params.allergies.join(', ')
        : 'Nenhuma'
    }
Favoritos guardados: ${
      Array.isArray(params.favoriteTitles) && params.favoriteTitles.length
        ? params.favoriteTitles.slice(0, 10).join(', ')
        : 'Sem favoritos ainda'
    }
Refeições recentes: ${
      Array.isArray(params.recentMealNames) && params.recentMealNames.length
        ? params.recentMealNames.slice(0, 10).join(', ')
        : 'Pratos variados'
    }
Estado de espírito / desejo atual: ${
      typeof params.cravingMood === 'string' && params.cravingMood.trim()
        ? params.cravingMood.trim().slice(0, 140)
        : 'Algo equilibrado, saboroso e prático'
    }

Resume o perfil de paladar do utilizador e sugere 4 refeições personalizadas explicando por que encaixam no gosto e objetivos dele.`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o Taste AI da FitAI. Recomendas refeições saborosas e equilibradas em português europeu (PT-PT), respeitando rigorosamente alergias.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              flavorProfileSummary: { type: Type.STRING },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    mealCategory: {
                      type: Type.STRING,
                      enum: ['Pequeno-almoço', 'Almoço', 'Jantar', 'Lanche'],
                    },
                    whyItFitsYou: { type: Type.STRING },
                    estimatedCalories: { type: Type.NUMBER },
                    estimatedProteinG: { type: Type.NUMBER },
                    keyIngredients: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: [
                    'title',
                    'mealCategory',
                    'whyItFitsYou',
                    'estimatedCalories',
                    'estimatedProteinG',
                    'keyIngredients',
                  ],
                },
              },
            },
            required: ['flavorProfileSummary', 'recommendations'],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível gerar recomendações de gosto.');
    }
    return JSON.parse(response.text);
  }

  public async searchMealMemory(params: {
    query: unknown;
    mealsIndex: unknown;
  }) {
    if (typeof params.query !== 'string' || !params.query.trim()) {
      throw new ValidationError('Escreve uma pergunta sobre o teu histórico.', 400);
    }
    const queryText = params.query.trim().slice(0, 220);
    if (!Array.isArray(params.mealsIndex) || params.mealsIndex.length === 0) {
      return {
        answer:
          'Ainda não tens refeições suficientes no diário para pesquisar com o AI Meal Memory.',
        matchedMealIds: [],
        highlights: [],
      };
    }

    const ai = getAiClient();
    const condensed = params.mealsIndex.slice(0, 40).map((m: Record<string, unknown>) => ({
      id: String(m.id || ''),
      mealName: String(m.mealName || '').slice(0, 100),
      mealCategory: String(m.mealCategory || ''),
      analyzedAt: String(m.analyzedAt || ''),
      calories: Number(m.totalCalories) || 0,
      proteinG: Number(m.totalProteinG) || 0,
      carbsG: Number(m.totalCarbsG) || 0,
      fatG: Number(m.totalFatG) || 0,
      fiberG: Number(m.totalFiberG) || 0,
      foods: Array.isArray(m.foods) ? m.foods.slice(0, 6) : [],
    }));

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: `Pesquisa no histórico real de refeições deste utilizador em português europeu (PT-PT) e responde à pergunta usando exclusivamente os IDs e dados fornecidos abaixo.
Pergunta do utilizador: "${queryText}"
Histórico disponível: ${JSON.stringify(condensed)}

Devolve "matchedMealIds" com os IDs exatos das refeições relevantes (máximo 8), "answer" explicando diretamente o que foi encontrado com datas/nomes reais, e 2 a 3 "highlights" curtos.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o AI Meal Memory da FitAI. Só citas refeições que existam na lista recebida; se nenhuma corresponder, dizes claramente que não encontraste registos compatíveis.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              matchedMealIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['answer', 'matchedMealIds', 'highlights'],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível pesquisar na memória alimentar.');
    }
    return JSON.parse(response.text);
  }

  public async parseVoiceFood(params: {
    audioBase64?: unknown;
    audioMimeType?: unknown;
    transcriptText?: unknown;
    allergies?: unknown;
  }) {
    const ai = getAiClient();
    let finalTranscript =
      typeof params.transcriptText === 'string'
        ? params.transcriptText.trim().slice(0, 1500)
        : '';

    const audioData = typeof params.audioBase64 === 'string' ? params.audioBase64 : '';
    if (audioData.length > 20) {
      const cleanMime = String(params.audioMimeType || 'audio/webm').split(';')[0].trim();
      if (!ALLOWED_AUDIO_MIME.has(cleanMime)) {
        throw new ValidationError('Formato de áudio não suportado.', 400);
      }
      if (audioData.length > 10_000_000) {
        throw new ValidationError('Gravação demasiado longa (máximo 7 MB).', 413);
      }
      const transcribeRes = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: MODEL_TRANSCRIBE,
          contents: {
            parts: [
              { inlineData: { mimeType: cleanMime, data: audioData } },
              {
                text: 'Transcreve exatamente este áudio em português europeu (PT-PT) descrevendo alimentos ou refeições.',
              },
            ],
          },
        })
      );
      finalTranscript = (transcribeRes.text || '').trim();
    }

    if (!finalTranscript || finalTranscript.length < 3) {
      throw new ValidationError(
        'Não foi possível detetar fala ou descrição alimentar. Tenta novamente.',
        400
      );
    }

    const structuredRes = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: `Converte esta descrição falada de uma refeição em português europeu (PT-PT) numa estimativa nutricional estruturada:
Texto transcrito: "${finalTranscript}"
Alergias do utilizador: ${
          Array.isArray(params.allergies) && params.allergies.length
            ? params.allergies.join(', ')
            : 'Nenhuma declarada'
        }

Identifica cada alimento individualmente com peso estimado em gramas, quantidade legível, calorias, proteína, hidratos, gordura, fibra, ingredientes prováveis e zona ("Prato"). Indica claramente na avaliação que os valores são estimativas baseadas na descrição por voz.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És o módulo Voice Food AI da FitAI. Transformas descrições faladas em registos nutricionais estruturados em português europeu (PT-PT), apresentando estimativas aproximadas.',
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
                    probableIngredients: { type: Type.ARRAY, items: { type: Type.STRING } },
                    confidence: { type: Type.STRING, enum: ['alta', 'média', 'baixa'] },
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
              allergens: { type: Type.ARRAY, items: { type: Type.STRING } },
              nutritionalEvaluation: { type: Type.STRING },
              suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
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

    if (!structuredRes.text) {
      throw new Error('Não foi possível estruturar os alimentos falados.');
    }
    return {
      transcript: finalTranscript,
      analysis: JSON.parse(structuredRes.text),
    };
  }

  public async synthesizeCookingStep(text: unknown) {
    if (typeof text !== 'string' || !text.trim()) {
      throw new ValidationError('Texto do passo em falta.', 400);
    }
    const ai = getAiClient();
    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TTS,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim().slice(0, 600),
                speechMetadata: {
                  style: 'Calm, clear culinary assistant speaking European Portuguese',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      })
    );

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('Não foi possível gerar áudio para este passo.');
    }
    return { audioBase64: base64Audio, mimeType: 'audio/wav' };
  }
}

export const fitaiBrainService = new FitAIBrainService();
