import type { FoodItem, MealRecord } from '../types/fitai';

export interface MacroBreakdown {
  proteinKcal: number;
  carbsKcal: number;
  fatKcal: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

export interface DailySummary {
  date: string;
  mealCount: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export function roundOne(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 10) / 10;
}

export function roundInt(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value);
}

export function scaleFoodItem(food: FoodItem, newGrams: number): FoodItem {
  const safeNewGrams = Number.isFinite(newGrams) && newGrams > 0 ? Math.min(newGrams, 5000) : 1;
  const baseGrams = food.grams > 0 ? food.grams : 100;
  const factor = safeNewGrams / baseGrams;

  return {
    ...food,
    grams: roundInt(safeNewGrams),
    quantityLabel: `${roundInt(safeNewGrams)} g`,
    calories: roundInt(food.calories * factor),
    proteinG: roundOne(food.proteinG * factor),
    carbsG: roundOne(food.carbsG * factor),
    fatG: roundOne(food.fatG * factor),
    fiberG: roundOne(food.fiberG * factor),
  };
}

export function recalculateMealTotals(foods: FoodItem[]) {
  const totals = foods.reduce(
    (acc, item) => {
      acc.totalCalories += Math.max(0, Number(item.calories) || 0);
      acc.totalProteinG += Math.max(0, Number(item.proteinG) || 0);
      acc.totalCarbsG += Math.max(0, Number(item.carbsG) || 0);
      acc.totalFatG += Math.max(0, Number(item.fatG) || 0);
      acc.totalFiberG += Math.max(0, Number(item.fiberG) || 0);
      return acc;
    },
    {
      totalCalories: 0,
      totalProteinG: 0,
      totalCarbsG: 0,
      totalFatG: 0,
      totalFiberG: 0,
    }
  );

  return {
    totalCalories: roundInt(totals.totalCalories),
    totalProteinG: roundOne(totals.totalProteinG),
    totalCarbsG: roundOne(totals.totalCarbsG),
    totalFatG: roundOne(totals.totalFatG),
    totalFiberG: roundOne(totals.totalFiberG),
  };
}

export function calculateMacroPercentages(
  proteinG: number,
  carbsG: number,
  fatG: number
): MacroBreakdown {
  const proteinKcal = Math.max(0, proteinG) * 4;
  const carbsKcal = Math.max(0, carbsG) * 4;
  const fatKcal = Math.max(0, fatG) * 9;
  const totalKcal = proteinKcal + carbsKcal + fatKcal;

  if (totalKcal <= 0) {
    return {
      proteinKcal: 0,
      carbsKcal: 0,
      fatKcal: 0,
      proteinPct: 0,
      carbsPct: 0,
      fatPct: 0,
    };
  }

  const proteinPct = Math.round((proteinKcal / totalKcal) * 100);
  const carbsPct = Math.round((carbsKcal / totalKcal) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  return {
    proteinKcal: roundInt(proteinKcal),
    carbsKcal: roundInt(carbsKcal),
    fatKcal: roundInt(fatKcal),
    proteinPct,
    carbsPct,
    fatPct,
  };
}

export function toLocalDateKey(isoString: string): string {
  if (!isoString) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoString)) return isoString;
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function aggregateDailySummary(meals: MealRecord[], targetDateKey: string): DailySummary {
  const matching = meals.filter((m) => toLocalDateKey(m.analyzedAt) === targetDateKey);
  const sum = matching.reduce(
    (acc, m) => {
      acc.calories += m.totalCalories || 0;
      acc.proteinG += m.totalProteinG || 0;
      acc.carbsG += m.totalCarbsG || 0;
      acc.fatG += m.totalFatG || 0;
      acc.fiberG += m.totalFiberG || 0;
      return acc;
    },
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 }
  );

  return {
    date: targetDateKey,
    mealCount: matching.length,
    calories: roundInt(sum.calories),
    proteinG: roundOne(sum.proteinG),
    carbsG: roundOne(sum.carbsG),
    fatG: roundOne(sum.fatG),
    fiberG: roundOne(sum.fiberG),
  };
}

export function aggregatePeriodSeries(
  meals: MealRecord[],
  endDate: Date,
  days: number
): Array<DailySummary & { label: string }> {
  const result: Array<DailySummary & { label: string }> = [];
  const weekdayShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(endDate);
    d.setDate(endDate.getDate() - i);
    const key = toLocalDateKey(d.toISOString());
    const summary = aggregateDailySummary(meals, key);
    const label =
      days <= 7
        ? weekdayShort[d.getDay()]
        : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    result.push({ ...summary, label });
  }
  return result;
}

