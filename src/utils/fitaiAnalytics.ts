import type {
  MealRecord,
  RecipeIngredient,
  ShoppingCategory,
  ShoppingItem,
  WaterLog,
} from '../types/fitai';
import { roundInt, roundOne, toLocalDateKey } from './nutrition';

export interface TopFoodStat {
  name: string;
  count: number;
  avgCalories: number;
}

export function computeTopConsumedFoods(meals: MealRecord[], limit = 6): TopFoodStat[] {
  const map = new Map<string, { displayName: string; count: number; totalCal: number }>();

  for (const meal of meals) {
    for (const food of meal.foods) {
      const clean = food.name.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      const prev = map.get(key);
      if (prev) {
        prev.count += 1;
        prev.totalCal += Number(food.calories) || 0;
      } else {
        map.set(key, {
          displayName: clean,
          count: 1,
          totalCal: Number(food.calories) || 0,
        });
      }
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.count - a.count || b.totalCal - a.totalCal)
    .slice(0, limit)
    .map((entry) => ({
      name: entry.displayName,
      count: entry.count,
      avgCalories: roundInt(entry.totalCal / Math.max(1, entry.count)),
    }));
}

export interface FoodVarietyStats {
  distinctFoodsCount: number;
  totalOccurrences: number;
  varietyScorePct: number;
}

export function computeFoodVariety(meals: MealRecord[]): FoodVarietyStats {
  const distinct = new Set<string>();
  let totalOccurrences = 0;

  for (const meal of meals) {
    for (const food of meal.foods) {
      const key = food.name.trim().toLowerCase();
      if (!key) continue;
      distinct.add(key);
      totalOccurrences += 1;
    }
  }

  if (totalOccurrences === 0) {
    return { distinctFoodsCount: 0, totalOccurrences: 0, varietyScorePct: 0 };
  }

  // Score rewards distinct foods across meals (15+ distinct items = 100%)
  const ratioScore = Math.min(100, Math.round((distinct.size / Math.max(1, Math.min(15, totalOccurrences))) * 100));
  return {
    distinctFoodsCount: distinct.size,
    totalOccurrences,
    varietyScorePct: ratioScore,
  };
}

export function categorizeIngredient(name: string): ShoppingCategory {
  const n = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    /(salmao|frango|peru|atum|truta|peixe|tofu|tempeh|seitan|carne|camarao|bacalhau|sardinha)/.test(
      n
    )
  ) {
    return 'Proteínas e Peixe';
  }
  if (/(iogurte|leite|queijo|ovo|ovos|requeijao|skyr|manteiga)/.test(n)) {
    return 'Lacticínios e Ovos';
  }
  if (
    /(abacate|tomate|brocolos|espinafre|rucula|cenoura|batata|mirtilo|morango|banana|maca|limao|cebola|alho|curgete|pimento|bimi|fruta|salada|couve|framboesa|kiwi)/.test(
      n
    )
  ) {
    return 'Hortícolas e Fruta';
  }
  if (
    /(quinoa|arroz|aveia|grao|feijao|lentilha|edamame|pao|massa|chia|linhaca|amendoa|noz|couscous|bulgur|sementes)/.test(
      n
    )
  ) {
    return 'Cereais e Leguminosas';
  }
  return 'Despensa e Outros';
}

export function buildShoppingItemsFromIngredients(
  ingredients: RecipeIngredient[],
  sourceRecipe?: string
): ShoppingItem[] {
  const now = Date.now();
  return ingredients
    .filter((ing) => ing.name.trim().length > 0)
    .map((ing, idx) => ({
      id: `shop_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      name: ing.name.trim(),
      amount: ing.amount.trim() || 'q.b.',
      category: categorizeIngredient(ing.name),
      checked: false,
      sourceRecipe,
    }));
}

export function mergeShoppingItems(
  existing: ShoppingItem[],
  incoming: ShoppingItem[]
): ShoppingItem[] {
  const result = existing.map((item) => ({ ...item }));
  for (const next of incoming) {
    const idx = result.findIndex(
      (item) => item.name.trim().toLowerCase() === next.name.trim().toLowerCase()
    );
    if (idx === -1) {
      result.push(next);
    } else if (result[idx].checked) {
      result[idx] = { ...result[idx], checked: false, amount: next.amount || result[idx].amount };
    }
  }
  return result.slice(0, 80);
}

export function aggregateWaterByDay(
  logs: WaterLog[],
  endDate: Date = new Date(),
  days = 7
): Array<{ date: string; label: string; totalMl: number }> {
  const weekdayShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const totalsByDate = new Map<string, number>();

  for (const log of logs) {
    const key = log.dateKey || toLocalDateKey(log.loggedAt);
    if (!key) continue;
    totalsByDate.set(key, (totalsByDate.get(key) || 0) + (Number(log.amountMl) || 0));
  }

  const series: Array<{ date: string; label: string; totalMl: number }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(endDate);
    d.setDate(endDate.getDate() - i);
    const key = toLocalDateKey(d.toISOString());
    series.push({
      date: key,
      label: weekdayShort[d.getDay()],
      totalMl: roundInt(totalsByDate.get(key) || 0),
    });
  }
  return series;
}

export function computeMealDiff(mealA: MealRecord, mealB: MealRecord) {
  return {
    caloriesDiff: roundInt(mealA.totalCalories - mealB.totalCalories),
    proteinDiff: roundOne(mealA.totalProteinG - mealB.totalProteinG),
    carbsDiff: roundOne(mealA.totalCarbsG - mealB.totalCarbsG),
    fatDiff: roundOne(mealA.totalFatG - mealB.totalFatG),
    fiberDiff: roundOne(mealA.totalFiberG - mealB.totalFiberG),
  };
}
