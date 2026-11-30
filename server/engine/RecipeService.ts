import { ThinkingLevel, Type } from '@google/genai';
import { getAiClient, MODEL_TEXT, withGeminiRetry } from './geminiClient';
import { ValidationError } from './FoodVisionService';
import { nutritionService } from './NutritionService';

function safeHttpsImageUrl(url: unknown): string | undefined {
  if (typeof url !== 'string' || !url.startsWith('https://')) return undefined;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' && parsed.hostname.endsWith('openfoodfacts.org')) {
      return parsed.toString().slice(0, 400);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function normalizeOpenFoodFactsAllergens(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const mapPt: Record<string, string> = {
    milk: 'Lacticínios',
    gluten: 'Glúten',
    eggs: 'Ovo',
    nuts: 'Frutos de casca rija',
    peanuts: 'Amendoim',
    soybeans: 'Soja',
    fish: 'Peixe',
    crustaceans: 'Marisco',
    'sesame-seeds': 'Sésamo',
    mustard: 'Mostarda',
    celery: 'Aipo',
    sulphur: 'Sulfitos',
  };
  const out = new Set<string>();
  for (const tag of tags) {
    if (typeof tag !== 'string') continue;
    const raw = tag.includes(':') ? tag.split(':')[1] : tag;
    const clean = raw.trim().toLowerCase();
    out.add(mapPt[clean] || clean.charAt(0).toUpperCase() + clean.slice(1));
  }
  return Array.from(out).slice(0, 15);
}

export class RecipeService {
  public async suggestRecipes(params: {
    query?: string;
    mealType?: string;
    maxPrepTimeMin?: number;
    allergies?: string[];
    dietaryPreferences?: string[];
    wellnessGoals?: string[];
  }) {
    const ai = getAiClient();
    const timeConstraint =
      typeof params.maxPrepTimeMin === 'number' && params.maxPrepTimeMin > 0
        ? `Tempo máximo de preparação: até ${Math.min(180, params.maxPrepTimeMin)} minutos.`
        : 'Tempo de preparação: prático para o dia-a-dia.';

    const prompt = `Sugere 3 receitas saudáveis, saborosas e equilibradas em português europeu (PT-PT).
Ingredientes disponíveis em casa / pedido: ${
      typeof params.query === 'string' && params.query.trim()
        ? params.query.trim().slice(0, 260)
        : 'Refeições equilibradas e práticas com alimentos frescos'
    }
Tipo de refeição: ${typeof params.mealType === 'string' && params.mealType ? params.mealType : 'Qualquer'}
${timeConstraint}
Alergias a evitar obrigatoriamente: ${
      Array.isArray(params.allergies) && params.allergies.length
        ? params.allergies.join(', ')
        : 'Nenhuma declarada'
    }
Preferências alimentares: ${
      Array.isArray(params.dietaryPreferences) && params.dietaryPreferences.length
        ? params.dietaryPreferences.join(', ')
        : 'Sem restrições específicas'
    }
Objetivos de bem-estar: ${
      Array.isArray(params.wellnessGoals) && params.wellnessGoals.length
        ? params.wellnessGoals.join(', ')
        : 'Alimentação equilibrada'
    }

Inclui sempre para cada ingrediente uma alternativa de substituição prática ("swapAlternative") e apresenta os valores nutricionais como estimativas por porção.`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És um chef e nutricionista da FitAI. Cria receitas equilibradas, acessíveis e realistas em português europeu (PT-PT), respeitando rigorosamente alergias, tempo máximo e evitando dietas restritivas extremas.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                mealType: {
                  type: Type.STRING,
                  enum: ['Pequeno-almoço', 'Almoço', 'Jantar', 'Lanche'],
                },
                prepTimeMin: { type: Type.NUMBER },
                servings: { type: Type.NUMBER },
                description: { type: Type.STRING },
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
                steps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                nutritionEstimate: {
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
                allergenFreeNotes: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'id',
                'title',
                'mealType',
                'prepTimeMin',
                'servings',
                'description',
                'ingredients',
                'steps',
                'nutritionEstimate',
                'allergenFreeNotes',
              ],
            },
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível gerar sugestões de receitas.');
    }
    return JSON.parse(response.text);
  }

  public async compareFoods(params: { foodA: unknown; foodB: unknown }) {
    if (
      typeof params.foodA !== 'string' ||
      !params.foodA.trim() ||
      typeof params.foodB !== 'string' ||
      !params.foodB.trim()
    ) {
      throw new ValidationError('Indica dois alimentos válidos para comparar.', 400);
    }

    const ai = getAiClient();
    const prompt = `Compara nutricionalmente estes dois alimentos por 100 g em português europeu (PT-PT):
Alimento A: ${params.foodA.trim().slice(0, 100)}
Alimento B: ${params.foodB.trim().slice(0, 100)}

Apresenta estimativas médias por 100 g (calorias, proteína, hidratos, gordura, fibra), descrição breve dos ingredientes/composição típica, 2 destaques nutricionais para cada um, um resumo comparativo claro e uma sugestão prática de combinação.`;

    const response = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: MODEL_TEXT,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'És um especialista em composição alimentar da FitAI. Apresentas comparações claras e educativas por 100 g em português europeu (PT-PT), referindo sempre que são valores médios estimados.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              foodA: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  ingredientsSummary: { type: Type.STRING },
                  per100g: {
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
                  highlights: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['name', 'ingredientsSummary', 'per100g', 'highlights'],
              },
              foodB: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  ingredientsSummary: { type: Type.STRING },
                  per100g: {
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
                  highlights: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['name', 'ingredientsSummary', 'per100g', 'highlights'],
              },
              summary: { type: Type.STRING },
              pairingTip: { type: Type.STRING },
            },
            required: ['foodA', 'foodB', 'summary', 'pairingTip'],
          },
        },
      })
    );

    if (!response.text) {
      throw new Error('Não foi possível comparar os alimentos.');
    }
    const parsed = JSON.parse(response.text) as Record<string, any>;

    // Enrich with verified PortFIR/USDA 100g data when matched
    const matchA = nutritionService.findFoodMatch(params.foodA);
    if (matchA && parsed.foodA) {
      parsed.foodA.per100g = { ...matchA.per100g };
    }
    const matchB = nutritionService.findFoodMatch(params.foodB);
    if (matchB && parsed.foodB) {
      parsed.foodB.per100g = { ...matchB.per100g };
    }

    return parsed;
  }

  public async lookupBarcode(rawCodeInput: unknown) {
    const rawCode = String(rawCodeInput || '').trim();
    if (!/^[0-9]{6,14}$/.test(rawCode)) {
      throw new ValidationError(
        'Código de barras inválido. Insere entre 6 e 14 dígitos numéricos.',
        400
      );
    }

    const offRes = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${rawCode}.json`,
      {
        headers: {
          'User-Agent': 'FitAI-NutritionApp/2.0 (educational-nutrition)',
          Accept: 'application/json',
        },
      }
    );

    if (!offRes.ok) {
      throw new ValidationError(
        'Não foi possível consultar a base de dados de produtos neste momento.',
        502
      );
    }

    const payload = (await offRes.json()) as {
      status?: number;
      product?: Record<string, unknown>;
    };

    if (payload.status !== 1 || !payload.product) {
      throw new ValidationError(
        `Produto com código ${rawCode} não encontrado na base de dados Open Food Facts.`,
        404
      );
    }

    const p = payload.product;
    const nutriments = (p.nutriments as Record<string, unknown>) || {};
    const num = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10) / 10 : 0;

    const kcal100 =
      num(nutriments['energy-kcal_100g']) ||
      Math.round((num(nutriments['energy_100g']) || 0) / 4.184);
    const prot100 = num(nutriments['proteins_100g']);
    const carbs100 = num(nutriments['carbohydrates_100g']);
    const fat100 = num(nutriments['fat_100g']);
    const fiber100 = num(nutriments['fiber_100g']);
    const salt100 = num(nutriments['salt_100g']);
    const sugars100 = num(nutriments['sugars_100g']);

    const hasServing =
      typeof nutriments['energy-kcal_serving'] === 'number' ||
      typeof nutriments['proteins_serving'] === 'number';

    return {
      barcode: rawCode,
      name: String(
        p.product_name_pt || p.product_name || p.generic_name_pt || 'Produto alimentar'
      ).slice(0, 140),
      brand: String(p.brands || 'Marca não especificada').slice(0, 100),
      imageUrl: safeHttpsImageUrl(p.image_front_small_url || p.image_front_url),
      servingSizeLabel:
        typeof p.serving_size === 'string' ? p.serving_size.slice(0, 60) : undefined,
      nutriScore:
        typeof p.nutriscore_grade === 'string'
          ? p.nutriscore_grade.toUpperCase().slice(0, 2)
          : undefined,
      ingredientsText: String(
        p.ingredients_text_pt ||
          p.ingredients_text_en ||
          p.ingredients_text ||
          'Lista de ingredientes não declarada na base de dados para este código.'
      ).slice(0, 1200),
      allergens: normalizeOpenFoodFactsAllergens(p.allergens_tags),
      per100g: {
        calories: Math.round(kcal100),
        proteinG: prot100,
        carbsG: carbs100,
        fatG: fat100,
        fiberG: fiber100,
        saltG: salt100,
        sugarsG: sugars100,
      },
      ...(hasServing
        ? {
            perServing: {
              calories: Math.round(num(nutriments['energy-kcal_serving'])),
              proteinG: num(nutriments['proteins_serving']),
              carbsG: num(nutriments['carbohydrates_serving']),
              fatG: num(nutriments['fat_serving']),
              fiberG: num(nutriments['fiber_serving']),
            },
          }
        : {}),
      sourceLabel: 'Informação nutricional declarada (Open Food Facts)',
    };
  }
}

export const recipeService = new RecipeService();