export function calculateConsistencyStreak(
  meals: MealRecord[],
  referenceDate: Date = new Date()
): { activeDaysLast30: number; currentStreak: number } {
  const loggedDays = new Set(meals.map((m) => toLocalDateKey(m.analyzedAt)).filter(Boolean));
  let activeDaysLast30 = 0;

  for (let i = 0; i < 30; i++) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    if (loggedDays.has(toLocalDateKey(d.toISOString()))) {
      activeDaysLast30 += 1;
    }
  }

  let currentStreak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(referenceDate);
    d.setDate(referenceDate.getDate() - i);
    const key = toLocalDateKey(d.toISOString());
    if (loggedDays.has(key)) {
      currentStreak += 1;
    } else if (i === 0) {
      // Allow streak to continue if user hasn't logged yet today
      continue;
    } else {
      break;
    }
  }

  return { activeDaysLast30, currentStreak };
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function detectUserAllergens(mealAllergens: string[], userAllergies: string[]): string[] {
  if (!mealAllergens.length || !userAllergies.length) return [];
  const normalizedUser = userAllergies.map(normalizeText).filter(Boolean);
  return mealAllergens.filter((allergen) => {
    const normAllergen = normalizeText(allergen);
    return normalizedUser.some(
      (ua) => normAllergen.includes(ua) || ua.includes(normAllergen)
    );
  });
}

export interface NutritionalTargets {
  dailyCalorieTarget: number;
  dailyProteinTarget: number;
  dailyCarbsTarget: number;
  dailyFatTarget: number;
}

export type GoalStatus = 'em_progresso' | 'atingida' | 'excedida';

export interface NutrientGoalProgress {
  consumed: number;
  target: number;
  remaining: number;
  excess: number;
  rawPct: number;
  barPct: number;
  status: GoalStatus;
}

export const BALANCED_TARGET_PRESETS: Array<{ label: string; targets: NutritionalTargets }> = [
  {
    label: 'Leveza · 1800 kcal',
    targets: {
      dailyCalorieTarget: 1800,
      dailyProteinTarget: 115,
      dailyCarbsTarget: 195,
      dailyFatTarget: 60,
    },
  },
  {
    label: 'Equilíbrio · 2100 kcal',
    targets: {
      dailyCalorieTarget: 2100,
      dailyProteinTarget: 130,
      dailyCarbsTarget: 230,
      dailyFatTarget: 70,
    },
  },
  {
    label: 'Proteína + Energia · 2450 kcal',
    targets: {
      dailyCalorieTarget: 2450,
      dailyProteinTarget: 160,
      dailyCarbsTarget: 270,
      dailyFatTarget: 80,
    },
  },
  {
    label: 'Manutenção ativa · 2750 kcal',
    targets: {
      dailyCalorieTarget: 2750,
      dailyProteinTarget: 170,
      dailyCarbsTarget: 315,
      dailyFatTarget: 90,
    },
  },
];

export function clampNutritionalTargets(
  input: Partial<NutritionalTargets>
): NutritionalTargets {
  const clamp = (val: unknown, min: number, max: number, fallback: number) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.round(Math.min(max, Math.max(min, num)));
  };

  return {
    dailyCalorieTarget: clamp(input.dailyCalorieTarget, 800, 10000, 2100),
    dailyProteinTarget: clamp(input.dailyProteinTarget, 10, 600, 130),
    dailyCarbsTarget: clamp(input.dailyCarbsTarget, 10, 1000, 230),
    dailyFatTarget: clamp(input.dailyFatTarget, 10, 400, 70),
  };
}

export function computeNutrientGoalProgress(
  consumed: number,
  target: number
): NutrientGoalProgress {
  const safeConsumed = Number.isFinite(consumed) && consumed > 0 ? consumed : 0;
  const safeTarget = Number.isFinite(target) && target > 0 ? target : 1;

  const rawPct = Math.round((safeConsumed / safeTarget) * 100);
  const barPct = Math.min(100, Math.max(0, rawPct));
  const remaining = roundOne(Math.max(0, safeTarget - safeConsumed));
  const excess = roundOne(Math.max(0, safeConsumed - safeTarget));

  let status: GoalStatus = 'em_progresso';
  if (safeConsumed > safeTarget) {
    status = 'excedida';
  } else if (rawPct >= 90) {
    status = 'atingida';
  }

  return {
    consumed: roundOne(safeConsumed),
    target: roundInt(safeTarget),
    remaining,
    excess,
    rawPct,
    barPct,
    status,
  };
}

