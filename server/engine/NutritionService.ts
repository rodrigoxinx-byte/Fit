import type { FoodIntelligenceItem, NutritionEstimateBlock } from './types';

export interface VerifiedFoodReference {
  id: string;
  canonicalName: string;
  aliases: string[];
  per100g: NutritionEstimateBlock;
  sourceLabel: string;
}

/**
 * Curated food composition reference table (per 100g) derived from Portuguese/Mediterranean
 * food composition tables (PortFIR/INSA & USDA FoodData Central standard reference values).
 * Used by NutritionService to ground calculations deterministically whenever a food matches.
 */
export const VERIFIED_FOOD_DB: VerifiedFoodReference[] = [
  {
    id: 'salmao_grelhado',
    canonicalName: 'Salmão grelhado',
    aliases: ['salmao', 'salmao grelhado', 'filete de salmao', 'posta de salmao'],
    per100g: { calories: 206, proteinG: 22.1, carbsG: 0, fatG: 12.4, fiberG: 0 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'peito_frango',
    canonicalName: 'Peito de frango grelhado',
    aliases: ['peito de frango', 'frango grelhado', 'filete de frango', 'frango'],
    per100g: { calories: 165, proteinG: 31.0, carbsG: 0, fatG: 3.6, fiberG: 0 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'peito_peru',
    canonicalName: 'Peito de peru grelhado',
    aliases: ['peito de peru', 'peru grelhado', 'bife de peru'],
    per100g: { calories: 135, proteinG: 29.0, carbsG: 0, fatG: 1.8, fiberG: 0 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'bacalhau_cozido',
    canonicalName: 'Bacalhau cozido',
    aliases: ['bacalhau', 'bacalhau cozido', 'lombo de bacalhau', 'bacalhau assado'],
    per100g: { calories: 105, proteinG: 23.0, carbsG: 0, fatG: 0.9, fiberG: 0 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'atum_natural',
    canonicalName: 'Atum ao natural',
    aliases: ['atum', 'atum ao natural', 'lata de atum', 'filete de atum'],
    per100g: { calories: 116, proteinG: 25.5, carbsG: 0, fatG: 0.8, fiberG: 0 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'ovo_cozido',
    canonicalName: 'Ovo inteiro cozido/escalfado',
    aliases: ['ovo', 'ovos', 'ovo cozido', 'ovo escalfado', 'ovo estrelado'],
    per100g: { calories: 155, proteinG: 12.6, carbsG: 1.1, fatG: 10.6, fiberG: 0 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'bife_vaca',
    canonicalName: 'Bife de vaca magro grelhado',
    aliases: ['bife de vaca', 'carne de vaca', 'vazia grelhada', 'bife grelhado'],
    per100g: { calories: 192, proteinG: 27.5, carbsG: 0, fatG: 8.5, fiberG: 0 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'tofu_firme',
    canonicalName: 'Tofu firme',
    aliases: ['tofu', 'tofu grelhado', 'tofu firme'],
    per100g: { calories: 144, proteinG: 15.8, carbsG: 2.8, fatG: 8.7, fiberG: 2.3 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'arroz_branco',
    canonicalName: 'Arroz branco cozido',
    aliases: ['arroz', 'arroz branco', 'arroz basmati', 'arroz agulha', 'arroz cozido'],
    per100g: { calories: 130, proteinG: 2.7, carbsG: 28.2, fatG: 0.3, fiberG: 0.4 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'arroz_integral',
    canonicalName: 'Arroz integral cozido',
    aliases: ['arroz integral'],
    per100g: { calories: 112, proteinG: 2.6, carbsG: 23.5, fatG: 0.9, fiberG: 1.8 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'quinoa_cozida',
    canonicalName: 'Quinoa cozida',
    aliases: ['quinoa', 'quinoa cozida', 'quinoa tricolor'],
    per100g: { calories: 120, proteinG: 4.4, carbsG: 21.3, fatG: 1.9, fiberG: 2.8 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'batata_doce',
    canonicalName: 'Batata-doce assada/cozida',
    aliases: ['batata doce', 'batata-doce', 'batata doce assada'],
    per100g: { calories: 90, proteinG: 2.0, carbsG: 20.7, fatG: 0.2, fiberG: 3.3 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'batata_cozida',
    canonicalName: 'Batata cozida',
    aliases: ['batata cozida', 'batatas cozidas', 'batata assada'],
    per100g: { calories: 87, proteinG: 1.9, carbsG: 20.1, fatG: 0.1, fiberG: 1.8 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'massa_cozida',
    canonicalName: 'Massa cozida (esparguete/penne)',
    aliases: ['massa', 'massa cozida', 'esparguete', 'penne', 'macarrao'],
    per100g: { calories: 131, proteinG: 5.0, carbsG: 25.0, fatG: 1.1, fiberG: 1.8 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'aveia_flocos',
    canonicalName: 'Flocos de aveia',
    aliases: ['aveia', 'flocos de aveia', 'papas de aveia'],
    per100g: { calories: 379, proteinG: 13.2, carbsG: 67.7, fatG: 6.5, fiberG: 10.1 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'pao_integral',
    canonicalName: 'Pão integral/mistura',
    aliases: ['pao integral', 'pao escuro', 'pao de centeio', 'tosta integral', 'pao'],
    per100g: { calories: 252, proteinG: 9.2, carbsG: 43.1, fatG: 3.4, fiberG: 6.8 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'grao_bico',
    canonicalName: 'Grão-de-bico cozido',
    aliases: ['grao de bico', 'grao-de-bico', 'grao cozido'],
    per100g: { calories: 164, proteinG: 8.9, carbsG: 27.4, fatG: 2.6, fiberG: 7.6 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'feijao_preto',
    canonicalName: 'Feijão cozido',
    aliases: ['feijao', 'feijao preto', 'feijao encarnado', 'feijao frade'],
    per100g: { calories: 132, proteinG: 8.9, carbsG: 23.7, fatG: 0.5, fiberG: 8.7 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'lentilhas',
    canonicalName: 'Lentilhas cozidas',
    aliases: ['lentilhas', 'lentilhas cozidas'],
    per100g: { calories: 116, proteinG: 9.0, carbsG: 20.1, fatG: 0.4, fiberG: 7.9 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'iogurte_grego',
    canonicalName: 'Iogurte grego natural',
    aliases: ['iogurte grego', 'iogurte natural', 'skyr', 'iogurte proteico'],
    per100g: { calories: 97, proteinG: 9.0, carbsG: 3.9, fatG: 5.0, fiberG: 0 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'queijo_fresco',
    canonicalName: 'Queijo fresco magro',
    aliases: ['queijo fresco', 'requeijao', 'queijo quark'],
    per100g: { calories: 98, proteinG: 12.4, carbsG: 3.4, fatG: 4.1, fiberG: 0 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'abacate',
    canonicalName: 'Abacate fresco',
    aliases: ['abacate', 'meio abacate', 'guacamole'],
    per100g: { calories: 160, proteinG: 2.0, carbsG: 8.5, fatG: 14.7, fiberG: 6.7 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'azeite',
    canonicalName: 'Azeite virgem extra',
    aliases: ['azeite', 'azeite virgem extra', 'fio de azeite'],
    per100g: { calories: 884, proteinG: 0, carbsG: 0, fatG: 100, fiberG: 0 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'brocolos',
    canonicalName: 'Brócolos cozidos/vapor',
    aliases: ['brocolos', 'brocolos cozidos', 'brocolo'],
    per100g: { calories: 35, proteinG: 2.4, carbsG: 7.2, fatG: 0.4, fiberG: 3.3 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'espinafres',
    canonicalName: 'Espinafres frescos/salteados',
    aliases: ['espinafres', 'espinafre'],
    per100g: { calories: 23, proteinG: 2.9, carbsG: 3.6, fatG: 0.4, fiberG: 2.2 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'salada_verde',
    canonicalName: 'Salada mista (alface, tomate, pepino)',
    aliases: ['salada', 'salada mista', 'alface', 'rucula', 'legumes salteados'],
    per100g: { calories: 21, proteinG: 1.3, carbsG: 3.8, fatG: 0.2, fiberG: 1.8 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'tomate',
    canonicalName: 'Tomate fresco',
    aliases: ['tomate', 'tomate cherry'],
    per100g: { calories: 18, proteinG: 0.9, carbsG: 3.9, fatG: 0.2, fiberG: 1.2 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'cenoura',
    canonicalName: 'Cenoura crua/cozida',
    aliases: ['cenoura', 'cenouras'],
    per100g: { calories: 41, proteinG: 0.9, carbsG: 9.6, fatG: 0.2, fiberG: 2.8 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'banana',
    canonicalName: 'Banana',
    aliases: ['banana', 'bananas'],
    per100g: { calories: 89, proteinG: 1.1, carbsG: 22.8, fatG: 0.3, fiberG: 2.6 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'maca',
    canonicalName: 'Maçã fresca',
    aliases: ['maca', 'macas'],
    per100g: { calories: 52, proteinG: 0.3, carbsG: 13.8, fatG: 0.2, fiberG: 2.4 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'mirtilos',
    canonicalName: 'Mirtilos / frutos vermelhos',
    aliases: ['mirtilos', 'frutos vermelhos', 'morangos', 'framboesas'],
    per100g: { calories: 57, proteinG: 0.7, carbsG: 14.5, fatG: 0.3, fiberG: 2.4 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
  {
    id: 'amendoas',
    canonicalName: 'Amêndoas / frutos secos',
    aliases: ['amendoas', 'nozes', 'frutos secos', 'caju'],
    per100g: { calories: 579, proteinG: 21.2, carbsG: 21.6, fatG: 49.9, fiberG: 12.5 },
    sourceLabel: 'Base Nutricional Verificada (PortFIR/USDA)',
  },
];

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function roundOne(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 10) / 10;
}

export class NutritionService {
  public findFoodMatch(foodName: string): VerifiedFoodReference | null {
    const clean = normalizeKey(foodName);
    if (!clean) return null;

    // 1. Exact alias match
    for (const entry of VERIFIED_FOOD_DB) {
      if (entry.aliases.some((alias) => normalizeKey(alias) === clean)) {
        return entry;
      }
    }

    // 2. Longest substring match (avoid matching "ovo" inside "novo" using word boundaries)
    let bestMatch: { entry: VerifiedFoodReference; score: number } | null = null;
    for (const entry of VERIFIED_FOOD_DB) {
      for (const alias of entry.aliases) {
        const normAlias = normalizeKey(alias);
        const escaped = normAlias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(^|\\s)${escaped}(\\s|$)`);
        if (regex.test(clean)) {
          const score = normAlias.length;
          if (!bestMatch || score > bestMatch.score) {
            bestMatch = { entry, score };
          }
        }
      }
    }

    return bestMatch ? bestMatch.entry : null;
  }

  public calculateNutritionForGrams(
    per100g: NutritionEstimateBlock,
    grams: number
  ): NutritionEstimateBlock {
    const safeGrams = Number.isFinite(grams) && grams > 0 ? Math.min(5000, grams) : 100;
    const factor = safeGrams / 100;
    return {
      calories: Math.round(per100g.calories * factor),
      proteinG: roundOne(per100g.proteinG * factor),
      carbsG: roundOne(per100g.carbsG * factor),
      fatG: roundOne(per100g.fatG * factor),
      fiberG: roundOne(per100g.fiberG * factor),
    };
  }

  public mapConfidenceScore(confidence: unknown): {
    label: 'alta' | 'média' | 'baixa';
    score: number;
  } {
    if (typeof confidence === 'number' && Number.isFinite(confidence)) {
      const clamped = Math.min(0.99, Math.max(0.2, Math.round(confidence * 100) / 100));
      const label = clamped >= 0.8 ? 'alta' : clamped >= 0.55 ? 'média' : 'baixa';
      return { label, score: clamped };
    }
    if (confidence === 'alta') return { label: 'alta', score: 0.88 };
    if (confidence === 'baixa') return { label: 'baixa', score: 0.45 };
    return { label: 'média', score: 0.72 };
  }

  public enrichIdentifiedFood(rawFood: {
    id?: string;
    name?: string;
    quantityLabel?: string;
    grams?: number;
    calories?: number;
    proteinG?: number;
    carbsG?: number;
    fatG?: number;
    fiberG?: number;
    probableIngredients?: string[];
    confidence?: unknown;
    plateZone?: string;
  }): FoodIntelligenceItem {
    const name = String(rawFood.name || 'Alimento identificado').trim().slice(0, 120);
    const grams = Math.max(5, Math.min(3000, Math.round(Number(rawFood.grams) || 100)));
    const quantityLabel = String(rawFood.quantityLabel || `${grams} g`).trim().slice(0, 60);
    const probable = Array.isArray(rawFood.probableIngredients)
      ? rawFood.probableIngredients
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(0, 12)
      : [];
    const { label: confLabel, score: confScore } = this.mapConfidenceScore(rawFood.confidence);

    const matched = this.findFoodMatch(name);
    let estimates: NutritionEstimateBlock;
    let nutritionSource: FoodIntelligenceItem['nutrition_source'] = 'ai_visual_estimate';
    let matchedName: string | undefined;

    if (matched) {
      estimates = this.calculateNutritionForGrams(matched.per100g, grams);
      nutritionSource = 'verified_food_db';
      matchedName = matched.canonicalName;
    } else {
      estimates = {
        calories: Math.max(0, Math.round(Number(rawFood.calories) || 0)),
        proteinG: roundOne(Number(rawFood.proteinG) || 0),
        carbsG: roundOne(Number(rawFood.carbsG) || 0),
        fatG: roundOne(Number(rawFood.fatG) || 0),
        fiberG: roundOne(Number(rawFood.fiberG) || 0),
      };
    }

    return {
      id: String(rawFood.id || `food_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
      name,
      quantityLabel,
      grams,
      estimated_quantity_g: grams,
      calories: estimates.calories,
      proteinG: estimates.proteinG,
      carbsG: estimates.carbsG,
      fatG: estimates.fatG,
      fiberG: estimates.fiberG,
      probableIngredients: probable,
      probable_ingredients: probable,
      confidence: confLabel,
      confidence_score: confScore,
      plateZone: String(rawFood.plateZone || 'Prato').slice(0, 40),
      nutrition_source: nutritionSource,
      ...(matchedName ? { nutrition_matched_food: matchedName } : {}),
      nutrition_estimates: estimates,
    };
  }

  public summarizeMealFromFoods(foods: FoodIntelligenceItem[]) {
    const totals = foods.reduce(
      (acc, f) => {
        acc.totalCalories += f.calories;
        acc.totalProteinG += f.proteinG;
        acc.totalCarbsG += f.carbsG;
        acc.totalFatG += f.fatG;
        acc.totalFiberG += f.fiberG;
        if (f.nutrition_source === 'verified_food_db') acc.verifiedCount += 1;
        else if (f.nutrition_source === 'open_food_facts') acc.openFoodFactsCount += 1;
        else acc.aiEstimatedCount += 1;
        return acc;
      },
      {
        totalCalories: 0,
        totalProteinG: 0,
        totalCarbsG: 0,
        totalFatG: 0,
        totalFiberG: 0,
        verifiedCount: 0,
        openFoodFactsCount: 0,
        aiEstimatedCount: 0,
      }
    );

    return {
      totalCalories: Math.round(totals.totalCalories),
      totalProteinG: roundOne(totals.totalProteinG),
      totalCarbsG: roundOne(totals.totalCarbsG),
      totalFatG: roundOne(totals.totalFatG),
      totalFiberG: roundOne(totals.totalFiberG),
      sources: {
        verifiedCount: totals.verifiedCount,
        openFoodFactsCount: totals.openFoodFactsCount,
        aiEstimatedCount: totals.aiEstimatedCount,
      },
    };
  }
}

export const nutritionService = new NutritionService();
